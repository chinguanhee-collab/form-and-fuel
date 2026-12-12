import { mergeHealthDay } from "./health-core";
import type { HealthHistory } from "./health-types";
import { type AppState, decodeState } from "./model";

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, stable(item)]),
    );
  }
  return value;
}

const canonicalEqual = (a: unknown, b: unknown): boolean =>
  JSON.stringify(stable(a ?? null)) === JSON.stringify(stable(b ?? null));

function mergeHealthHistories(
  local?: HealthHistory,
  remote?: HealthHistory,
): HealthHistory | undefined {
  if (!local && !remote) return undefined;
  const days: HealthHistory["days"] = {};
  const allDates = new Set([
    ...Object.keys(local?.days ?? {}),
    ...Object.keys(remote?.days ?? {}),
  ]);
  for (const date of allDates) {
    const merged = mergeHealthDay(remote?.days[date], local?.days[date]);
    if (merged) days[date] = merged;
  }
  return {
    syncedAt: Math.max(local?.syncedAt ?? 0, remote?.syncedAt ?? 0),
    days,
  };
}

/**
 * Attempts a lossless field/record merge when two devices independently edited
 * disjoint log records (meals, sessions, recovery, weights, or health sync).
 * Returns `null` whenever structural settings or overlapping record IDs collide.
 */
export function tryAutoMergeStates(
  local: AppState,
  remote: AppState,
): AppState | null {
  if (
    local.sample !== remote.sample ||
    !canonicalEqual(local.profile, remote.profile) ||
    !canonicalEqual(local.targets, remote.targets) ||
    !canonicalEqual(local.targetPreferences, remote.targetPreferences) ||
    !canonicalEqual(local.preferences, remote.preferences) ||
    !canonicalEqual(local.routines, remote.routines) ||
    !canonicalEqual(local.dishes, remote.dishes) ||
    !canonicalEqual(local.favourites, remote.favourites) ||
    !canonicalEqual(local.exerciseNotes, remote.exerciseNotes)
  ) {
    return null;
  }

  const mealMap = new Map(remote.meals.map((m) => [m.id, m]));
  for (const meal of local.meals) {
    const existing = mealMap.get(meal.id);
    if (existing && !canonicalEqual(existing, meal)) return null;
    mealMap.set(meal.id, meal);
  }

  const sessionMap = new Map(remote.sessions.map((s) => [s.id, s]));
  for (const session of local.sessions) {
    const existing = sessionMap.get(session.id);
    if (existing && !canonicalEqual(existing, session)) return null;
    sessionMap.set(session.id, session);
  }

  const recovery = { ...remote.recovery };
  for (const [date, entry] of Object.entries(local.recovery)) {
    const existing = recovery[date];
    if (existing && !canonicalEqual(existing, entry)) return null;
    recovery[date] = entry;
  }

  const weightHistory =
    local.weightHistory || remote.weightHistory
      ? { ...(remote.weightHistory ?? {}) }
      : undefined;
  if (weightHistory && local.weightHistory) {
    for (const [date, weight] of Object.entries(local.weightHistory)) {
      const existing = weightHistory[date];
      if (existing !== undefined && existing !== weight) return null;
      weightHistory[date] = weight;
    }
  }

  const habits =
    local.habits || remote.habits ? { ...(remote.habits ?? {}) } : undefined;
  if (habits && local.habits) {
    for (const [date, entry] of Object.entries(local.habits)) {
      const existing = habits[date];
      if (existing && !canonicalEqual(existing, entry)) return null;
      habits[date] = entry;
    }
  }

  const bodyMeasurements =
    local.bodyMeasurements || remote.bodyMeasurements
      ? { ...(remote.bodyMeasurements ?? {}) }
      : undefined;
  if (bodyMeasurements && local.bodyMeasurements) {
    for (const [date, entry] of Object.entries(local.bodyMeasurements)) {
      const existing = bodyMeasurements[date];
      if (existing && !canonicalEqual(existing, entry)) return null;
      bodyMeasurements[date] = entry;
    }
  }

  const healthConnect = mergeHealthHistories(
    local.healthConnect,
    remote.healthConnect,
  );
  const googleHealth = mergeHealthHistories(
    local.googleHealth,
    remote.googleHealth,
  );

  const candidate: AppState = {
    schema: 1,
    sample: local.sample,
    profile: remote.profile,
    targets: remote.targets,
    meals: [...mealMap.values()],
    dishes: remote.dishes,
    routines: remote.routines,
    sessions: [...sessionMap.values()],
    recovery,
    favourites: remote.favourites,
    ...(remote.targetPreferences
      ? { targetPreferences: remote.targetPreferences }
      : {}),
    ...(remote.preferences ? { preferences: remote.preferences } : {}),
    ...(weightHistory ? { weightHistory } : {}),
    ...(healthConnect ? { healthConnect } : {}),
    ...(googleHealth ? { googleHealth } : {}),
    ...(habits ? { habits } : {}),
    ...(bodyMeasurements ? { bodyMeasurements } : {}),
    ...(remote.exerciseNotes ? { exerciseNotes: remote.exerciseNotes } : {}),
  };

  try {
    return decodeState(JSON.stringify(candidate));
  } catch {
    return null;
  }
}
