import { shiftDate, validDate } from "./model";
import type { HealthHistory, HealthValue } from "./health-types";
import type { WatchWorkout } from "./health-workouts";
import {
  GOOGLE_HEALTH_SOURCE,
  GoogleHealthError,
  googleHealthJson,
  readGoogleRestingHeartRate,
} from "./google-health";
import {
  extractSleepSpanDetails,
  mergeSleepDetails,
  readGoogleBodyFat,
  readGoogleDailyHrZones,
  readGoogleDailyHrv,
  readGoogleDailyRespiratoryRate,
  readGoogleDailyRollupVital,
  readGoogleDailySkinTemp,
  readGoogleDailySpO2,
  readGoogleDailyVo2Max,
  readGoogleWeight,
  type SleepSpanDetail,
} from "./google-health-vitals";
type Json = Record<string, unknown>;
const object = (v: unknown): v is Json =>
  !!v && typeof v === "object" && !Array.isArray(v);
const root = "https://health.googleapis.com/v4/users/me/dataTypes/";
const family = "users/me/dataSourceFamilies/google-sources";
function dateObject(value: unknown): string {
  if (!object(value)) throw new GoogleHealthError("response");
  const date = `${value.year}-${String(value.month).padStart(2, "0")}-${String(value.day).padStart(2, "0")}`;
  if (!validDate(date)) throw new GoogleHealthError("response");
  return date;
}
const civil = (date: string) => ({
  date: Object.fromEntries(
    ["year", "month", "day"].map((key, i) => [key, Number(date.split("-")[i])]),
  ),
});
function amount(value: unknown, max: number): number {
  if (
    (typeof value !== "number" &&
      !(typeof value === "string" && /^\d+(\.\d+)?$/.test(value))) ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0 ||
    Number(value) > max
  )
    throw new GoogleHealthError("response");
  return Number(value);
}
function optionalAmount(value: unknown, max: number): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (
    typeof value !== "number" &&
    !(typeof value === "string" && /^\d+(\.\d+)?$/.test(value))
  )
    return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) return undefined;
  return n;
}
function seconds(value: unknown): number {
  if (typeof value !== "string" || !/^\d+(\.\d+)?s$/.test(value))
    throw new GoogleHealthError("response");
  return Number(value.slice(0, -1));
}
function interval(value: unknown) {
  if (
    !object(value) ||
    typeof value.startTime !== "string" ||
    typeof value.endTime !== "string"
  )
    throw new GoogleHealthError("response");
  const start = Date.parse(value.startTime),
    end = Date.parse(value.endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    throw new GoogleHealthError("response");
  return {
    raw: value,
    start,
    end,
    startTime: value.startTime,
    endTime: value.endTime,
  };
}
function sessionDate(value: Json, end: boolean) {
  const civilTime = value[end ? "civilEndTime" : "civilStartTime"];
  if (object(civilTime)) return dateObject(civilTime.date);
  // Date follows the source's UTC offset even when the browser is elsewhere.
  const timestamp = value[end ? "endTime" : "startTime"];
  const offset = value[end ? "endUtcOffset" : "startUtcOffset"];
  if (
    typeof offset !== "string" ||
    !/^-?\d+(\.\d+)?s$/.test(offset) ||
    typeof timestamp !== "string"
  )
    throw new GoogleHealthError("response");
  return new Date(Date.parse(timestamp) + Number(offset.slice(0, -1)) * 1000)
    .toISOString()
    .slice(0, 10);
}
const healthValue = (
  value: number,
  syncedAt: number,
  ids: string[],
): HealthValue => ({
  value: Math.round(value),
  source: GOOGLE_HEALTH_SOURCE,
  syncedAt,
  timeZone: "Google Health civil date",
  recordIds: ids,
  estimated: false,
});

async function reconciled(
  type: string,
  filter: string,
  token: string,
  signal?: AbortSignal,
  request = fetch,
): Promise<Json[]> {
  const result: Json[] = [],
    seen = new Set<string>();
  let pageToken = "";
  do {
    const query = new URLSearchParams({
      filter,
      pageSize: "25",
      dataSourceFamily: family,
      ...(pageToken ? { pageToken } : {}),
    });
    const body = await googleHealthJson(
      `${root}${type}/dataPoints:reconcile?${query}`,
      token,
      signal,
      request,
    );
    if (
      body.dataPoints !== undefined &&
      (!Array.isArray(body.dataPoints) || !body.dataPoints.every(object))
    )
      throw new GoogleHealthError("response");
    result.push(...((body.dataPoints ?? []) as Json[]));
    if (
      body.nextPageToken !== undefined &&
      typeof body.nextPageToken !== "string"
    )
      throw new GoogleHealthError("response");
    pageToken = (body.nextPageToken as string) || "";
    if (pageToken && (seen.has(pageToken) || seen.size >= 100))
      throw new GoogleHealthError("response");
    seen.add(pageToken);
  } while (pageToken);
  return result;
}

export function parseGoogleSessions(
  points: Json[],
  type: "sleep" | "exercise",
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = Object.fromEntries(
    dates.map((d) => [
      d,
      type === "sleep" ? { sleep: null } : { workouts: [] },
    ]),
  );
  const seen = new Set<string>(),
    spans: Record<string, (SleepSpanDetail & { id: string })[]> = {};
  for (const point of points) {
    const entry = point[type];
    if (
      !object(entry) ||
      typeof point.dataPointName !== "string" ||
      !point.dataPointName
    )
      throw new GoogleHealthError("response");
    if (seen.has(point.dataPointName)) continue;
    seen.add(point.dataPointName);
    const span = interval(entry.interval),
      date = sessionDate(span.raw, type === "sleep");
    if (!dates.includes(date) || span.end > syncedAt) continue;
    if (type === "sleep") {
      // Use minutes actually asleep, not time in bed (which includes awakenings).
      if (!object(entry.summary) || entry.summary.minutesAsleep === undefined)
        continue;
      const minutes = amount(entry.summary.minutesAsleep, 1440);
      if (minutes > (span.end - span.start) / 60000 + 1)
        throw new GoogleHealthError("response");
      (spans[date] ??= []).push({
        ...extractSleepSpanDetails(entry, span, minutes),
        id: point.dataPointName,
      });
    } else {
      const metrics = object(entry.metricsSummary) ? entry.metricsSummary : {};
      const duration =
        entry.activeDuration === undefined
          ? (span.end - span.start) / 1000
          : seconds(entry.activeDuration);
      if (duration > (span.end - span.start) / 1000 + 1)
        throw new GoogleHealthError("response");
      const average =
        metrics.averageHeartRateBeatsPerMinute === undefined
          ? undefined
          : Math.round(amount(metrics.averageHeartRateBeatsPerMinute, 300));
      const durationMinutes = Math.round(duration / 60);
      const elapsedMinutes = Math.round((span.end - span.start) / 60000);
      const distMm = optionalAmount(metrics.distanceMillimeters, 500_000_000);
      const distM = optionalAmount(metrics.distanceMeters, 500_000);
      const distanceMeters =
        distMm !== undefined
          ? Math.round(distMm / 100) / 10
          : distM !== undefined
            ? Math.round(distM * 10) / 10
            : undefined;
      const rawSteps = optionalAmount(metrics.steps, 250_000);
      const steps = rawSteps === undefined ? undefined : Math.round(rawSteps);
      const elevMm = optionalAmount(
        metrics.elevationGainMillimeters,
        30_000_000,
      );
      const elevM = optionalAmount(metrics.elevationGainMeters, 30_000);
      const elevationGainMeters =
        elevMm !== undefined
          ? Math.round(elevMm / 1000)
          : elevM !== undefined
            ? Math.round(elevM)
            : undefined;
      const workout: WatchWorkout = {
        id: point.dataPointName,
        source: GOOGLE_HEALTH_SOURCE,
        title:
          typeof entry.displayName === "string" && entry.displayName
            ? entry.displayName
            : "Workout",
        exerciseType: 0,
        startTime: span.startTime,
        endTime: span.endTime,
        durationMinutes,
        ...(elapsedMinutes > durationMinutes ? { elapsedMinutes } : {}),
        heartRate: null,
        ...(metrics.caloriesKcal === undefined
          ? {}
          : { caloriesKcal: amount(metrics.caloriesKcal, 30000) }),
        ...(average ? { averageHeartRate: average } : {}),
        ...(distanceMeters !== undefined && distanceMeters > 0
          ? { distanceMeters }
          : {}),
        ...(steps !== undefined && steps > 0 ? { steps } : {}),
        ...(elevationGainMeters !== undefined && elevationGainMeters > 0
          ? { elevationGainMeters }
          : {}),
      };
      days[date].workouts!.push(workout);
    }
  }
  for (const [date, list] of Object.entries(spans)) {
    list.sort((a, b) => a.start - b.start);
    if (list.some((span, i) => i > 0 && span.start < list[i - 1].end))
      throw new GoogleHealthError("response");
    const total = list.reduce((sum, s) => sum + s.asleepMinutes, 0);
    if (total > 1440) throw new GoogleHealthError("response");
    days[date].sleep = healthValue(
      total,
      syncedAt,
      list.map((s) => s.id),
    );
    days[date].sleepDetails = mergeSleepDetails(
      list,
      GOOGLE_HEALTH_SOURCE,
      syncedAt,
    );
  }
  return { days, syncedAt };
}

export async function readGoogleHealth(
  token: string,
  googleUserId: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
) {
  if (!dates.length || dates.length > 7 || dates.some((d) => !validDate(d)))
    throw new GoogleHealthError("date");
  const syncedAt = Date.now();
  const identity = await googleHealthJson(
    "https://openidconnect.googleapis.com/v1/userinfo",
    token,
    signal,
    request,
  );
  if (identity.sub !== googleUserId) throw new GoogleHealthError("account");
  const sorted = [...dates].sort(),
    start = sorted[0],
    end = shiftDate(sorted[sorted.length - 1], 1);
  const history: HealthHistory = { days: {}, syncedAt };
  const unavailable: string[] = [];
  async function stream(label: string, read: () => Promise<HealthHistory>) {
    try {
      const patch = await read();
      for (const [date, day] of Object.entries(patch.days))
        history.days[date] = { ...history.days[date], ...day };
    } catch (error) {
      // Partial scope consent must preserve the other permitted streams and old imports.
      if (error instanceof GoogleHealthError && error.code === "permission")
        unavailable.push(label);
      else {
        if (error instanceof GoogleHealthError && !error.operation)
          error.operation = label;
        throw error;
      }
    }
  }
  async function optionalStream(read: () => Promise<HealthHistory>) {
    try {
      const patch = await read();
      for (const [date, day] of Object.entries(patch.days)) {
        const nonNull = Object.fromEntries(
          Object.entries(day).filter(([, value]) => value != null),
        );
        if (Object.keys(nonNull).length)
          history.days[date] = { ...history.days[date], ...nonNull };
      }
    } catch (error) {
      if (
        error instanceof GoogleHealthError &&
        ["permission", "unlinked", "query", "response"].includes(error.code)
      )
        return;
      if (error instanceof GoogleHealthError) return;
      throw error;
    }
  }
  await Promise.all([
    stream("Resting heart rate", () =>
      readGoogleRestingHeartRate(
        token,
        googleUserId,
        dates,
        signal,
        request,
        true,
      ),
    ),
    ...(["sleep", "exercise"] as const).map((type) => {
      const field =
        type === "sleep"
          ? "sleep.interval.civil_end_time"
          : "exercise.interval.civil_start_time";
      return stream(type === "sleep" ? "Sleep" : "Workouts", async () =>
        parseGoogleSessions(
          await reconciled(
            type,
            `${field} >= "${start}" AND ${field} < "${end}"`,
            token,
            signal,
            request,
          ),
          type,
          dates,
          syncedAt,
        ),
      );
    }),
    ...(
      [
        ["total-calories", "totalCalories", "totalCalories"],
        ["active-energy-burned", "activeEnergyBurned", "activeCalories"],
      ] as const
    ).map(([type, key, metric]) =>
      stream(
        metric === "totalCalories" ? "Total calories" : "Active calories",
        async () => {
          const body = await googleHealthJson(
            `${root}${type}/dataPoints:dailyRollUp`,
            token,
            signal,
            request,
            {
              range: { start: civil(start), end: civil(end) },
              windowSizeDays: 1,
              pageSize: 14,
              dataSourceFamily: family,
            },
          );
          if (
            body.rollupDataPoints !== undefined &&
            !Array.isArray(body.rollupDataPoints)
          )
            throw new GoogleHealthError("response");
          const days: HealthHistory["days"] = Object.fromEntries(
            dates.map((d) => [d, { [metric]: null }]),
          );
          const seen = new Set<string>();
          for (const point of (body.rollupDataPoints ?? []) as unknown[]) {
            if (!object(point) || !object(point.civilStartTime))
              throw new GoogleHealthError("response");
            const date = dateObject(point.civilStartTime.date);
            if (!dates.includes(date)) continue;
            if (seen.has(date)) throw new GoogleHealthError("response");
            seen.add(date);
            if (point[key] === undefined) continue;
            if (!object(point[key])) throw new GoogleHealthError("response");
            days[date][metric] = healthValue(
              amount(point[key].kcalSum, 30000),
              syncedAt,
              [],
            );
          }
          return { days, syncedAt };
        },
      ),
    ),
    optionalStream(() =>
      readGoogleDailyVo2Max(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleDailyHrv(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleDailyRollupVital(
        token,
        dates,
        {
          dataType: "steps",
          metric: "steps",
          fieldKey: "steps",
          sumKeys: ["countSum", "stepsSum"],
          max: 250000,
        },
        signal,
        request,
        syncedAt,
      ),
    ),
    optionalStream(() =>
      readGoogleDailyRollupVital(
        token,
        dates,
        {
          dataType: "active-zone-minutes",
          metric: "activeZoneMinutes",
          fieldKey: "activeZoneMinutes",
          sumKeys: ["minutesSum", "countSum", "totalMinutes"],
          max: 1440,
        },
        signal,
        request,
        syncedAt,
      ),
    ),
    optionalStream(() =>
      readGoogleDailySpO2(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleDailyRespiratoryRate(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleWeight(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleBodyFat(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleDailySkinTemp(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleDailyHrZones(token, dates, signal, request, syncedAt),
    ),
    optionalStream(() =>
      readGoogleDailyRollupVital(
        token,
        dates,
        {
          dataType: "distance",
          metric: "distanceMeters",
          fieldKey: "distance",
          sumKeys: ["millimetersSum", "metersSum"],
          max: 500000,
          divisor: 1000,
        },
        signal,
        request,
        syncedAt,
      ),
    ),
    optionalStream(() =>
      readGoogleDailyRollupVital(
        token,
        dates,
        {
          dataType: "floors",
          metric: "floors",
          fieldKey: "floors",
          sumKeys: ["countSum", "floorsSum"],
          max: 2000,
        },
        signal,
        request,
        syncedAt,
      ),
    ),
    optionalStream(() =>
      readGoogleDailyRollupVital(
        token,
        dates,
        {
          dataType: "sedentary-period",
          metric: "sedentaryMinutes",
          fieldKey: "sedentaryPeriod",
          sumKeys: ["durationSum"],
          max: 1440,
          divisor: 60,
        },
        signal,
        request,
        syncedAt,
      ),
    ),
  ]);
  if (unavailable.length === 5) throw new GoogleHealthError("permission");
  return { history, unavailable };
}
