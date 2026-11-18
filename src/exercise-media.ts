import { canonicalExerciseId } from "./exerciseMetadata";

// Reuse requires the same demonstrated technique, not just the same muscles.
// Knee/incline/close-grip push-ups do not match the floor push-up clip.
export function illustratedMovementFor(id: string): "pushUp" | undefined {
  return canonicalExerciseId(id) === "pushUp" ? "pushUp" : undefined;
}
