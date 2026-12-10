import { ApiError } from '../../lib/errors.js';

const monthFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
});
const pageSize = 20;

function earnings(store, captain) {
  return store.data.orders.filter((order) =>
    order.captainId === captain.id && order.status === 'delivered');
}

function transaction(order) {
  const event = order.events?.findLast(({ status }) => status === 'delivered');
  const timestamp = Date.parse(event?.at);
  const postedAt = Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
  const parts = postedAt ? monthFormat.formatToParts(timestamp) : [];
  const year = parts.find(({ type }) => type === 'year')?.value;
  const month = parts.find(({ type }) => type === 'month')?.value;
  return {
    id: order.id,
    orderId: order.id,
    type: 'delivery_earnings',
    status: 'posted',
    amountPaise: Math.round(order.fee * 100),
    postedAt,
    month: postedAt ? `${year}-${month}` : 'undated',
  };
}

export function walletSummary(store, captain) {
  const orders = earnings(store, captain);
  const months = new Map();
  let totalEarnedPaise = 0;
  for (const order of orders) {
    const { month, amountPaise } = transaction(order);
    totalEarnedPaise += amountPaise;
    const summary = months.get(month) ?? { month, earnedPaise: 0, count: 0 };
    summary.earnedPaise += amountPaise;
    summary.count++;
    months.set(month, summary);
  }
  return {
    balance: orders.reduce((sum, order) => sum + order.fee, 0),
    currency: 'INR',
    payouts: [],
    balancePaise: totalEarnedPaise,
    totalEarnedPaise,
    payoutAvailable: false,
    withdrawablePaise: 0,
    months: [...months.values()].sort((a, b) => {
      if (a.month === 'undated') return 1;
      if (b.month === 'undated') return -1;
      return b.month.localeCompare(a.month);
    }),
  };
}

export function walletTransactions(store, captain, { month, after }) {
  if (typeof month !== 'string' || !/^(\d{4}-(0[1-9]|1[0-2])|undated)$/.test(month) ||
      (after !== undefined && (typeof after !== 'string' || !after || after.length > 200))) {
    throw new ApiError(400, 'Invalid transaction history query');
  }
  const transactions = earnings(store, captain)
    .map(transaction)
    .filter((entry) => entry.month === month)
    .sort((a, b) => (b.postedAt ?? '').localeCompare(a.postedAt ?? '') || b.id.localeCompare(a.id));
  const start = after === undefined ? 0 : transactions.findIndex(({ id }) => id === after) + 1;
  if (after !== undefined && start === 0) throw new ApiError(400, 'Invalid transaction cursor');
  const items = transactions.slice(start, start + pageSize);
  return {
    items,
    nextCursor: start + items.length < transactions.length ? items.at(-1).id : null,
  };
}

export function walletTransaction(store, captain, id) {
  const match = earnings(store, captain).find((order) => order.id === id);
  if (!match) throw new ApiError(404, 'Transaction not found');
  return transaction(match);
}
