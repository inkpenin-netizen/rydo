import type { PrismaClient, DeliveryEvent } from '@prisma/client';
import { partnerConfig, photoLink, sign, type Environment } from './config.js';
export function webhookBody(event: DeliveryEvent) {
  const { internalStatus: _internal, photoId, ...payload } = event.payload as Record<string, any>;
  return JSON.stringify({ eventId: event.id, type: event.type, version: event.version, environment: event.environment,
    occurredAt: event.createdAt.toISOString(), data: { ...payload, ...(photoId ? { photoUrl: photoLink(photoId) } : {}) } });
}
export async function deliverEvent(db: PrismaClient, event: DeliveryEvent, transport: typeof fetch = fetch) {
  // A failed older event blocks later updates for this booking; other bookings continue.
  if (await db.deliveryEvent.count({ where: { orderId: event.orderId, version: { lt: event.version }, deliveredAt: null } })) return;
  try {
    const config = partnerConfig(event.environment as Environment), body = webhookBody(event), timestamp = String(Math.floor(Date.now() / 1000));
    const result = await transport(config.webhookUrl, { method: 'POST', body,
      headers: { 'Content-Type': 'application/json', 'X-Pickus-Event-Id': event.id, 'X-Pickus-Timestamp': timestamp, 'X-Pickus-Signature': `sha256=${sign(config.webhookSecret, `${timestamp}.${body}`)}` },
      redirect: 'error', signal: AbortSignal.timeout(10000) });
    await result.body?.cancel();
    if (result.status !== 200) throw new Error(`http_${result.status}`);
    await db.deliveryEvent.update({ where: { id: event.id }, data: { deliveredAt: new Date(), attempts: { increment: 1 }, lastError: null } });
  } catch (error) {
    const seconds = Math.min(3600, 5 * 2 ** Math.min(event.attempts, 10));
    await db.deliveryEvent.update({ where: { id: event.id }, data: { attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + seconds * 1000), lastError: error instanceof Error && /^http_\d+$/.test(error.message) ? error.message : 'configuration_or_transport_failure' } });
  }
}
