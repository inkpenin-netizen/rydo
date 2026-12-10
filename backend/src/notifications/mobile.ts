import { Router, type Request } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { firebaseAuth } from "./firebase.js";
import { HttpError } from "../errors.js";
type MobileRequest = Request & { accountId?: string };
const account = (req: Request) => (req as MobileRequest).accountId!;
export const isMobileNotificationPath = (path: string) =>
  [
    "/devices/register-token",
    "/notifications/preferences",
    "/captains/notifications",
    "/notifications/events",
  ].some((value) => path === value || path.startsWith(`${value}/`));
export function mobileNotifications(db: PrismaClient) {
  const r = Router();
  r.use((req, _res, next) => {
    if (!isMobileNotificationPath(req.path)) return next("router");
    next();
  });
  r.use(async (req: MobileRequest, _res, next) => {
    // These routes deliberately do not accept legacy JSON-store bearer sessions.
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    if (!token) throw new HttpError(401, "Firebase authentication required");
    let uid: string;
    try {
      uid = (await firebaseAuth().verifyIdToken(token, true)).uid;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(401, "Invalid Firebase identity");
    }
    const profile = await db.mobileAccount.findUnique({
      where: { firebaseUid: uid },
    });
    if (!profile?.active)
      throw new HttpError(403, "Mobile identity has not been provisioned");
    req.accountId = profile.id;
    next();
  });
  r.post("/devices/register-token", async (req, res) => {
    const body = z
      .object({
        token: z.string().min(20).max(4096),
        platform: z.enum(["ANDROID", "IOS"]),
      })
      .strict()
      .parse(req.body);
    // Move a device token when a different account signs into the same device.
    await db.deviceToken.upsert({
      where: { token: body.token },
      create: { ...body, accountId: account(req) },
      update: {
        accountId: account(req),
        platform: body.platform,
        active: true,
      },
    });
    res.json({ ok: true });
  });
  r.delete("/devices/register-token", async (req, res) => {
    const body = z
      .object({ token: z.string().max(4096) })
      .strict()
      .parse(req.body);
    await db.deviceToken.updateMany({
      where: { token: body.token, accountId: account(req) },
      data: { active: false },
    });
    res.json({ ok: true });
  });
  r.patch("/notifications/preferences", async (req, res) => {
    const body = z
      .object({ promotionalOptIn: z.boolean() })
      .strict()
      .parse(req.body);
    await db.mobileAccount.update({ where: { id: account(req) }, data: body });
    res.json(body);
  });
  r.get("/captains/notifications", async (req, res) => {
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(100000)
      .default(1)
      .parse(req.query.page);
    const [rows, total] = await db.$transaction([
      db.inAppNotification.findMany({
        where: { accountId: account(req) },
        include: {
          campaign: {
            select: {
              title: true,
              description: true,
              category: true,
              destination: true,
              externalUrl: true,
              media: { select: { url: true } },
            },
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 20,
        skip: (page - 1) * 20,
      }),
      db.inAppNotification.count({ where: { accountId: account(req) } }),
    ]);
    res.json({ rows, total, page });
  });
  r.patch("/captains/notifications/read-all", async (req, res) => {
    await db.inAppNotification.updateMany({
      where: { accountId: account(req), readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ ok: true });
  });
  r.patch("/captains/notifications/:id/read", async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const changed = await db.inAppNotification.updateMany({
      where: { id, accountId: account(req), readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ updated: changed.count });
  });
  r.post("/notifications/events", async (req, res) => {
    const body = z
      .object({ campaignId: z.uuid(), event: z.enum(["OPEN", "CLICK"]) })
      .strict()
      .parse(req.body);
    const changed = await db.inAppNotification.updateMany({
      where: {
        accountId: account(req),
        campaignId: body.campaignId,
        ...(body.event === "OPEN" ? { openedAt: null } : { clickedAt: null }),
      },
      data:
        body.event === "OPEN"
          ? { openedAt: new Date(), readAt: new Date() }
          : { clickedAt: new Date() },
    });
    res.json({ updated: changed.count });
  });
  return r;
}
