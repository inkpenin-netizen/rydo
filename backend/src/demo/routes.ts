import { Router, type Request, type RequestHandler } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { HttpError } from "../errors.js";
import {
  workspace,
  changeWorkspace,
  saveRecord,
  act,
  modules,
  calculatePrice,
} from "./service.js";
import { analytics } from "./analytics.js";
import { emptyWorkspace } from "./empty.js";
import { publishTestOrder } from "./captain-orders.js";
const actor = (req: Request) =>
  (req as Request & { identity: { id: string; name: string } }).identity;
export function demoRoutes(
  db: PrismaClient,
  enabled: boolean,
  permission: (value: string) => RequestHandler,
) {
  const r = Router();
  r.get("/status", (_req, res) => res.json({ enabled, simulation: true }));
  r.use((_req, _res, next) => {
    if (!enabled) throw new HttpError(404, "Demo mode is disabled");
    next();
  }, permission("demo.view"));
  r.get("/workspace", async (_req, res) =>
    res.json({ ...(await workspace(db)), catalog: modules, simulation: true }),
  );
  r.get("/analytics", async (req, res) => {
    const query = z
      .object({
        from: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        to: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        city: z.enum(["Chennai", "Coimbatore", "Madurai", "Erode"]).optional(),
        shopId: z.string().max(100).optional(),
        captainId: z.string().max(100).optional(),
      })
      .parse(req.query);
    if (
      query.from &&
      query.to &&
      (query.from > query.to ||
        new Date(query.to).getTime() - new Date(query.from).getTime() >
          366 * 86400000)
    )
      throw new HttpError(
        400,
        "Choose an ordered date range of at most 366 days",
      );
    const now = new Date();
    const start = query.from
        ? new Date(query.from)
        : new Date(now.getTime() - 29 * 86400000),
      end = query.to ? new Date(query.to) : now;
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      start > end ||
      end.getTime() - start.getTime() > 366 * 86400000
    )
      throw new HttpError(400, "Invalid date range");
    res.json(analytics(await workspace(db), query));
  });
  const values = z
    .object({
      values: z.record(
        z.string(),
        z.union([
          z.string().max(10000),
          z.number().finite(),
          z.boolean(),
          z.null(),
        ]),
      ),
    })
    .strict();
  r.post("/:module/records", permission("demo.manage"), async (req, res) => {
    const module = z.string().max(50).parse(req.params.module),
      input = values.parse(req.body),
      identity = actor(req);
    const row = await changeWorkspace(
      db,
      identity.id,
      "record_created",
      async (data, tx) => {
        const row = saveRecord(data, module, null, input.values, identity.name);
        if (module === "orders") await publishTestOrder(tx, row);
        return row;
      },
    );
    res.status(201).json(row);
  });
  r.patch(
    "/:module/records/:id",
    permission("demo.manage"),
    async (req, res) => {
      const module = z.string().max(50).parse(req.params.module),
        id = z.string().max(100).parse(req.params.id),
        input = values.parse(req.body),
        identity = actor(req);
      res.json(
        await changeWorkspace(db, identity.id, "record_updated", (data) =>
          saveRecord(data, module, id, input.values, identity.name),
        ),
      );
    },
  );
  r.post(
    "/:module/records/:id/action",
    permission("demo.manage"),
    async (req, res) => {
      const module = z.string().max(50).parse(req.params.module),
        id = z.string().max(100).parse(req.params.id),
        input = z
          .object({
            action: z.string().max(100),
            note: z.string().max(2000).optional(),
            targetId: z.string().max(100).optional(),
            proofCode: z.string().max(20).optional(),
            confirmed: z.boolean().optional(),
          })
          .strict()
          .parse(req.body),
        identity = actor(req);
      res.json(
        await changeWorkspace(db, identity.id, "action", (data) =>
          act(data, module, id, input, identity.name),
        ),
      );
    },
  );
  r.post("/pricing/calculate", async (req, res) => {
    const input = z
      .object({
        ruleId: z.string().max(100),
        distanceKm: z.number().min(0).max(1000),
        waitingMinutes: z.number().int().min(0).max(1440),
        night: z.boolean(),
      })
      .strict()
      .parse(req.body);
    const data = await workspace(db),
      rule = data.modules.pricing.find((r) => r.id === input.ruleId);
    if (!rule) throw new HttpError(404, "Pricing rule not found");
    res.json(
      calculatePrice(rule, input.distanceKm, input.waitingMinutes, input.night),
    );
  });
  r.post("/reset", permission("demo.manage"), async (req, res) => {
    const input = z
      .object({ confirmation: z.literal("RESET DEMO") })
      .strict()
      .parse(req.body);
    void input;
    await changeWorkspace(db, actor(req).id, "reset", (data) => {
      Object.assign(data, emptyWorkspace());
      return true;
    });
    res.json({ ok: true, simulation: true });
  });
  return r;
}
