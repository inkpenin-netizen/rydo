import { ApiError, oneOf, required } from '../../lib/errors.js';

const transitions = {
  requested: ['accepted'],
  accepted: ['at_pickup'],
  at_pickup: ['picked_up'],
  picked_up: ['at_delivery'],
  at_delivery: ['delivered', 'failed'],
  failed: ['return_requested'],
};

export function listOrders(store, captain, status) {
  return store.data.orders.filter((order) =>
    (order.captainId === captain.id || (order.status === 'requested' && captain.online)) &&
    (!status || order.status === status));
}

export function orderFor(store, captain, id) {
  const order = store.data.orders.find((entry) => entry.id === id);
  if (!order || (order.captainId !== captain.id && !(order.status === 'requested' && captain.online))) throw new ApiError(404, 'Order not found');
  return order;
}

export function moveOrder(store, captain, id, action, body) {
  return store.update(() => {
    const order = orderFor(store, captain, id);
    const next = oneOf(action, ['accepted', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'failed', 'return_requested'], 'action');
    if (!(transitions[order.status] || []).includes(next)) throw new ApiError(409, `Cannot move ${order.status} to ${next}`);
    if (next === 'accepted' && !captain.online) throw new ApiError(409, 'Go online before accepting orders');
    if (next === 'picked_up' && body.sealIntact !== true) throw new ApiError(400, 'Confirm intact package seal');
    if (next === 'delivered' && !['otp', 'signature'].includes(body.proofType)) throw new ApiError(400, 'Delivery proof required');
    if (next === 'failed') order.failureReason = required(body.reason, 'reason');
    if (next === 'accepted') order.captainId = captain.id;
    order.status = next;
    order.events.push({ status: next, at: new Date().toISOString() });
    return order;
  });
}
