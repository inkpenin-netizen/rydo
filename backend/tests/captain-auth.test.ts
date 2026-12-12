import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import type { CaptainAccount, PrismaClient } from "@prisma/client";
import type { DecodedIdToken } from "firebase-admin/auth";
import jwt from "jsonwebtoken";
import { captainAuthRoutes } from "../src/captain-auth.js";
import { captainRoutes } from "../src/captain-routes.js";
import { HttpError } from "../src/errors.js";

test("Firebase captain registration verifies identity, persists profile and isolates sessions", async () => {
  let account: CaptainAccount | null = null;
  let writes = 0;
  const db = {
    captainAccount: {
      findUnique: async ({ where }: any) =>
        account &&
        (where.id === account.id || where.firebaseUid === account.firebaseUid)
          ? account
          : null,
      findFirst: async ({ where }: any) =>
        account &&
        where.OR.some(
          (value: any) =>
            value.username === account!.username ||
            value.phone === account!.phone,
        )
          ? account
          : null,
      upsert: async ({ create }: any) => {
        writes++;
        return (account ??= {
          id: "captain-1",
          username: null,
          passwordHash: null,
          name: "",
          email: "",
          city: "",
          active: true,
          online: false,
          kyc: {},
          vehicle: {},
          settings: {},
          photoData: null,
          sessionVersion: 0,
          createdAt: new Date(),
          ...create,
        });
      },
      update: async ({ data }: any) => {
        writes++;
        Object.assign(account!, data);
        return account;
      },
      updateMany: async ({ data }: any) => {
        if (account!.passwordHash) return { count: 0 };
        writes++;
        Object.assign(account!, data);
        return { count: 1 };
      },
    },
    mobileAccount: {
      upsert: async ({ create }: any) => ({ ...create, active: true }),
      updateMany: async () => ({ count: 0 }),
    },
  } as unknown as PrismaClient;
  (db as any).$transaction = (work: any) => work(db);
  const secret = "captain-tests-".repeat(4);
  const app = express();
  app.use(express.json());
  app.use(
    "/api/v1",
    captainAuthRoutes(db, secret, async (token) => {
      if (token === "invalid") throw new Error("invalid signature");
      return {
        uid: "firebase-captain",
        phone_number: "+918122084966",
        auth_time:
          Math.floor(Date.now() / 1000) - (token === "stale" ? 1200 : 0),
        firebase: {
          sign_in_provider:
            token === "password-provider" ? "password" : "phone",
        },
      } as DecodedIdToken;
    }),
    captainRoutes(db, secret),
  );
  app.use((error: any, _req: any, res: any, _next: any) =>
    res
      .status(error instanceof HttpError ? error.status : 400)
      .json({ error: error.message }),
  );
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const request = (
    path: string,
    body?: unknown,
    token?: string,
    method = "POST",
  ) =>
    fetch(`${base}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  try {
    for (const idToken of ["invalid", "stale", "password-provider"]) {
      assert.equal((await request("/auth/firebase", { idToken })).status, 401);
    }
    assert.equal(writes, 0);
    assert.equal(
      (
        await request("/auth/firebase", {
          idToken: "valid",
          existingOnly: true,
        })
      ).status,
      404,
    );
    assert.equal(writes, 0);
    const registered = await request("/auth/firebase", { idToken: "valid" });
    assert.equal(registered.status, 200);
    const { token, captain } = await registered.json();
    assert.equal(captain.phone, "+918122084966");
    assert.equal(captain.firebaseUid, undefined);
    const profile = await request(
      "/captain/me",
      { name: "Test Rider", email: "rider@example.com", city: "Chennai" },
      token,
      "PATCH",
    );
    assert.equal(profile.status, 200);
    assert.equal((await profile.json()).name, "Test Rider");
    const adminToken = jwt.sign({}, secret, {
      subject: "captain-1",
      audience: "admin",
    });
    assert.equal(
      (await request("/captain/me", undefined, adminToken, "GET")).status,
      401,
    );
    assert.equal(
      (await request("/captain/me", undefined, undefined, "GET")).status,
      401,
    );
    assert.equal(
      (
        await request(
          "/auth/credentials",
          { username: "test.rider", password: "test-password-123" },
          token,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await request(
          "/auth/credentials",
          { username: "hijack", password: "new-password" },
          token,
        )
      ).status,
      409,
    );
    assert.equal(
      (
        await request("/auth/login", {
          identifier: "test.rider",
          password: "wrong",
        })
      ).status,
      401,
    );
    const login = await request("/auth/login", {
      identifier: "8122084966",
      password: "test-password-123",
    });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).captain.passwordHash, undefined);
    assert.equal(
      (await request("/auth/firebase", { idToken: "valid" })).status,
      409,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
