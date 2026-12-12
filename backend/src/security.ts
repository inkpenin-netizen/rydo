import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";

export const permissions = [
  "captains.view",
  "captains.manage",
  "support.view",
  "support.manage",
  "delivery.view",
  "delivery.manage",
  "app-content.view",
  "app-content.manage",
  "dashboard.view",
  "demo.view",
  "demo.manage",
  "admins.view",
  "admins.create",
  "admins.edit",
  "roles.view",
  "roles.manage",
  "audit.view",
  "notifications.view",
  "notifications.create",
  "notifications.edit",
  "notifications.send",
  "notifications.bulk",
  "notifications.schedule",
  "notifications.approve",
  "notifications.cancel",
  "notifications.analytics",
  "notifications.upload",
] as const;
export const password = z
  .string()
  .min(12)
  .max(72)
  .refine(
    (v) => Buffer.byteLength(v) <= 72,
    "Password must be at most 72 UTF-8 bytes",
  );
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(48).toString("base64url");
export function issueAccess(
  adminId: string,
  sessionId: string,
  secret: string,
) {
  return jwt.sign({ sub: adminId, sid: sessionId }, secret, {
    algorithm: "HS256",
    expiresIn: "15m",
    issuer: "pickus-api",
    audience: "pickus-admin",
  });
}
export function verifyAccess(token: string, secret: string) {
  const result = jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: "pickus-api",
    audience: "pickus-admin",
  });
  if (
    typeof result === "string" ||
    typeof result.sub !== "string" ||
    typeof result.sid !== "string"
  )
    throw new Error("Invalid session");
  return { adminId: result.sub, sessionId: result.sid };
}
export function effectivePermissions(admin: {
  superAdmin: boolean;
  roles: { role: { permissions: string[] } }[];
}): string[] {
  return admin.superAdmin
    ? [...permissions]
    : [...new Set(admin.roles.flatMap((r) => r.role.permissions))];
}
export const roleInput = z
  .object({
    name: z.string().trim().min(2).max(80),
    permissions: z.array(z.enum(permissions)).max(permissions.length),
  })
  .strict();
export const adminInput = z
  .object({
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    name: z.string().trim().min(2).max(100),
    password,
    roleIds: z.array(z.uuid()).max(20),
  })
  .strict();
export function canDeactivateSuperAdmin(
  isSuper: boolean,
  activeSuperCount: number,
) {
  return !isSuper || activeSuperCount > 1;
}
