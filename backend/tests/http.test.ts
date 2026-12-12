import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.js";
import { newToken } from "../src/security.js";
// These checks must reject requests before attempting any DB operation.
test("HTTP rejects cross-origin cookie mutations and unauthenticated admin access", async () => {
  const db = new Proxy(
    {},
    {
      get() {
        return new Proxy(
          {},
          {
            get() {
              return () => {
                throw new Error("Unexpected database access");
              };
            },
          },
        );
      },
    },
  ) as PrismaClient;
  const server = createApp(db, {
    JWT_SECRET: newToken(),
    ADMIN_ORIGIN: "http://localhost:3000",
    NODE_ENV: "test",
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const csrf = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: {
        Origin: "https://evil.example",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert.equal(csrf.status, 403);
    const captain = await fetch(`${base}/api/v1/auth/firebase`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    });
    assert.equal(captain.status, 400);
    const unauthenticated = await fetch(`${base}/api/admins`);
    assert.equal(unauthenticated.status, 401);
    const mobile = await fetch(`${base}/api/captains/notifications`);
    assert.equal(mobile.status, 401);
    const injection = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: "bad", password: "x" }),
    });
    assert.equal(injection.status, 400);
    assert.equal(csrf.headers.get("x-content-type-options"), "nosniff");
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
