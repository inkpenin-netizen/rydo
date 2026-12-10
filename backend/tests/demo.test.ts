import { test } from "node:test";
import assert from "node:assert/strict";
import { seedWorkspace } from "../src/demo/seed.js";
import { act, calculatePrice, saveRecord } from "../src/demo/service.js";
import { analytics } from "../src/demo/analytics.js";
import { createApp } from "../src/app.js";
import type { PrismaClient } from "@prisma/client";
const fixture = () => seedWorkspace(new Date("2026-12-09T10:00:00Z"));
test("demo seed is populated, correlated and separate from live identities", () => {
  const data = fixture();
  assert.equal(data.modules.orders.length, 480);
  assert.equal(data.modules.captains.length, 36);
  assert.equal(data.modules.shops.length, 12);
  for (const rows of Object.values(data.modules)) assert.ok(rows.length);
  const active = new Set<string>();
  for (const order of data.modules.orders) {
    assert.ok(Number.isSafeInteger(order.fields.amount));
    if (order.fields.shopId)
      assert.ok(data.modules.shops.some((s) => s.id === order.fields.shopId));
    if (
      order.fields.captainId &&
      !["DELIVERED", "CANCELLED", "RETURNED"].includes(order.status)
    ) {
      assert.ok(
        !active.has(String(order.fields.captainId)),
        `Duplicate assignment: ${order.fields.captainId}`,
      );
      active.add(String(order.fields.captainId));
    }
  }
  assert.ok(
    data.modules.captains.every((c) =>
      String(c.fields.email).endsWith("@example.test"),
    ),
  );
});
test("dispatch enforces eligibility, verifies custody and credits earnings once", () => {
  const data = fixture(),
    order = data.modules.orders.find((o) => o.status === "NEW")!,
    shop = data.modules.shops.find(
      (s) => s.city === order.city && s.status === "ACTIVE",
    )!,
    captain = data.modules.captains.find(
      (c) => c.city === order.city && c.status === "ONLINE",
    )!;
  const action = (name: string, extra: Record<string, unknown> = {}) =>
    act(data, "orders", order.id, { action: name, ...extra }, "Test admin");
  assert.throws(() => action("Advance order"));
  action("Assign shop", { targetId: shop.id });
  action("Advance order");
  action("Advance order");
  action("Advance order");
  assert.equal(order.status, "READY_FOR_PICKUP");
  const other = data.modules.captains.find(
    (c) => c.city !== order.city && c.status === "ONLINE",
  )!;
  assert.throws(() => action("Assign captain", { targetId: other.id }));
  action("Assign captain", { targetId: captain.id });
  assert.equal(captain.status, "BUSY");
  assert.throws(() =>
    act(
      data,
      "captains",
      captain.id,
      { action: "Suspend", note: "Test" },
      "Test admin",
    ),
  );
  action("Advance order");
  action("Advance order");
  action("Advance order");
  assert.equal(order.status, "ARRIVED_AT_PICKUP");
  assert.throws(() =>
    action("Advance order", { proofCode: "wrong", confirmed: true }),
  );
  assert.throws(() => action("Advance order", { proofCode: "123456" }));
  action("Advance order", { proofCode: "123456", confirmed: true });
  action("Advance order");
  assert.equal(order.status, "PICKED_UP");
  assert.throws(() =>
    action("Cancel order", { note: "Cannot cancel a package in custody" }),
  );
  action("Advance order");
  action("Advance order");
  assert.equal(order.status, "ARRIVED_AT_DROP");
  action("Advance order", { proofCode: "123456" });
  const before = Number(captain.fields.earnings);
  action("Advance order");
  assert.equal(order.status, "DELIVERED");
  assert.equal(captain.status, "ONLINE");
  assert.equal(
    Number(captain.fields.earnings) - before,
    Math.round(Number(order.fields.amount) * 0.8),
  );
  assert.throws(() => action("Advance order"));
  assert.equal(
    data.modules.earnings.filter((e) => e.fields.orderId === order.id).length,
    1,
  );
});
test("KYC approval is explicit and missing documents cannot be approved", () => {
  const data = fixture(),
    kyc = data.modules.kyc.find((r) => r.status === "PENDING")!,
    captain = data.modules.captains.find((c) => c.id === kyc.fields.captainId)!;
  assert.throws(() =>
    act(data, "captains", captain.id, { action: "Go online" }, "Reviewer"),
  );
  act(data, "kyc", kyc.id, { action: "Start review" }, "Reviewer");
  act(data, "kyc", kyc.id, { action: "Approve KYC" }, "Reviewer");
  assert.equal(captain.fields.kycStatus, "APPROVED");
  assert.equal(captain.status, "OFFLINE");
  act(data, "captains", captain.id, { action: "Go online" }, "Reviewer");
  assert.equal(captain.status, "ONLINE");
  const newCaptain = saveRecord(
    data,
    "captains",
    null,
    {
      name: "New Demo Captain",
      email: "new@example.test",
      phone: "Demo only",
      city: "Chennai",
      vehicle: "Scooter",
      vehicleNumber: "DEMO-NEW",
      zone: "Central",
      notes: "",
    },
    "Reviewer",
  );
  const missing = data.modules.kyc.find(
    (k) => k.fields.captainId === newCaptain.id,
  )!;
  assert.throws(() =>
    act(data, "kyc", missing.id, { action: "Approve KYC" }, "Reviewer"),
  );
});
test("return and simulated finance workflows reject out-of-sequence actions", () => {
  const data = fixture(),
    order = data.modules.orders.find((o) => o.status === "DELIVERY_FAILED")!;
  assert.throws(() =>
    act(data, "orders", order.id, { action: "Authorize return" }, "Ops"),
  );
  act(
    data,
    "orders",
    order.id,
    { action: "Authorize return", note: "Return to originating demo shop" },
    "Ops",
  );
  assert.throws(() =>
    act(
      data,
      "orders",
      order.id,
      { action: "Complete return", note: "Handover", proofCode: "bad" },
      "Ops",
    ),
  );
  act(
    data,
    "orders",
    order.id,
    {
      action: "Complete return",
      note: "Handover confirmed",
      proofCode: "123456",
    },
    "Ops",
  );
  assert.equal(order.status, "RETURNED");
  const settlement = data.modules.settlements.find(
    (s) => s.status === "PENDING",
  )!;
  assert.throws(() =>
    act(
      data,
      "settlements",
      settlement.id,
      { action: "Simulate confirmation", note: "DEMO-REF" },
      "Finance",
    ),
  );
  for (const action of [
    "Approve settlement",
    "Simulate processing",
    "Simulate confirmation",
  ])
    act(
      data,
      "settlements",
      settlement.id,
      { action, note: "DEMO-REF" },
      "Finance",
    );
  assert.equal(settlement.status, "COMPLETED");
  assert.throws(() =>
    act(
      data,
      "settlements",
      settlement.id,
      { action: "Simulate confirmation", note: "duplicate" },
      "Finance",
    ),
  );
});
test("analytics filters and integer pricing reconcile with underlying records", () => {
  const data = fixture(),
    all = analytics(data, {}, new Date("2026-12-09T10:00:00Z")),
    city = analytics(
      data,
      { city: "Chennai" },
      new Date("2026-12-09T10:00:00Z"),
    );
  assert.ok(all.kpis.totalOrders > 0);
  assert.ok(city.kpis.totalOrders < all.kpis.totalOrders);
  assert.equal(
    all.trend.reduce((n, t) => n + t.orders, 0),
    all.kpis.totalOrders,
  );
  assert.equal(
    all.trend.reduce((n, t) => n + t.revenue, 0),
    all.kpis.revenue,
  );
  assert.equal(
    all.cityCounts.reduce((n, c) => n + c.orders, 0),
    all.kpis.totalOrders,
  );
  const rule = data.modules.pricing[0];
  assert.equal(calculatePrice(rule, 5, 0, false).total, 6000);
  assert.equal(calculatePrice(rule, 1, 0, false).total, 3000);
  assert.equal(calculatePrice(rule, 5, 2, true).total, 7900);
  const snapshot = data.modules.orders[0].fields.feeSnapshot;
  rule.fields.baseFee = 9000;
  assert.equal(data.modules.orders[0].fields.feeSnapshot, snapshot);
});
test("publication keeps saved versions and demo cannot be enabled in production", () => {
  const data = fixture(),
    config = data.modules["app-config"][0];
  const values = Object.fromEntries(
    [
      "supportEmail",
      "supportPhone",
      "minimumVersion",
      "latestVersion",
      "maintenance",
      "mandatoryUpdate",
      "acceptanceTimeout",
      "maxOrders",
      "notes",
    ].map((k) => [k, config.fields[k]]),
  );
  saveRecord(
    data,
    "app-config",
    config.id,
    { name: "New demo app", ...values },
    "Editor",
  );
  assert.equal(config.status, "DRAFT");
  assert.equal(config.versions?.length, 1);
  assert.throws(() =>
    act(data, "app-config", config.id, { action: "Publish" }, "Editor"),
  );
  act(
    data,
    "app-config",
    config.id,
    { action: "Publish", note: "Demo reviewed" },
    "Editor",
  );
  assert.equal(config.status, "PUBLISHED");
  assert.throws(() =>
    createApp({} as PrismaClient, {
      NODE_ENV: "production",
      DEMO_MODE: "true",
      JWT_SECRET: "x".repeat(40),
      ADMIN_ORIGIN: "https://admin.example.test",
    }),
  );
  assert.throws(() =>
    saveRecord(
      data,
      "settings",
      data.modules.settings[0].id,
      { name: "Bad", value: "x", group: "Business", status: "SENT" },
      "Editor",
    ),
  );
});
