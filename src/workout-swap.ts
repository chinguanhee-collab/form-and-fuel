import type { Exercise, Routine, Session } from "./model";
import {
  canonicalExerciseId,
  exerciseById,
  exercises,
  findExercises,
  isFavouriteExercise,
  muscles,
  trackingKind,
} from "./library";

export type SwapOption = {
  exercise: Exercise;
  reason: string;
  isRoutineAlt: boolean;
  inWorkout: boolean;
};

function movementPattern(exercise: Exercise): string {
  const low = exercise.name.toLowerCase();
  if (/(bench|chest press|floor press|push-up|pushup|fly)/.test(low))
    return "horizontal-push";
  if (/(shoulder press|overhead press|dumbbell press|lateral raise)/.test(low))
    return "vertical-push";
  if (/(pulldown|pull-up|pullup|chin-up|chinup)/.test(low))
    return "vertical-pull";
  if (/(row|face pull|reverse fly|shrug|w-raise)/.test(low))
    return "horizontal-pull";
  if (/(squat|leg press|leg extension)/.test(low)) return "squat";
  if (/(lunge|step-up|split squat)/.test(low)) return "lunge";
  if (/(deadlift|rdl|hip thrust|bridge|leg curl)/.test(low)) return "hinge";
  if (/(curl)/.test(low)) return "curl";
  if (/(triceps|pushdown|overhead extension)/.test(low)) return "triceps";
  if (/(calf)/.test(low)) return "calf";
  if (/(carry)/.test(low)) return "carry";
  if (/(neck|chin nod)/.test(low)) return "neck";
  if (/(plank|crunch|dead bug|leg raise|knee raise|hollow|pallof|chop|rollout|bird-dog|bear|heel|march)/.test(low))
    return "core";
  return exercise.muscles[0] ?? "other";
}

function routineAlternativeIds(
  currentId: string,
  routine: Routine | undefined,
): Set<string> {
  const out = new Set<string>();
  if (!routine?.alternatives) return out;
  const canon = canonicalExerciseId(currentId);
  for (const [primary, alts] of Object.entries(routine.alternatives)) {
    const canonPrimary = canonicalExerciseId(primary);
    const canonAlts = alts.map(canonicalExerciseId);
    if (canonPrimary === canon) {
      canonAlts.forEach((id) => out.add(id));
    } else if (canonAlts.includes(canon)) {
      out.add(canonPrimary);
      canonAlts.forEach((id) => {
        if (id !== canon) out.add(id);
      });
    }
  }
  out.delete(canon);
  return out;
}

export function recommendSwapExercises({
  currentExerciseId,
  session,
  routines,
  favourites,
  query = "",
}: {
  currentExerciseId: string;
  session: Session;
  routines: Routine[];
  favourites: string[];
  query?: string;
}): { recommended: SwapOption[]; others: SwapOption[] } {
  const currentCanon = canonicalExerciseId(currentExerciseId);
  const currentEx = exerciseById[currentCanon];
  const routine = routines.find((r) => r.id === session.routineId);
  const routineAlts = routineAlternativeIds(currentCanon, routine);
  const activeSessionIds = new Set(
    session.sets.map((s) => canonicalExerciseId(s.exerciseId)),
  );
  const currentPattern = currentEx ? movementPattern(currentEx) : "";
  const currentTracking = trackingKind(currentCanon);
  const currentPrimary = currentEx?.muscles[0] ?? "";
  const currentMuscles = new Set(currentEx?.muscles ?? []);

  const pool = (query.trim() ? findExercises(query) : exercises).filter(
    (ex) => canonicalExerciseId(ex.id) !== currentCanon,
  );

  const scored: { option: SwapOption; score: number }[] = [];
  const rest: SwapOption[] = [];

  for (const ex of pool) {
    const id = canonicalExerciseId(ex.id);
    const isAlt = routineAlts.has(id);
    const inWorkout = activeSessionIds.has(id);
    const samePrimary = !!currentPrimary && ex.muscles[0] === currentPrimary;
    const sharedMuscles = ex.muscles.filter((m) => currentMuscles.has(m));
    const samePattern =
      !!currentPattern && movementPattern(ex) === currentPattern;

    let score = 0;
    if (isAlt) score += 100;
    if (samePrimary) score += 6;
    score += sharedMuscles.length * 3;
    if (samePattern) score += 5;
    if (trackingKind(id) === currentTracking) score += 2;
    if (isFavouriteExercise(favourites, id)) score += 1;

    const primaryLabel =
      (muscles as Record<string, { name: string } | undefined>)[
        sharedMuscles[0] ?? ex.muscles[0] ?? ""
      ]?.name ?? "";

    if (isAlt || samePrimary || sharedMuscles.length > 0 || samePattern) {
      scored.push({
        score,
        option: {
          exercise: ex,
          isRoutineAlt: isAlt,
          inWorkout,
          reason: isAlt
            ? "Routine alt"
            : primaryLabel
              ? `Same muscle · ${primaryLabel}`
              : "Similar movement",
        },
      });
    } else {
      rest.push({
        exercise: ex,
        isRoutineAlt: false,
        inWorkout,
        reason: primaryLabel || ex.equipment,
      });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.option.exercise.name.localeCompare(b.option.exercise.name);
  });

  const recommendedLimit = query.trim() ? 12 : 8;
  const recommended = scored.slice(0, recommendedLimit).map((x) => x.option);
  const overflow = scored.slice(recommendedLimit).map((x) => x.option);

  return {
    recommended,
    others: [...overflow, ...rest],
  };
}
