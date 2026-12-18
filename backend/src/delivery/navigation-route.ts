import { z } from "zod";
import { HttpError } from "../errors.js";

const point = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
const googleResponse = z.object({
  routes: z
    .array(
      z.object({
        distanceMeters: z.number().nonnegative(),
        duration: z.string(),
        polyline: z.object({ encodedPolyline: z.string().min(1) }),
      }),
    )
    .min(1),
});

export async function drivingRoute(
  origin: unknown,
  destination: unknown,
  key = process.env.GOOGLE_MAPS_API_KEY,
  fetcher = fetch,
) {
  if (!key) throw new HttpError(503, "Google Routes API key is not configured");
  const from = point.parse(origin),
    to = point.parse(destination);
  let response: Response;
  try {
    response = await fetcher(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask":
            "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
        },
        body: JSON.stringify({
          origin: { location: { latLng: from } },
          destination: { location: { latLng: to } },
          travelMode: "DRIVE",
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
  } catch {
    throw new HttpError(503, "Road route is temporarily unavailable");
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403)
      throw new HttpError(503, "Google Routes API access is denied; check the server key, API enablement and restrictions");
    if (response.status === 429)
      throw new HttpError(503, "Google Routes API quota is exhausted; retry later");
    throw new HttpError(503, "Google road route is unavailable; retry later");
  }
  let route;
  try {
    route = googleResponse.parse(await response.json()).routes[0];
  } catch {
    throw new HttpError(503, "No driving route found for this pickup");
  }
  const durationSeconds = Number(route.duration.replace(/s$/, ""));
  if (!Number.isFinite(durationSeconds))
    throw new HttpError(503, "Invalid driving route duration");
  return {
    distanceMeters: route.distanceMeters,
    durationSeconds,
    encodedPolyline: route.polyline.encodedPolyline,
  };
}
