import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeState,
  emptyState,
  setsForRoutineExercise,
  totalRoutineSets,
  type Routine,
} from "../src/model";
import { isBodyweightExercise } from "../src/library";
import { estimateRoutineMinutes } from "../src/planning";

test("setsForRoutineExercise and totalRoutineSets respect per-exercise overrides with fallback", () => {
  const routine: Routine = {
    id: "r1",
    name: "Upper",
    exerciseIds: ["pullup", "barbellBench", "pushUp"],
    weekdays: [1, 4],
    setsPerExercise: 3,
    setsByExercise: { pullup: 5, barbellBench: 4, pushUp: 2 },
  };
  assert.equal(setsForRoutineExercise(routine, "pullup"), 5);
  assert.equal(setsForRoutineExercise(routine, "barbellBench"), 4);
  assert.equal(setsForRoutineExercise(routine, "pushUp"), 2);
  assert.equal(totalRoutineSets(routine), 11);
  assert.equal(estimateRoutineMinutes(routine), Math.ceil(5 + 3 + 11 * 2));

  // Legacy routine without setsByExercise still falls back cleanly
  const legacy: Routine = {
    id: "r2",
    name: "Legacy",
    exerciseIds: ["pullup", "barbellBench"],
    weekdays: [],
    setsPerExercise: 4,
  };
  assert.equal(setsForRoutineExercise(legacy, "pullup"), 4);
  assert.equal(totalRoutineSets(legacy), 8);
});

test("validateState accepts valid setsByExercise and loadMode and rejects out-of-range counts", () => {
  const base = emptyState();
  const valid = {
    ...base,
    routines: [
      {
        id: "r1",
        name: "Push Pull",
        exerciseIds: ["pullup", "barbellBench"],
        weekdays: [1],
        setsPerExercise: 3,
        setsByExercise: { pullup: 4, barbellBench: 3 },
      },
    ],
    sessions: [
      {
        id: "s1",
        routineId: "r1",
        name: "Push Pull",
        date: "2026-12-01",
        startedAt: 1700000000000,
        completedAt: null,
        sets: [
          {
            id: "set1",
            exerciseId: "pullup",
            reps: 10,
            weightKg: 0,
            loadMode: "bodyweight" as const,
            complete: true,
          },
          {
            id: "set2",
            exerciseId: "pullup",
            reps: 8,
            weightKg: 10,
            loadMode: "weighted" as const,
            complete: true,
          },
        ],
      },
    ],
  };
  const decoded = decodeState(JSON.stringify(valid));
  assert.equal(decoded.routines[0].setsByExercise?.pullup, 4);
  assert.equal(decoded.sessions[0].sets[0].loadMode, "bodyweight");
  assert.equal(decoded.sessions[0].sets[1].loadMode, "weighted");

  // Out-of-range set count (>10) is rejected
  const invalid = {
    ...valid,
    routines: [
      {
        ...valid.routines[0],
        setsByExercise: { pullup: 25, barbellBench: 3 },
      },
    ],
  };
  assert.throws(() => decodeState(JSON.stringify(invalid)));
});

test("isBodyweightExercise classifies bodyweight and weighted exercises accurately", () => {
  assert.equal(isBodyweightExercise("pullup"), true);
  assert.equal(isBodyweightExercise("pushUp"), true);
  assert.equal(isBodyweightExercise("frontPlank"), true);
  assert.equal(isBodyweightExercise("hangingLegRaise"), true);
  assert.equal(isBodyweightExercise("barbellBench"), false);
  assert.equal(isBodyweightExercise("inclineCurl"), false);
  assert.equal(isBodyweightExercise("legPress"), false);
});
