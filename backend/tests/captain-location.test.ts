import { test } from "node:test";
import assert from "node:assert/strict";
import { reverseGeocode } from "../src/captain-location.js";

const point = { latitude: 13.0827, longitude: 80.2707 };
const fake = (body: unknown, status = 200) => (async () =>
  new Response(JSON.stringify(body), { status })) as typeof fetch;

test("reverse geocoding sends coordinates and returns an address without the key", async () => {
  const result = await reverseGeocode(point, "test-secret", (async (url) => {
    const request = new URL(String(url));
    assert.equal(request.origin, "https://maps.googleapis.com");
    assert.equal(request.searchParams.get("latlng"), "13.0827,80.2707");
    assert.equal(request.searchParams.get("key"), "test-secret");
    return new Response(JSON.stringify({ status: "OK", results: [{ formatted_address: "Chennai" }] }));
  }) as typeof fetch);
  assert.deepEqual(result, { ...point, address: "Chennai" });
});

test("rejects invalid coordinates before calling Google", async () => {
  let called = false;
  await assert.rejects(reverseGeocode({ ...point, latitude: 91 }, "test", (async () => {
    called = true; return new Response();
  }) as typeof fetch));
  assert.equal(called, false);
});

test("handles missing configuration, no address, denied keys, HTTP and network failures", async () => {
  await assert.rejects(reverseGeocode(point, ""), /not configured/);
  assert.deepEqual(await reverseGeocode(point, "test", fake({ status: "ZERO_RESULTS" })), { ...point, address: null });
  for (const fetcher of [
    fake({ status: "REQUEST_DENIED", error_message: "secret" }),
    fake({}, 500),
    fake({ status: "OK", results: [] }),
    (async () => { throw new Error("secret"); }) as typeof fetch,
  ]) {
    await assert.rejects(reverseGeocode(point, "secret", fetcher), (error: any) =>
      error.status === 503 && !error.message.includes("secret"));
  }
});
