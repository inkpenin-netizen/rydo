import { Router, type Request } from "express";
import type { CaptainAccount, PrismaClient } from "@prisma/client";
import type { DecodedIdToken } from "firebase-admin/auth";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { firebaseAuth } from "./notifications/firebase.js";
import { HttpError } from "./errors.js";
import { errorCode, logEvent } from "./logger.js";
import {
  authenticateCaptain,
  captainAudience,
  publicCaptainProfile,
} from "./captain-identity.js";

export function captainAuthRoutes(
  db: PrismaClient,
  secret: string,
  verifyFirebase: (token: string) => Promise<DecodedIdToken> = (token) =>
    firebaseAuth().verifyIdToken(token, true),
) {
  const router = Router();
  const limited = rateLimit({
    windowMs: 15 * 60_000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
  const issue = (account: CaptainAccount) => ({
    token: jwt.sign({ v: account.sessionVersion ?? 0 }, secret, {
      subject: account.id,
      audience: captainAudience,
      issuer: "pickus-api",
      expiresIn: "7d",
      algorithm: "HS256",
    }),
    captain: publicCaptainProfile(account),
  });
  const authenticate = (req: Request) => authenticateCaptain(db, secret, req);
  const linkMobile = async (account: CaptainAccount) => {
    const mobile = await db.mobileAccount.upsert({
      where: { firebaseUid: account.firebaseUid },
      create: {
        id: account.id,
        firebaseUid: account.firebaseUid,
        application: "CAPTAIN",
        externalId: account.id,
        city: account.city,
      },
      update: {},
    });
    if (
      !mobile.active ||
      mobile.application !== "CAPTAIN" ||
      (mobile.externalId && mobile.externalId !== account.id)
    )
      throw new HttpError(403, "Mobile identity needs administrator review");
  };
  router.post("/auth/firebase", limited, async (req, res) => {
    const body = z
      .object({
        idToken: z.string().min(1).max(16000),
        existingOnly: z.boolean().default(false),
      })
      .strict()
      .parse(req.body);
    let identity: DecodedIdToken;
    try {
      identity = await verifyFirebase(body.idToken);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      logEvent("warn", "captain.firebase_verification_failed", {
        code: errorCode(error),
      });
      throw new HttpError(401, "Phone verification failed. Request a new OTP.");
    }
    if (
      identity.firebase?.sign_in_provider !== "phone" ||
      !identity.phone_number ||
      !/^\+[1-9]\d{7,14}$/.test(identity.phone_number) ||
      !Number.isFinite(identity.auth_time) ||
      Date.now() / 1000 - identity.auth_time > 600 ||
      identity.auth_time > Date.now() / 1000 + 30
    ) {
      throw new HttpError(401, "A recent phone verification is required");
    }
    let account = await db.captainAccount.findUnique({
      where: { firebaseUid: identity.uid },
    });
    if (!account && body.existingOnly)
      throw new HttpError(404, "No rider account found for that phone number.");
    // Never attach an existing phone account to a different Firebase identity.
    if (!account)
      account = await db.captainAccount.upsert({
        where: { firebaseUid: identity.uid },
        update: {},
        create: { firebaseUid: identity.uid, phone: identity.phone_number },
      });
    if (!account.active) throw new HttpError(403, "Account is unavailable");
    if (account.phone !== identity.phone_number)
      throw new HttpError(409, "Phone identity has changed. Contact support.");
    if (account.passwordHash)
      throw new HttpError(409, "Sign in with your password.");
    await linkMobile(account);
    res.json(issue(account));
  });
  const dummyHash = bcrypt.hashSync("unavailable-captain-account", 12);
  router.post("/auth/register", limited, async (req, res) => {
    const body = z.object({
      phone: z.string().trim().transform((value) => {
        const phone = value.replace(/\s/g, "");
        return /^\d{10}$/.test(phone) ? `+91${phone}` : phone;
      }).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/)),
      username: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_.-]{2,29}$/),
      password: z.string().min(8).max(128).refine(
        (value) => Buffer.byteLength(value, "utf8") <= 72,
        "Use a password of at most 72 UTF-8 bytes",
      ),
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email().max(254),
      city: z.string().trim().min(2).max(100),
    }).strict().parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 12);
    try {
      const account = await db.$transaction(async (tx) => {
        // Password-only accounts have an independent, server-generated identity.
        // Never adopt an existing account based on an unverified phone number.
        const created = await tx.captainAccount.create({ data: {
          firebaseUid: `captain-password:${randomUUID()}`,
          phone: body.phone,
          username: body.username,
          passwordHash,
          name: body.name,
          email: body.email,
          city: body.city,
        } });
        await tx.mobileAccount.create({ data: {
          id: created.id,
          firebaseUid: created.firebaseUid,
          application: "CAPTAIN",
          externalId: created.id,
          city: created.city,
        } });
        return created;
      });
      res.status(201).json(issue(account));
    } catch (error) {
      if ((error as { code?: string }).code === "P2002")
        throw new HttpError(409, "Phone number or username is already registered. Sign in or contact support.");
      throw error;
    }
  });
  router.post("/auth/login", limited, async (req, res) => {
    const body = z
      .object({
        identifier: z.string().min(1).max(64),
        password: z
          .string()
          .min(1)
          .max(128)
          .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
      })
      .strict()
      .parse(req.body);
    let identifier = body.identifier.trim().toLowerCase().replace(/\s/g, "");
    if (/^\d{10}$/.test(identifier)) identifier = `+91${identifier}`;
    const account = await db.captainAccount.findFirst({
      where: { OR: [{ username: identifier }, { phone: identifier }] },
    });
    const valid = await bcrypt.compare(
      body.password,
      account?.passwordHash ?? dummyHash,
    );
    if (!valid || !account?.passwordHash || !account.active)
      throw new HttpError(
        401,
        "Incorrect username, phone number, or password.",
      );
    await linkMobile(account);
    res.json(issue(account));
  });
  router.post("/auth/credentials", limited, async (req, res) => {
    const account = await authenticate(req);
    const body = z
      .object({
        username: z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z][a-z0-9_.-]{2,29}$/),
        password: z
          .string()
          .min(8)
          .max(128)
          .refine(
            (value) => Buffer.byteLength(value, "utf8") <= 72,
            "Use a password of at most 72 UTF-8 bytes",
          ),
      })
      .strict()
      .parse(req.body);
    if (account.passwordHash)
      throw new HttpError(
        409,
        "Login credentials are already set up. Sign in with your password.",
      );
    const passwordHash = await bcrypt.hash(body.password, 12);
    const updated = await db.captainAccount.updateMany({
      where: { id: account.id, passwordHash: null },
      data: { username: body.username, passwordHash },
    });
    if (updated.count !== 1)
      throw new HttpError(409, "Login credentials are already set up.");
    res.json({ username: body.username });
  });
  router.post(["/auth/otp/request", "/auth/otp/verify"], (_req, res) => {
    res
      .status(410)
      .json({ error: "Update the app to use Firebase phone verification." });
  });
  return router;
}
