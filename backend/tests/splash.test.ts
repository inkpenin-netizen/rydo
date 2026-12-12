import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.js";
import { issueAccess, newToken } from "../src/security.js";
import { isMp4 } from "../src/app-content/mp4.js";

const box = (type: string, body = Buffer.alloc(8)) => {
  const data = Buffer.alloc(8 + body.length);
  data.writeUInt32BE(data.length);
  data.write(type, 4);
  body.copy(data, 8);
  return data;
};
test("MP4 upload checks reject disguised and truncated files", () => {
  const mp4 = Buffer.concat(["ftyp", "moov", "mdat"].map((type) => box(type)));
  assert.equal(isMp4(mp4), true);
  assert.equal(isMp4(Buffer.from("<script>bad</script>")), false);
  assert.equal(isMp4(mp4.subarray(0, mp4.length - 1)), false);
  assert.equal(isMp4(box("ftyp")), false);
  assert.equal(isMp4(Buffer.concat([mp4, Buffer.from([0])])), false);
});

test("splash publish is protected; public clients see only published video; reset restores fallback", async () => {
  const secret = newToken();
  const video = {
    id: "5c72a0cd-351b-4d08-8b8e-d6d022ce1630",
    url: "https://cdn.example/splash.mp4",
    bytes: 256,
  };
  let current: typeof video | null = null;
  const actions: string[] = [];
  const db: any = {
    session: {
      findUnique: async ({ where }: any) => ({
        id: where.id,
        adminId: "admin",
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60000),
        admin: {
          id: "admin",
          active: true,
          superAdmin: where.id === "super",
          roles: [],
        },
      }),
    },
    appSplash: {
      findUnique: async () => (current ? { video: current } : null),
      upsert: async ({ update }: any) => {
        current = update.videoId ? video : null;
        return { video: current };
      },
    },
    splashVideo: {
      findUnique: async ({ where }: any) =>
        where.id === video.id ? video : null,
      findMany: async () => [video],
    },
    auditLog: {
      create: async ({ data }: any) => {
        actions.push(data.action);
        return data;
      },
    },
    $transaction: async (run: any) => run(db),
  };
  const server = createApp(db as PrismaClient, {
    JWT_SECRET: secret,
    ADMIN_ORIGIN: "http://localhost:3000",
    NODE_ENV: "test",
  }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const call = (path: string, method = "GET", body?: unknown, role?: string) =>
    fetch(base + path, {
      method,
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
        ...(role
          ? { Cookie: `pickus_access=${issueAccess("admin", role, secret)}` }
          : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  try {
    assert.deepEqual(await (await call("/public/captain/splash")).json(), {
      videoUrl: null,
    });
    assert.equal((await call("/admin/splash")).status, 401);
    assert.equal(
      (await call("/admin/splash", "PUT", { videoId: video.id }, "viewer"))
        .status,
      403,
    );
    assert.equal(
      (await call("/admin/splash/upload", "POST", {}, "viewer")).status,
      403,
    );
    assert.equal(
      (await call("/admin/splash/upload", "POST", {}, "super")).status,
      400,
    );
    assert.equal(
      (await call("/admin/splash", "PUT", { videoId: "bad" }, "super")).status,
      400,
    );
    assert.equal(
      (
        await call(
          "/admin/splash",
          "PUT",
          { videoId: "d7a81b58-2154-4d35-b164-0d8da9c62759" },
          "super",
        )
      ).status,
      404,
    );
    assert.equal(
      (await call("/admin/splash", "PUT", { videoId: video.id }, "super"))
        .status,
      200,
    );
    assert.deepEqual(await (await call("/public/captain/splash")).json(), {
      videoUrl: video.url,
    });
    assert.equal(
      (await call("/admin/splash", "PUT", { videoId: null }, "super")).status,
      200,
    );
    assert.deepEqual(await (await call("/public/captain/splash")).json(), {
      videoUrl: null,
    });
    assert.deepEqual(actions, ["splash.published", "splash.reset"]);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
