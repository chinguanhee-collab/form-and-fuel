import { restingHeartRateForDay, workoutsForDay } from "./health-workouts";
import type {
  Permission,
  RecordType,
  RecordResult,
} from "react-native-health-connect";
import { healthDates, healthDayRange, sleepForDay } from "./health-core";
import { shiftDate } from "./model";
import type {
  HealthAdapter,
  HealthDay,
  HealthPermission,
  HealthValue,
} from "./health-types";

export type HealthClient = Pick<
  typeof import("react-native-health-connect"),
  | "aggregateRecord"
  | "getGrantedPermissions"
  | "getSdkStatus"
  | "initialize"
  | "openHealthConnectSettings"
  | "readRecords"
  | "requestPermission"
  | "SdkAvailabilityStatus"
>;

export function createHealthAdapter(client: HealthClient): HealthAdapter {
  const {
    aggregateRecord,
    getGrantedPermissions,
    getSdkStatus,
    initialize,
    openHealthConnectSettings,
    readRecords,
    requestPermission,
    SdkAvailabilityStatus,
  } = client;
  const requested: Record<HealthPermission, Permission> = {
    restingHeartRate: { accessType: "read", recordType: "RestingHeartRate" },
    workouts: { accessType: "read", recordType: "ExerciseSession" },
    heartRate: { accessType: "read", recordType: "HeartRate" },
    distance: { accessType: "read", recordType: "Distance" },
    steps: { accessType: "read", recordType: "Steps" },
    elevation: { accessType: "read", recordType: "ElevationGained" },
    sleep: { accessType: "read", recordType: "SleepSession" },
    totalCalories: { accessType: "read", recordType: "TotalCaloriesBurned" },
    activeCalories: { accessType: "read", recordType: "ActiveCaloriesBurned" },
  };

  async function ensureReady() {
    if (
      (await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE ||
      !(await initialize())
    ) {
      throw Error(
        "Health Connect needs to be installed or updated before you can connect.",
      );
    }
  }

  async function permissions(request = false): Promise<HealthPermission[]> {
    await ensureReady();
    const granted = request
      ? await requestPermission(Object.values(requested))
      : await getGrantedPermissions();
    return (Object.keys(requested) as HealthPermission[]).filter((metric) =>
      granted.some(
        (permission) =>
          "recordType" in permission &&
          permission.recordType === requested[metric].recordType &&
          permission.accessType === "read",
      ),
    );
  }

  async function readAll<T extends RecordType>(
    type: T,
    range: ReturnType<typeof healthDayRange>,
    source?: string,
  ): Promise<RecordResult<T>[]> {
    const records: RecordResult<T>[] = [];
    const tokens = new Set<string>();
    let pageToken: string | undefined;
    do {
      const result = await readRecords(type, {
        timeRangeFilter: range,
        ...(source ? { dataOriginFilter: [source] } : {}),
        pageSize: 500,
        ascendingOrder: true,
        ...(pageToken ? { pageToken } : {}),
      });
      records.push(...result.records);
      pageToken = result.pageToken;
      if (pageToken) {
        if (tokens.has(pageToken) || tokens.size >= 100) {
          throw Error(
            "Health Connect returned an incomplete record list. Try syncing again.",
          );
        }
        tokens.add(pageToken);
      }
    } while (pageToken);
    return records;
  }

  return {
    async status() {
      const status = await getSdkStatus();
      return status === SdkAvailabilityStatus.SDK_AVAILABLE
        ? "available"
        : status ===
            SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED
          ? "updateRequired"
          : "unavailable";
    },
    permissions,
    async sources(granted) {
      const now = new Date();
      const range = {
        ...healthDayRange(healthDates()[0], now),
        endTime: now.toISOString(),
      };
      const packages = new Set<string>();
      if (granted.includes("sleep")) {
        const records = await readAll("SleepSession", range);
        for (const record of records)
          if (record.metadata?.dataOrigin)
            packages.add(record.metadata.dataOrigin);
      }
      for (const [metric, type] of [
        ["totalCalories", "TotalCaloriesBurned"],
        ["activeCalories", "ActiveCaloriesBurned"],
        ["heartRate", "HeartRate"],
      ] as const) {
        if (!granted.includes(metric)) continue;
        try {
          const result = await aggregateRecord({
            recordType: type,
            timeRangeFilter: range,
          });
          for (const source of result.dataOrigins ?? []) packages.add(source);
          if (type === "HeartRate" && (result.dataOrigins?.length ?? 0) > 0) {
            continue;
          }
        } catch {
          if (type !== "HeartRate") throw Error("Health Connect aggregation failed.");
        }
        if (type === "HeartRate") {
          for (const record of await readAll(type, range))
            if (record.metadata?.dataOrigin)
              packages.add(record.metadata.dataOrigin);
        }
      }
      for (const [metric, type] of [
        ["restingHeartRate", "RestingHeartRate"],
        ["workouts", "ExerciseSession"],
      ] as const) {
        if (!granted.includes(metric)) continue;
        for (const record of await readAll(type, range))
          if (record.metadata?.dataOrigin)
            packages.add(record.metadata.dataOrigin);
      }
      return [...packages].sort();
    },
    async read(dates, source, requestedMetrics) {
      if (!source || !dates.length)
        throw Error("Choose a data source before syncing.");
      const granted = (await permissions()).filter((metric) =>
        requestedMetrics.includes(metric),
      );
      if (!granted.length)
        throw Error(
          "Health Connect permission is off. Open permissions to reconnect.",
        );
      const now = new Date();
      const syncedAt = now.getTime();
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const ordered = [...new Set(dates)].sort();
      ordered.forEach((date) => healthDayRange(date, now));
      const range = {
        ...healthDayRange(shiftDate(ordered[0], -1), now, 29),
        endTime: healthDayRange(ordered[ordered.length - 1], now).endTime,
      };
      const sleep = granted.includes("sleep")
        ? await readAll("SleepSession", range, source)
        : [];
      const resting = granted.includes("restingHeartRate")
        ? await readAll("RestingHeartRate", range, source)
        : [];
      const workouts = granted.includes("workouts")
        ? await readAll("ExerciseSession", range, source)
        : [];
      // A session starting on the selected day may finish after midnight.
      // Only fetch high-frequency HR/Distance/Steps/Elevation when workouts exist.
      const completedWorkoutSpans = workouts
        .map((w) => ({
          start: Date.parse(w.startTime),
          end: Date.parse(w.endTime),
        }))
        .filter(
          (w) =>
            Number.isFinite(w.start) &&
            Number.isFinite(w.end) &&
            w.end > w.start &&
            w.end <= syncedAt,
        );
      const heartRange = completedWorkoutSpans.length
        ? {
            operator: "between" as const,
            startTime: new Date(
              Math.min(...completedWorkoutSpans.map((w) => w.start)),
            ).toISOString(),
            endTime: new Date(
              Math.max(...completedWorkoutSpans.map((w) => w.end)),
            ).toISOString(),
          }
        : range;
      const hasWorkouts = completedWorkoutSpans.length > 0;
      const hearts =
        hasWorkouts && granted.includes("workouts") && granted.includes("heartRate")
          ? await readAll("HeartRate", heartRange, source)
          : [];
      const distances =
        hasWorkouts && granted.includes("workouts") && granted.includes("distance")
          ? await readAll("Distance", heartRange, source)
          : [];
      const steps =
        hasWorkouts && granted.includes("workouts") && granted.includes("steps")
          ? await readAll("Steps", heartRange, source)
          : [];
      const elevations =
        hasWorkouts && granted.includes("workouts") && granted.includes("elevation")
          ? await readAll("ElevationGained", heartRange, source)
          : [];
      const days: Record<string, HealthDay> = {};
      for (const date of ordered) {
        const day: HealthDay = {};
        if (granted.includes("restingHeartRate"))
          day.restingHeartRate = restingHeartRateForDay(
            resting,
            date,
            source,
            syncedAt,
            timeZone,
          );
        if (granted.includes("workouts"))
          day.workouts = workoutsForDay(
            workouts,
            hearts,
            date,
            source,
            syncedAt,
            { distances, steps, elevations },
          );
        if (granted.includes("sleep"))
          day.sleep = sleepForDay(sleep, date, source, syncedAt, timeZone);
        const timeRangeFilter = healthDayRange(date, now);
        for (const metric of ["totalCalories", "activeCalories"] as const) {
          if (!granted.includes(metric)) continue;
          const result =
            metric === "totalCalories"
              ? await aggregateRecord({
                  recordType: "TotalCaloriesBurned",
                  timeRangeFilter,
                  dataOriginFilter: [source],
                })
              : await aggregateRecord({
                  recordType: "ActiveCaloriesBurned",
                  timeRangeFilter,
                  dataOriginFilter: [source],
                });
          const value =
            "ENERGY_TOTAL" in result
              ? result.ENERGY_TOTAL?.inKilocalories
              : result.ACTIVE_CALORIES_TOTAL?.inKilocalories;
          if (value == null || !(result.dataOrigins ?? []).includes(source)) {
            day[metric] = null;
            continue;
          }
          if (!Number.isFinite(value) || value < 0 || value > 30000) {
            throw Error(
              "The source returned an unexpected calorie value. Check Health Connect and try again.",
            );
          }
          const entry: HealthValue = {
            value: Math.round(value),
            source,
            syncedAt,
            timeZone,
            recordIds: [],
            estimated: false,
          };
          day[metric] = entry;
        }
        days[date] = day;
      }
      if (Intl.DateTimeFormat().resolvedOptions().timeZone !== timeZone) {
        throw Error("Your time zone changed during sync. Try syncing again.");
      }
      return { days, syncedAt };
    },
    settings: openHealthConnectSettings,
  };
}
