import { localDate, shiftDate, validDate } from "./model";
import type { HealthDay, HealthValue } from "./health-types";
import type { WatchWorkout } from "./health-workouts";

/** Merge Health Connect and Google Health snapshots for a single date without
 * allowing Google Health `null` or empty-array placeholders to clobber
 * valid Health Connect records. */
export function mergeHealthDay(
  hc?: HealthDay,
  gh?: HealthDay,
): HealthDay | undefined {
  if (!hc && !gh) return undefined;
  const mergedWorkouts: WatchWorkout[] = [];
  const seenWorkouts = new Set<string>();
  for (const w of [...(gh?.workouts ?? []), ...(hc?.workouts ?? [])]) {
    if (seenWorkouts.has(w.id)) continue;
    seenWorkouts.add(w.id);
    mergedWorkouts.push(w);
  }
  const merged: HealthDay = {
    ...(hc ?? {}),
  };
  if (gh) {
    for (const [key, val] of Object.entries(gh) as [keyof HealthDay, unknown][]) {
      if (key === "workouts") continue;
      if (val != null) {
        (merged as Record<string, unknown>)[key] = val;
      }
    }
  }
  if (mergedWorkouts.length > 0 || hc?.workouts || gh?.workouts) {
    merged.workouts = mergedWorkouts;
  }
  return merged;
}

export const healthSourceName = (source: string) =>
  ({
    "com.fitbit.FitbitMobile": "Google Health",
    "google-health-api": "Google Health direct",
    "com.garmin.android.apps.connectmobile": "Garmin Connect",
    "com.sec.android.app.shealth": "Samsung Health",
    "com.google.android.apps.fitness": "Google Fit",
  })[source] ?? source;

export function healthDates(today = localDate()): string[] {
  return Array.from({ length: 7 }, (_, index) => shiftDate(today, index - 6));
}

export function healthDayRange(day: string, now = new Date(), lookback = 28) {
  if (!validDate(day) || day > localDate(now))
    throw Error("Choose today or an earlier date.");
  if (day < shiftDate(localDate(now), -lookback))
    throw Error("Choose a date within the last 28 days.");
  const [year, month, date] = day.split("-").map(Number);
  const start = new Date(year, month - 1, date);
  const end = new Date(year, month - 1, date + 1);
  return {
    operator: "between" as const,
    startTime: start.toISOString(),
    endTime: new Date(
      Math.max(start.getTime() + 1, Math.min(end.getTime(), now.getTime())),
    ).toISOString(),
  };
}

type Interval = { startTime: string; endTime: string };
export type SleepRecord = Interval & {
  metadata?: { id?: string; dataOrigin?: string; lastModifiedTime?: string };
  stages?: (Interval & { stage: number })[];
};
type Span = readonly [number, number];
const asleep = new Set([2, 4, 5, 6]);

function mergeSpans(spans: Span[]): Span[] {
  const merged: [number, number][] = [];
  for (const [start, end] of [...spans].sort((a, b) => a[0] - b[0])) {
    const previous = merged[merged.length - 1];
    if (previous && start <= previous[1])
      previous[1] = Math.max(previous[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/** Use the wake-up date, count known sleep stages, and merge overlapping
 * intervals so repeated records from the selected source count only once. */
export function sleepForDay(
  records: SleepRecord[],
  day: string,
  source: string,
  syncedAt: number,
  timeZone: string,
): HealthValue | null {
  const spans: Span[] = [];
  const recordIds = new Set<string>();
  let estimated = false;
  for (const record of records) {
    if (record.metadata?.dataOrigin !== source) continue;
    const start = Date.parse(record.startTime),
      end = Date.parse(record.endTime);
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start ||
      end > syncedAt
    )
      continue;
    if (localDate(new Date(end)) !== day) continue;
    const stages =
      record.stages?.filter((stage) => asleep.has(stage.stage)) ?? [];
    const intervals: Span[] = stages.length
      ? stages.map((stage) => [
          Math.max(start, Date.parse(stage.startTime)),
          Math.min(end, Date.parse(stage.endTime)),
        ])
      : [[start, end]];
    // A source without recognised asleep stages supplies a session-duration
    // estimate. Subtract any explicitly awake or out-of-bed intervals.
    let valid = intervals.filter(
      ([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a,
    );
    if (!stages.length) {
      estimated = true;
      for (const stage of record.stages ?? []) {
        if (stage.stage !== 1 && stage.stage !== 3) continue;
        const a = Date.parse(stage.startTime),
          b = Date.parse(stage.endTime);
        if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) continue;
        valid = valid.flatMap(([s, e]): Span[] => {
          if (b <= s || a >= e) return [[s, e]];
          const pieces: Span[] = [
            [s, Math.max(s, a)],
            [Math.min(e, b), e],
          ];
          return pieces.filter(([x, y]) => y > x);
        });
      }
    }
    spans.push(...valid);
    if (record.metadata?.id) recordIds.add(record.metadata.id);
  }
  if (!recordIds.size && !spans.length) return null;
  const value = Math.round(
    mergeSpans(spans).reduce((sum, [a, b]) => sum + b - a, 0) / 60000,
  );
  if (value > 1440)
    throw Error(
      "Sleep records overlap across dates. Review the source in Health Connect.",
    );
  return {
    value,
    source,
    syncedAt,
    timeZone,
    recordIds: [...recordIds],
    estimated,
  };
}
