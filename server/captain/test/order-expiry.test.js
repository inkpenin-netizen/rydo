import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listOrders, moveOrder } from '../src/modules/orders/service.js';

test('expired requests disappear and cannot be accepted', () => {
  const captain = { id: 'captain-1', online: true, approval: { status: 'approved' } };
  const order = {
    id: 'order-1', status: 'requested', captainId: null,
    createdAt: new Date(Date.now() - 31_000).toISOString(), events: [],
  };
  const store = { data: { orders: [order] }, update: (fn) => fn() };
  assert.deepEqual(listOrders(store, captain, 'requested'), []);
  assert.throws(() => moveOrder(store, captain, order.id, 'accepted', {}),
    /Order not found|expired/);
});
