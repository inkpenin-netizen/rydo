import { Router, type Request, type RequestHandler } from "express";
import { z } from "zod";
import { HttpError } from "./errors.js";

export function captainRoutes(permission: (name: string) => RequestHandler) {
  const router = Router();
  async function request(path: string, body?: unknown) {
    const base = process.env.CAPTAIN_SERVICE_URL;
    const key = process.env.CAPTAIN_ADMIN_KEY;
    if (!base || !key || key.length < 32)
      throw new HttpError(503, "Captain approval service is not configured");
    const url = new URL(base);
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
      throw new HttpError(503, "Captain service requires HTTPS");
    }
    let response;
    try {
      response = await fetch(new URL(`/internal/captains${path}`, url), {
        method: body ? "POST" : "GET",
        headers: {
          authorization: `Bearer ${key}`,
          "content-type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      });
    } catch {
      throw new HttpError(503, "Captain service is unavailable. Try again.");
    }
    if ([400, 404, 409].includes(response.status)) {
      const result = await response.json();
      throw new HttpError(
        response.status,
        result.error ?? "Captain review failed",
      );
    }
    if (!response.ok)
      throw new HttpError(
        503,
        "Captain approval service could not complete the request",
      );
    return response.json();
  }
  router.get("/", permission("captains.view"), async (req, res) => {
    const status = z
      .enum(["pending", "approved", "rejected", "all"])
      .default("pending")
      .parse(req.query.status);
    res.json(await request(`?status=${status}`));
  });
  router.post(
    "/:id/review",
    permission("captains.approve"),
    async (req, res) => {
      const id = z.uuid().parse(req.params.id);
      const body = z
        .object({
          status: z.enum(["approved", "rejected"]),
          reason: z.string().trim().min(3).max(1000),
          version: z.number().int().min(0),
        })
        .strict()
        .parse(req.body);
      const actorId = (req as Request & { identity: { id: string } }).identity
        .id;
      res.json(await request(`/${id}/review`, { ...body, actorId }));
    },
  );
  return router;
}
