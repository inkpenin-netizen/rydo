import type { PrismaClient, Prisma } from "@prisma/client";
const day = 86400000;
export function nextDailyRun(previous: Date, now: Date) {
  return new Date(previous.getTime() + (Math.floor(Math.max(0, now.getTime() - previous.getTime()) / day) + 1) * day);
}
export async function enqueueDailyCampaigns(db: PrismaClient, now = new Date()) {
  await db.notificationCampaign.updateMany({
    where: { repeatDaily: true, expiresAt: { lte: now } },
    data: { repeatDaily: false, nextRepeatAt: null },
  });
  const templates = await db.notificationCampaign.findMany({
    where: { repeatDaily: true, nextRepeatAt: { lte: now }, expiresAt: { gt: now } }, take: 100,
  });
  for (const c of templates) {
    await db.$transaction(async tx => {
      const next = nextDailyRun(c.nextRepeatAt!, now);
      const claimed = await tx.notificationCampaign.updateMany({
        where: { id: c.id, repeatDaily: true, nextRepeatAt: c.nextRepeatAt },
        data: { nextRepeatAt: next < c.expiresAt ? next : null, repeatDaily: next < c.expiresAt },
      });
      if (!claimed.count) return;
      // The initial run already provides catch-up delivery if it is still pending.
      if (["SCHEDULED", "PROCESSING"].includes(c.status)) return;
      const run = await tx.notificationCampaign.create({ data: {
        name: c.name, title: c.title, description: c.description, category: c.category,
        application: c.application, audience: c.audience as Prisma.InputJsonValue,
        destination: c.destination, externalUrl: c.externalUrl, priority: c.priority,
        mediaId: c.mediaId, createdBy: c.createdBy, approvedBy: c.approvedBy,
        expiresAt: c.expiresAt, status: "SCHEDULED", scheduledAt: now,
      } });
      await tx.auditLog.create({ data: { action: "notification.daily_created", resourceId: run.id, details: { templateId: c.id } } });
    });
  }
}
