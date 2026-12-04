import { shiftDate, validDate } from "./model";
import type { HealthHistory, SleepDetails, VitalSample } from "./health-types";
import {
  GOOGLE_HEALTH_SOURCE,
  GoogleHealthError,
  googleHealthJson,
} from "./google-health";

type Json = Record<string, unknown>;
const object = (v: unknown): v is Json =>
  !!v && typeof v === "object" && !Array.isArray(v);

const ROOT = "https://health.googleapis.com/v4/users/me/dataTypes/";
const FAMILY = "users/me/dataSourceFamilies/google-sources";

function parseNum(value: unknown, min: number, max: number): number | null {
  if (
    typeof value !== "number" &&
    !(typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim()))
  )
    return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function parseOptionalInt(value: unknown, max: number): number | null {
  const n = parseNum(value, 0, max);
  return n === null ? null : Math.round(n);
}

function parseDateValue(value: unknown): string | null {
  if (typeof value === "string") {
    const slice = value.slice(0, 10);
    return validDate(slice) ? slice : null;
  }
  if (!object(value)) return null;
  const year = Number(value.year);
  const month = Number(value.month);
  const day = Number(value.day);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  )
    return null;
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return validDate(iso) ? iso : null;
}

const civil = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return { date: { year, month, day } };
};

export type SleepScoreBreakdown = {
  total: number;
  durationScore: number;
  restorativeScore: number;
  efficiencyScore: number;
  efficiencyPct: number;
  quality: "Optimal" | "Good" | "Fair" | "Needs rest";
  qualityColor: string;
};

/**
 * Computes a 0–100 Sleep Score from sleep duration, efficiency, latency, and
 * restorative stage balance (Deep + REM).
 */
export function computeSleepScore(input: {
  asleepMinutes: number;
  inBedMinutes?: number | null;
  deepMinutes?: number | null;
  remMinutes?: number | null;
  awakeMinutes?: number | null;
  latencyMinutes?: number | null;
  targetMinutes?: number | null;
}): SleepScoreBreakdown {
  const asleep = Math.max(0, input.asleepMinutes);
  const goal =
    input.targetMinutes && input.targetMinutes > 0 ? input.targetMinutes : 480;
  const durationRatio = Math.min(1, asleep / goal);
  const durationScore =
    asleep <= 0 ? 0 : Math.min(50, Math.round(50 * Math.pow(durationRatio, 0.9)));

  const efficiencyPct =
    input.inBedMinutes && input.inBedMinutes >= asleep && input.inBedMinutes > 0
      ? Math.min(100, Math.round((asleep / input.inBedMinutes) * 100))
      : asleep > 0
        ? 88
        : 0;

  let efficiencyScore = 0;
  if (asleep > 0) {
    if (efficiencyPct >= 92) efficiencyScore = 25;
    else if (efficiencyPct >= 85) efficiencyScore = 21;
    else if (efficiencyPct >= 78) efficiencyScore = 16;
    else if (efficiencyPct >= 70) efficiencyScore = 11;
    else efficiencyScore = Math.max(4, Math.round((efficiencyPct / 70) * 10));

    if ((input.latencyMinutes ?? 0) > 40) efficiencyScore -= 2;
    else if ((input.latencyMinutes ?? 0) > 25) efficiencyScore -= 1;
    if ((input.awakeMinutes ?? 0) > 60) efficiencyScore -= 1;
    efficiencyScore = Math.max(2, Math.min(25, efficiencyScore));
  }

  let restorativeScore = 0;
  if (asleep > 0) {
    if (input.deepMinutes != null || input.remMinutes != null) {
      const deep = Math.max(0, input.deepMinutes ?? 0);
      const rem = Math.max(0, input.remMinutes ?? 0);
      const restorativeShare = (deep + rem) / Math.max(1, asleep);
      const deepShare = deep / Math.max(1, asleep);
      restorativeScore = Math.min(
        25,
        Math.round((restorativeShare / 0.4) * 23) + (deepShare >= 0.13 ? 2 : 0),
      );
    } else {
      // Manual or stage-less logs estimate restorative score proportionally.
      restorativeScore = Math.min(
        22,
        Math.round(durationRatio * 14 + (efficiencyScore / 25) * 8),
      );
    }
  }

  const total = Math.max(
    0,
    Math.min(100, durationScore + efficiencyScore + restorativeScore),
  );
  const quality =
    total >= 85
      ? "Optimal"
      : total >= 70
        ? "Good"
        : total >= 55
          ? "Fair"
          : "Needs rest";
  const qualityColor =
    total >= 85
      ? "#8dcfa5"
      : total >= 70
        ? "#b7a0df"
        : total >= 55
          ? "#e6bc72"
          : "#f2777e";

  return {
    total,
    durationScore,
    restorativeScore,
    efficiencyScore,
    efficiencyPct,
    quality,
    qualityColor,
  };
}

