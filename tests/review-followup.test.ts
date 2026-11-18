import test from "node:test";
import assert from "node:assert/strict";
import { previousSetPatches } from "../src/progress-core";
import { scaleMeal } from "../src/quick-meal-core";
import {
  cleanRoutineChoices,
  resolveRoutineExercises,
} from "../src/routine-alternatives";
import { emptyState, reducer, decodeState } from "../src/model";
import {
  claimHealthSync,
  releaseHealthSync,
  setHealthSyncStatus,
  healthSyncStatus,
} from "../src/google-health-session-core";
test("previous reuse preserves set position and never changes completed rows", () => {
  const row = (id: string, weightKg: number, complete: boolean) => ({
    id,
    weightKg,
    complete,
    exerciseId: "dbCurl",
    reps: 10,
  });
  const patches = previousSetPatches(
    [row("one", 99, true), row("two", 0, false), row("three", 0, false)],
    [row("oldone", 10, true), row("oldtwo", 15, true), null],
    "dbCurl",
  );
  assert.deepEqual(patches, [{ id: "two", patch: { weightKg: 15, reps: 10 } }]);
});
test("quick portions scale nutrition without modifying saved meals", () => {
  const meal = {
    id: "old",
    date: "2026-11-15",
    name: "Meal",
    calories: 501,
    protein: 20,
    carbs: 50,
    fat: 10,
  };
  assert.deepEqual(scaleMeal(meal, 0.5, "new", "2026-11-16"), {
    id: "new",
    date: "2026-11-16",
    name: "Meal",
    calories: 251,
    protein: 10,
    carbs: 25,
    fat: 5,
  });
  assert.equal(meal.calories, 501);
  assert.throws(() => scaleMeal(meal, 0, "bad", meal.date));
});
test("usual choices persist and removed alternatives fall back to the original", () => {
  const routine = {
    id: "r",
    name: "Pull",
    exerciseIds: ["pulldown"],
    weekdays: [],
    alternatives: { pulldown: ["pullup"] },
    lastChoices: { pulldown: "pullup" },
  };
  const state = reducer(emptyState(), { type: "routine", routine });
  assert.equal(
    decodeState(JSON.stringify(state)).routines[0].lastChoices?.pulldown,
    "pullup",
  );
  assert.deepEqual(
    resolveRoutineExercises(
      routine,
      cleanRoutineChoices(routine, routine.lastChoices),
    ),
    ["pullup"],
  );
  assert.deepEqual(
    cleanRoutineChoices({ ...routine, alternatives: {} }, routine.lastChoices),
    { pulldown: "pulldown" },
  );
});
test("partial sync status survives lock release and does not claim complete success", () => {
  const id = "test-partial";
  assert.equal(claimHealthSync(id, false), true);
  assert.equal(healthSyncStatus(id).phase, "updating");
  setHealthSyncStatus(id, {
    phase: "incomplete",
    message: "Some charts failed",
    completedAt: 123,
  });
  releaseHealthSync(id);
  assert.equal(healthSyncStatus(id).phase, "incomplete");
  assert.equal(healthSyncStatus(id).completedAt, 123);
  setHealthSyncStatus(id, {
    phase: "error",
    message: "Offline",
    completedAt: 123,
  });
  assert.equal(healthSyncStatus(id).phase, "error");
});
