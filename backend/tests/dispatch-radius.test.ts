import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatchInput, dispatchSettings, withinPickupRadius, withinStopRadius } from '../src/delivery/dispatch.js';
import { listForCaptain, move } from '../src/delivery/service.js';

const settings = { radiusEnabled: true, radiusMeters: 5000 };
const location = () => ({ latitude: 0, longitude: 0, locationAccuracy: 10, locationUpdatedAt: new Date() });
const pickupAt = (metres: number) => ({ latitude: metres / 6371000 * 180 / Math.PI, longitude: 0 });

test('5 km radius includes near/boundary and excludes far, stale, missing and inaccurate GPS', () => {
  for (const distance of [0, 1000, 4999, 5000]) assert.equal(withinPickupRadius(settings, location(), pickupAt(distance)), true, `${distance}m`);
  assert.equal(withinPickupRadius(settings, location(), pickupAt(5001)), false);
  assert.equal(withinPickupRadius(settings, null, pickupAt(1)), false);
  assert.equal(withinPickupRadius(settings, { ...location(), locationUpdatedAt: new Date(Date.now() - 121000) }, pickupAt(1)), false);
  assert.equal(withinPickupRadius(settings, { ...location(), locationAccuracy: 201 }, pickupAt(1)), false);
  assert.equal(withinPickupRadius(settings, location(), {}), false);
  assert.equal(withinPickupRadius({ ...settings, radiusEnabled: false }, null, {}), false);
  assert.equal(withinPickupRadius({ ...settings, radiusEnabled: false }, location(), pickupAt(50000)), true);
  assert.equal(withinPickupRadius({ ...settings, radiusMeters: 10000 }, location(), pickupAt(6000)), true);
});

test('pickup and delivery confirmation requires fresh GPS within 200 metres', () => {
  assert.equal(withinStopRadius(location(), pickupAt(199)), true);
  assert.equal(withinStopRadius(location(), pickupAt(201)), false);
  assert.equal(withinStopRadius(null, pickupAt(0)), false);
  assert.equal(withinStopRadius({ ...location(), locationUpdatedAt: new Date(Date.now() - 121000) }, pickupAt(0)), false);
  assert.equal(withinStopRadius({ ...location(), locationAccuracy: 201 }, pickupAt(0)), false);
  assert.equal(withinStopRadius(location(), {}), false);
});

test('settings default to enabled 5000 metres; rejects invalid radius and types', async () => {
  const db: any = { deliveryDispatchSettings: { findUnique: async () => null } };
  assert.deepEqual(await dispatchSettings(db, 'live'), { environment: 'live', ...settings });
  for (const radiusMeters of [0, -1, 100001, 1.5, '5000', NaN]) {
    assert.equal(dispatchInput.safeParse({ radiusEnabled: true, radiusMeters }).success, false);
  }
});

test('offers filter by persisted GPS while assigned work survives; acceptance rechecks radius', async () => {
  const captain: any = { id: 'c1', active: true, online: true, name: 'Captain', phone: '+919876543210', vehicle: { plate: 'TN01' }, kyc: { status: 'approved' }, ...location() };
  const identity = { ...captain, vehicleNumber: 'TN01', kycApproved: true };
  const rows: any[] = [
    { id: 'near', captainId: null, pickup: pickupAt(4000), status: 'requested', assignmentDeadline: new Date(Date.now() + 60000), events: [] },
    { id: 'far', captainId: null, pickup: pickupAt(6000), status: 'requested', assignmentDeadline: new Date(Date.now() + 60000), events: [] },
    { id: 'own', captainId: 'c1', pickup: pickupAt(10000), status: 'accepted', events: [] },
  ];
  const dispatch = { ...settings };
  const db: any = {
    captainAccount: { findUnique: async () => captain },
    deliveryDispatchSettings: { findUnique: async () => dispatch },
    deliveryOrder: { findUnique: async () => null, findMany: async () => rows, findFirst: async ({ where }: any) => rows.find(o => o.id === where.id) },
    $queryRaw: async () => [],
    $transaction: async (fn: any) => fn(db),
  };
  assert.deepEqual((await listForCaptain(db, 'live', identity)).map(o => o.id), ['near', 'own']);
  await assert.rejects(move(db, 'live', identity, 'far', { action: 'accepted' }), /within the pickup radius/);
  captain.locationUpdatedAt = new Date(0);
  assert.deepEqual((await listForCaptain(db, 'live', identity)).map(o => o.id), ['own']);
  await assert.rejects(move(db, 'live', identity, 'near', { action: 'accepted' }), /fresh/);
  dispatch.radiusEnabled = false;
  assert.deepEqual((await listForCaptain(db, 'live', identity)).map(o => o.id), ['own']);
  await assert.rejects(move(db, 'live', identity, 'far', { action: 'accepted' }), /fresh/);
  captain.locationUpdatedAt = new Date();
  assert.equal((await listForCaptain(db, 'live', identity)).length, 3);
});