export function vo2FitnessBand(
  vo2Max: number,
  sex: "male" | "female" = "male",
): {
  label: "Superior" | "Excellent" | "Good" | "Fair";
  color: string;
  index: 0 | 1 | 2 | 3;
} {
  const [fairMax, goodMax, excMax] =
    sex === "female" ? [32, 39, 46] : [38, 46, 53];
  if (vo2Max >= excMax)
    return { label: "Superior", color: "#8dcfa5", index: 3 };
  if (vo2Max >= goodMax)
    return { label: "Excellent", color: "#76c6cb", index: 2 };
  if (vo2Max >= fairMax)
    return { label: "Good", color: "#e6bc72", index: 1 };
  return { label: "Fair", color: "#efa474", index: 0 };
}

export type SleepSpanDetail = {
  start: number;
  end: number;
  startTime: string;
  endTime: string;
  asleepMinutes: number;
  inBedMinutes: number;
  awakeMinutes: number;
  deepMinutes: number | null;
  remMinutes: number | null;
  lightMinutes: number | null;
  latencyMinutes: number | null;
};

export function extractSleepSpanDetails(
  entry: Json,
  span: { start: number; end: number; startTime: string; endTime: string },
  asleepMinutes: number,
): SleepSpanDetail {
  const summary = object(entry.summary) ? entry.summary : {};
  const elapsedMin = Math.max(
    asleepMinutes,
    Math.round((span.end - span.start) / 60000),
  );
  const inBedRaw = parseOptionalInt(summary.minutesInSleepPeriod, 1440);
  const inBedMinutes =
    inBedRaw !== null && inBedRaw >= asleepMinutes
      ? inBedRaw
      : Math.min(1440, elapsedMin);
  const latencyMinutes = parseOptionalInt(summary.minutesToFallAsleep, 600);

  let deepMinutes: number | null = null;
  let remMinutes: number | null = null;
  let lightMinutes: number | null = null;
  let summaryAwake: number | null = null;

  if (Array.isArray(summary.stagesSummary)) {
    for (const rawStage of summary.stagesSummary) {
      if (!object(rawStage) || typeof rawStage.type !== "string") continue;
      const mins = parseOptionalInt(rawStage.minutes, 1440);
      if (mins === null) continue;
      const kind = rawStage.type.toUpperCase();
      if (kind === "DEEP") deepMinutes = (deepMinutes ?? 0) + mins;
      else if (kind === "REM") remMinutes = (remMinutes ?? 0) + mins;
      else if (kind === "LIGHT") lightMinutes = (lightMinutes ?? 0) + mins;
      else if (kind === "AWAKE") summaryAwake = (summaryAwake ?? 0) + mins;
    }
  } else if (Array.isArray(entry.stages) && entry.stages.length > 0) {
    for (const rawStage of entry.stages) {
      if (
        !object(rawStage) ||
        typeof rawStage.type !== "string" ||
        typeof rawStage.startTime !== "string" ||
        typeof rawStage.endTime !== "string"
      )
        continue;
      const s = Date.parse(rawStage.startTime);
      const e = Date.parse(rawStage.endTime);
      if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
      const mins = Math.round((e - s) / 60000);
      const kind = rawStage.type.toUpperCase();
      if (kind === "DEEP") deepMinutes = (deepMinutes ?? 0) + mins;
      else if (kind === "REM") remMinutes = (remMinutes ?? 0) + mins;
      else if (kind === "LIGHT") lightMinutes = (lightMinutes ?? 0) + mins;
      else if (kind === "AWAKE") summaryAwake = (summaryAwake ?? 0) + mins;
    }
  }

  const awakeRaw = parseOptionalInt(summary.minutesAwake, 1440);
  const awakeMinutes =
    awakeRaw ??
    summaryAwake ??
    Math.max(0, Math.min(1440, inBedMinutes - asleepMinutes));

  return {
    start: span.start,
    end: span.end,
    startTime: span.startTime,
    endTime: span.endTime,
    asleepMinutes,
    inBedMinutes,
    awakeMinutes,
    deepMinutes,
    remMinutes,
    lightMinutes,
    latencyMinutes,
  };
}

function sumNullable(values: (number | null)[]): number | null {
  const present = values.filter((v): v is number => v !== null);
  if (!present.length) return null;
  return Math.min(
    1440,
    present.reduce((sum, v) => sum + v, 0),
  );
}

