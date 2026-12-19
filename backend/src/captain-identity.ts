import type { Request } from "express";
import type { CaptainAccount, PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import { HttpError } from "./errors.js";

export const captainAudience = "pickus-captain";
export const publicCaptainProfile = (account: CaptainAccount) => ({
  id: account.id,
  phone: account.phone,
  username: account.username,
  name: account.name,
  email: account.email,
  city: account.city,
  online: account.online,
  kyc: account.kyc,
  vehicle: account.vehicle,
  settings: account.settings,
  photoData: account.photoData,
  createdAt: account.createdAt,
});
export async function authenticateCaptain(
  db: PrismaClient,
  secret: string,
  req: Request,
) {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) throw new HttpError(401, "Sign in to continue");
  let id: string, version: number;
  try {
    const claims = jwt.verify(token, secret, {
      audience: captainAudience,
      issuer: "pickus-api",
      algorithms: ["HS256"],
    });
    if (typeof claims === "string" || typeof claims.sub !== 'string' || !claims.sub ||
        (claims.v !== undefined && (!Number.isSafeInteger(claims.v) || claims.v < 0))) throw new Error();
    id = claims.sub;
    version = claims.v ?? 0;
  } catch {
    throw new HttpError(401, "Your session has expired. Sign in again.");
  }
  const account = await db.captainAccount.findUnique({ where: { id } });
  if (!account?.active || (account.sessionVersion ?? 0) !== version)
    throw new HttpError(401, "Account or session is unavailable");
  return account;
}
