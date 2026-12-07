import { shiftDate, validDate } from "./model";
import type {
  HealthHistory,
  HrZoneMinutes,
  SleepDetails,
  SleepStageSegment,
  VitalSample,
} from "./health-types";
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
  rawStages: { start: number; end: number; t: SleepStageSegment["t"] }[];
};

function stageCode(raw: string): SleepStageSegment["t"] | null {
  const upper = raw.toUpperCase();
  if (upper === "DEEP") return "D";
  if (upper === "REM") return "R";
  if (upper === "LIGHT") return "L";
  if (upper === "AWAKE") return "A";
  return null;
}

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
  const rawStages: SleepSpanDetail["rawStages"] = [];

  if (Array.isArray(entry.stages) && entry.stages.length > 0) {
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
      const code = stageCode(rawStage.type);
      if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s || !code)
        continue;
      rawStages.push({ start: s, end: e, t: code });
    }
  }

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
  } else if (rawStages.length > 0) {
    for (const seg of rawStages) {
      const mins = Math.round((seg.end - seg.start) / 60000);
      if (seg.t === "D") deepMinutes = (deepMinutes ?? 0) + mins;
      else if (seg.t === "R") remMinutes = (remMinutes ?? 0) + mins;
      else if (seg.t === "L") lightMinutes = (lightMinutes ?? 0) + mins;
      else if (seg.t === "A") summaryAwake = (summaryAwake ?? 0) + mins;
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
    rawStages,
  };
}

function buildHypnogram(
  ordered: SleepSpanDetail[],
): SleepStageSegment[] | undefined {
  if (!ordered.length) return undefined;
  const origin = ordered[0].start;
  const all = ordered
    .flatMap((span) => span.rawStages)
    .sort((a, b) => a.start - b.start);
  if (!all.length) return undefined;

  const merged: SleepStageSegment[] = [];
  for (const item of all) {
    const s = Math.max(0, Math.min(1439, Math.round((item.start - origin) / 60000)));
    const e = Math.max(0, Math.min(1440, Math.round((item.end - origin) / 60000)));
    if (e <= s) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.t === item.t && s <= prev.e + 1) {
      prev.e = Math.max(prev.e, e);
    } else if (merged.length < 240) {
      merged.push({ s, e, t: item.t });
    }
  }
  return merged.length ? merged : undefined;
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
  const hypnogram = buildHypnogram(ordered);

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
    ...(hypnogram ? { hypnogram } : {}),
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
      sampleCivilDate(entry);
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

export function computeBodyComposition(
  weightKg: number | null,
  bodyFatPct: number | null,
): { leanMassKg: number | null; fatMassKg: number | null } {
  if (weightKg == null || bodyFatPct == null) {
    return { leanMassKg: null, fatMassKg: null };
  }
  const fatMassKg = Math.round(weightKg * (bodyFatPct / 100) * 10) / 10;
  const leanMassKg = Math.round((weightKg - fatMassKg) * 10) / 10;
  return { leanMassKg, fatMassKg };
}

export function computeDailyReadiness(input: {
  sleepScore?: number | null;
  hrv?: number | null;
  hrvBaseline?: number | null;
  rhr?: number | null;
  rhrBaseline?: number | null;
  skinTempDeltaC?: number | null;
}): {
  score: number;
  label: "Primed" | "Steady" | "Recover";
  color: string;
  summary: string;
} | null {
  let signals = 0;
  let scoreAcc = 0;
  let weightAcc = 0;

  if (input.sleepScore != null) {
    signals++;
    scoreAcc += input.sleepScore * 0.45;
    weightAcc += 0.45;
  }
  if (input.hrv != null) {
    signals++;
    const base = input.hrvBaseline && input.hrvBaseline > 0 ? input.hrvBaseline : input.hrv;
    const hrvPct = Math.min(100, Math.max(35, 80 + ((input.hrv - base) / base) * 100));
    scoreAcc += hrvPct * 0.25;
    weightAcc += 0.25;
  }
  if (input.rhr != null) {
    signals++;
    const base = input.rhrBaseline && input.rhrBaseline > 0 ? input.rhrBaseline : input.rhr;
    const delta = input.rhr - base; // negative = lower RHR = fresher
    const rhrPct = Math.min(100, Math.max(35, 84 - delta * 6));
    scoreAcc += rhrPct * 0.2;
    weightAcc += 0.2;
  }
  if (input.skinTempDeltaC != null) {
    signals++;
    const absTemp = Math.abs(input.skinTempDeltaC);
    const tempPct =
      absTemp <= 0.4 ? 95 : absTemp <= 0.8 ? 78 : Math.max(40, 75 - (absTemp - 0.8) * 35);
    scoreAcc += tempPct * 0.1;
    weightAcc += 0.1;
  }

  if (signals < 2 || weightAcc === 0) return null;
  const score = Math.round(Math.min(100, Math.max(10, scoreAcc / weightAcc)));
  if (score >= 82) {
    return {
      score,
      label: "Primed",
      color: "#8dcfa5",
      summary: "Strong recovery markers — push progressive overload today.",
    };
  }
  if (score >= 64) {
    return {
      score,
      label: "Steady",
      color: "#e6bc72",
      summary: "Normal baseline — stick to your planned working sets.",
    };
  }
  return {
    score,
    label: "Recover",
    color: "#f2777e",
    summary: "Elevated strain or light sleep — keep RPE controlled and prioritize rest.",
  };
}