export function mergeSleepDetails(
  spans: SleepSpanDetail[],
  source: string,
  syncedAt: number,
): SleepDetails {
  const ordered = [...spans].sort((a, b) => a.start - b.start);
  const asleepMinutes = Math.min(
    1440,
    ordered.reduce((sum, s) => sum + s.asleepMinutes, 0),
  );
  const inBedMinutes = Math.min(
    1440,
    Math.max(
      asleepMinutes,
      ordered.reduce((sum, s) => sum + s.inBedMinutes, 0),
    ),
  );
  const awakeMinutes = Math.min(
    1440,
    ordered.reduce((sum, s) => sum + s.awakeMinutes, 0),
  );
  const efficiencyPct =
    inBedMinutes > 0
      ? Math.min(100, Math.round((asleepMinutes / inBedMinutes) * 100))
      : null;

  return {
    asleepMinutes,
    inBedMinutes,
    awakeMinutes,
    deepMinutes: sumNullable(ordered.map((s) => s.deepMinutes)),
    remMinutes: sumNullable(ordered.map((s) => s.remMinutes)),
    lightMinutes: sumNullable(ordered.map((s) => s.lightMinutes)),
    latencyMinutes: ordered[0]?.latencyMinutes ?? null,
    efficiencyPct,
    bedTime: ordered[0]?.startTime ?? null,
    wakeTime: ordered[ordered.length - 1]?.endTime ?? null,
    source,
    syncedAt,
  };
}

