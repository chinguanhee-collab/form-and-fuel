import { GoogleHealthError } from "./google-health";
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

/** Parses Garmin TCX XML trackpoints (from Google Health exportExerciseTcx). */
export function parseTcxRoute(
  xml: string,
  start?: number,
  end?: number,
): RoutePoint[] {
  const out: RoutePoint[] = [];
  const tpRegex = /<Trackpoint\b[^>]*>([\s\S]*?)<\/Trackpoint>/gi;
  let match: RegExpExecArray | null;
  while ((match = tpRegex.exec(xml)) !== null) {
    const block = match[1];
    const latMatch = /<LatitudeDegrees>\s*([^<\s]+)\s*<\/LatitudeDegrees>/i.exec(
      block,
    );
    const lngMatch =
      /<LongitudeDegrees>\s*([^<\s]+)\s*<\/LongitudeDegrees>/i.exec(block);
    if (!latMatch || !lngMatch) continue;
    const coords = validCoord(latMatch[1], lngMatch[1]);
    if (!coords) continue;
    const timeMatch = /<Time>\s*([^<\s]+)\s*<\/Time>/i.exec(block);
    const time = timeMatch ? Date.parse(timeMatch[1]) : undefined;
    if (
      time !== undefined &&
      Number.isFinite(time) &&
      ((start !== undefined && time < start - 60000) ||
        (end !== undefined && time > end + 60000))
    ) {
      continue;
    }
    out.push({
      lat: coords[0],
      lng: coords[1],
      ...(time !== undefined && Number.isFinite(time) ? { time } : {}),
    });
    if (out.length >= 50000) break;
  }
  if (out.length > 1 && out.every((p) => p.time !== undefined)) {
    out.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  }
  return out;
}

function exerciseResourceName(workoutId: string): string | null {
  const trimmed = workoutId.trim();
  if (!trimmed) return null;
  const full = /^users\/[^/]+\/dataTypes\/exercise\/dataPoints\/(.+)$/.exec(
    trimmed,
  );
  if (full) {
    return `users/me/dataTypes/exercise/dataPoints/${full[1]}`;
  }
  if (/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return `users/me/dataTypes/exercise/dataPoints/${encodeURIComponent(trimmed)}`;
  }
  return null;
}

/** Fetches optional GPS route points via Google Health v4 exportExerciseTcx; returns [] if unavailable. */
export async function readWorkoutRoute(
  token: string,
  workoutId: string,
  start: number,
  end: number,
  signal?: AbortSignal,
  request = fetch,
): Promise<RoutePoint[]> {
  const resource = exerciseResourceName(workoutId);
  if (!resource || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return [];
  }
  try {
    const response = await request(
      `https://health.googleapis.com/v4/${resource}:exportExerciseTcx?alt=media`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      },
    );
    if (response.status === 401) throw new GoogleHealthError("expired", "exercise-route");
    if (!response.ok) return [];
    const text = await response.text();
    if (!text) return [];
    const trimmed = text.trimStart();
    if (trimmed.startsWith("{")) {
      const json = JSON.parse(trimmed) as { tcxData?: unknown };
      if (typeof json.tcxData === "string") {
        return parseTcxRoute(json.tcxData, start, end);
      }
      return [];
    }
    return parseTcxRoute(text, start, end);
  } catch (error) {
    // Route access is optional; permission/unsupported errors must not fail HR sync.
    if (
      error instanceof GoogleHealthError &&
      (error.code === "account" || error.code === "expired")
    )
      throw error;
    return [];
  }
}
