import { Router, type Request, type RequestHandler } from "express";
import type { PrismaClient } from "@prisma/client";
import multer from "multer";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { storage } from "./firebase.js";
import { HttpError } from "../errors.js";
export function mediaRoutes(
  db: PrismaClient,
  permission: (value: string) => RequestHandler,
) {
  const r = Router(),
    upload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    });
  r.get("/media", permission("notifications.view"), async (req, res) => {
    const page = Math.max(1, Math.min(100000, Number(req.query.page) || 1));
    res.json(
      await db.notificationMedia.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        skip: (Math.floor(page) - 1) * 20,
      }),
    );
  });
  r.post(
    "/notifications/upload-image",
    permission("notifications.upload"),
    upload.single("image"),
    async (req: Request, res) => {
      if (!req.file) throw new HttpError(400, "Choose an image");
      // Decode actual raster bytes, discard metadata, limit pixel count and reencode.
      let image: Buffer;
      try {
        const source = sharp(req.file.buffer, {
          limitInputPixels: 24_000_000,
          animated: false,
          failOn: "error",
        });
        const metadata = await source.metadata();
        if (!["jpeg", "png", "webp"].includes(metadata.format ?? ""))
          throw new Error("Unsupported image");
        image = await source
          .rotate()
          .resize(1200, 600, { fit: "cover" })
          .jpeg({ quality: 80, mozjpeg: true })
          .toBuffer();
      } catch {
        throw new HttpError(
          400,
          "Upload a valid JPG, PNG or WebP image under 5 MB and 24 megapixels",
        );
      }
      if (image.length > 1_000_000)
        throw new HttpError(
          400,
          "Optimized image exceeds the 1 MB notification limit",
        );
      const bucket = storage(),
        id = randomUUID(),
        path = `notification-media/${id}.jpg`,
        file = bucket.file(path);
      // Non-sensitive campaign art only. A random download token allows devices to
      // retrieve the object; KYC documents must never use this media bucket/policy.
      const downloadToken = randomUUID();
      await file.save(image, {
        resumable: false,
        metadata: {
          contentType: "image/jpeg",
          cacheControl: "public,max-age=86400",
          metadata: { firebaseStorageDownloadTokens: downloadToken },
        },
      });
      try {
        const url = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(path)}?alt=media&token=${downloadToken}`;
        const actor = (req as Request & { identity: { id: string } }).identity
          .id;
        const media = await db.$transaction(async (tx) => {
          const result = await tx.notificationMedia.create({
            data: {
              id,
              storagePath: path,
              url,
              width: 1200,
              height: 600,
              bytes: image.length,
              createdBy: actor,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: actor,
              action: "notification.media_uploaded",
              resourceId: id,
              details: { bytes: image.length },
            },
          });
          return result;
        });
        res.status(201).json(media);
      } catch (error) {
        await file.delete().catch(() => {});
        throw error;
      }
    },
  );
  return r;
}
