import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { captainAuthRoutes } from "../src/captain-auth.js";
import { HttpError } from "../src/errors.js";

test("password registration needs no OTP and cannot replace existing accounts", async () => {
  let account: any;
  const db: any = {
    captainAccount: {
      create: async ({ data }: any) => {
        if (account) throw Object.assign(new Error("duplicate"), { code: "P2002" });
        account = { id: "password-captain", active: true, sessionVersion: 0, ...data };
        return account;
      },
      findFirst: async () => account,
    },
    mobileAccount: {
      create: async ({ data }: any) => data,
      upsert: async ({ create }: any) => ({ ...create, active: true }),
    },
  };
  db.$transaction = (work: any) => work(db);
  const app = express();
  app.use(express.json());
  app.use(captainAuthRoutes(db as PrismaClient, "password-registration-test-secret", async () => {
    assert.fail("Password registration must not request Firebase verification");
  }));
  app.use((error: any, _req: any, res: any, _next: any) =>
    res.status(error instanceof HttpError ? error.status : 400).json({ error: error.message }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const request = (path: string, body: any) => fetch(
    `http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
  );
  try {
    const details = { phone: "9876543210", username: "Captain.One", password: "strong-password", name: "Test Captain", email: "captain@example.com", city: "Chennai" };
    assert.equal((await request("/auth/register", { ...details, password: "short" })).status, 400);
    assert.equal(account, undefined);
    const registration = await request("/auth/register", details);
    assert.equal(registration.status, 201);
    assert.ok((await registration.json()).token);
    assert.equal(account.phone, "+919876543210");
    assert.equal(account.username, "captain.one");
    assert.ok(await bcrypt.compare(details.password, account.passwordHash));
    assert.match(account.firebaseUid, /^captain-password:/);
    const originalHash = account.passwordHash;
    assert.equal((await request("/auth/register", { ...details, password: "attacker-password" })).status, 409);
    assert.equal(account.passwordHash, originalHash);
    assert.equal((await request("/auth/login", { identifier: details.phone, password: details.password })).status, 200);
    assert.equal((await request("/auth/login", { identifier: details.username, password: "wrong-password" })).status, 401);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
