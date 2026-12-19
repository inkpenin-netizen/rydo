import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { straightDistance } from './pricing.js';
import { awsDeliverySettings, awsDeliverySettingsEnabled } from './settings-store.js';

export const dispatchInput = z.object({
  radiusEnabled: z.boolean(),
  radiusMeters: z.number().int().min(100).max(100000),
}).strict();
export const captainLocationInput = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100000),
  capturedAt: z.iso.datetime(),
}).strict();
export const maxLocationAgeMs = 120000;
export const maxLocationAccuracyMeters = 200;
type DB = PrismaClient | Prisma.TransactionClient;
export async function dispatchSettings(db: DB, environment: string) {
  if (awsDeliverySettingsEnabled())
    return await awsDeliverySettings().dispatch(environment)
      ?? { environment, radiusEnabled: true, radiusMeters: 5000 };
  return await db.deliveryDispatchSettings.findUnique({ where: { environment } })
    ?? { environment, radiusEnabled: true, radiusMeters: 5000 };
}
type Location = { latitude: number | null; longitude: number | null;
  locationAccuracy: number | null; locationUpdatedAt: Date | null };
export function withinPickupRadius(settings: { radiusEnabled: boolean; radiusMeters: number },
  captain: Location | null, pickup: unknown, now = Date.now()) {
  if (!captain || captain.latitude == null || captain.longitude == null ||
      captain.locationAccuracy == null || captain.locationAccuracy > maxLocationAccuracyMeters ||
      !captain.locationUpdatedAt || now - captain.locationUpdatedAt.getTime() > maxLocationAgeMs ||
      captain.locationUpdatedAt.getTime() > now + 10000) return false;
  if (!settings.radiusEnabled) return true;
  const point = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }).safeParse(pickup);
  return point.success && straightDistance({ latitude: captain.latitude, longitude: captain.longitude }, point.data) <= settings.radiusMeters;
}
export function withinStopRadius(captain: Location | null, stop: unknown, radiusMeters = 200, now = Date.now()) {
  if (!captain || captain.latitude == null || captain.longitude == null ||
      captain.locationAccuracy == null || captain.locationAccuracy > maxLocationAccuracyMeters ||
      !captain.locationUpdatedAt || now - captain.locationUpdatedAt.getTime() > maxLocationAgeMs ||
      captain.locationUpdatedAt.getTime() > now + 10000) return false;
  const point = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }).safeParse(stop);
  return point.success && straightDistance({ latitude: captain.latitude, longitude: captain.longitude }, point.data) <= radiusMeters;
}
export async function dispatchContext(db: DB, environment: string, captainId: string) {
  const settings = await dispatchSettings(db, environment);
  const captain = await db.captainAccount.findUnique({ where: { id: captainId } });
  return { settings, captain };
}
