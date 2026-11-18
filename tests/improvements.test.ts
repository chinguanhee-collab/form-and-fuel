import test from "node:test";
import assert from "node:assert/strict";
import { decodeState, emptyState, reducer } from "../src/model";
import { progressDays, previousExercise } from "../src/progress-core";
test("dated weight entries round trip while old backups remain valid", () => {
  let s = emptyState();
  assert.deepEqual(decodeState(JSON.stringify(s)), s);
  s = reducer(s, {
    type: "profile",
    date: "2026-11-16",
    profile: { ...s.profile, weightKg: 70 },
  });
  s = reducer(s, {
    type: "profile",
    date: "2026-11-17",
    profile: { ...s.profile, weightKg: 71 },
  });
  assert.deepEqual(decodeState(JSON.stringify(s)).weightHistory, {
    "2026-11-16": 70,
    "2026-11-17": 71,
  });
  assert.throws(() =>
    decodeState(JSON.stringify({ ...s, weightHistory: { "2026-11-16": -3 } })),
  );
});
test("trends distinguish missing meals and sleep from zero and respect window", () => {
  const s = emptyState();
  s.meals = [
    {
      id: "m",
      date: "2026-11-16",
      name: "Meal",
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    },
  ];
  const days = progressDays(s, "2026-11-16", 7);
  assert.equal(days[0].date, "2026-11-10");
  assert.equal(days[0].calories, null);
  assert.equal(days[6].calories, 0);
  assert.equal(days[6].sleep, null);
});
test("previous values only use completed earlier workouts and completed sets", () => {
  const s = emptyState();
  s.sessions = [
    {
      id: "old",
      routineId: "r",
      name: "old",
      date: "2026-11-14",
      startedAt: 100,
      completedAt: 200,
      sets: [
        {
          id: "a",
          exerciseId: "dbCurl",
          weightKg: 10,
          reps: 12,
          complete: true,
        },
        {
          id: "b",
          exerciseId: "dbCurl",
          weightKg: 99,
          reps: 12,
          complete: false,
        },
      ],
    },
    {
      id: "now",
      routineId: "r",
      name: "now",
      date: "2026-11-16",
      startedAt: 300,
      completedAt: null,
      sets: [],
    },
  ];
  assert.equal(previousExercise(s, "dbCurl", "now")?.sets.length, 1);
  assert.equal(previousExercise(s, "dbCurl", "now")?.sets[0].weightKg, 10);
});
