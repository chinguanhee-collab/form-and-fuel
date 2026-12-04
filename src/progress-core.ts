import {
  AppState,
  localDate,
  recoveryFor,
  shiftDate,
  totalsFor,
} from "./model";
import { canonicalExerciseId } from "./exerciseMetadata";
export function progressDays(state: AppState, end: string, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const date = shiftDate(end, i - count + 1);
    const hasMeals = state.meals.some((m) => m.date === date);
    const mealTotals = hasMeals ? totalsFor(state, date) : null;
    return {
      date,
      sessions: state.sessions.filter((s) => s.date === date && s.completedAt)
        .length,
      calories: mealTotals ? mealTotals.calories : null,
      protein: mealTotals ? mealTotals.protein : null,
      sleep: recoveryFor(state, date).sleepMinutes,
      weight:
        state.weightHistory?.[date] ??
        state.googleHealth?.days[date]?.weightKg?.value ??
        null,
      restingHeartRate:
        state.googleHealth?.days[date]?.restingHeartRate?.value ??
        state.healthConnect?.days[date]?.restingHeartRate?.value ??
        null,
    };
  });
}
export function previousExercise(
  state: AppState,
  exerciseId: string,
  sessionId: string,
) {
  const current = state.sessions.find((s) => s.id === sessionId);
  return state.sessions
    .filter(
      (s) =>
        s.id !== sessionId &&
        s.completedAt &&
        (!current || s.startedAt < current.startedAt),
    )
    .sort((a, b) => b.startedAt - a.startedAt)
    .map((session) => ({
      session,
      slots: session.sets
        .filter(
          (set) =>
            canonicalExerciseId(set.exerciseId) ===
            canonicalExerciseId(exerciseId),
        )
        .map((set) => (set.complete ? set : null)),
      sets: session.sets.filter(
        (set) =>
          set.complete &&
          canonicalExerciseId(set.exerciseId) ===
            canonicalExerciseId(exerciseId),
      ),
    }))
    .find((result) => result.sets.length);
}
export const todayKey = localDate;

export function previousSetPatches(
  current: AppState["sessions"][number]["sets"],
  slots: (AppState["sessions"][number]["sets"][number] | null)[],
  exerciseId: string,
) {
  return current
    .filter(
      (set) =>
        canonicalExerciseId(set.exerciseId) === canonicalExerciseId(exerciseId),
    )
    .flatMap((set, index) => {
      const last = slots[index];
      return !set.complete && last
        ? [
            {
              id: set.id,
              patch: {
                weightKg: last.weightKg,
                reps: last.reps,
                ...(last.loadMode === undefined
                  ? {}
                  : { loadMode: last.loadMode }),
                ...(last.trackingMode === undefined
                  ? {}
                  : { trackingMode: last.trackingMode }),
                ...(last.durationSeconds === undefined
                  ? {}
                  : { durationSeconds: last.durationSeconds }),
                ...(last.distanceMetres === undefined
                  ? {}
                  : { distanceMetres: last.distanceMetres }),
              },
            },
          ]
        : [];
    });
}
