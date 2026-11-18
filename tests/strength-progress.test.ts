import assert from "node:assert/strict";
import test from "node:test";
import { recordedExercises, strengthHistory } from "../src/strength-progress";
import type { LoggedSet, Session } from "../src/model";

function set(
  exerciseId: string,
  weightKg = 20,
  reps = 10,
  complete = true,
): LoggedSet {
  return {
    id: `${exerciseId}-${weightKg}-${reps}`,
    exerciseId,
    weightKg,
    reps,
    complete,
  };
}
function workout(
  id: string,
  date: string,
  sets: LoggedSet[],
  completedAt: number | null = 200,
): Session {
  return {
    id,
    date,
    sets,
    completedAt,
    startedAt: 100,
    routineId: "r",
    name: "Sample test workout",
  };
}
test("canonical exercise aliases share actual completed-set history and load ties use reps", () => {
  const sessions = [
    workout("one", "2026-11-15", [
      set("seatedDbPress", 20, 8),
      set("shoulderPress", 20, 12),
      set("shoulderPress", 100, 1, false),
    ]),
  ];
  const [row] = strengthHistory(sessions, "shoulderPress", "2026-11-16");
  assert.deepEqual(recordedExercises(sessions, "2026-11-16"), [
    "shoulderPress",
  ]);
  assert.equal(row.bestLoad, 20);
  assert.equal(row.bestReps, 12);
  assert.equal(row.volume, 400);
  assert.equal(row.sets, 2);
});
test("history excludes active workouts, incomplete sets and dates after the selected day without mutation", () => {
  const sessions = [
    workout("later", "2026-11-17", [set("shoulderPress", 30)]),
    workout("active", "2026-11-16", [set("shoulderPress", 40)], null),
    workout("older", "2026-11-14", [set("shoulderPress", 10)]),
    workout("empty", "2026-11-15", [set("shoulderPress", 20, 0)]),
  ];
  const before = JSON.stringify(sessions);
  assert.deepEqual(
    strengthHistory(sessions, "shoulderPress", "2026-11-16").map(
      (row) => row.id,
    ),
    ["older"],
  );
  assert.equal(JSON.stringify(sessions), before);
  assert.deepEqual(recordedExercises([sessions[3]], "2026-11-16"), []);
});
test("timed and distance exercise quantities remain separate from repetition volume", () => {
  const sessions = [
    workout("mixed", "2026-11-16", [
      { ...set("frontPlank", 0, 0), durationSeconds: 45 },
      { ...set("frontPlank", 0, 0), durationSeconds: 30 },
      { ...set("farmerCarry", 20, 0), distanceMetres: 40 },
      { ...set("farmerCarry", 20, 0), distanceMetres: 20 },
    ]),
  ];
  const [timed] = strengthHistory(sessions, "frontPlank", "2026-11-16");
  assert.equal(timed.seconds, 75);
  assert.equal(timed.volume, null);
  assert.equal(timed.metres, null);
  const [distance] = strengthHistory(sessions, "farmerCarry", "2026-11-16");
  assert.equal(distance.metres, 60);
  assert.equal(distance.volume, null);
  assert.equal(distance.seconds, null);
  assert.deepEqual(recordedExercises(sessions, "2026-11-16"), [
    "frontPlank",
    "farmerCarry",
  ]);
});
