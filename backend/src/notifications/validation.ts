import { z } from "zod";
export const categories = [
  "GENERAL",
  "INCENTIVES",
  "EARNINGS",
  "PAYMENT",
  "KYC",
  "DOCUMENT_EXPIRY",
  "TRAINING",
  "SAFETY",
  "APP_UPDATE",
  "MAINTENANCE",
  "SERVICE_ZONE",
  "PROMOTIONAL",
  "OPERATIONAL",
] as const;
export const destinations = [
  "HOME",
  "EARNINGS",
  "WALLET",
  "ORDER_HISTORY",
  "KYC",
  "DOCUMENT_RENEWAL",
  "PROFILE",
  "INCENTIVES",
  "SUPPORT",
  "APP_UPDATE",
  "NOTIFICATION",
  "EXTERNAL",
] as const;
export const audienceInput = z
  .object({
    ids: z.array(z.uuid()).max(500).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    zone: z.string().trim().min(1).max(100).optional(),
    vehicle: z.string().trim().min(1).max(50).optional(),
    availability: z.enum(["ONLINE", "OFFLINE", "BUSY"]).optional(),
    kycStatus: z
      .enum([
        "NOT_SUBMITTED",
        "PENDING",
        "UNDER_REVIEW",
        "RESUBMISSION_REQUIRED",
        "APPROVED",
        "REJECTED",
        "EXPIRED",
      ])
      .optional(),
  })
  .strict();
export const campaignInput = z
  .object({
    name: z.string().trim().min(2).max(100),
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(1000),
    category: z.enum(categories),
    application: z.enum(["CAPTAIN", "MEDICAL"]),
    audience: audienceInput,
    destination: z.enum(destinations),
    externalUrl: z.url().max(1000).nullable().optional(),
    priority: z.enum(["NORMAL", "HIGH"]).default("NORMAL"),
    mediaId: z.uuid().nullable().optional(),
    expiresAt: z.iso.datetime({ offset: true }),
  })
  .strict();
export type CampaignInput = z.infer<typeof campaignInput>;
export function approvedUrl(value: string, hosts: string[]) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      hosts.includes(url.hostname)
    );
  } catch {
    return false;
  }
}
export function audienceWhere(
  application: string,
  audience: z.infer<typeof audienceInput>,
) {
  // Manual campaigns never bypass opt-outs, including operational categories.
  // Transactional delivery alerts will use a separate, tightly scoped workflow.
  return {
    active: true,
    promotionalOptIn: true,
    application,
    ...(audience.ids ? { id: { in: audience.ids } } : {}),
    ...(audience.city ? { city: audience.city } : {}),
    ...(audience.zone ? { zone: audience.zone } : {}),
    ...(audience.vehicle ? { vehicle: audience.vehicle } : {}),
    ...(audience.availability ? { availability: audience.availability } : {}),
    ...(audience.kycStatus ? { kycStatus: audience.kycStatus } : {}),
  };
}
export function editable(status: string) {
  return status === "DRAFT";
}
