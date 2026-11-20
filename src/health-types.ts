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
export type HealthDay = Partial<Record<HealthMetric, HealthValue | null>> & {
  workouts?: WatchWorkout[];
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
