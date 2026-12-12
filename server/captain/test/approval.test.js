import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Store } from "../src/lib/store.js";
import { createApp } from "../src/app.js";
import { sampleOrder } from './fixtures/sample-order.js';

test("new captain requires authenticated admin approval before availability and order acceptance", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "captain-review-"));
  const file = path.join(directory, "data.json");
  const store = new Store(file);
  assert.deepEqual(store.data.orders, []);
  store.update(data => data.orders.push(sampleOrder()));
  const key = "test-service-key-with-at-least-32-characters";
  const server = createApp(store, { adminKey: key }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (route, method = "GET", body, token) => {
    const response = await fetch(base + route, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  };
  try {
    const otp = await call("/api/v1/auth/otp/request", "POST", {
      phone: "9876500011",
    });
    const login = await call("/api/v1/auth/otp/verify", "POST", {
      phone: "9876500011",
      code: otp.data.devOtp,
    });
    const { token, captain } = login.data;
    assert.equal(captain.approval.status, "pending");
    assert.equal(
      (await call("/internal/captains", "GET", undefined, token)).status,
      401,
    );
    assert.equal(
      (
        await call(
          "/api/v1/captain/availability",
          "PATCH",
          { online: true },
          token,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await call(
          "/api/v1/orders/ORD-98214/actions/accepted",
          "POST",
          {},
          token,
        )
      ).status,
      403,
    );
    assert.equal(
      (await call("/internal/captains", "GET", undefined, key)).data[0].id,
      captain.id,
    );
    const route = `/internal/captains/${captain.id}/review`;
    const decision = {
      status: "approved",
      version: 0,
      actorId: "admin-1",
      reason: "Registration reviewed",
    };
    assert.equal((await call(route, "POST", decision, key)).status, 200);
    assert.equal((await call(route, "POST", decision, key)).status, 200);
    assert.equal(
      (await call(route, "POST", { ...decision, status: "rejected" }, key))
        .status,
      409,
    );
    assert.equal(new Store(file).data.captains[0].approval.status, "approved");
    assert.equal(store.data.approvalAudit.length, 1);
    assert.equal(
      (
        await call(
          "/api/v1/captain/availability",
          "PATCH",
          { online: true },
          token,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          "/api/v1/orders/ORD-98214/actions/accepted",
          "POST",
          {},
          token,
        )
      ).status,
      200,
    );
    const old = { id: "legacy", online: true, phone: "9876500012" };
    store.update((data) => data.captains.push(old));
    assert.equal(
      (await call("/internal/captains", "GET", undefined, key)).data[0].approval
        .status,
      "pending",
    );
    assert.equal(
      (
        await call(
          "/internal/captains/legacy/review",
          "POST",
          { ...decision, status: "rejected" },
          key,
        )
      ).status,
      200,
    );
    assert.equal(old.online, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
