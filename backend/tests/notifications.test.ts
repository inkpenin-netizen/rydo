import { test } from "node:test";
import assert from "node:assert/strict";
import {
  approvedUrl,
  audienceInput,
  audienceWhere,
  campaignInput,
  editable,
} from "../src/notifications/validation.js";
test("external destinations reject executable URLs, credentials and host confusion", () => {
  assert.equal(
    approvedUrl("https://pickus.example/help", ["pickus.example"]),
    true,
  );
  for (const url of [
    "javascript:alert(1)",
    "http://pickus.example",
    "https://pickus.example.evil.test",
    "https://pickus.example@evil.test",
    "https://user:pass@pickus.example",
    "https://pickus.example:8443",
  ])
    assert.equal(approvedUrl(url, ["pickus.example"]), false, url);
});
test("manual audiences always require active accounts and notification consent", () => {
  const where = audienceWhere(
    "CAPTAIN",
    audienceInput.parse({ city: "Chennai", availability: "ONLINE" }),
  );
  assert.equal(where.active, true);
  assert.equal(where.promotionalOptIn, true);
  assert.equal(where.application, "CAPTAIN");
  assert.equal(where.city, "Chennai");
  assert.equal(
    audienceInput.safeParse({ promotionalOptIn: false }).success,
    false,
  );
});
test("campaign validation blocks arbitrary destinations, excess text and state injection", () => {
  const value = {
    name: "Test campaign",
    title: "Hello",
    description: "An announcement",
    category: "GENERAL",
    application: "CAPTAIN",
    audience: {},
    destination: "HOME",
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
  };
  assert.equal(campaignInput.safeParse(value).success, true);
  for (const patch of [
    { destination: "RUN_SCRIPT" },
    { status: "SENT" },
    { title: "x".repeat(101) },
    { audience: { ids: ["not-an-id"] } },
  ])
    assert.equal(
      campaignInput.safeParse({ ...value, ...patch }).success,
      false,
    );
  assert.equal(editable("DRAFT"), true);
  for (const status of ["SENT", "PROCESSING", "SCHEDULED", "PENDING_APPROVAL"])
    assert.equal(editable(status), false);
});
