import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { HttpError } from "../errors.js";
import { logEvent } from "../logger.js";

export const imageStorageReady = () =>
  !!(process.env.AWS_REGION && process.env.AWS_S3_BUCKET && process.env.AWS_PUBLIC_MEDIA_BASE_URL);

function storageConfig() {
  const region = process.env.AWS_REGION;
  const bucket = process.env.AWS_S3_BUCKET;
  const base = process.env.AWS_PUBLIC_MEDIA_BASE_URL;
  if (!region || !bucket || !base)
    throw new HttpError(503, "Configure AWS S3 media storage in the backend environment");
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new HttpError(503, "Configure an HTTPS public media URL");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
    throw new HttpError(503, "Configure an HTTPS public media URL");
  return { region, bucket, base: url.href.replace(/\/+$/, "") };
}

export async function saveImage(path: string, image: Buffer) {
  return saveMedia(path, image, "image/jpeg");
}

export async function saveMedia(
  path: string,
  image: Buffer,
  contentType: "image/jpeg" | "video/mp4",
) {
  const { region, bucket, base } = storageConfig();
  if (!/^(notification-media\/[a-f0-9-]+\.jpg|splash-videos\/[a-f0-9-]+\.mp4)$/.test(path))
    throw new HttpError(400, "Invalid media storage path");
  const client = new S3Client({ region });
  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: path, Body: image, ContentType: contentType,
      CacheControl: "public, max-age=86400", IfNoneMatch: "*",
    }));
  } catch {
    logEvent("error", "storage.upload_failed", { provider: "s3" });
    throw new HttpError(502, "Media upload to AWS S3 failed");
  }
  logEvent("info", "storage.image_uploaded", { provider: "s3", bytes: image.length });
  return {
    url: `${base}/${path}`,
    remove: async () => {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: path }));
      } catch {
        logEvent("error", "storage.cleanup_failed", { provider: "s3" });
      }
    },
  };
}
