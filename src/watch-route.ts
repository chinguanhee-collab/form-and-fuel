import { GoogleHealthError, googleHealthJson } from "./google-health";
import type { RoutePoint } from "./watch-insights";

const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

function validCoord(lat: unknown, lng: unknown): [number, number] | null {
  const a = typeof lat === "number" ? lat : Number(lat);
  const b = typeof lng === "number" ? lng : Number(lng);
  if (
    !Number.isFinite(a) ||
    !Number.isFinite(b) ||
    Math.abs(a) > 90 ||
    Math.abs(b) > 180
  )
    return null;
  return [a, b];
}

/** Parses route/location samples from Google Health or Health Connect payloads. */
export function parseRoutePoints(
  points: unknown[],
  start: number,
  end: number,
): RoutePoint[] {
  const out: RoutePoint[] = [];
  for (const point of points) {
    if (!object(point)) continue;
    // Shape A: { exerciseRoute: { locations: [...] } } or { route: [...] }
    const container = object(point.exerciseRoute)
      ? point.exerciseRoute
      : point;
    const nested = Array.isArray(container.locations)
      ? container.locations
      : Array.isArray(container.route)
        ? container.route
        : null;
    if (nested) {
      for (const loc of nested) {
        if (!object(loc)) continue;
        const coords = validCoord(loc.latitude ?? loc.lat, loc.longitude ?? loc.lng);
        if (!coords) continue;
        const rawTime =
          typeof loc.time === "string"
            ? loc.time
            : object(loc.sampleTime) && typeof loc.sampleTime.physicalTime === "string"
              ? loc.sampleTime.physicalTime
              : undefined;
        const time = rawTime ? Date.parse(rawTime) : undefined;
        if (time !== undefined && Number.isFinite(time) && (time < start || time > end))
          continue;
        out.push({
          lat: coords[0],
          lng: coords[1],
          ...(time !== undefined && Number.isFinite(time) ? { time } : {}),
        });
      }
      continue;
    }
    // Shape B: flat location point { location: { latitude, longitude }, sampleTime }
    const loc = object(point.location) ? point.location : point;
    const coords = validCoord(loc.latitude ?? loc.lat, loc.longitude ?? loc.lng);
    if (!coords) continue;
    const rawTime =
      typeof point.time === "string"
        ? point.time
        : object(point.sampleTime) && typeof point.sampleTime.physicalTime === "string"
          ? point.sampleTime.physicalTime
          : undefined;
    const time = rawTime ? Date.parse(rawTime) : undefined;
    if (time !== undefined && Number.isFinite(time) && (time < start || time > end))
      continue;
    out.push({
      lat: coords[0],
      lng: coords[1],
      ...(time !== undefined && Number.isFinite(time) ? { time } : {}),
    });
  }
  if (out.every((p) => p.time !== undefined)) {
    out.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  }
  return out.slice(0, 50000);
}

/** Fetches optional GPS route points for an outdoor workout; returns [] if unavailable. */
export async function readWorkoutRoute(
  token: string,
  start: number,
  end: number,
  signal?: AbortSignal,
  request = fetch,
): Promise<RoutePoint[]> {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return [];
  }
  const points: unknown[] = [];
  const seen = new Set<string>();
  let pageToken = "";
  try {
    do {
      const query = new URLSearchParams({
        filter: `exercise_route.interval.start_time >= "${new Date(start - 60000).toISOString()}" AND exercise_route.interval.end_time <= "${new Date(end + 60000).toISOString()}"`,
        pageSize: "25",
        dataSourceFamily: "users/me/dataSourceFamilies/google-sources",
        ...(pageToken ? { pageToken } : {}),
      });
      const body = await googleHealthJson(
        `https://health.googleapis.com/v4/users/me/dataTypes/exercise-route/dataPoints:reconcile?${query}`,
        token,
        signal,
        request,
      );
      if (Array.isArray(body.dataPoints)) points.push(...body.dataPoints);
      pageToken =
        typeof body.nextPageToken === "string" ? body.nextPageToken : "";
      if (pageToken && (seen.has(pageToken) || seen.size >= 10)) break;
      seen.add(pageToken);
    } while (pageToken);
  } catch (error) {
    // Route access is optional; permission/unsupported errors must not fail HR sync.
    if (
      error instanceof GoogleHealthError &&
      (error.code === "account" || error.code === "expired")
    )
      throw error;
    return [];
  }
  return parseRoutePoints(points, start, end);
}
