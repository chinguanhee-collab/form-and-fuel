import type { HeartSample } from "./heart-rate-detail";
export type ChartCache = Record<
  string,
  { syncedAt: number; samples: HeartSample[] }
>;
export function packCharts(charts: ChartCache) {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(charts).map(([key, value]) => {
        const base = value.samples[0]?.time ?? 0;
        return [
          key,
          {
            syncedAt: value.syncedAt,
            base,
            points: value.samples.map((p) => [p.time - base, p.bpm]),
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
      const v = entry as { syncedAt: number; base: number; points: number[][] };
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
      result[key] = {
        syncedAt: v.syncedAt,
        samples: v.points
          .map((p) => ({ time: v.base + p[0], bpm: p[1] }))
          .sort((a, b) => a.time - b.time),
      };
    }
  } catch {
    return {};
  }
  return result;
}
