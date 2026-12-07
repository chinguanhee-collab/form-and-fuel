import type { AppState, LoggedSet } from "./model";

/** Normalizes a decimal separator (converting a single comma to a dot for European/Android decimal-pad locales). */
export function normalizeDecimalInput(value: string): string {
  const trimmed = value.trim();
  if (!trimmed.includes(".") && /^\d*,\d{1,2}$/.test(trimmed)) {
    return trimmed.replace(",", ".");
  }
  return trimmed;
}

// Form fields accept ordinary decimal notation, not Number()'s hex or exponent syntax.
export function parseEditorNumber(
  value: string,
  label: string,
  max: number,
  integer = false,
): number {
  const text = normalizeDecimalInput(value);
  const n = Number(text);
  if (
    !/^(?:\d+\.?\d*|\.\d+)$/.test(text) ||
    !Number.isFinite(n) ||
    n < 0 ||
    n > max ||
    (integer && !Number.isInteger(n))
  ) {
    throw Error(
      `${label}: enter ${integer ? "a whole number" : "a number"} from 0 to ${max}.`,
    );
  }
  return n;
}

export function parseSleepDuration(
  hours: string,
  minutes: string,
  required = false,
): number | null {
  if (!hours.trim() && !minutes.trim()) {
    if (required) throw Error("Enter your sleep target in hours and minutes.");
    return null;
  }
  const total =
    parseEditorNumber(hours.trim() || "0", "Sleep hours", 24, true) * 60 +
    parseEditorNumber(minutes.trim() || "0", "Sleep minutes", 59, true);
  if (total > 1440) throw Error("Sleep cannot exceed 24 hours.");
  if (required && total === 0)
    throw Error("Sleep target must be greater than zero.");
  return total;
}

export function moveExercise(ids: string[], id: string, direction: -1 | 1) {
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const result = [...ids];
  [result[from], result[to]] = [result[to], result[from]];
  return result;
}

export type SetTracking = "reps" | "duration" | "distance";
export type SetPatch = Partial<
  Pick<
    LoggedSet,
    | "reps"
    | "weightKg"
    | "complete"
    | "loadMode"
    | "trackingMode"
    | "durationSeconds"
    | "distanceMetres"
  >
>;

export function parseSetEntry(
  weight: string,
  amount: string,
  tracking: SetTracking,
): SetPatch {
  const weightKg = parseEditorNumber(weight, "Weight", 1000);
  const quantity = parseEditorNumber(
    amount,
    tracking === "duration"
      ? "Duration in seconds"
      : tracking === "distance"
        ? "Distance in metres"
        : "Repetitions",
    tracking === "duration" ? 86400 : tracking === "distance" ? 100000 : 200,
    tracking !== "distance",
  );
  if (quantity === 0)
    throw Error(
      tracking === "reps"
        ? "Enter at least one repetition."
        : "Enter a duration or distance greater than zero.",
    );
  return {
    weightKg,
    ...(tracking === "duration"
      ? { durationSeconds: quantity }
      : tracking === "distance"
        ? { distanceMetres: quantity }
        : { reps: quantity }),
  };
}

export function initialSetAmount(set: LoggedSet, tracking: SetTracking) {
  return String(
    tracking === "duration"
      ? (set.durationSeconds ?? 20)
      : tracking === "distance"
        ? (set.distanceMetres ?? 20)
        : set.reps,
  );
}

export async function commitRestore(
  current: AppState | string,
  replacement: AppState,
  writeSnapshot: (raw: string) => Promise<void>,
  replace: (state: AppState) => void,
) {
  await writeSnapshot(
    typeof current === "string"
      ? current
      : JSON.stringify({ exportedAt: new Date().toISOString(), ...current }),
  );
  replace(replacement);
}
