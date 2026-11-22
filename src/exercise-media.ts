import { canonicalExerciseId } from "./exerciseMetadata";

export type IllustratedMovementId = "pushUp" | "barbellBench";

// Reuse requires the same demonstrated technique, not just the same muscles.
// Knee/incline/close-grip push-ups do not match the floor push-up clip, and
// dumbbell/incline presses do not match the flat barbell bench press.
export function illustratedMovementFor(
  id: string,
): IllustratedMovementId | undefined {
  const canonical = canonicalExerciseId(id);
  if (canonical === "pushUp") return "pushUp";
  if (canonical === "barbellBench") return "barbellBench";
  return undefined;
}
