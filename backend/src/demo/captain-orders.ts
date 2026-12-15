import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { DemoRecord } from "./types.js";

// Only manually created demo orders are dispatched. Seeded history stays isolated.
export async function publishTestOrder(tx: Prisma.TransactionClient, row: DemoRecord) {
  if (row.status !== "NEW" || row.fields.externalId !== `DEMO-MANUAL-${row.id}`) return;
  const externalOrderId = `demo:${row.id}`;
  const existing = await tx.deliveryOrder.findUnique({
    where: { environment_externalOrderId: { environment: "test", externalOrderId } },
  });
  if (existing) return;
  const centers: Record<string, [number, number]> = {
    Erode: [11.3410, 77.7172],
    Chennai: [13.0827, 80.2707], Coimbatore: [11.0168, 76.9558], Madurai: [9.9252, 78.1198],
  };
  const [latitude, longitude] = centers[row.city] ?? centers.Chennai;
  const point = { latitude, longitude, plusCode: "TEST", phone: "+910000000000" };
  const pickup = { ...point, name: "Test pickup", address: `Simulated pickup, ${row.city}`, area: row.city,
    demoPaymentMode: row.fields.paymentMethod };
  const dropoff = { ...point, latitude: latitude + 0.01, name: String(row.fields.customer),
    address: `Simulated dropoff, ${row.fields.area}, ${row.city}`, area: String(row.fields.area) };
  // Demo money fields are already stored in paise by the admin editor.
  const farePaise = Number(row.fields.amount);
  const captainFeePaise = Math.round(farePaise * (100 - Number(row.fields.commissionPercent ?? 20)) / 100);
  const deadline = new Date(Date.now() + 24 * 60 * 60_000);
  const quote = await tx.deliveryQuote.create({ data: {
    environment: "test", pickup, dropoff, distanceMeters: Math.round(Number(row.fields.distanceKm) * 1000),
    durationSeconds: Math.max(60, Math.round(Number(row.fields.distanceKm) * 180)), pickupEtaMinutes: 5,
    farePaise, captainFeePaise, distanceSource: "demo_estimate",
    pricingVersion: 1, expiresAt: deadline,
  } });
  await tx.deliveryOrder.create({ data: {
    environment: "test", externalOrderId, requestHash: externalOrderId, quoteId: quote.id,
    pickup, dropoff, trackingToken: randomBytes(32).toString("hex"), assignmentDeadline: deadline,
  } });
}
