import type { WatchWorkout } from "./health-workouts";
export const healthMetrics = [
  "sleep",
  "totalCalories",
  "activeCalories",
  "restingHeartRate",
] as const;
export type HealthMetric = (typeof healthMetrics)[number];
export type HealthPermission =
  | HealthMetric
  | "workouts"
  | "heartRate"
  | "distance"
  | "steps"
  | "elevation";
export type HealthValue = {
  value: number;
  source: string;
  syncedAt: number;
  timeZone: string;
  recordIds: string[];
  estimated: boolean;
};
export type SleepStageSegment = {
  s: number;
  e: number;
  t: "D" | "R" | "L" | "A";
};
export type SleepDetails = {
  asleepMinutes: number;
  inBedMinutes: number;
  awakeMinutes: number;
  deepMinutes: number | null;
  remMinutes: number | null;
  lightMinutes: number | null;
  latencyMinutes: number | null;
  efficiencyPct: number | null;
  bedTime: string | null;
  wakeTime: string | null;
  hypnogram?: SleepStageSegment[];
  source: string;
  syncedAt: number;
};
export type HrZoneMinutes = {
  fatBurn: number;
  cardio: number;
  peak: number;
  source: string;
  syncedAt: number;
};
export type VitalSample = {
  value: number;
  level?: string;
  estimated?: boolean;
  source: string;
  syncedAt: number;
};
export type HealthDay = Partial<Record<HealthMetric, HealthValue | null>> & {
  workouts?: WatchWorkout[];
  sleepDetails?: SleepDetails | null;
  vo2Max?: VitalSample | null;
  hrv?: VitalSample | null;
  steps?: VitalSample | null;
  activeZoneMinutes?: VitalSample | null;
  spO2?: VitalSample | null;
  respiratoryRate?: VitalSample | null;
  weightKg?: VitalSample | null;
  bodyFatPct?: VitalSample | null;
  skinTempDeltaC?: VitalSample | null;
  distanceMeters?: VitalSample | null;
  floors?: VitalSample | null;
  sedentaryMinutes?: VitalSample | null;
  hrZoneMinutes?: HrZoneMinutes | null;
};
export type HealthHistory = {
  days: Record<string, HealthDay>;
  syncedAt: number;
};
export type HealthStatus = "available" | "updateRequired" | "unavailable";
export type HealthSettings = { enabled: boolean; source: string | null };
export type HealthAdapter = {
  status: () => Promise<HealthStatus>;
  permissions: (request?: boolean) => Promise<HealthPermission[]>;
  sources: (permissions: HealthPermission[]) => Promise<string[]>;
  read: (
    dates: string[],
    source: string,
    permissions: HealthPermission[],
  ) => Promise<HealthHistory>;
  settings: () => void;
};
