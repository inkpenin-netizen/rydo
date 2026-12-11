import { createHash, createHmac, randomBytes } from 'node:crypto';
import { ApiError } from './errors.js';
export const partnerOrdersEnabled = () => !!process.env.PARTNER_DELIVERY_BACKEND_URL;
export async function partnerDelivery(captain, operation, id, data) {
  const base = process.env.PARTNER_DELIVERY_BACKEND_URL;
  const key = process.env.DELIVERY_TEST_BRIDGE_SECRET;
  // Legacy captain auth remains a sandbox adapter. Never use its development OTP for live delivery.
  if (process.env.PARTNER_ORDER_ENV && process.env.PARTNER_ORDER_ENV !== 'test') throw new ApiError(503, 'The development Captain API can only handle sandbox partner orders');
  if (!base || !key || key.length < 32) throw new ApiError(503, 'Configure the partner backend and test bridge secret');
  const url = new URL(base);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) throw new ApiError(503, 'Partner backend must use HTTPS');
  const body = JSON.stringify({ environment: 'test', operation, captain: {
    id: captain.id, name: captain.name || 'Captain', phone: captain.phone,
    vehicleNumber: captain.vehicle?.plate || '', online: captain.online === true, kycApproved: captain.kyc?.status === 'approved',
  }, ...(id ? { id } : {}), ...(data ? { data } : {}) });
  const timestamp = String(Math.floor(Date.now() / 1000)), nonce = randomBytes(16).toString('hex');
  const digest = createHash('sha256').update(body).digest('hex');
  const signature = createHmac('sha256', key).update(`${timestamp}.${nonce}.${digest}`).digest('hex');
  let response;
  try {
    response = await fetch(`${base.replace(/\/+$/, '')}/api/internal/delivery`, { method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { 'content-type': 'application/json', 'X-Delivery-Timestamp': timestamp, 'X-Delivery-Nonce': nonce, 'X-Delivery-Signature': signature } });
  } catch { throw new ApiError(503, 'Partner order service is unavailable. Please retry.'); }
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, value.error || 'Partner order request failed');
  return value;
}
