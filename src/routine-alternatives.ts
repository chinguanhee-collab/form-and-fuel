import { canonicalExerciseId } from "./exerciseMetadata";
import { Routine } from "./model";
export function resolveRoutineExercises(
  routine: Routine,
  choices: Record<string, string>,
): string[] | null {
  const ids = routine.exerciseIds.map((id) => {
    const choice = choices[id];
    return choice && routine.alternatives?.[id]?.includes(choice) ? choice : id;
  });
  return new Set(ids.map(canonicalExerciseId)).size === ids.length ? ids : null;
}

export function cleanRoutineChoices(
  routine: Routine,
  choices: Record<string, string> = {},
) {
  return Object.fromEntries(
    routine.exerciseIds.map((id) => [
      id,
      choices[id] && routine.alternatives?.[id]?.includes(choices[id])
        ? choices[id]
        : id,
    ]),
  );
}
