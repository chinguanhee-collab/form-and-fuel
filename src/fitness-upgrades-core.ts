import { canonicalExerciseId } from "./exerciseMetadata";
import { exerciseById, muscles } from "./library";
import {
  type AppState,
  type BodyMeasurement,
  type Meal,
  type MealSlot,
  type Session,
  type WeightUnit,
  kgToLb,
  recoveryFor,
  shiftDate,
  targetsFor,
  totalsFor,
  validDate,
} from "./model";
import { profileGoal } from "./planning";
import { sessionSummary } from "./training-insights";

export type DailyReadinessSummary = {
  hasSignals: boolean;
  score: number;
  tier: "peak" | "moderate" | "low";
  title: string;
  advice: string;
  summary: string;
};

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeDailyReadiness(
  state: AppState,
  date: string,
): DailyReadinessSummary {
  const safeDate = validDate(date) ? date : "2026-01-01";
  const rec = recoveryFor(state, safeDate);
  const sleepMinutes = rec.sleepMinutes;

  const rhrToday =
    state.googleHealth?.days[safeDate]?.restingHeartRate?.value ??
    state.healthConnect?.days[safeDate]?.restingHeartRate?.value ??
    null;

  const priorRhr: number[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = shiftDate(safeDate, -i);
    const val =
      state.googleHealth?.days[d]?.restingHeartRate?.value ??
      state.healthConnect?.days[d]?.restingHeartRate?.value ??
      null;
    if (typeof val === "number" && Number.isFinite(val) && val > 0) {
      priorRhr.push(val);
    }
  }
  const rhrBaseline =
    priorRhr.length >= 2
      ? priorRhr.reduce((a, b) => a + b, 0) / priorRhr.length
      : null;

  const hrvToday =
    state.googleHealth?.days[safeDate]?.hrv?.value ??
    state.healthConnect?.days[safeDate]?.hrv?.value ??
    null;

  const cutoff48h = shiftDate(safeDate, -1);
  let recentSets48h = 0;
  for (const s of state.sessions) {
    if (!s.completedAt || s.date < cutoff48h || s.date > safeDate) continue;
    recentSets48h += s.sets.filter(
      (set) => set.complete && set.setType !== "warmup",
    ).length;
  }

  const hasSignals =
    (typeof sleepMinutes === "number" && sleepMinutes > 0) ||
    typeof rhrToday === "number" ||
    typeof hrvToday === "number" ||
    recentSets48h > 0;

  if (!hasSignals) {
    return {
      hasSignals: false,
      score: 0,
      tier: "moderate",
      title: "Add sleep or sync watch",
      advice: "Log last night's sleep or sync Health to unlock daily readiness.",
      summary: "Waiting for sleep, RHR, or workout signals",
    };
  }

  let score = 72;
  const parts: string[] = [];

  if (typeof sleepMinutes === "number" && sleepMinutes > 0) {
    const targetSleep = Math.max(
      360,
      targetsFor(state, safeDate)?.sleepMinutes || 480,
    );
    const ratio = sleepMinutes / targetSleep;
    if (ratio >= 1.0) score += 16;
    else if (ratio >= 0.9) score += 8;
    else if (ratio >= 0.78) score -= 6;
    else score -= 22;
    const h = Math.floor(sleepMinutes / 60);
    const m = sleepMinutes % 60;
    parts.push(`${h}h ${String(m).padStart(2, "0")}m sleep`);
  }

  if (typeof rhrToday === "number") {
    if (rhrBaseline !== null) {
      const delta = Math.round(rhrToday - rhrBaseline);
      if (delta <= -2) score += 8;
      else if (delta <= 1) score += 3;
      else if (delta <= 4) score -= 8;
      else score -= 18;
      parts.push(`RHR ${rhrToday} (${delta >= 0 ? `+${delta}` : delta})`);
    } else {
      parts.push(`RHR ${rhrToday} bpm`);
    }
  }

  if (typeof hrvToday === "number") {
    if (hrvToday >= 60) score += 6;
    else if (hrvToday < 30) score -= 8;
    parts.push(`HRV ${Math.round(hrvToday)} ms`);
  }

  if (recentSets48h >= 28) {
    score -= 10;
    parts.push(`${recentSets48h} sets (48h)`);
  } else if (recentSets48h > 0) {
    parts.push(`${recentSets48h} sets (48h)`);
  }

  const finalScore = Math.round(clampNumber(score, 15, 99));
  const tier: DailyReadinessSummary["tier"] =
    finalScore >= 75 ? "peak" : finalScore >= 50 ? "moderate" : "low";

  const title =
    tier === "peak"
      ? "Peak Recovery · Push Today"
      : tier === "moderate"
        ? "Steady · Train As Planned"
        : "Low Recovery · Ease Load";
  const advice =
    tier === "peak"
      ? "Green light for progressive overload and PR attempts today."
      : tier === "moderate"
        ? "Hit working weights cleanly with 1–2 reps in reserve."
        : "Cut 1 working set per exercise or prioritize mobility & sleep.";

  return {
    hasSignals: true,
    score: finalScore,
    tier,
    title,
    advice,
    summary: parts.join(" · ") || "Based on recent recovery",
  };
}

