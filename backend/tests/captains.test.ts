import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import type { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.js";
import { issueAccess, newToken } from "../src/security.js";

test("Captain admin routes enforce sessions, permissions, origin and trusted reviewer identity", async () => {
  const upstream = express();
  upstream.use(express.json());
  const key = newToken();
  const captainId = "c6ba7dcc-5ac6-4e57-966b-247ba9ee1429";
  upstream.get("/internal/captains", (req, res) => {
    assert.equal(req.headers.authorization, `Bearer ${key}`);
    res.json([{ id: captainId, approval: { status: "pending", version: 0 } }]);
  });
  upstream.post("/internal/captains/:id/review", (req, res) => {
    assert.equal(req.body.actorId, "admin-test");
    res.json({ id: req.params.id, approval: req.body });
  });
  const service = upstream.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => service.once("listening", resolve));
  const oldUrl = process.env.CAPTAIN_SERVICE_URL;
  const oldKey = process.env.CAPTAIN_ADMIN_KEY;
  process.env.CAPTAIN_SERVICE_URL = `http://127.0.0.1:${(service.address() as AddressInfo).port}`;
  process.env.CAPTAIN_ADMIN_KEY = key;
  let granted = ["captains.view"];
  const db = {
    session: {
      findUnique: async () => ({
        adminId: "admin-test",
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60000),
        admin: {
          id: "admin-test",
          active: true,
          superAdmin: false,
          roles: [{ role: { permissions: granted } }],
        },
      }),
    },
  } as unknown as PrismaClient;
  const secret = newToken();
  const server = createApp(db, {
    JWT_SECRET: secret,
    ADMIN_ORIGIN: "http://localhost:3000",
    NODE_ENV: "test",
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/captains`;
  const headers = {
    cookie: `pickus_access=${issueAccess("admin-test", "session-test", secret)}`,
    origin: "http://localhost:3000",
    "content-type": "application/json",
  };
  const body = JSON.stringify({
    status: "approved",
    reason: "Reviewed registration",
    version: 0,
  });
  try {
    assert.equal((await fetch(base)).status, 401);
    assert.equal((await fetch(base, { headers })).status, 200);
    assert.equal(
      (
        await fetch(`${base}/${captainId}/review`, {
          method: "POST",
          headers,
          body,
        })
      ).status,
      403,
    );
    granted = ["captains.view", "captains.approve"];
    assert.equal(
      (
        await fetch(`${base}/${captainId}/review`, {
          method: "POST",
          headers: { ...headers, origin: "https://untrusted.example" },
          body,
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(`${base}/${captainId}/review`, {
          method: "POST",
          headers,
          body,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${base}/${captainId}/review`, {
          method: "POST",
          headers,
          body: JSON.stringify({ ...JSON.parse(body), actorId: "forged" }),
        })
      ).status,
      400,
    );
    delete process.env.CAPTAIN_ADMIN_KEY;
    assert.equal((await fetch(base, { headers })).status, 503);
  } finally {
    if (oldUrl === undefined) delete process.env.CAPTAIN_SERVICE_URL;
    else process.env.CAPTAIN_SERVICE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.CAPTAIN_ADMIN_KEY;
    else process.env.CAPTAIN_ADMIN_KEY = oldKey;
    await Promise.all([
      new Promise<void>((resolve) => server.close(() => resolve())),
      new Promise<void>((resolve) => service.close(() => resolve())),
    ]);
  }
});
