import { test } from "node:test";
import assert from "node:assert/strict";
import { nextDailyRun } from "../src/notifications/recurrence.js";
test("daily schedule preserves IST time and skips missed days", () => {
  const first = new Date("2026-12-10T09:00:00+05:30");
  assert.equal(nextDailyRun(first, first).toISOString(), "2026-12-11T03:30:00.000Z");
  assert.equal(nextDailyRun(first, new Date("2026-12-14T10:00:00+05:30")).toISOString(), "2026-12-15T03:30:00.000Z");
});
