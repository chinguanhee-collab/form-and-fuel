import { canonicalExerciseId, trackingKind } from "./exerciseMetadata";
import type { Session } from "./model";

export function strengthHistory(
  sessions: Session[],
  exerciseId: string,
  through: string,
) {
  const canonical = canonicalExerciseId(exerciseId),
    tracking = trackingKind(canonical);
  return sessions
    .filter(
      (session) => session.completedAt !== null && session.date <= through,
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt)
    .flatMap((session) => {
      const sets = session.sets.filter(
        (set) =>
          set.complete &&
          canonicalExerciseId(set.exerciseId) === canonical &&
          (tracking === "reps"
            ? set.reps > 0
            : tracking === "duration"
              ? (set.durationSeconds ?? 0) > 0
              : (set.distanceMetres ?? 0) > 0),
      );
      if (!sets.length) return [];
      const best = sets.reduce((prior, set) =>
        set.weightKg > prior.weightKg ||
        (set.weightKg === prior.weightKg && set.reps > prior.reps)
          ? set
          : prior,
      );
      return [
        {
          id: session.id,
          date: session.date,
          sets: sets.length,
          bestLoad: best.weightKg,
          bestReps: best.reps,
          volume:
            tracking === "reps"
              ? sets.reduce((sum, set) => sum + set.weightKg * set.reps, 0)
              : null,
          seconds:
            tracking === "duration"
              ? sets.reduce((sum, set) => sum + (set.durationSeconds ?? 0), 0)
              : null,
          metres:
            tracking === "distance"
              ? sets.reduce((sum, set) => sum + (set.distanceMetres ?? 0), 0)
              : null,
        },
      ];
    });
}
export function recordedExercises(sessions: Session[], through: string) {
  return [
    ...new Set(
      sessions
        .filter(
          (session) => session.completedAt !== null && session.date <= through,
        )
        .flatMap((session) =>
          session.sets
            .filter(
              (set) =>
                set.complete &&
                (trackingKind(set.exerciseId) === "duration"
                  ? (set.durationSeconds ?? 0) > 0
                  : trackingKind(set.exerciseId) === "distance"
                    ? (set.distanceMetres ?? 0) > 0
                    : set.reps > 0),
            )
            .map((set) => canonicalExerciseId(set.exerciseId)),
        ),
    ),
  ];
}
