import test from "node:test";
import assert from "node:assert/strict";
import { emptyState, reducer, decodeState } from "../src/model";
import { resolveRoutineExercises } from "../src/routine-alternatives";
import { progressDays } from "../src/progress-core";
test("routine alternatives persist without changing the primary exercise", () => {
  let s = emptyState();
  const routine = {
    id: "r",
    name: "Pull day",
    exerciseIds: ["pulldown"],
    weekdays: [],
    alternatives: { pulldown: ["pullup"] },
  };
  s = reducer(s, { type: "routine", routine });
  assert.deepEqual(decodeState(JSON.stringify(s)).routines[0], routine);
  assert.deepEqual(resolveRoutineExercises(routine, { pulldown: "pullup" }), [
    "pullup",
  ]);
  assert.deepEqual(routine.exerciseIds, ["pulldown"]);
  assert.deepEqual(
    resolveRoutineExercises(routine, { pulldown: "not-saved" }),
    ["pulldown"],
  );
});
test("duplicate session choices are blocked and malformed alternatives rejected", () => {
  const routine = {
    id: "r",
    name: "Pull day",
    exerciseIds: ["pulldown", "pullup"],
    weekdays: [],
    alternatives: { pulldown: ["pullup"] },
  };
  assert.equal(resolveRoutineExercises(routine, { pulldown: "pullup" }), null);
  const s = emptyState();
  assert.equal(
    reducer(s, {
      type: "routine",
      routine: { ...routine, alternatives: { missing: ["pullup"] } },
    }),
    s,
  );
  assert.equal(
    reducer(s, {
      type: "routine",
      routine: { ...routine, alternatives: { pulldown: ["pulldown"] } },
    }),
    s,
  );
});
test("resting heart rate uses one source per day and leaves missing days empty", () => {
  const s = emptyState();
  const value = (n: number) => ({
    value: n,
    source: "google-health-api",
    syncedAt: 1,
    timeZone: "Asia/Singapore",
    recordIds: [],
    estimated: false,
  });
  s.googleHealth = {
    syncedAt: 1,
    days: { "2026-11-16": { restingHeartRate: value(56) } },
  };
  s.healthConnect = {
    syncedAt: 1,
    days: {
      "2026-11-16": { restingHeartRate: value(70) },
      "2026-11-15": { restingHeartRate: value(58) },
    },
  };
  const days = progressDays(s, "2026-11-16", 7);
  assert.equal(days[6].restingHeartRate, 56);
  assert.equal(days[5].restingHeartRate, 58);
  assert.equal(days[4].restingHeartRate, null);
});
