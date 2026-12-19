import type { PrismaClient } from "@prisma/client";
import type { Message } from "firebase-admin/messaging";
import { audienceInput, audienceWhere } from "./validation.js";
import { logEvent } from "../logger.js";
export async function processCampaign(
  db: PrismaClient,
  send: (message: Message) => Promise<string>,
  job: { data: { campaignId: string }; attemptsMade: number },
) {
  const id = String(job.data.campaignId);
  logEvent("info", "notification.campaign_started", { campaignId: id, attempt: job.attemptsMade + 1 });
  let campaign = await db.notificationCampaign.findUniqueOrThrow({
    where: { id },
    include: { media: true },
  });
  if (!["SCHEDULED", "PROCESSING"].includes(campaign.status)) return;
  if (campaign.expiresAt <= new Date()) {
    await db.notificationCampaign.update({
      where: { id },
      data: { status: "EXPIRED" },
    });
    return;
  }
  if (campaign.scheduledAt && campaign.scheduledAt > new Date()) return;
  if ((db as any).$provider === 'dynamodb') {
    if (campaign.status === 'SCHEDULED') await db.notificationCampaign.updateMany({
      where: { id, status: 'SCHEDULED' }, data: { status: 'PROCESSING', startedAt: new Date() },
    });
    // Rebuild idempotently on resume so a crash between bounded batches cannot
    // leave an otherwise PROCESSING campaign with recipients silently missing.
    const accounts = await db.mobileAccount.findMany({
      where: audienceWhere(campaign.application, audienceInput.parse(campaign.audience)),
      select: { id: true, devices: { where: { active: true }, select: { id: true } } },
    });
    const inbox = accounts.map(account => ({ campaignId: id, accountId: account.id }));
    const devices = accounts.flatMap(account => account.devices.map(device => ({ campaignId: id, deviceId: device.id })));
    for (let offset = 0; offset < inbox.length; offset += 50) await db.inAppNotification.createMany({ data: inbox.slice(offset, offset + 50), skipDuplicates: true });
    for (let offset = 0; offset < devices.length; offset += 50) await db.notificationSubmission.createMany({ data: devices.slice(offset, offset + 50), skipDuplicates: true });
  } else if (campaign.status === "SCHEDULED")
    await db.$transaction(
      async (tx) => {
        const claimed = await tx.notificationCampaign.updateMany({
          where: { id, status: "SCHEDULED" },
          data: { status: "PROCESSING", startedAt: new Date() },
        });
        if (!claimed.count) return;
        const accounts = await tx.mobileAccount.findMany({
          where: audienceWhere(
            campaign.application,
            audienceInput.parse(campaign.audience),
          ),
          select: {
            id: true,
            devices: { where: { active: true }, select: { id: true } },
          },
        });
        // Inbox records survive missing devices or failed push submissions.
        if (accounts.length)
          await tx.inAppNotification.createMany({
            data: accounts.map((a) => ({ campaignId: id, accountId: a.id })),
            skipDuplicates: true,
          });
        const devices = accounts.flatMap((a) =>
          a.devices.map((d) => ({ campaignId: id, deviceId: d.id })),
        );
        if (devices.length)
          await tx.notificationSubmission.createMany({
            data: devices,
            skipDuplicates: true,
          });
      },
      { timeout: 30000 },
    );
  campaign = await db.notificationCampaign.findUniqueOrThrow({
    where: { id },
    include: { media: true },
  });
  if (campaign.status !== "PROCESSING") return;
  // A crash between provider submission and DB acknowledgement is ambiguous.
  // Do not automatically submit those devices again.
  await db.notificationSubmission.updateMany({
    where: { campaignId: id, status: "SENDING" },
    data: { status: "UNKNOWN", errorCode: "worker-interrupted" },
  });
  while (true) {
    const records = await db.notificationSubmission.findMany({
      where: { campaignId: id, status: "PENDING" },
      include: { device: { include: { account: true } } },
      take: 100,
    });
    if (!records.length) break;
    if (campaign.expiresAt <= new Date()) {
      await db.notificationSubmission.updateMany({
        where: { campaignId: id, status: "PENDING" },
        data: { status: "FAILED", errorCode: "expired" },
      });
      break;
    }
    for (const record of records) {
      // Recheck consent and ownership at send time, even after snapshotting.
      const inbox = await db.inAppNotification.findUnique({
        where: {
          campaignId_accountId: {
            campaignId: id,
            accountId: record.device.accountId,
          },
        },
      });
      if (
        !record.device.active ||
        !record.device.account.active ||
        !record.device.account.promotionalOptIn ||
        !inbox
      ) {
        await db.notificationSubmission.update({
          where: { id: record.id },
          data: { status: "FAILED", errorCode: "recipient-ineligible" },
        });
        continue;
      }
      const claim = await db.notificationSubmission.updateMany({
        where: { id: record.id, status: "PENDING" },
        data: { status: "SENDING", attemptedAt: new Date() },
      });
      if (!claim.count) continue;
      try {
        const providerId = await send({
          token: record.device.token,
          notification: {
            title: campaign.title,
            body: campaign.description,
            ...(campaign.media ? { imageUrl: campaign.media.url } : {}),
          },
          data: {
            campaignId: id,
            destination: campaign.destination,
            ...(campaign.externalUrl
              ? { externalUrl: campaign.externalUrl }
              : {}),
          },
          android: {
            priority: campaign.priority === "HIGH" ? "high" : "normal",
            ttl: Math.max(0, campaign.expiresAt.getTime() - Date.now()),
            notification: {
              channelId: "pickus_announcements",
              ...(campaign.media ? { imageUrl: campaign.media.url } : {}),
            },
          },
          apns: {
            headers: {
              "apns-expiration": String(
                Math.floor(campaign.expiresAt.getTime() / 1000),
              ),
            },
            payload: {
              aps: {
                sound: "default",
                ...(campaign.media ? { mutableContent: true } : {}),
              },
            },
            ...(campaign.media
              ? { fcmOptions: { imageUrl: campaign.media.url } }
              : {}),
          },
        });
        await db.notificationSubmission.update({
          where: { id: record.id },
          data: { status: "ACCEPTED", providerId },
        });
        logEvent("info", "notification.provider_accepted", { campaignId: id, submissionId: record.id });
      } catch (error) {
        const code =
          typeof error === "object" && error && "code" in error
            ? String(error.code)
            : "unknown";
        const invalid = [
          "messaging/registration-token-not-registered",
          "messaging/invalid-registration-token",
        ].includes(code);
        logEvent("warn", "notification.submission_failed", { campaignId: id, submissionId: record.id, code: code.slice(0, 150) });
        const retryable = [
          "messaging/server-unavailable",
          "messaging/internal-error",
          "messaging/quota-exceeded",
        ].includes(code);
        await db.$transaction(async (tx) => {
          if (invalid)
            await tx.deviceToken.update({
              where: { id: record.deviceId },
              data: { active: false },
            });
          // Retry explicit provider rejections, never an ambiguous transport failure.
          await tx.notificationSubmission.update({
            where: { id: record.id },
            data: {
              status:
                retryable && job.attemptsMade < 2
                  ? "PENDING"
                  : invalid || code.startsWith("messaging/")
                    ? "FAILED"
                    : "UNKNOWN",
              errorCode: code.slice(0, 150),
            },
          });
        });
        if (retryable && job.attemptsMade < 2) throw error;
      }
    }
  }
  const counts = await db.notificationSubmission.groupBy({
    by: ["status"],
    where: { campaignId: id },
    _count: true,
  });
  const accepted = counts.find((c) => c.status === "ACCEPTED")?._count ?? 0;
  const unsuccessful = counts
    .filter((c) => c.status !== "ACCEPTED")
    .reduce((sum, c) => sum + c._count, 0);
  logEvent("info", "notification.campaign_results", { campaignId: id, accepted, unsuccessful });
  await db.$transaction(async (tx) => {
    await tx.notificationCampaign.update({
      where: { id },
      data: {
        status: unsuccessful
          ? accepted
            ? "PARTIALLY_FAILED"
            : "FAILED"
          : "SENT",
        sentAt: new Date(),
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: null,
        action: "notification.processed",
        resourceId: id,
        details: { accepted, unsuccessful },
      },
    });
  });
}
