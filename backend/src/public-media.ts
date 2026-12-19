import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Router } from "express";
import type { Readable } from "node:stream";
import { HttpError } from "./errors.js";

const publicMediaPath = /^(notification-media\/[a-f0-9-]+\.jpg|splash-videos\/[a-f0-9-]+\.mp4)$/;

export function publicMediaRoutes() {
  const router = Router();
  router.get("/media/:folder/:file", async (req, res) => {
    const path = `${req.params.folder}/${req.params.file}`;
    if (!publicMediaPath.test(path)) throw new HttpError(404, "Media not found");
    const region = process.env.AWS_REGION;
    const bucket = process.env.AWS_S3_BUCKET;
    if (!region || !bucket) throw new HttpError(503, "Media storage is unavailable");
    const range = req.headers.range;
    if (range && !/^bytes=\d+-\d*$/.test(range))
      throw new HttpError(416, "Invalid media range");
    let object;
    try {
      object = await new S3Client({ region }).send(new GetObjectCommand({
        Bucket: bucket, Key: path, ...(range ? { Range: range } : {}),
      }));
    } catch (error) {
      if (error instanceof Error && ["NoSuchKey", "NotFound"].includes(error.name))
        throw new HttpError(404, "Media not found");
      throw new HttpError(502, "Media storage is temporarily unavailable");
    }
    res.set("Content-Type", path.endsWith(".jpg") ? "image/jpeg" : "video/mp4");
    res.set("Cache-Control", "public, max-age=86400");
    res.set("Accept-Ranges", "bytes");
    if (object.ContentLength != null) res.set("Content-Length", String(object.ContentLength));
    if (object.ContentRange) res.set("Content-Range", object.ContentRange);
    if (object.ContentRange) res.status(206);
    const body = object.Body as Readable | undefined;
    if (!body || typeof body.pipe !== "function")
      throw new HttpError(502, "Media storage returned no content");
    body.on("error", () => res.destroy());
    res.on("close", () => body.destroy());
    body.pipe(res);
  });
  return router;
}
