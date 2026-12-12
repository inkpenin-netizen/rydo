import { timingSafeEqual } from "node:crypto";
import { ApiError } from "../../lib/errors.js";

export const approvalStatus = (captain) =>
  captain.approval?.status ?? "pending";

export function requireApproved(captain) {
  if (approvalStatus(captain) !== "approved") {
    throw new ApiError(
      403,
      "Admin approval is required before going online or accepting orders.",
    );
  }
}

export function approvalRoutes(app, store, key) {
  app.use("/internal/captains", (req, res, next) => {
    const supplied = Buffer.from(req.headers.authorization ?? "");
    const expected = Buffer.from(`Bearer ${key ?? ""}`);
    if (
      !key ||
      key.length < 32 ||
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    ) {
      return res.status(401).json({ error: "Unauthorized service request" });
    }
    next();
  });
  const summary = (captain) => ({
    id: captain.id,
    name: captain.name,
    phone: captain.phone,
    city: captain.city,
    createdAt: captain.createdAt,
    vehicle: captain.vehicle,
    approval: { status: "pending", version: 0, ...captain.approval },
  });
  app.get("/internal/captains", (req, res) => {
    const status = req.query.status ?? "pending";
    if (!["pending", "approved", "rejected", "all"].includes(status))
      return res.status(400).json({ error: "Invalid status" });
    res.json(
      store.data.captains
        .filter((c) => status === "all" || approvalStatus(c) === status)
        .map(summary),
    );
  });
  app.post("/internal/captains/:id/review", (req, res, next) => {
    try {
      const { status, reason, version, actorId } = req.body;
      if (
        !["approved", "rejected"].includes(status) ||
        !Number.isInteger(version) ||
        version < 0 ||
        typeof actorId !== "string" ||
        !actorId ||
        actorId.length > 100 ||
        typeof reason !== "string" ||
        reason.trim().length < 3 ||
        reason.length > 1000
      ) {
        throw new ApiError(
          400,
          "Provide a decision, review reason, actor and current version",
        );
      }
      const captain = store.data.captains.find((c) => c.id === req.params.id);
      if (!captain) throw new ApiError(404, "Captain not found");
      const current = captain.approval ?? { status: "pending", version: 0 };
      if (current.version !== version) {
        if (
          current.version === version + 1 &&
          current.status === status &&
          current.actorId === actorId &&
          current.reason === reason.trim()
        ) {
          return res.json(summary(captain));
        }
        throw new ApiError(
          409,
          "Captain review changed. Refresh before reviewing again.",
        );
      }
      if (current.status !== "pending")
        throw new ApiError(409, "Captain has already been reviewed");
      store.update(() => {
        captain.approval = {
          status,
          reason: reason.trim(),
          actorId,
          version: version + 1,
          reviewedAt: new Date().toISOString(),
        };
        if (status !== "approved") captain.online = false;
        store.data.approvalAudit ??= [];
        store.data.approvalAudit.push({
          captainId: captain.id,
          ...captain.approval,
        });
      });
      res.json(summary(captain));
    } catch (error) {
      next(error);
    }
  });
}