export function parseDailyVo2Max(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of points) {
    if (!object(raw)) continue;
    const entry = object(raw.dailyVo2Max)
      ? raw.dailyVo2Max
      : object(raw.vo2Max)
        ? raw.vo2Max
        : null;
    if (!entry) continue;
    const date =
      parseDateValue(entry.date) ??
      parseDateValue(
        object(raw.civilStartTime) ? raw.civilStartTime.date : undefined,
      ) ??
      parseDateValue(entry.sampleTime);
    const value = parseNum(entry.vo2Max, 5, 120);
    if (!date || value === null || !dates.includes(date)) continue;
    const level =
      typeof entry.cardioFitnessLevel === "string"
        ? entry.cardioFitnessLevel.slice(0, 40)
        : undefined;
    days[date] = {
      vo2Max: {
        value: Math.round(value * 10) / 10,
        ...(level ? { level } : {}),
        ...(typeof entry.estimated === "boolean"
          ? { estimated: entry.estimated }
          : {}),
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailyHrv(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of points) {
    if (!object(raw) || !object(raw.dailyHeartRateVariability)) continue;
    const entry = raw.dailyHeartRateVariability;
    const date =
      parseDateValue(entry.date) ??
      parseDateValue(
        object(raw.civilStartTime) ? raw.civilStartTime.date : undefined,
      );
    const value =
      parseNum(entry.averageHeartRateVariabilityMilliseconds, 1, 400) ??
      parseNum(
        entry.deepSleepRootMeanSquareOfSuccessiveDifferencesMilliseconds,
        1,
        400,
      ) ??
      parseNum(entry.rmssdMilliseconds, 1, 400);
    if (!date || value === null || !dates.includes(date)) continue;
    days[date] = {
      hrv: {
        value: Math.round(value),
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailySpO2(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of points) {
    if (!object(raw) || !object(raw.dailyOxygenSaturation)) continue;
    const entry = raw.dailyOxygenSaturation;
    const date =
      parseDateValue(entry.date) ??
      parseDateValue(
        object(raw.civilStartTime) ? raw.civilStartTime.date : undefined,
      );
    const value =
      parseNum(entry.averagePercentage, 50, 100) ??
      parseNum(entry.percentage, 50, 100);
    if (!date || value === null || !dates.includes(date)) continue;
    days[date] = {
      spO2: {
        value: Math.round(value * 10) / 10,
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailyRespiratoryRate(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of points) {
    if (!object(raw)) continue;
    const entry = object(raw.dailyRespiratoryRate)
      ? raw.dailyRespiratoryRate
      : object(raw.respiratoryRateSleepSummary)
        ? raw.respiratoryRateSleepSummary
        : null;
    if (!entry) continue;
    const date =
      parseDateValue(entry.date) ??
      parseDateValue(
        object(raw.civilStartTime) ? raw.civilStartTime.date : undefined,
      );
    const value =
      parseNum(entry.breathsPerMinute, 4, 60) ??
      parseNum(entry.averageBreathsPerMinute, 4, 60);
    if (!date || value === null || !dates.includes(date)) continue;
    days[date] = {
      respiratoryRate: {
        value: Math.round(value * 10) / 10,
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailyRollupVital(
  rollupPoints: unknown[],
  metric: "steps" | "activeZoneMinutes",
  fieldKey: string,
  sumKeys: string[],
  max: number,
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of rollupPoints) {
    if (!object(raw) || !object(raw.civilStartTime)) continue;
    const date = parseDateValue(raw.civilStartTime.date);
    if (!date || !dates.includes(date)) continue;
    const bucket = raw[fieldKey];
    if (!object(bucket)) continue;
    let parsed: number | null = null;
    for (const key of sumKeys) {
      parsed = parseNum(bucket[key], 0, max);
      if (parsed !== null) break;
    }
    if (parsed === null) continue;
    const sample: VitalSample = {
      value: Math.round(parsed),
      source: GOOGLE_HEALTH_SOURCE,
      syncedAt,
    };
    days[date] = { [metric]: sample };
  }
  return { days, syncedAt };
}

async function listDailyDataPoints(
  dataType: string,
  filterPrefix: string,
  dates: string[],
  token: string,
  signal?: AbortSignal,
  request = fetch,
): Promise<unknown[]> {
  const sorted = [...dates].sort();
  const filter = `${filterPrefix}.date >= "${sorted[0]}" AND ${filterPrefix}.date < "${shiftDate(sorted[sorted.length - 1], 1)}"`;
  const points: unknown[] = [];
  let pageToken = "";
  const seen = new Set<string>();
  do {
    const query = new URLSearchParams({
      filter,
      pageSize: "100",
      dataSourceFamily: FAMILY,
      ...(pageToken ? { pageToken } : {}),
    });
    const body = await googleHealthJson(
      `${ROOT}${dataType}/dataPoints?${query}`,
      token,
      signal,
      request,
    );
    if (body.dataPoints !== undefined && !Array.isArray(body.dataPoints))
      throw new GoogleHealthError("response", dataType);
    points.push(...((body.dataPoints ?? []) as unknown[]));
    if (
      body.nextPageToken !== undefined &&
      typeof body.nextPageToken !== "string"
    )
      throw new GoogleHealthError("response", dataType);
    pageToken = (body.nextPageToken as string) || "";
    if (pageToken && (seen.has(pageToken) || seen.size >= 20))
      throw new GoogleHealthError("response", dataType);
    seen.add(pageToken);
  } while (pageToken);
  return points;
}

export async function readGoogleDailyVo2Max(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const points = await listDailyDataPoints(
    "daily-vo2-max",
    "daily_vo2_max",
    dates,
    token,
    signal,
    request,
  );
  return parseDailyVo2Max(points, dates, syncedAt);
}

export async function readGoogleDailyHrv(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const points = await listDailyDataPoints(
    "daily-heart-rate-variability",
    "daily_heart_rate_variability",
    dates,
    token,
    signal,
    request,
  );
  return parseDailyHrv(points, dates, syncedAt);
}

export async function readGoogleDailySpO2(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const points = await listDailyDataPoints(
    "daily-oxygen-saturation",
    "daily_oxygen_saturation",
    dates,
    token,
    signal,
    request,
  );
  return parseDailySpO2(points, dates, syncedAt);
}

export async function readGoogleDailyRespiratoryRate(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const points = await listDailyDataPoints(
    "daily-respiratory-rate",
    "daily_respiratory_rate",
    dates,
    token,
    signal,
    request,
  );
  return parseDailyRespiratoryRate(points, dates, syncedAt);
}

export async function readGoogleDailyRollupVital(
  token: string,
  dates: string[],
  config: {
    dataType: string;
    metric: "steps" | "activeZoneMinutes";
    fieldKey: string;
    sumKeys: string[];
    max: number;
  },
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const sorted = [...dates].sort();
  const start = sorted[0];
  const end = shiftDate(sorted[sorted.length - 1], 1);
  const body = await googleHealthJson(
    `${ROOT}${config.dataType}/dataPoints:dailyRollUp`,
    token,
    signal,
    request,
    {
      range: { start: civil(start), end: civil(end) },
      windowSizeDays: 1,
      pageSize: 14,
      dataSourceFamily: FAMILY,
    },
  );
  if (
    body.rollupDataPoints !== undefined &&
    !Array.isArray(body.rollupDataPoints)
  )
    throw new GoogleHealthError("response", config.dataType);
  return parseDailyRollupVital(
    (body.rollupDataPoints ?? []) as unknown[],
    config.metric,
    config.fieldKey,
    config.sumKeys,
    config.max,
    dates,
    syncedAt,
  );
}