function sampleTimestampMs(entry: Json): number {
  const sampleTime = object(entry.sampleTime) ? entry.sampleTime : null;
  if (sampleTime && typeof sampleTime.physicalTime === "string") {
    const ms = Date.parse(sampleTime.physicalTime);
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
}

function sampleCivilDate(entry: Json): string | null {
  const sampleTime = object(entry.sampleTime) ? entry.sampleTime : null;
  if (sampleTime) {
    if (object(sampleTime.civilTime)) {
      const civilObj = sampleTime.civilTime;
      const fromCivil = parseDateValue(civilObj.date ?? civilObj);
      if (fromCivil) return fromCivil;
    }
    const directCivil = parseDateValue(sampleTime.civilTime);
    if (directCivil) return directCivil;
    if (typeof sampleTime.physicalTime === "string") {
      const ts = Date.parse(sampleTime.physicalTime);
      const offset = sampleTime.utcOffset;
      if (
        Number.isFinite(ts) &&
        typeof offset === "string" &&
        /^-?\d+(\.\d+)?s$/.test(offset)
      ) {
        return new Date(ts + Number(offset.slice(0, -1)) * 1000)
          .toISOString()
          .slice(0, 10);
      }
      const fallback = parseDateValue(sampleTime.physicalTime);
      if (fallback) return fallback;
    }
  }
  return parseDateValue(entry.date);
}

export function parseDailyWeight(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  const latestMs: Record<string, number> = {};
  for (const raw of points) {
    if (!object(raw) || !object(raw.weight)) continue;
    const entry = raw.weight;
    const date = sampleCivilDate(entry);
    if (!date || !dates.includes(date)) continue;
    const grams = parseNum(entry.weightGrams, 20000, 350000);
    const kg = grams !== null ? grams / 1000 : parseNum(entry.weightKg, 20, 350);
    if (kg === null) continue;
    const ts = sampleTimestampMs(entry);
    if (days[date] && ts < (latestMs[date] ?? 0)) continue;
    latestMs[date] = ts;
    days[date] = {
      weightKg: {
        value: Math.round(kg * 10) / 10,
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailyBodyFat(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  const latestMs: Record<string, number> = {};
  for (const raw of points) {
    if (!object(raw) || !object(raw.bodyFat)) continue;
    const entry = raw.bodyFat;
    const date = sampleCivilDate(entry);
    const pct = parseNum(entry.percentage, 2, 70);
    if (!date || pct === null || !dates.includes(date)) continue;
    const ts = sampleTimestampMs(entry);
    if (days[date] && ts < (latestMs[date] ?? 0)) continue;
    latestMs[date] = ts;
    days[date] = {
      bodyFatPct: {
        value: Math.round(pct * 10) / 10,
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailySkinTemp(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of points) {
    if (!object(raw)) continue;
    const entry = object(raw.dailySleepTemperatureDerivations)
      ? raw.dailySleepTemperatureDerivations
      : null;
    if (!entry) continue;
    const date =
      parseDateValue(entry.date) ??
      parseDateValue(
        object(raw.civilStartTime) ? raw.civilStartTime.date : undefined,
      );
    const nightly = parseNum(entry.nightlyTemperatureCelsius, 25, 45);
    const baseline = parseNum(entry.baselineTemperatureCelsius, 25, 45);
    const computedDelta =
      nightly !== null && baseline !== null && Math.abs(nightly - baseline) <= 5
        ? nightly - baseline
        : null;
    const temp =
      parseNum(entry.relativeTemperatureCelsius, -5, 5) ??
      parseNum(entry.temperatureDeviationCelsius, -5, 5) ??
      parseNum(entry.baselineTemperatureDeviationCelsius, -5, 5) ??
      computedDelta;
    if (!date || temp === null || !dates.includes(date)) continue;
    days[date] = {
      skinTempDeltaC: {
        value: Math.round(temp * 100) / 100,
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailyHrZones(
  rollupPoints: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of rollupPoints) {
    if (!object(raw) || !object(raw.civilStartTime)) continue;
    const date = parseDateValue(raw.civilStartTime.date);
    if (!date || !dates.includes(date)) continue;
    const bucket = object(raw.timeInHeartRateZone) ? raw.timeInHeartRateZone : null;
    if (!bucket) continue;
    let fatBurn =
      parseOptionalInt(bucket.fatBurnMinutes ?? bucket.moderateMinutes, 1440) ?? 0;
    let cardio =
      parseOptionalInt(bucket.cardioMinutes ?? bucket.vigorousMinutes, 1440) ?? 0;
    let peak = parseOptionalInt(bucket.peakMinutes, 1440) ?? 0;
    if (
      fatBurn + cardio + peak === 0 &&
      Array.isArray(bucket.timeInHeartRateZones)
    ) {
      for (const item of bucket.timeInHeartRateZones) {
        if (!object(item)) continue;
        const zone =
          typeof item.heartRateZone === "string"
            ? item.heartRateZone.toUpperCase()
            : "";
        const dur = item.duration;
        const secs =
          typeof dur === "string" && /^\d+(\.\d+)?s$/.test(dur.trim())
            ? parseNum(dur.trim().slice(0, -1), 0, 86400)
            : parseNum(dur, 0, 86400);
        if (secs === null) continue;
        const mins = Math.round(secs / 60);
        if (zone === "FAT_BURN" || zone === "MODERATE") fatBurn += mins;
        else if (zone === "CARDIO" || zone === "VIGOROUS") cardio += mins;
        else if (zone === "PEAK") peak += mins;
      }
    }
    if (fatBurn + cardio + peak === 0) continue;
    const zones: HrZoneMinutes = {
      fatBurn: Math.min(1440, fatBurn),
      cardio: Math.min(1440, cardio),
      peak: Math.min(1440, peak),
      source: GOOGLE_HEALTH_SOURCE,
      syncedAt,
    };
    days[date] = { hrZoneMinutes: zones };
  }
  return { days, syncedAt };
}

export function parseDailyActiveZoneMinutes(
  rollupPoints: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of rollupPoints) {
    if (!object(raw) || !object(raw.civilStartTime)) continue;
    const date = parseDateValue(raw.civilStartTime.date);
    if (!date || !dates.includes(date)) continue;
    const bucket = object(raw.activeZoneMinutes) ? raw.activeZoneMinutes : null;
    if (!bucket) continue;
    const fatBurn = parseNum(bucket.sumInFatBurnHeartZone, 0, 1440);
    const cardio = parseNum(bucket.sumInCardioHeartZone, 0, 1440);
    const peak = parseNum(bucket.sumInPeakHeartZone, 0, 1440);
    const totalZones =
      fatBurn !== null || cardio !== null || peak !== null
        ? (fatBurn ?? 0) + (cardio ?? 0) + (peak ?? 0)
        : null;
    const legacy =
      parseNum(bucket.minutesSum, 0, 1440) ??
      parseNum(bucket.countSum, 0, 1440) ??
      parseNum(bucket.totalMinutes, 0, 1440);
    const val = totalZones ?? legacy;
    if (val === null) continue;
    days[date] = {
      activeZoneMinutes: {
        value: Math.min(1440, Math.round(val)),
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
      },
    };
  }
  return { days, syncedAt };
}

export function parseDailyRollupVital(
  rollupPoints: unknown[],
  metric:
    | "steps"
    | "activeZoneMinutes"
    | "distanceMeters"
    | "floors"
    | "sedentaryMinutes",
  fieldKey: string,
  sumKeys: string[],
  max: number,
  dates: string[],
  syncedAt: number,
  divisor = 1,
  sumDivisors?: Record<string, number>,
): HealthHistory {
  const days: HealthHistory["days"] = {};
  for (const raw of rollupPoints) {
    if (!object(raw) || !object(raw.civilStartTime)) continue;
    const date = parseDateValue(raw.civilStartTime.date);
    if (!date || !dates.includes(date)) continue;
    const bucket = raw[fieldKey];
    if (!object(bucket)) continue;
    let parsed: number | null = null;
    let keyDivisor = divisor;
    for (const key of sumKeys) {
      const candidate = bucket[key];
      const d = sumDivisors?.[key] ?? divisor;
      if (typeof candidate === "string" && /^\d+(\.\d+)?s$/.test(candidate.trim())) {
        parsed = parseNum(candidate.trim().slice(0, -1), 0, max * d);
      } else {
        parsed = parseNum(candidate, 0, max * d);
      }
      if (parsed !== null) {
        keyDivisor = d;
        break;
      }
    }
    if (parsed === null) continue;
    const scaled = Math.min(max, Math.round(parsed / keyDivisor));
    const sample: VitalSample = {
      value: scaled,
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

async function listSampleDataPoints(
  dataType: string,
  filterPrefix: string,
  dates: string[],
  token: string,
  signal?: AbortSignal,
  request = fetch,
): Promise<unknown[]> {
  const sorted = [...dates].sort();
  const filter = `${filterPrefix}.sample_time.civil_time >= "${sorted[0]}" AND ${filterPrefix}.sample_time.civil_time < "${shiftDate(sorted[sorted.length - 1], 1)}"`;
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
  const parsed = parseDailyVo2Max(points, dates, syncedAt);
  if (Object.keys(parsed.days).length > 0) return parsed;
  try {
    const samplePts = await listSampleDataPoints(
      "vo2-max",
      "vo2_max",
      dates,
      token,
      signal,
      request,
    );
    return parseDailyVo2Max(samplePts, dates, syncedAt);
  } catch {
    return parsed;
  }
}

export async function readGoogleWeight(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const points = await listSampleDataPoints(
    "weight",
    "weight",
    dates,
    token,
    signal,
    request,
  );
  return parseDailyWeight(points, dates, syncedAt);
}

export async function readGoogleBodyFat(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const points = await listSampleDataPoints(
    "body-fat",
    "body_fat",
    dates,
    token,
    signal,
    request,
  );
  return parseDailyBodyFat(points, dates, syncedAt);
}

export async function readGoogleDailySkinTemp(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const points = await listDailyDataPoints(
    "daily-sleep-temperature-derivations",
    "daily_sleep_temperature_derivations",
    dates,
    token,
    signal,
    request,
  );
  return parseDailySkinTemp(points, dates, syncedAt);
}

export async function readGoogleDailyHrZones(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const sorted = [...dates].sort();
  const start = sorted[0];
  const end = shiftDate(sorted[sorted.length - 1], 1);
  const body = await googleHealthJson(
    `${ROOT}time-in-heart-rate-zone/dataPoints:dailyRollUp`,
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
    throw new GoogleHealthError("response", "time-in-heart-rate-zone");
  return parseDailyHrZones(
    (body.rollupDataPoints ?? []) as unknown[],
    dates,
    syncedAt,
  );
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

export async function readGoogleDailyActiveZoneMinutes(
  token: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  syncedAt = Date.now(),
): Promise<HealthHistory> {
  const sorted = [...dates].sort();
  const start = sorted[0];
  const end = shiftDate(sorted[sorted.length - 1], 1);
  const body = await googleHealthJson(
    `${ROOT}active-zone-minutes/dataPoints:dailyRollUp`,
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
    throw new GoogleHealthError("response", "active-zone-minutes");
  return parseDailyActiveZoneMinutes(
    (body.rollupDataPoints ?? []) as unknown[],
    dates,
    syncedAt,
  );
}

export async function readGoogleDailyRollupVital(
  token: string,
  dates: string[],
  config: {
    dataType: string;
    metric:
      | "steps"
      | "activeZoneMinutes"
      | "distanceMeters"
      | "floors"
      | "sedentaryMinutes";
    fieldKey: string;
    sumKeys: string[];
    max: number;
    divisor?: number;
    sumDivisors?: Record<string, number>;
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
    config.divisor ?? 1,
    config.sumDivisors,
  );
}
