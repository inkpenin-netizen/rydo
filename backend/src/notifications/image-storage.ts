import { createClient } from "@supabase/supabase-js";
import { HttpError } from "../errors.js";
import { logEvent } from "../logger.js";

export const imageStorageReady = () =>
  !!(
    process.env.SUPABASE_URL &&
    (process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY) &&
    process.env.SUPABASE_STORAGE_BUCKET
  );

function storageClient() {
  if (!imageStorageReady())
    throw new HttpError(
      503,
      "Configure Supabase image storage in the backend environment",
    );
  return createClient(
    process.env.SUPABASE_URL!,
    (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export async function saveImage(path: string, image: Buffer) {
  return saveMedia(path, image, "image/jpeg");
}

export async function saveMedia(
  path: string,
  image: Buffer,
  contentType: "image/jpeg" | "video/mp4",
) {
  const client = storageClient();
  const name = process.env.SUPABASE_STORAGE_BUCKET!;
  const bucket = await client.storage.getBucket(name);
  if (bucket.error || !bucket.data?.public)
    throw new HttpError(
      503,
      "Media storage bucket must exist and allow public downloads",
    );
  const files = client.storage.from(name);
  const { error } = await files.upload(path, image, {
    contentType,
    cacheControl: "86400",
    upsert: false,
  });
  if (error) {
    logEvent("error", "storage.upload_failed", { provider: "supabase" });
    throw new HttpError(
      502,
      "Media upload failed. Check Supabase bucket access and allowed file types.",
    );
  }
  logEvent("info", "storage.image_uploaded", {
    provider: "supabase",
    bytes: image.length,
  });
  return {
    url: files.getPublicUrl(path).data.publicUrl,
    remove: async () => {
      const result = await files.remove([path]);
      if (result.error)
        logEvent("error", "storage.cleanup_failed", { provider: "supabase" });
    },
  };
}
