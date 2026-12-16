import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { deliveryAdminRoutes } from '../src/delivery/routes.js';
import { captainOrder, listForCaptain } from '../src/delivery/service.js';

test('admin booking is offered in the mobile environment and retries do not duplicate it', async () => {
  const quotes: any[] = [], orders: any[] = [];
  const db: any = {
    deliveryPricing: { findUnique: async () => ({ enabled: true, taxIncluded: true,
      baseFeePaise: 5000, includedMeters: 2000, perKmPaise: 1000, minimumFeePaise: 5000,
      commissionPercent: 20, nightChargePaise: 0, incentivePaise: 1500, version: 1 }) },
    deliveryQuote: {
      create: async ({ data }: any) => { const q = { ...data, id: randomUUID() }; quotes.push(q); return q; },
      findFirst: async ({ where }: any) => quotes.find(q => q.id === where.id && q.environment === where.environment),
    },
    deliveryOrder: {
      findUnique: async ({ where }: any) => where.environment_externalOrderId
        ? orders.find(o => o.environment === where.environment_externalOrderId.environment && o.externalOrderId === where.environment_externalOrderId.externalOrderId)
        : null,
      create: async ({ data }: any) => { const o = { ...data, id: randomUUID(), status: 'requested', captainId: null,
        quote: quotes.find(q => q.id === data.quoteId), photos: [], events: [] }; orders.push(o); return o; },
      findMany: async ({ where }: any) => orders.filter(o => o.environment === where.environment && where.OR.some((clause: any) =>
        clause.captainId ? o.captainId === clause.captainId : o.status === clause.status && o.assignmentDeadline > clause.assignmentDeadline.gt)),
    },
    deliveryDispatchSettings: { findUnique: async () => ({ environment: 'test', radiusEnabled: true, radiusMeters: 5000 }) },
    captainAccount: { findUnique: async () => ({ latitude: 11.341, longitude: 77.7172,
      locationAccuracy: 10, locationUpdatedAt: new Date() }) },
    $queryRaw: async () => [],
  };
  db.$transaction = (callback: any) => callback(db);
  const previous = { base: process.env.DELIVERY_PUBLIC_URL, routing: process.env.DELIVERY_OSRM_URL };
  process.env.DELIVERY_PUBLIC_URL = 'https://api.example';
  process.env.DELIVERY_OSRM_URL = 'https://routing.example.invalid';
  let allowed = false;
  const app = express(); app.use(express.json());
  app.use('/admin/delivery', deliveryAdminRoutes(db, () => (_req, res, next) => {
    if (!allowed) { res.status(403).json({ error: 'Forbidden' }); return; } next();
  }, 'test'));
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(error.status ?? 400).json({ error: error.message });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (path: string, body: unknown) => fetch(`${base}/admin/delivery/${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const pickup = { latitude: 11.341, longitude: 77.7172, plusCode: '7J3V8PR8+CV',
    name: 'Sample pickup', phone: '9999999999', address: 'Sample pickup street', area: 'Erode' };
  const dropoff = { ...pickup, latitude: 11.35, name: 'Sample customer', address: 'Sample delivery street' };
  const point = ({ latitude, longitude, plusCode }: typeof pickup) => ({ latitude, longitude, plusCode });
  try {
    assert.equal((await post('orders', {})).status, 403);
    allowed = true;
    assert.equal((await post('orders', {})).status, 400);
    const quoteResponse = await post('quote', { pickup: point(pickup), dropoff: point(dropoff) });
    assert.equal(quoteResponse.status, 201);
    const quote = await quoteResponse.json() as any;
    assert.equal(quotes[0].distanceSource, 'sandbox_estimate');
    assert.equal(quotes[0].incentivePaise, 1500);
    assert.equal(quotes[0].captainFeePaise, quotes[0].farePaise - Math.round(quotes[0].farePaise * 0.2) + 1500);
    const body = { quoteId: quote.quoteId, externalOrderId: 'mobile-check-001', pickup, dropoff, paymentMode: 'PREPAID' };
    assert.equal((await post('orders', { ...body, pickup: { ...pickup, latitude: 12 } })).status, 409);
    assert.equal((await post('orders', body)).status, 201);
    assert.equal((await post('orders', body)).status, 200);
    assert.equal(orders.length, 1);
    const rider = { id: 'rider-1', name: 'Rider', phone: '9999999999', vehicleNumber: 'TN01AB1234', online: true, kycApproved: true };
    const offers = await listForCaptain(db, 'test', rider);
    assert.equal(offers.length, 1);
    assert.equal(captainOrder(offers[0]).externalOrderId, 'mobile-check-001');
    assert.equal((await listForCaptain(db, 'live', rider)).length, 0);
    assert.equal((await listForCaptain(db, 'test', { ...rider, online: false })).length, 0);
  } finally {
    if (previous.base === undefined) delete process.env.DELIVERY_PUBLIC_URL; else process.env.DELIVERY_PUBLIC_URL = previous.base;
    if (previous.routing === undefined) delete process.env.DELIVERY_OSRM_URL; else process.env.DELIVERY_OSRM_URL = previous.routing;
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
