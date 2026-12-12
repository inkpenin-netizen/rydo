import { Router, type Request, type RequestHandler } from "express";
import type { PrismaClient } from "@prisma/client";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { HttpError } from "../errors.js";
import {
  imageStorageReady,
  saveMedia,
} from "../notifications/image-storage.js";
import { isMp4 } from "./mp4.js";

export function publicSplashRoutes(db: PrismaClient) {
  const router = Router();
  router.get("/captain/splash", async (_req, res) => {
    const config = await db.appSplash.findUnique({
      where: { id: "captain" },
      include: { video: true },
    });
    res.json({ videoUrl: config?.video?.url ?? null });
  });
  return router;
}

export function splashRoutes(
  db: PrismaClient,
  permission: (value: string) => RequestHandler,
) {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 0 },
  }).single("video");
  router.get("/", permission("app-content.view"), async (_req, res) => {
    const [config, videos] = await Promise.all([
      db.appSplash.findUnique({
        where: { id: "captain" },
        include: { video: true },
      }),
      db.splashVideo.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    ]);
    res.json({
      current: config?.video ?? null,
      videos,
      storageReady: imageStorageReady(),
    });
  });
  router.post(
    "/upload",
    permission("app-content.manage"),
    rateLimit({
      windowMs: 60000,
      limit: 5,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
    (req, res, next) =>
      upload(req, res, (error) =>
        next(
          error
            ? new HttpError(400, "Upload one MP4 video under 20 MB")
            : undefined,
        ),
      ),
    async (req, res) => {
      if (
        !req.file ||
        req.file.mimetype !== "video/mp4" ||
        !isMp4(req.file.buffer)
      )
        throw new HttpError(400, "Choose a valid MP4 video under 20 MB");
      const id = randomUUID();
      const storagePath = `splash-videos/${id}.mp4`;
      const file = await saveMedia(storagePath, req.file.buffer, "video/mp4");
      try {
        const video = await db.$transaction(async (tx) => {
          const video = await tx.splashVideo.create({
            data: { id, url: file.url, storagePath, bytes: req.file!.size },
          });
          await tx.auditLog.create({
            data: {
              actorId: (req as Request & { identity: { id: string } }).identity
                .id,
              action: "splash.uploaded",
              resourceId: id,
              details: { bytes: req.file!.size },
            },
          });
          return video;
        });
        res.status(201).json(video);
      } catch (error) {
        await file.remove().catch(() => {});
        throw error;
      }
    },
  );
  router.put("/", permission("app-content.manage"), async (req, res) => {
    const { videoId } = z
      .object({ videoId: z.uuid().nullable() })
      .strict()
      .parse(req.body);
    if (
      videoId &&
      !(await db.splashVideo.findUnique({ where: { id: videoId } }))
    )
      throw new HttpError(404, "Video not found");
    const config = await db.$transaction(async (tx) => {
      const config = await tx.appSplash.upsert({
        where: { id: "captain" },
        create: { id: "captain", videoId },
        update: { videoId },
        include: { video: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: (req as Request & { identity: { id: string } }).identity.id,
          action: videoId ? "splash.published" : "splash.reset",
          resourceId: "captain",
          details: { videoId },
        },
      });
      return config;
    });
    res.json({ current: config.video });
  });
  return router;
}
