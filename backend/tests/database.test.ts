import { dynamoTestDatabase } from './dynamo-test-database.js';
import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.js";
import { newToken } from "../src/security.js";
import { processCampaign } from "../src/notifications/process.js";

test(
  `${process.env.TEST_DYNAMODB_ENDPOINT ? "DynamoDB" : "PostgreSQL"} admin sessions, RBAC, campaigns and concurrent refresh`,
  { skip: !process.env.TEST_DATABASE_URL && !process.env.TEST_DYNAMODB_ENDPOINT },
  async () => {
    const url = process.env.TEST_DATABASE_URL!;
    if (!process.env.TEST_DYNAMODB_ENDPOINT && !new URL(url).pathname.endsWith("_test"))
      throw new Error(
        "TEST_DATABASE_URL must name an isolated database ending in _test",
      );
    const db = process.env.TEST_DYNAMODB_ENDPOINT ? await dynamoTestDatabase() : new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    if (!process.env.TEST_DYNAMODB_ENDPOINT) await db.$executeRawUnsafe(
      'TRUNCATE TABLE "NotificationSubmission", "InAppNotification", "NotificationCampaign", "NotificationMedia", "DeviceToken", "MobileAccount", "AdminRole", "Role", "Session", "Admin", "AuditLog" CASCADE',
    );
    const email = `test-${newToken().slice(0, 12).toLowerCase()}@example.com`,
      password = "Secure-test-password-123!";
    const superAdmin = await db.admin.create({
      data: {
        email,
        name: "Integration Super Admin",
        passwordHash: await bcrypt.hash(password, 4),
        superAdmin: true,
      },
    });
    const server = createApp(db, {
      JWT_SECRET: newToken(),
      ADMIN_ORIGIN: "http://localhost:3000",
      NODE_ENV: "test",
    }).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
    const call = (
      path: string,
      method = "GET",
      body?: unknown,
      cookie?: string,
    ) =>
      fetch(`${base}${path}`, {
        method,
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    const cookies = (r: Response) =>
      r.headers
        .getSetCookie()
        .map((v) => v.split(";")[0])
        .join("; ");
    try {
      const login = await call("/auth/login", "POST", { email, password });
      assert.equal(login.status, 200);
      const cookie = cookies(login);
      assert.ok(cookie.includes("pickus_access="));
      assert.ok(
        login.headers
          .getSetCookie()
          .every(
            (v) => v.includes("HttpOnly") && v.includes("SameSite=Strict"),
          ),
      );
      const createRole = await call(
        "/roles",
        "POST",
        {
          name: `Viewer ${newToken().slice(0, 8)}`,
          permissions: ["dashboard.view"],
        },
        cookie,
      );
      assert.equal(createRole.status, 201);
      const role = await createRole.json();
      const createAdmin = await call(
        "/admins",
        "POST",
        {
          email: `viewer-${email}`,
          name: "Viewer",
          password,
          roleIds: [role.id],
        },
        cookie,
      );
      assert.equal(createAdmin.status, 201);
      const viewer = await createAdmin.json();
      assert.equal("passwordHash" in viewer, false);
      const viewerLogin = await call("/auth/login", "POST", {
        email: `viewer-${email}`,
        password,
      });
      const viewerCookie = cookies(viewerLogin);
      assert.equal(
        (await call("/admins", "GET", undefined, viewerCookie)).status,
        403,
      );
      assert.equal(
        (
          await call(
            "/roles",
            "POST",
            { name: "Escalation", permissions: ["admins.create"] },
            viewerCookie,
          )
        ).status,
        403,
      );
      assert.equal(
        (await call("/dashboard", "GET", undefined, viewerCookie)).status,
        200,
      );
      const count = await db.admin.count({
        where: { superAdmin: true, active: true },
      });
      if (count === 1)
        assert.equal(
          (
            await call(
              `/admins/${superAdmin.id}`,
              "PATCH",
              { active: false, roleIds: [], currentPassword: password },
              cookie,
            )
          ).status,
          409,
        );
      const campaignBody = {
        name: "Integration campaign",
        title: "Announcement",
        description: "General non-sensitive notice",
        category: "GENERAL",
        application: "CAPTAIN",
        audience: {},
        destination: "HOME",
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };
      const draft = await call(
        "/admin/notifications",
        "POST",
        campaignBody,
        cookie,
      );
      assert.equal(draft.status, 201);
      const campaign = await draft.json();
      assert.equal(campaign.status, "DRAFT");
      assert.equal(
        (
          await call(
            `/admin/notifications/${campaign.id}/submit`,
            "POST",
            {},
            cookie,
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await call(
            `/admin/notifications/${campaign.id}/approve`,
            "POST",
            {},
            cookie,
          )
        ).status,
        409,
      );
      assert.equal(
        (
          await call(
            `/admin/notifications/${campaign.id}`,
            "PATCH",
            campaignBody,
            cookie,
          )
        ).status,
        409,
      );
      assert.equal(
        (
          await call(
            `/admin/notifications/${campaign.id}/cancel`,
            "POST",
            {},
            cookie,
          )
        ).status,
        200,
      );
      const account = await db.mobileAccount.create({
        data: {
          firebaseUid: "test-opted-in",
          application: "CAPTAIN",
          promotionalOptIn: true,
          devices: {
            create: [
              { token: "test-valid-device-token", platform: "ANDROID" },
              { token: "test-invalid-device-token", platform: "ANDROID" },
            ],
          },
        },
      });
      await db.mobileAccount.create({
        data: {
          firebaseUid: "test-opted-out",
          application: "CAPTAIN",
          promotionalOptIn: false,
          devices: {
            create: {
              token: "test-opted-out-device-token",
              platform: "ANDROID",
            },
          },
        },
      });
      const scheduled = await db.notificationCampaign.create({
        data: {
          ...campaignBody,
          expiresAt: new Date(campaignBody.expiresAt),
          createdBy: superAdmin.id,
          approvedBy: viewer.id,
          status: "SCHEDULED",
          scheduledAt: new Date(),
        },
      });
      let submissions = 0;
      // An explicit test-only provider exercises durable submission bookkeeping.
      // It is never used by the running worker or represented as real FCM delivery.
      await processCampaign(
        db,
        async (message) => {
          submissions++;
          assert.ok("token" in message);
          if (
            "token" in message &&
            message.token === "test-invalid-device-token"
          )
            throw Object.assign(new Error("Invalid registration"), {
              code: "messaging/registration-token-not-registered",
            });
          return "test-provider-accepted";
        },
        { data: { campaignId: scheduled.id }, attemptsMade: 0 },
      );
      assert.equal(submissions, 2);
      assert.equal(
        (
          await db.notificationCampaign.findUniqueOrThrow({
            where: { id: scheduled.id },
          })
        ).status,
        "PARTIALLY_FAILED",
      );
      assert.equal(
        await db.inAppNotification.count({
          where: { campaignId: scheduled.id },
        }),
        1,
      );
      assert.equal(
        (
          await db.inAppNotification.findUniqueOrThrow({
            where: {
              campaignId_accountId: {
                campaignId: scheduled.id,
                accountId: account.id,
              },
            },
          })
        ).openedAt,
        null,
      );
      assert.equal(
        (
          await db.deviceToken.findUniqueOrThrow({
            where: { token: "test-invalid-device-token" },
          })
        ).active,
        false,
      );
      await processCampaign(
        db,
        async () => {
          throw new Error("Duplicate submission");
        },
        { data: { campaignId: scheduled.id }, attemptsMade: 1 },
      );
      const interrupted = await db.notificationCampaign.create({
        data: {
          ...campaignBody,
          expiresAt: new Date(campaignBody.expiresAt),
          createdBy: superAdmin.id,
          status: "PROCESSING",
          scheduledAt: new Date(),
        },
      });
      const device = await db.deviceToken.findUniqueOrThrow({
        where: { token: "test-valid-device-token" },
      });
      await db.notificationSubmission.create({
        data: {
          campaignId: interrupted.id,
          deviceId: device.id,
          status: "SENDING",
        },
      });
      await processCampaign(
        db,
        async () => {
          throw new Error("Ambiguous submission must not be retried");
        },
        { data: { campaignId: interrupted.id }, attemptsMade: 1 },
      );
      assert.equal(
        (
          await db.notificationSubmission.findUniqueOrThrow({
            where: {
              campaignId_deviceId: {
                campaignId: interrupted.id,
                deviceId: device.id,
              },
            },
          })
        ).status,
        "UNKNOWN",
      );
      await assert.rejects(
        db.auditLog.updateMany({
          where: { actorId: superAdmin.id },
          data: { action: "tampered" },
        }),
      );
      const refreshed = await Promise.all([
        call("/auth/refresh", "POST", {}, cookie),
        call("/auth/refresh", "POST", {}, cookie),
      ]);
      assert.deepEqual(refreshed.map((r) => r.status).sort(), [200, 401]);
      assert.equal(
        (await call("/auth/me", "GET", undefined, cookie)).status,
        401,
      );
      const winner = refreshed.find((r) => r.status === 200)!;
      assert.equal(
        (await call("/auth/me", "GET", undefined, cookies(winner))).status,
        200,
      );
      assert.ok(
        (await db.auditLog.count({ where: { actorId: superAdmin.id } })) >= 4,
      );
    } finally {
      // Keep append-only audit evidence and test records in this disposable DB.
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
      await db.$disconnect();
    }
  },
);