export function habitStreak(
  habits: AppState["habits"],
  field: "creatine" | "water",
  date: string,
  waterTargetMl = 2500,
): number {
  if (!habits || !validDate(date)) return 0;
  const hit = (day: string): boolean => {
    const entry = habits[day];
    if (!entry) return false;
    return field === "creatine"
      ? entry.creatine === true
      : (entry.waterMl ?? 0) >= waterTargetMl;
  };
  let cursor = hit(date) ? date : shiftDate(date, -1);
  if (!hit(cursor)) return 0;
  let streak = 0;
  while (streak < 365 && hit(cursor)) {
    streak++;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

export type PlateSpec = {
  weightKg: number;
  color: string;
  textColor: string;
  heightPx: number;
  widthPx: number;
};

const OLYMPIC_PLATES: PlateSpec[] = [
  { weightKg: 25, color: "#ef4444", textColor: "#ffffff", heightPx: 54, widthPx: 14 },
  { weightKg: 20, color: "#3b82f6", textColor: "#ffffff", heightPx: 52, widthPx: 13 },
  { weightKg: 15, color: "#eab308", textColor: "#111111", heightPx: 45, widthPx: 12 },
  { weightKg: 10, color: "#22c55e", textColor: "#111111", heightPx: 39, widthPx: 11 },
  { weightKg: 5, color: "#f4f4f5", textColor: "#111111", heightPx: 32, widthPx: 10 },
  { weightKg: 2.5, color: "#27272a", textColor: "#f4f4f2", heightPx: 26, widthPx: 9 },
  { weightKg: 1.25, color: "#a1a1aa", textColor: "#111111", heightPx: 22, widthPx: 8 },
];

export function calculateBarbellPlates(totalKg: number, barKg = 20): {
  totalKg: number;
  barKg: number;
  perSideKg: number;
  plates: PlateSpec[];
  remainderKg: number;
  label: string;
} {
  const safeTotal = Number.isFinite(totalKg) ? Math.max(0, totalKg) : 0;
  const safeBar = Number.isFinite(barKg) && barKg > 0 ? barKg : 20;
  const rawSide = Math.max(0, (safeTotal - safeBar) / 2);
  let rem = Math.round(rawSide * 100) / 100;
  const plates: PlateSpec[] = [];
  for (const spec of OLYMPIC_PLATES) {
    while (rem + 0.001 >= spec.weightKg) {
      plates.push(spec);
      rem = Math.round((rem - spec.weightKg) * 100) / 100;
    }
  }
  const label =
    safeTotal <= safeBar
      ? `Empty ${safeBar} kg bar`
      : plates.length > 0
        ? `${plates.map((p) => p.weightKg).join(" + ")} kg / side`
        : `${Math.round(rawSide * 10) / 10} kg / side`;
  return {
    totalKg: safeTotal,
    barKg: safeBar,
    perSideKg: Math.round(rawSide * 100) / 100,
    plates,
    remainderKg: rem,
    label,
  };
}

export type WeightTrendPoint = {
  date: string;
  rawKg: number;
  trendKg: number;
};

export function computeWeightTrendSeries(
  points: { date: string; weightKg: number }[],
  alpha = 0.25,
): WeightTrendPoint[] {
  const sorted = [...points]
    .filter(
      (p) =>
        validDate(p.date) &&
        typeof p.weightKg === "number" &&
        Number.isFinite(p.weightKg) &&
        p.weightKg > 0,
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  let ema: number | null = null;
  return sorted.map((p) => {
    ema = ema === null ? p.weightKg : alpha * p.weightKg + (1 - alpha) * ema;
    return {
      date: p.date,
      rawKg: Math.round(p.weightKg * 10) / 10,
      trendKg: Math.round(ema * 100) / 100,
    };
  });
}

export type AdaptiveTdeeResult = {
  ready: boolean;
  series: WeightTrendPoint[];
  weighInDays: number;
  calorieDays: number;
  estimatedTdee: number | null;
  avgIntakeKcal: number | null;
  weeklyRateKg: number | null;
  currentTargetKcal: number;
  recommendedKcal: number | null;
  deltaKcal: number;
  reason: string;
};

export function computeAdaptiveTdee(
  state: AppState,
  date: string,
): AdaptiveTdeeResult {
  const safeDate = validDate(date) ? date : "2026-01-01";
  const weightPoints: { date: string; weightKg: number }[] = [];
  const calorieList: number[] = [];

  for (let i = 29; i >= 0; i--) {
    const d = shiftDate(safeDate, -i);
    const w =
      state.weightHistory?.[d] ??
      state.googleHealth?.days[d]?.weightKg?.value ??
      state.healthConnect?.days[d]?.weightKg?.value;
    if (typeof w === "number" && Number.isFinite(w) && w > 0) {
      weightPoints.push({ date: d, weightKg: w });
    }
    if (i < 14) {
      const hasMeal = state.meals.some((m) => m.date === d);
      if (hasMeal) {
        const kcal = totalsFor(state, d).calories;
        if (kcal >= 500) calorieList.push(kcal);
      }
    }
  }

  const series = computeWeightTrendSeries(weightPoints);
  const cutoff14 = shiftDate(safeDate, -13);
  const windowSeries = series.filter((p) => p.date >= cutoff14);
  const currentTargetKcal = targetsFor(state, safeDate)?.calories ?? 2600;

  if (windowSeries.length < 4 || calorieList.length < 4) {
    return {
      ready: false,
      series: series.slice(-14),
      weighInDays: windowSeries.length,
      calorieDays: calorieList.length,
      estimatedTdee: null,
      avgIntakeKcal: null,
      weeklyRateKg: null,
      currentTargetKcal,
      recommendedKcal: null,
      deltaKcal: 0,
      reason: `Calibrating: ${windowSeries.length}/4 weigh-ins · ${calorieList.length}/4 nutrition days in the last 14d.`,
    };
  }

  const first = windowSeries[0];
  const last = windowSeries[windowSeries.length - 1];
  const daysSpan = Math.max(
    1,
    Math.round(
      (Date.parse(`${last.date}T12:00:00Z`) -
        Date.parse(`${first.date}T12:00:00Z`)) /
        86400000,
    ),
  );
  const weeklyRateKg =
    Math.round((((last.trendKg - first.trendKg) / daysSpan) * 7) * 100) / 100;
  const avgIntakeKcal = Math.round(
    calorieList.reduce((a, b) => a + b, 0) / calorieList.length,
  );
  const rawTdee = avgIntakeKcal - (weeklyRateKg * 7700) / 7;
  const estimatedTdee = Math.round(clampNumber(rawTdee, 1100, 5500) / 10) * 10;

  const goal = profileGoal(state.profile.goal);
  const desiredSurplus =
    goal === "Lose fat"
      ? -350
      : goal === "Build muscle" || goal === "Gain strength"
        ? 175
        : 0;
  const idealKcal =
    Math.round(clampNumber(estimatedTdee + desiredSurplus, 1200, 5500) / 25) * 25;
  const rawDelta = idealKcal - currentTargetKcal;
  const boundedDelta = clampNumber(Math.round(rawDelta / 25) * 25, -150, 150);
  const deltaKcal = Math.abs(boundedDelta) >= 50 ? boundedDelta : 0;
  const recommendedKcal = currentTargetKcal + deltaKcal;

  const signRate = weeklyRateKg > 0 ? `+${weeklyRateKg.toFixed(2)}` : weeklyRateKg.toFixed(2);
  const reason =
    deltaKcal === 0
      ? `Right on pace (${signRate} kg/wk) for ${goal.toLowerCase()}.`
      : deltaKcal > 0
        ? `Trend (${signRate} kg/wk) trails your ${goal.toLowerCase()} pace — +${deltaKcal} kcal nudge suggested.`
        : `Trend (${signRate} kg/wk) is above your ${goal.toLowerCase()} pace — ${deltaKcal} kcal nudge suggested.`;

  return {
    ready: true,
    series: series.slice(-14),
    weighInDays: windowSeries.length,
    calorieDays: calorieList.length,
    estimatedTdee,
    avgIntakeKcal,
    weeklyRateKg,
    currentTargetKcal,
    recommendedKcal,
    deltaKcal,
    reason,
  };
}

export type MuscleRecoveryInfo = {
  pct: number;
  hoursRemaining: number;
  status: "fresh" | "ready" | "recovering";
  recentSets48h: number;
};

export function computeMuscleRecovery(
  sessions: Session[],
  date: string,
  nowMs?: number,
): Record<string, MuscleRecoveryInfo> {
  const safeDate = validDate(date) ? date : "2026-01-01";
  const refMs =
    typeof nowMs === "number" && Number.isFinite(nowMs)
      ? nowMs
      : Date.parse(`${safeDate}T20:00:00`);
  const cutoff96h = shiftDate(safeDate, -4);
  const fatigueByMuscle: Record<string, { fatigue: number; sets48h: number }> = {};

  for (const s of sessions) {
    if (!s.completedAt || s.date < cutoff96h || s.date > safeDate) continue;
    const hoursElapsed = Math.max(1, (refMs - s.completedAt) / 3600000);
    if (hoursElapsed > 96) continue;
    const recoveryFraction = Math.min(1, hoursElapsed / 72);
    const perSessionSets: Record<string, number> = {};
    for (const set of s.sets) {
      if (!set.complete || set.setType === "warmup") continue;
      const ex = exerciseById[canonicalExerciseId(set.exerciseId)];
      if (!ex) continue;
      for (const m of ex.muscles) {
        perSessionSets[m] = (perSessionSets[m] ?? 0) + 1;
      }
    }
    for (const [m, count] of Object.entries(perSessionSets)) {
      const initialFatigue = Math.min(0.82, 0.2 + count * 0.075);
      const residual = initialFatigue * (1 - recoveryFraction);
      const cur = fatigueByMuscle[m] ?? { fatigue: 0, sets48h: 0 };
      cur.fatigue = Math.min(0.9, cur.fatigue + residual);
      if (hoursElapsed <= 48) cur.sets48h += count;
      fatigueByMuscle[m] = cur;
    }
  }

  const out: Record<string, MuscleRecoveryInfo> = {};
  for (const m of Object.keys(muscles)) {
    const entry = fatigueByMuscle[m];
    const pct = entry ? Math.round(clampNumber((1 - entry.fatigue) * 100, 10, 100)) : 100;
    const status: MuscleRecoveryInfo["status"] =
      pct >= 80 ? "fresh" : pct >= 50 ? "ready" : "recovering";
    const hoursRemaining = pct >= 85 ? 0 : Math.max(4, Math.round(((85 - pct) / 75) * 48));
    out[m] = {
      pct,
      hoursRemaining,
      status,
      recentSets48h: entry?.sets48h ?? 0,
    };
  }
  return out;
}

const SLOT_ORDER: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];
export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

export function defaultMealSlotForHour(hour = new Date().getHours()): MealSlot {
  if (hour >= 5 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 17 && hour < 22) return "dinner";
  return "snack";
}

export function inferMealSlot(meal: Pick<Meal, "name" | "slot">): MealSlot {
  if (meal.slot && SLOT_ORDER.includes(meal.slot)) return meal.slot;
  const n = meal.name.toLowerCase();
  if (/\b(dinner|steak|salmon|hotpot|supper|zi char)\b/.test(n)) {
    return "dinner";
  }
  if (
    /\b(breakfast|kaya|toast|oat|oats|omelette|yogurt|cereal|soft[- ]boiled)\b/.test(
      n,
    )
  ) {
    return "breakfast";
  }
  if (
    /\b(shake|whey|soy|bar|snack|latte|kopi|tea|milo|milk|fruit|banana|apple|onigiri)\b/.test(
      n,
    ) &&
    !/\b(rice|noodle|soup|pasta|bowl|chicken|fish)\b/.test(n)
  ) {
    return "snack";
  }
  return "lunch";
}

export type GroupedMealSlot = {
  slot: MealSlot;
  label: string;
  meals: Meal[];
  calories: number;
  protein: number;
  mpsHit: boolean;
};

export function groupMealsBySlot(meals: Meal[]): GroupedMealSlot[] {
  const buckets: Record<MealSlot, Meal[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };
  for (const meal of meals) {
    buckets[inferMealSlot(meal)].push(meal);
  }
  return SLOT_ORDER.filter((slot) => buckets[slot].length > 0).map((slot) => {
    const list = buckets[slot];
    const calories = list.reduce((sum, m) => sum + m.calories, 0);
    const protein = list.reduce((sum, m) => sum + m.protein, 0);
    return {
      slot,
      label: MEAL_SLOT_LABELS[slot],
      meals: list,
      calories,
      protein,
      mpsHit: protein >= 30,
    };
  });
}

export function dailyMicronutrients(meals: Meal[]): {
  sodiumMg: number;
  fiberG: number;
  hasSodiumData: boolean;
  hasFiberData: boolean;
} {
  let sodiumMg = 0;
  let fiberG = 0;
  let hasSodiumData = false;
  let hasFiberData = false;
  for (const m of meals) {
    if (typeof m.sodiumMg === "number" && Number.isFinite(m.sodiumMg) && m.sodiumMg > 0) {
      sodiumMg += m.sodiumMg;
      hasSodiumData = true;
    }
    if (typeof m.fiberG === "number" && Number.isFinite(m.fiberG) && m.fiberG > 0) {
      fiberG += m.fiberG;
      hasFiberData = true;
    }
  }
  return {
    sodiumMg: Math.round(sodiumMg),
    fiberG: Math.round(fiberG),
    hasSodiumData,
    hasFiberData,
  };
}

export type MeasurementDelta = {
  latestCm: number | null;
  deltaCm: number | null;
  latestDate: string | null;
};

export function computeBodyRecompSummary(
  bodyMeasurements: AppState["bodyMeasurements"],
  weightHistory: AppState["weightHistory"],
  date: string,
): {
  latestDate: string | null;
  metrics: Record<keyof BodyMeasurement, MeasurementDelta>;
  recompSignal: string | null;
} {
  const safeDate = validDate(date) ? date : "2026-01-01";
  const cutoff30 = shiftDate(safeDate, -30);
  const entries = Object.entries(bodyMeasurements ?? {})
    .filter(([d]) => d <= safeDate)
    .sort(([a], [b]) => a.localeCompare(b));

  const keys: (keyof BodyMeasurement)[] = ["waistCm", "chestCm", "armsCm", "thighsCm"];
  const metrics = {} as Record<keyof BodyMeasurement, MeasurementDelta>;

  for (const key of keys) {
    const withVal = entries.filter(([, v]) => typeof v[key] === "number");
    const latest = withVal.at(-1);
    const baseline = withVal.find(([d]) => d >= cutoff30 && (!latest || d < latest[0])) ?? withVal[0];
    if (!latest) {
      metrics[key] = { latestCm: null, deltaCm: null, latestDate: null };
    } else {
      const latestVal = latest[1][key]!;
      const deltaCm =
        baseline && baseline[0] !== latest[0]
          ? Math.round((latestVal - baseline[1][key]!) * 10) / 10
          : null;
      metrics[key] = {
        latestCm: Math.round(latestVal * 10) / 10,
        deltaCm,
        latestDate: latest[0],
      };
    }
  }

  let recompSignal: string | null = null;
  const waistDelta = metrics.waistCm.deltaCm;
  const chestDelta = metrics.chestCm.deltaCm;
  const armsDelta = metrics.armsCm.deltaCm;
  if (waistDelta !== null && waistDelta <= -0.5 && ((chestDelta ?? 0) >= 0.3 || (armsDelta ?? 0) >= 0.2)) {
    recompSignal = `Recomp signal: Waist ${waistDelta.toFixed(1)} cm while upper-body measurements climbed.`;
  } else if (waistDelta !== null && waistDelta <= -0.5) {
    recompSignal = `Waist down ${Math.abs(waistDelta).toFixed(1)} cm over your recent check-ins.`;
  } else if (entries.length > 0 && weightHistory && Object.keys(weightHistory).length > 0) {
    recompSignal = "Compare waist & chest shifts alongside scale weight to spot recomposition.";
  }

  return {
    latestDate: entries.at(-1)?.[0] ?? null,
    metrics,
    recompSignal,
  };
}

export function formatWorkoutShareText(
  session: Session,
  prCount: number,
  weightUnit: WeightUnit = "kg",
): string {
  const summary = sessionSummary(session);
  const volDisplay =
    weightUnit === "lb"
      ? `${Math.round(kgToLb(summary.volumeKg)).toLocaleString()} lb`
      : `${Math.round(summary.volumeKg).toLocaleString()} kg`;
  const durPart = summary.durationMinutes ? `${summary.durationMinutes} min · ` : "";
  const prPart = prCount > 0 ? ` · 🏆 ${prCount} New ${prCount === 1 ? "PR" : "PRs"}` : "";
  return [
    `Form & Fuel — ${session.name} (${session.date})`,
    `${durPart}${summary.completedSets} sets · ${summary.exerciseCount} exercises · ${volDisplay} volume${prPart}`,
  ].join("\n");
}
