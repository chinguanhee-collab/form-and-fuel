import type { HeartSample } from "./heart-rate-detail";
import type { RoutePoint, SleepWindow } from "./watch-insights";
export type ChartCache = Record<
  string,
  {
    syncedAt: number;
    samples: HeartSample[];
    route?: RoutePoint[];
    sleepWindow?: SleepWindow;
  }
>;
export function packCharts(charts: ChartCache) {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(charts).map(([key, value]) => {
        const base = value.samples[0]?.time ?? value.route?.[0]?.time ?? 0;
        return [
          key,
          {
            syncedAt: value.syncedAt,
            base,
            points: value.samples.map((p) => [p.time - base, p.bpm]),
            ...(value.route?.length
              ? {
                  route: value.route.map((r) =>
                    r.time !== undefined
                      ? [r.lat, r.lng, r.time - base]
                      : [r.lat, r.lng],
                  ),
                }
              : {}),
            ...(value.sleepWindow
              ? {
                  sleepWindow: [value.sleepWindow.start, value.sleepWindow.end],
                }
              : {}),
          },
        ];
      }),
    ),
  );
}
export function unpackCharts(raw: string | null): ChartCache {
  const result: ChartCache = {};
  try {
    const parsed = raw ? JSON.parse(raw) : {};
    for (const [key, entry] of Object.entries(parsed)) {
      const v = entry as {
        syncedAt: number;
        base: number;
        points: number[][];
        route?: number[][];
        sleepWindow?: number[];
      };
      if (
        !v ||
        !Number.isFinite(v.syncedAt) ||
        !Number.isFinite(v.base) ||
        !Array.isArray(v.points) ||
        v.points.length > 200000
      )
        continue;
      if (
        !v.points.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            Number.isFinite(p[0]) &&
            Number.isInteger(p[1]) &&
            p[1] >= 1 &&
            p[1] <= 300,
        )
      )
        continue;
      const route =
        Array.isArray(v.route) &&
        v.route.length <= 50000 &&
        v.route.every(
          (r) =>
            Array.isArray(r) &&
            (r.length === 2 || (r.length === 3 && Number.isFinite(r[2]))) &&
            Number.isFinite(r[0]) &&
            Number.isFinite(r[1]) &&
            Math.abs(r[0]) <= 90 &&
            Math.abs(r[1]) <= 180,
        )
          ? v.route.map((r) => ({
              lat: r[0],
              lng: r[1],
              ...(r.length === 3 ? { time: v.base + r[2] } : {}),
            }))
          : undefined;
      const sleepWindow =
        Array.isArray(v.sleepWindow) &&
        v.sleepWindow.length === 2 &&
        Number.isFinite(v.sleepWindow[0]) &&
        Number.isFinite(v.sleepWindow[1]) &&
        v.sleepWindow[1] > v.sleepWindow[0]
          ? { start: v.sleepWindow[0], end: v.sleepWindow[1] }
          : undefined;
      result[key] = {
        syncedAt: v.syncedAt,
        samples: v.points
          .map((p) => ({ time: v.base + p[0], bpm: p[1] }))
          .sort((a, b) => a.time - b.time),
        ...(route?.length ? { route } : {}),
        ...(sleepWindow ? { sleepWindow } : {}),
      };
    }
  } catch {
    return {};
  }
  return result;
}
