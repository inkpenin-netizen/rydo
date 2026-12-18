import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceRoute } from '../src/delivery/pricing.js';

test('live quote uses Google road distance when no OSRM service is configured', async () => {
  const oldKey = process.env.GOOGLE_MAPS_API_KEY;
  const oldOsrm = process.env.DELIVERY_OSRM_URL;
  const oldFetch = globalThis.fetch;
  try {
    process.env.GOOGLE_MAPS_API_KEY = 'test-key';
    delete process.env.DELIVERY_OSRM_URL;
    globalThis.fetch = async (_input, init) => {
      assert.equal(JSON.parse(String(init?.body)).travelMode, 'DRIVE');
      return new Response(JSON.stringify({ routes: [{ distanceMeters: 2250, duration: '420s',
        polyline: { encodedPolyline: 'abc' } }] }), { status: 200 });
    };
    const pricing: any = { enabled: true, taxIncluded: true, baseFeePaise: 5000,
      includedMeters: 2000, perKmPaise: 1000, minimumFeePaise: 5000,
      commissionPercent: 20, nightChargePaise: 0, incentivePaise: 0, version: 1 };
    const route = await priceRoute('live', { latitude: 11.341, longitude: 77.7172 },
      { latitude: 11.35, longitude: 77.73 }, pricing);
    assert.equal(route.distanceMeters, 2250);
    assert.equal(route.durationSeconds, 420);
    assert.equal(route.distanceSource, 'road_route');
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
    else process.env.GOOGLE_MAPS_API_KEY = oldKey;
    if (oldOsrm === undefined) delete process.env.DELIVERY_OSRM_URL;
    else process.env.DELIVERY_OSRM_URL = oldOsrm;
  }
});
