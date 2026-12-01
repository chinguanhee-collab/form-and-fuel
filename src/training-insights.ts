import {
  AppState,
  effectiveSetTracking,
  Session,
  shiftDate,
  weekDates,
} from "./model";
import { canonicalExerciseId, trackingKind } from "./exerciseMetadata";
import { workoutElapsed } from "./workout-flow";
import type { WatchWorkout } from "./health-workouts";

export function trainingInsights(sessions: Session[], date: string) {
  const start = shiftDate(date, -6);
  const recent = sessions.filter(
    (s) => s.completedAt != null && s.date >= start && s.date <= date,
  );
  const volume = recent.reduce(
    (sum, session) =>
      sum +
      session.sets.reduce(
        (total, set) =>
          total +
          (set.complete &&
          effectiveSetTracking(set, trackingKind(set.exerciseId)) === "reps"
            ? set.weightKg * set.reps
            : 0),
        0,
      ),
    0,
  );
  const first = shiftDate(weekDates(date)[0], -77);
  const counts = new Map<string, number>();
  for (const s of sessions)
    if (s.completedAt != null && s.date >= first && s.date <= date)
      counts.set(s.date, (counts.get(s.date) ?? 0) + 1);
  return {
    completed: recent.length,
    volume,
    activity: Array.from({ length: 84 }, (_, i) => {
      const day = shiftDate(first, i);
      return { date: day, count: counts.get(day) ?? 0, future: day > date };
    }),
  };
}

export function weeklyStreak(sessions: Session[], date: string): number {
  const completedDates = new Set(
    sessions
      .filter((s) => s.completedAt != null && s.date <= date)
      .map((s) => s.date),
  );
  if (!completedDates.size) return 0;
  let monday = weekDates(date)[0];
  const hasWeek = (weekStart: string) =>
    Array.from({ length: 7 }, (_, i) => shiftDate(weekStart, i)).some((d) =>
      completedDates.has(d),
    );
  if (!hasWeek(monday)) {
    monday = shiftDate(monday, -7);
    if (!hasWeek(monday)) return 0;
  }
  let streak = 0;
  while (streak < 104 && hasWeek(monday)) {
    streak++;
    monday = shiftDate(monday, -7);
  }
  return streak;
}

export function sessionSummary(session: Session) {
  const done = session.sets.filter((s) => s.complete);
  const exerciseIds = [...new Set(done.map((s) => s.exerciseId))];
  const volumeKg = done.reduce(
    (sum, s) =>
      sum +
      (effectiveSetTracking(s, trackingKind(s.exerciseId)) === "reps"
        ? s.weightKg * s.reps
        : 0),
    0,
  );
  const elapsedMs =
    session.completedAt != null
      ? workoutElapsed(session, session.completedAt)
      : 0;
  const durationMinutes =
    elapsedMs > 0 ? Math.max(1, Math.round(elapsedMs / 60000)) : null;
  return {
    completedSets: done.length,
    exerciseCount: exerciseIds.length,
    exerciseIds,
    volumeKg,
    durationMinutes,
  };
}

function setScore(set: Session["sets"][number]): [number, number] {
  const kind = effectiveSetTracking(set, trackingKind(set.exerciseId));
  const amount =
    kind === "duration"
      ? (set.durationSeconds ?? 0)
      : kind === "distance"
        ? (set.distanceMetres ?? 0)
        : set.reps;
  return [set.weightKg, amount];
}

function betterScore(a: [number, number], b: [number, number]) {
  return a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
}

export function sessionPrCount(sessions: Session[], target: Session): number {
  if (target.completedAt == null) return 0;
  const prior = sessions.filter(
    (s) =>
      s.id !== target.id &&
      s.completedAt != null &&
      (s.date < target.date ||
        (s.date === target.date && s.startedAt < target.startedAt)),
  );
  if (!prior.length) return 0;
  const bestPrior = new Map<string, [number, number]>();
  for (const s of prior) {
    for (const set of s.sets) {
      if (!set.complete) continue;
      const key = canonicalExerciseId(set.exerciseId);
      const score = setScore(set);
      const prev = bestPrior.get(key);
      if (!prev || betterScore(score, prev)) bestPrior.set(key, score);
    }
  }
  const bestTarget = new Map<string, [number, number]>();
  for (const set of target.sets) {
    if (!set.complete) continue;
    const key = canonicalExerciseId(set.exerciseId);
    const score = setScore(set);
    const prev = bestTarget.get(key);
    if (!prev || betterScore(score, prev)) bestTarget.set(key, score);
  }
  let prs = 0;
  for (const [key, score] of bestTarget) {
    const prev = bestPrior.get(key);
    if (prev && betterScore(score, prev)) prs++;
  }
  return prs;
}

export function lastPerformedLabel(
  sessions: Session[],
  routineId: string,
  date: string,
): string | null {
  const latest = sessions
    .filter(
      (s) => s.completedAt != null && s.routineId === routineId && s.date <= date,
    )
    .sort((a, b) =>
      a.date === b.date
        ? (b.completedAt ?? 0) - (a.completedAt ?? 0)
        : b.date.localeCompare(a.date),
    )[0];
  if (!latest) return null;
  const diffDays = Math.round(
    (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${latest.date}T12:00:00Z`)) /
      86400000,
  );
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays <= 14) return `${diffDays}d ago`;
  return new Date(`${latest.date}T12:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

export function watchWorkoutsHistory(
  state: AppState,
): { date: string; workout: WatchWorkout }[] {
  const seen = new Set<string>();
  const list: { date: string; workout: WatchWorkout }[] = [];
  for (const source of [state.googleHealth, state.healthConnect]) {
    if (!source?.days) continue;
    for (const [day, entry] of Object.entries(source.days)) {
      for (const workout of entry.workouts ?? []) {
        if (seen.has(workout.id)) continue;
        seen.add(workout.id);
        list.push({ date: day, workout });
      }
    }
  }
  return list.sort(
    (a, b) => Date.parse(b.workout.startTime) - Date.parse(a.workout.startTime),
  );
}
