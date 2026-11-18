export type TrackingKind = "reps" | "duration" | "distance";

/** Stable aliases preserve references in workouts saved by older app versions. */
export const exerciseAliases: Readonly<Record<string, string>> = {
  seatedDbPress: "shoulderPress",
};
const tracking: Readonly<Record<string, TrackingKind>> = {
  bentKneeSidePlank: "duration",
  kneelingForearmPlank: "duration",
  bearHover: "duration",
  standingPallofHold: "duration",
  neckFrontHold: "duration",
  neckSideHold: "duration",
  neckBackHold: "duration",
  sidePlank: "duration",
  frontPlank: "duration",
  hollowHold: "duration",
  farmerCarry: "distance",
  suitcaseCarry: "distance",
};
export function canonicalExerciseId(id: string): string {
  return exerciseAliases[id] ?? id;
}
export function trackingKind(id: string): TrackingKind {
  return tracking[canonicalExerciseId(id)] ?? "reps";
}
export function isFavouriteExercise(
  favourites: readonly string[],
  id: string,
): boolean {
  const canonical = canonicalExerciseId(id);
  return favourites.some(
    (favourite) => canonicalExerciseId(favourite) === canonical,
  );
}
