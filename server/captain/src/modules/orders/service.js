import { ApiError, oneOf, required } from '../../lib/errors.js';

const transitions = {
  requested: ['accepted'],
  accepted: ['at_pickup'],
  at_pickup: ['picked_up'],
  picked_up: ['at_delivery'],
  at_delivery: ['delivered', 'failed'],
  failed: ['return_requested'],
};

const requestLifetimeMs = 30_000;
const isLiveRequest = (order) => order.status === 'requested' &&
  Date.now() < new Date(order.createdAt).getTime() + requestLifetimeMs;

export function orderResponse(order) {
  if (order.status !== 'requested') return order;
  // Only the drop-off locality is needed to evaluate an unassigned request.
  return { ...order, customer: { area: order.customer?.area } };
}

export function listOrders(store, captain, status) {
  return store.data.orders.filter((order) =>
    (order.captainId === captain.id || (isLiveRequest(order) && captain.online)) &&
    (order.status !== 'requested' || isLiveRequest(order)) &&
    (!status || order.status === status));
}

export function orderFor(store, captain, id) {
  const order = store.data.orders.find((entry) => entry.id === id);
  if (!order || (order.captainId !== captain.id && !(isLiveRequest(order) && captain.online))) throw new ApiError(404, 'Order not found');
  if (order.status === 'requested' && !isLiveRequest(order)) throw new ApiError(409, 'Order request expired');
  return order;
}

export function moveOrder(store, captain, id, action, body) {
  return store.update(() => {
    const next = oneOf(action, ['accepted', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'failed', 'return_requested'], 'action');
    const order = store.data.orders.find((entry) => entry.id === id);
    if (next === 'accepted' && order?.status === 'accepted') {
      throw new ApiError(409, order.captainId === captain.id
        ? 'Order already accepted by you'
        : 'Order already accepted by another captain');
    }
    if (next === 'accepted' && order?.status === 'requested' && !isLiveRequest(order)) {
      throw new ApiError(409, 'Order request expired');
    }
    const visibleOrder = orderFor(store, captain, id);
    if (!(transitions[visibleOrder.status] || []).includes(next)) throw new ApiError(409, `Cannot move ${visibleOrder.status} to ${next}`);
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
