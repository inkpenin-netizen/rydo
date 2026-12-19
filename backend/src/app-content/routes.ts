import { Router, type Request, type RequestHandler } from "express";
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
import type { SplashStore } from './store.js';

export function publicSplashRoutes(store: SplashStore) {
  const router = Router();
  router.get("/captain/splash", async (_req, res) => {
    const video = await store.current();
    res.json({ videoUrl: video?.url ?? null });
  });
  return router;
}

export function splashRoutes(
  store: SplashStore,
  permission: (value: string) => RequestHandler,
) {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 0 },
  }).single("video");
  router.get("/", permission("app-content.view"), async (_req, res) => {
    const [current, videos] = await Promise.all([store.current(), store.videos()]);
    res.json({
      current,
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
        const video = { id, url: file.url, storagePath, bytes: req.file!.size, createdAt: new Date().toISOString() };
        await store.addVideo(video, (req as Request & { identity: { id: string } }).identity.id);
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
    const current = await store.publish(videoId, (req as Request & { identity: { id: string } }).identity.id);
    res.json({ current });
  });
  return router;
}
