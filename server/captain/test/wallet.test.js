import assert from 'node:assert/strict';
import { test } from 'node:test';
import { walletSummary, walletTransactions } from '../src/modules/wallet/service.js';

test('wallet groups all posted earnings in IST and paginates only the requested captain and month', () => {
  const captain = { id: 'captain' };
  const orders = Array.from({ length: 21 }, (_, index) => ({
    id: `order-${index}`,
    captainId: captain.id,
    status: 'delivered',
    fee: 12.34,
    events: [{ status: 'delivered', at: '2026-11-30T18:30:00.000Z' }],
  }));
  orders.push(
    { ...orders[0], id: 'november', events: [{ status: 'delivered', at: '2026-11-30T18:29:59.999Z' }] },
    { ...orders[0], id: 'legacy', events: [] },
    { ...orders[0], id: 'someone-else', captainId: 'other' },
    { ...orders[0], id: 'not-delivered', status: 'at_delivery' },
  );
  const store = { data: { orders } };
  const original = structuredClone(store);
  const wallet = walletSummary(store, captain);
  assert.equal(wallet.balancePaise, 23 * 1234);
  assert.deepEqual(wallet.months, [
    { month: '2026-12', earnedPaise: 21 * 1234, count: 21 },
    { month: '2026-11', earnedPaise: 1234, count: 1 },
    { month: 'undated', earnedPaise: 1234, count: 1 },
  ]);
  const first = walletTransactions(store, captain, { month: '2026-12' });
  assert.equal(first.items.length, 20);
  const second = walletTransactions(store, captain, { month: '2026-12', after: first.nextCursor });
  assert.equal(second.items.length, 1);
  assert.equal(second.nextCursor, null);
  assert.equal(new Set([...first.items, ...second.items].map(({ id }) => id)).size, 21);
  assert.throws(() => walletTransactions(store, captain, { month: '2026-12', after: 'someone-else' }), /Invalid transaction cursor/);
  assert.throws(() => walletTransactions(store, captain, { month: '2026-13' }), /Invalid transaction history query/);
  assert.deepEqual(store, original);
});
