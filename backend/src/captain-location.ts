import { z } from "zod";
import { HttpError } from "./errors.js";

export const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
}).strict();

export async function reverseGeocode(input: unknown, key = process.env.GOOGLE_MAPS_API_KEY, fetcher = fetch) {
  const point = locationSchema.parse(input);
  if (!key) throw new HttpError(503, "Address lookup is not configured.");
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${point.latitude},${point.longitude}`);
  url.searchParams.set("key", key);
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error();
    const body = await response.json() as { status: string; results?: { formatted_address: string }[] };
    if (body.status === "ZERO_RESULTS") return { ...point, address: null };
    if (body.status === "REQUEST_DENIED") {
      throw new HttpError(503, "Address lookup is not enabled on the server. Please contact support.");
    }
    if (body.status === "OVER_QUERY_LIMIT" || body.status === "OVER_DAILY_LIMIT") {
      throw new HttpError(503, "Address lookup has reached its service limit. Please try again later.");
    }
    if (body.status !== "OK" || !body.results?.[0]?.formatted_address) throw new Error();
    return { ...point, address: body.results[0].formatted_address };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    // Never expose upstream URLs or errors containing credentials.
    throw new HttpError(503, "Address lookup is temporarily unavailable.");
  }
}
