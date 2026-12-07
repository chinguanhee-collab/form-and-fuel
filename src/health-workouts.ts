import { localDate } from "./model";
import type { HealthValue } from "./health-types";

type Metadata = { id?: string; dataOrigin?: string; lastModifiedTime?: string };
type RestRecord = { time: string; beatsPerMinute: number; metadata?: Metadata };
type HeartRecord = {
  samples: { time: string; beatsPerMinute: number }[];
  metadata?: Metadata;
};
type ExerciseRecord = {
  startTime: string;
  endTime: string;
  exerciseType: number;
  title?: string;
  metadata?: Metadata;
};
type DistanceRecord = {
  startTime: string;
  endTime: string;
  distance?: { inMeters?: number };
  metadata?: Metadata;
};
type StepsRecord = {
  startTime: string;
  endTime: string;
  count?: number;
  metadata?: Metadata;
};
type ElevationRecord = {
  startTime: string;
  endTime: string;
  elevation?: { inMeters?: number };
  metadata?: Metadata;
};
export type WorkoutExtras = {
  distances?: DistanceRecord[];
  steps?: StepsRecord[];
  elevations?: ElevationRecord[];
};

export type WatchWorkout = {
  id: string;
  source: string;
  title: string;
  exerciseType: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  elapsedMinutes?: number;
  heartRate: { average: number; peak: number; samples: number } | null;
  caloriesKcal?: number;
  averageHeartRate?: number;
  distanceMeters?: number;
  steps?: number;
  elevationGainMeters?: number;
};

const validBpm = (value: number) =>
  Number.isFinite(value) && value >= 1 && value <= 300;
const types: Record<number, string> = {
  2: "Badminton",
  8: "Cycling",
  9: "Indoor cycling",
  13: "Calisthenics",
  36: "HIIT",
  37: "Hiking",
  53: "Rowing",
  54: "Rowing machine",
  56: "Running",
  57: "Treadmill",
  70: "Strength training",
  71: "Stretching",
  73: "Swimming",
  74: "Pool swimming",
  75: "Table tennis",
  76: "Tennis",
  79: "Walking",
  81: "Weightlifting",
  83: "Yoga",
};

export function watchExerciseTypeName(type: number) {
  return types[type];
}

/** Use an explicitly recorded resting measurement, never the minimum of regular HR. */
export function restingHeartRateForDay(
  records: RestRecord[],
  date: string,
  source: string,
  syncedAt: number,
  timeZone: string,
): HealthValue | null {
  const latest = records
    .filter(
      (record) =>
        record.metadata?.dataOrigin === source &&
        validBpm(record.beatsPerMinute) &&
        Number.isFinite(Date.parse(record.time)) &&
        Date.parse(record.time) <= syncedAt &&
        localDate(new Date(record.time)) === date,
    )
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
  return latest
    ? {
        value: Math.round(latest.beatsPerMinute),
        source,
        syncedAt,
        timeZone,
        recordIds: latest.metadata?.id ? [latest.metadata.id] : [],
        estimated: false,
      }
    : null;
}

/** Sessions belong to their local start date. HR is a sample mean, not a time-weighted average.
 * Keep watch sessions separate from logged sets to avoid double-counting workout totals. */
export function workoutsForDay(
  records: ExerciseRecord[],
  hearts: HeartRecord[],
  date: string,
  source: string,
  syncedAt: number,
  extras?: WorkoutExtras,
): WatchWorkout[] {
  const sessions = new Map<string, ExerciseRecord>();
  for (const record of records) {
    const start = Date.parse(record.startTime),
      end = Date.parse(record.endTime);
    if (
      record.metadata?.dataOrigin !== source ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start ||
      end > syncedAt ||
      localDate(new Date(start)) !== date
    )
      continue;
    const key =
      record.metadata.id || `${source}:${start}:${end}:${record.exerciseType}`;
    const previous = sessions.get(key);
    if (
      !previous ||
      Date.parse(record.metadata.lastModifiedTime || record.endTime) >=
        Date.parse(previous.metadata?.lastModifiedTime || previous.endTime)
    )
      sessions.set(key, record);
  }
  const samples = new Map<number, number>();
  for (const record of hearts) {
    if (record.metadata?.dataOrigin !== source) continue;
    for (const sample of record.samples) {
      const time = Date.parse(sample.time);
      if (
        Number.isFinite(time) &&
        time <= syncedAt &&
        validBpm(sample.beatsPerMinute)
      )
        samples.set(time, sample.beatsPerMinute);
    }
  }
  function sumWindow<T extends { startTime: string; endTime: string; metadata?: Metadata }>(
    list: T[] | undefined,
    start: number,
    end: number,
    extract: (item: T) => number | undefined,
  ): number {
    if (!list?.length) return 0;
    let total = 0;
    for (const item of list) {
      if (item.metadata?.dataOrigin !== source) continue;
      const s = Date.parse(item.startTime);
      const e = Date.parse(item.endTime);
      if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s || e > syncedAt)
        continue;
      if (e <= start || s >= end) continue;
      const val = extract(item);
      if (typeof val === "number" && Number.isFinite(val) && val > 0) {
        const overlap = Math.max(0, Math.min(e, end) - Math.max(s, start));
        const ratio = overlap / (e - s);
        total += val * ratio;
      }
    }
    return total;
  }
  return [...sessions]
    .map(([id, record]) => {
      const start = Date.parse(record.startTime),
        end = Date.parse(record.endTime);
      const bpm = [...samples]
        .filter(([time]) => time >= start && time < end)
        .map(([, value]) => value);
      const distanceMeters = Math.min(
        500000,
        Math.round(
          sumWindow(extras?.distances, start, end, (r) => r.distance?.inMeters) *
            10,
        ) / 10,
      );
      const steps = Math.min(
        250000,
        Math.round(sumWindow(extras?.steps, start, end, (r) => r.count)),
      );
      const elevationGainMeters = Math.min(
        30000,
        Math.round(
          sumWindow(
            extras?.elevations,
            start,
            end,
            (r) => r.elevation?.inMeters,
          ),
        ),
      );
      return {
        id,
        source,
        title:
          record.title?.trim().slice(0, 120) ||
          watchExerciseTypeName(record.exerciseType) ||
          "Workout",
        exerciseType: record.exerciseType,
        startTime: record.startTime,
        endTime: record.endTime,
        durationMinutes: Math.round((end - start) / 60000),
        heartRate: bpm.length
          ? {
              average: Math.round(bpm.reduce((a, b) => a + b, 0) / bpm.length),
              peak: bpm.reduce((peak, value) => Math.max(peak, value), 0),
              samples: bpm.length,
            }
          : null,
        ...(distanceMeters > 0 ? { distanceMeters } : {}),
        ...(steps > 0 ? { steps } : {}),
        ...(elevationGainMeters > 0 ? { elevationGainMeters } : {}),
      };
    })
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
}
