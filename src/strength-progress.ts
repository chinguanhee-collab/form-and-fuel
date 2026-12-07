import { canonicalExerciseId, trackingKind } from "./exerciseMetadata";
import { effectiveSetTracking, type Session } from "./model";

export function strengthHistory(
  sessions: Session[],
  exerciseId: string,
  through: string,
) {
  const canonical = canonicalExerciseId(exerciseId);
  return sessions
    .filter(
      (session) => session.completedAt !== null && session.date <= through,
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt)
    .flatMap((session) => {
      const sets = session.sets.filter((set) => {
        if (!set.complete || canonicalExerciseId(set.exerciseId) !== canonical)
          return false;
        const mode = effectiveSetTracking(set, trackingKind(set.exerciseId));
        return mode === "reps"
          ? set.reps > 0
          : mode === "duration"
            ? (set.durationSeconds ?? 0) > 0
            : (set.distanceMetres ?? 0) > 0;
      });
      if (!sets.length) return [];
      const repSets = sets.filter(
        (set) =>
          effectiveSetTracking(set, trackingKind(set.exerciseId)) === "reps",
      );
      const best = (repSets.length ? repSets : sets).reduce((prior, set) =>
        set.weightKg > prior.weightKg ||
        (set.weightKg === prior.weightKg && set.reps > prior.reps)
          ? set
          : prior,
      );
      const hasDuration = sets.some(
        (set) =>
          effectiveSetTracking(set, trackingKind(set.exerciseId)) === "duration",
      );
      const hasDistance = sets.some(
        (set) =>
          effectiveSetTracking(set, trackingKind(set.exerciseId)) === "distance",
      );
      const durationTotal = sets.reduce(
        (sum, set) =>
          effectiveSetTracking(set, trackingKind(set.exerciseId)) === "duration"
            ? sum + (set.durationSeconds ?? 0)
            : sum,
        0,
      );
      const distanceTotal = sets.reduce(
        (sum, set) =>
          effectiveSetTracking(set, trackingKind(set.exerciseId)) === "distance"
            ? sum + (set.distanceMetres ?? 0)
            : sum,
        0,
      );
      const repVolume = repSets.reduce(
        (sum, set) => sum + set.weightKg * set.reps,
        0,
      );
      return [
        {
          id: session.id,
          date: session.date,
          sets: sets.length,
          bestLoad: best.weightKg,
          bestReps: best.reps,
          volume: repSets.length ? repVolume : null,
          seconds: hasDuration ? durationTotal : null,
          metres: hasDistance ? distanceTotal : null,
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
            .filter((set) => {
              if (!set.complete) return false;
              const mode = effectiveSetTracking(
                set,
                trackingKind(set.exerciseId),
              );
              return mode === "duration"
                ? (set.durationSeconds ?? 0) > 0
                : mode === "distance"
                  ? (set.distanceMetres ?? 0) > 0
                  : set.reps > 0;
            })
            .map((set) => canonicalExerciseId(set.exerciseId)),
        ),
    ),
  ];
}
