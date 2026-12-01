import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeState,
  durationForRoutineExercise,
  effectiveSetTracking,
  emptyState,
  setsForRoutineExercise,
  totalRoutineSets,
  trackingForRoutineExercise,
  type Routine,
  type Session,
} from "../src/model";
import { isBodyweightExercise } from "../src/library";
import { estimateRoutineMinutes } from "../src/planning";
import { transitionWorkout } from "../src/workout-flow";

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

test("By sets vs By time helpers, validation, and workout carry-forward work cleanly", () => {
  const timedRoutine: Routine = {
    id: "r-time",
    name: "Core Circuit",
    exerciseIds: ["bicycleCrunch", "crucifix", "plankInAndOut"],
    weekdays: [1, 3, 5],
    setsPerExercise: 3,
    setsByExercise: { bicycleCrunch: 3, crucifix: 3, plankInAndOut: 4 },
    workoutMode: "time",
    defaultDurationSeconds: 45,
    trackingByExercise: {
      bicycleCrunch: "duration",
      crucifix: "reps",
      plankInAndOut: "duration",
    },
    durationByExercise: {
      bicycleCrunch: 45,
      plankInAndOut: 60,
    },
  };

  assert.equal(trackingForRoutineExercise(timedRoutine, "bicycleCrunch", "reps"), "duration");
  assert.equal(trackingForRoutineExercise(timedRoutine, "crucifix", "reps"), "reps");
  assert.equal(durationForRoutineExercise(timedRoutine, "bicycleCrunch"), 45);
  assert.equal(durationForRoutineExercise(timedRoutine, "plankInAndOut"), 60);

  const state = {
    ...emptyState(),
    routines: [timedRoutine],
    sessions: [
      {
        id: "s-time",
        routineId: "r-time",
        name: "Core Circuit",
        date: "2026-12-02",
        startedAt: 1700000000000,
        completedAt: null,
        sets: [
          {
            id: "set-a",
            exerciseId: "bicycleCrunch",
            reps: 0,
            weightKg: 0,
            trackingMode: "duration" as const,
            durationSeconds: 45,
            complete: false,
          },
          {
            id: "set-b",
            exerciseId: "bicycleCrunch",
            reps: 10,
            weightKg: 0,
            complete: false,
          },
        ],
      },
    ],
  };

  const decoded = decodeState(JSON.stringify(state));
  assert.equal(decoded.routines[0].workoutMode, "time");
  assert.equal(decoded.routines[0].durationByExercise?.plankInAndOut, 60);
  assert.equal(effectiveSetTracking(decoded.sessions[0].sets[0], "reps"), "duration");

  // Completing a timed set carries trackingMode + durationSeconds to next set
  const s0: Session = decoded.sessions[0];
  const s1 = transitionWorkout(s0, {
    kind: "complete",
    now: 1700000045000,
    setId: "set-a",
    entry: { weightKg: 0, durationSeconds: 50, trackingMode: "duration", loadMode: "bodyweight" },
  });
  assert.equal(s1.sets[0].complete, true);
  assert.equal(s1.sets[0].durationSeconds, 50);
  assert.equal(s1.sets[1].trackingMode, "duration");
  assert.equal(s1.sets[1].durationSeconds, 50);
  assert.equal(s1.sets[1].loadMode, "bodyweight");

  // Out-of-range duration (<5s) is rejected by state validation
  const invalidDuration = {
    ...state,
    routines: [
      {
        ...timedRoutine,
        durationByExercise: { bicycleCrunch: 2 },
      },
    ],
  };
  assert.throws(() => decodeState(JSON.stringify(invalidDuration)));
});
