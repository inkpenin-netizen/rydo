import { Router, type Request, type RequestHandler } from "express";
import { type PrismaClient, type Prisma } from "@prisma/client";
import { z } from "zod";
import { HttpError } from "../errors.js";
import {
  audienceInput,
  audienceWhere,
  campaignInput,
  editable,
  approvedUrl,
} from "./validation.js";
import { firebaseReady } from "./firebase.js";
type Actor = Request & { identity?: { id: string } };
const actor = (req: Request) => (req as Actor).identity!.id;
const idFor = (req: Request) => z.uuid().parse(req.params.id);
const audit = (
  tx: Prisma.TransactionClient,
  req: Request,
  action: string,
  id: string,
  details: Prisma.InputJsonValue = {},
) =>
  tx.auditLog.create({
    data: { actorId: actor(req), action, resourceId: id, details },
  });
export function notificationRoutes(
  db: PrismaClient,
  permission: (value: string) => RequestHandler,
) {
  const r = Router();
  const validate = (body: unknown) => {
    const value = campaignInput.parse(body);
    if (
      new Date(value.expiresAt) <= new Date() ||
      new Date(value.expiresAt).getTime() > Date.now() + 30 * 86400_000
    )
      throw new HttpError(400, "Expiry must be in the next 30 days");
    if (
      value.destination === "EXTERNAL" &&
      (!value.externalUrl ||
        !approvedUrl(
          value.externalUrl,
          (process.env.NOTIFICATION_ALLOWED_HOSTS ?? "")
            .split(",")
            .filter(Boolean),
        ))
    )
      throw new HttpError(
        400,
        "External destination must use an approved HTTPS host",
      );
    if (value.destination !== "EXTERNAL" && value.externalUrl)
      throw new HttpError(
        400,
        "External URL requires the EXTERNAL destination",
      );
    return { ...value, expiresAt: new Date(value.expiresAt) };
  };
  r.get("/", permission("notifications.view"), async (req, res) => {
    const q = z
      .object({
        page: z.coerce.number().int().min(1).max(100000).default(1),
        search: z.string().max(100).default(""),
      })
      .parse(req.query);
    const where = {
      name: { contains: q.search, mode: "insensitive" as const },
    };
    const [rows, total] = await db.$transaction([
      db.notificationCampaign.findMany({
        where,
        include: {
          media: true,
          _count: { select: { notifications: true, submissions: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        skip: (q.page - 1) * 20,
      }),
      db.notificationCampaign.count({ where }),
    ]);
    res.json({ rows, total });
  });
  r.get(
    "/summary",
    permission("notifications.analytics"),
    async (_req, res) => {
      const byStatus = await db.notificationCampaign.groupBy({
        by: ["status"],
        _count: true,
      });
      const [accepted, failed, opened, clicked, unknown, inbox] =
        await Promise.all([
          db.notificationSubmission.count({ where: { status: "ACCEPTED" } }),
          db.notificationSubmission.count({ where: { status: "FAILED" } }),
          db.inAppNotification.count({ where: { openedAt: { not: null } } }),
          db.inAppNotification.count({ where: { clickedAt: { not: null } } }),
          db.notificationSubmission.count({ where: { status: "UNKNOWN" } }),
          db.inAppNotification.count(),
        ]);
      res.json({
        byStatus,
        accepted,
        failed,
        opened,
        clicked,
        unknown,
        inbox,
        confirmedDeliveries: null,
        firebaseConfigured: firebaseReady(),
        storageConfigured:
          firebaseReady() && !!process.env.FIREBASE_STORAGE_BUCKET,
      });
    },
  );
  r.post(
    "/preview-audience",
    permission("notifications.view"),
    async (req, res) => {
      const v = z
        .object({
          application: z.enum(["CAPTAIN", "MEDICAL"]),
          audience: audienceInput,
        })
        .strict()
        .parse(req.body);
      const where = audienceWhere(v.application, v.audience);
      const [recipients, devices] = await Promise.all([
        db.mobileAccount.count({ where }),
        db.deviceToken.count({ where: { active: true, account: where } }),
      ]);
      res.json({ recipients, devices });
    },
  );
  r.post("/", permission("notifications.create"), async (req, res) => {
    const data = validate(req.body);
    const result = await db.$transaction(async (tx) => {
      const c = await tx.notificationCampaign.create({
        data: { ...data, createdBy: actor(req) },
      });
      await audit(tx, req, "notification.created", c.id);
      return c;
    });
    res.status(201).json(result);
  });
  r.get("/:id", permission("notifications.view"), async (req, res) =>
    res.json(
      await db.notificationCampaign.findUniqueOrThrow({
        where: { id: idFor(req) },
        include: { media: true },
      }),
    ),
  );
  r.patch("/:id", permission("notifications.edit"), async (req, res) => {
    const id = idFor(req),
      data = validate(req.body);
    await db.$transaction(async (tx) => {
      const changed = await tx.notificationCampaign.updateMany({
        where: { id, status: "DRAFT" },
        data,
      });
      if (changed.count !== 1)
        throw new HttpError(409, "Only draft campaigns can be edited");
      await audit(tx, req, "notification.updated", id);
    });
    res.json({ ok: true });
  });
  r.post("/:id/submit", permission("notifications.send"), async (req, res) => {
    const id = idFor(req);
    await db.$transaction(async (tx) => {
      const changed = await tx.notificationCampaign.updateMany({
        where: { id, status: "DRAFT", expiresAt: { gt: new Date() } },
        data: { status: "PENDING_APPROVAL" },
      });
      if (changed.count !== 1)
        throw new HttpError(409, "An unexpired draft is required");
      await audit(tx, req, "notification.submitted", id);
    });
    res.json({ ok: true });
  });
  r.post(
    "/:id/approve",
    permission("notifications.approve"),
    async (req, res) => {
      const id = idFor(req);
      await db.$transaction(async (tx) => {
        const changed = await tx.notificationCampaign.updateMany({
          where: {
            id,
            status: "PENDING_APPROVAL",
            createdBy: { not: actor(req) },
            expiresAt: { gt: new Date() },
          },
          data: { approvedBy: actor(req) },
        });
        if (changed.count !== 1)
          throw new HttpError(
            409,
            "A different administrator must approve an unexpired submitted campaign",
          );
        await audit(tx, req, "notification.approved", id);
      });
      res.json({ ok: true });
    },
  );
  for (const action of ["send", "schedule"] as const)
    r.post(
      `/:id/${action}`,
      permission(
        action === "send" ? "notifications.send" : "notifications.schedule",
      ),
      permission("notifications.bulk"),
      async (req, res) => {
        if (!firebaseReady() || !process.env.REDIS_URL)
          throw new HttpError(
            503,
            "Configure Firebase and Redis before sending or scheduling",
          );
        const id = idFor(req);
        const when =
          action === "send"
            ? new Date()
            : new Date(
                z
                  .object({ scheduledAt: z.iso.datetime({ offset: true }) })
                  .strict()
                  .parse(req.body).scheduledAt,
              );
        if (action === "schedule" && when <= new Date())
          throw new HttpError(400, "Choose a future schedule time");
        await db.$transaction(async (tx) => {
          const campaign = await tx.notificationCampaign.findUniqueOrThrow({
            where: { id },
          });
          if (campaign.expiresAt <= when)
            throw new HttpError(
              400,
              "Campaign expires before the scheduled time",
            );
          if (
            (await tx.mobileAccount.count({
              where: audienceWhere(
                campaign.application,
                audienceInput.parse(campaign.audience),
              ),
            })) === 0
          )
            throw new HttpError(
              409,
              "No eligible recipients match this audience",
            );
          const changed = await tx.notificationCampaign.updateMany({
            where: {
              id,
              status: "PENDING_APPROVAL",
              approvedBy: { not: null },
            },
            data: { status: "SCHEDULED", scheduledAt: when },
          });
          if (changed.count !== 1)
            throw new HttpError(
              409,
              "Campaign must be independently approved first",
            );
          await audit(tx, req, `notification.${action}`, id, {
            scheduledAt: when.toISOString(),
          });
        });
        res.json({ ok: true });
      },
    );
  r.post(
    "/:id/cancel",
    permission("notifications.cancel"),
    async (req, res) => {
      const id = idFor(req);
      await db.$transaction(async (tx) => {
        const changed = await tx.notificationCampaign.updateMany({
          where: {
            id,
            status: { in: ["DRAFT", "PENDING_APPROVAL", "SCHEDULED"] },
          },
          data: { status: "CANCELLED" },
        });
        if (changed.count !== 1)
          throw new HttpError(
            409,
            "Campaign cannot be cancelled after processing starts",
          );
        await audit(tx, req, "notification.cancelled", id);
      });
      res.json({ ok: true });
    },
  );
  r.post(
    "/:id/retry",
    permission("notifications.send"),
    permission("notifications.bulk"),
    async (req, res) => {
      if (!firebaseReady() || !process.env.REDIS_URL)
        throw new HttpError(
          503,
          "Configure Firebase and Redis before retrying",
        );
      const id = idFor(req);
      await db.$transaction(async (tx) => {
        const c = await tx.notificationCampaign.findUniqueOrThrow({
          where: { id },
        });
        if (
          !["FAILED", "PARTIALLY_FAILED"].includes(c.status) ||
          c.expiresAt <= new Date()
        )
          throw new HttpError(
            409,
            "Only unexpired failed campaigns can be retried",
          );
        const changed = await tx.notificationSubmission.updateMany({
          where: {
            campaignId: id,
            status: "FAILED",
            errorCode: {
              in: [
                "messaging/server-unavailable",
                "messaging/internal-error",
                "messaging/quota-exceeded",
              ],
            },
          },
          data: { status: "PENDING", errorCode: null },
        });
        if (!changed.count)
          throw new HttpError(
            409,
            "No retryable provider rejections. Ambiguous submissions are never automatically retried",
          );
        const claimed = await tx.notificationCampaign.updateMany({
          where: { id, status: { in: ["FAILED", "PARTIALLY_FAILED"] } },
          data: { status: "PROCESSING", scheduledAt: new Date() },
        });
        if (!claimed.count)
          throw new HttpError(409, "Campaign has already been retried");
        await audit(tx, req, "notification.retry_requested", id, {
          submissions: changed.count,
        });
      });
      res.json({ ok: true });
    },
  );
  r.get(
    "/:id/analytics",
    permission("notifications.analytics"),
    async (req, res) => {
      const id = idFor(req);
      await db.notificationCampaign.findUniqueOrThrow({ where: { id } });
      const [submissions, recipients, opens, clicks] = await Promise.all([
        db.notificationSubmission.groupBy({
          by: ["status"],
          where: { campaignId: id },
          _count: true,
        }),
        db.inAppNotification.count({ where: { campaignId: id } }),
        db.inAppNotification.count({
          where: { campaignId: id, openedAt: { not: null } },
        }),
        db.inAppNotification.count({
          where: { campaignId: id, clickedAt: { not: null } },
        }),
      ]);
      res.json({
        submissions,
        recipients,
        opens,
        clicks,
        confirmedDeliveries: null,
      });
    },
  );
  return r;
}
