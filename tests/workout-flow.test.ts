import assert from "node:assert/strict";
import test from "node:test";
import { decodeBackup, emptyState, reducer, type Session } from "../src/model";
import {
  finishRunner,
  orderedSets,
  restRemaining,
  runnerFor,
  transitionWorkout,
  workoutElapsed,
} from "../src/workout-flow";
import { recommendSwapExercises } from "../src/workout-swap";

function fixture(): Session {
  return {
    id: "workout",
    routineId: "routine",
    name: "Sample workout",
    date: "2026-11-16",
    startedAt: 1000,
    completedAt: null,
    sets: [
      { id: "a1", exerciseId: "bench", weightKg: 20, reps: 8, complete: false },
      {
        id: "b1",
        exerciseId: "pulldown",
        weightKg: 30,
        reps: 10,
        complete: false,
      },
      { id: "a2", exerciseId: "bench", weightKg: 20, reps: 8, complete: false },
    ],
  };
}
const complete = (session: Session, setId: string, now = 2000) =>
  transitionWorkout(session, {
    kind: "complete",
    setId,
    now,
    entry: { weightKg: 25, reps: 9 },
  });

test("guided sets follow exercise groups, complete atomically, and reject duplicate taps", () => {
  const old = fixture();
  assert.deepEqual(
    orderedSets(old).map((s) => s.id),
    ["a1", "a2", "b1"],
  );
  const rest = complete(old, "a1");
  assert.equal(rest.sets[0].complete, true);
  assert.equal(rest.sets[0].weightKg, 25);
  assert.equal(rest.runner?.currentSetId, "a2");
  assert.equal(rest.runner?.phase, "rest");
  assert.equal(rest.restUntil, 92000);
  assert.equal(complete(rest, "a1", 3000), rest);
  assert.equal(
    transitionWorkout(rest, { kind: "startNext", setId: "a2", now: 3000 }),
    rest,
  );
  const ready = transitionWorkout(rest, {
    kind: "startNext",
    setId: "a2",
    now: 92000,
  });
  assert.equal(ready.runner?.phase, "exercise");
  assert.equal(ready.restUntil, null);
  assert.equal(
    transitionWorkout(ready, { kind: "startNext", setId: "a2", now: 93000 }),
    ready,
  );
});
test("rest stays ready at zero, skips require Start next, and selected duration persists", () => {
  let session = transitionWorkout(fixture(), {
    kind: "restDuration",
    now: 1500,
    seconds: 60,
  });
  session = complete(session, "a1");
  assert.equal(session.restUntil, 62000);
  assert.equal(restRemaining(session, 999999), 0);
  assert.equal(runnerFor(session).phase, "rest");
  session = transitionWorkout(session, {
    kind: "restDuration",
    now: 4000,
    seconds: 120,
  });
  assert.equal(session.restUntil, 124000);
  session = transitionWorkout(session, { kind: "skipRest", now: 5000 });
  assert.equal(runnerFor(session).phase, "rest");
  assert.equal(restRemaining(session, 5000), 0);
  session = transitionWorkout(session, {
    kind: "startNext",
    now: 5000,
    setId: "a2",
  });
  session = complete(session, "a2", 6000);
  assert.equal(session.restUntil, 126000);
});
test("pause freezes rest and elapsed time across reload; resume reconstructs deadline", () => {
  let session = complete(fixture(), "a1");
  session = transitionWorkout(session, { kind: "pause", now: 12000 });
  assert.equal(session.restUntil, null);
  assert.equal(restRemaining(session, 999999), 80000);
  assert.equal(workoutElapsed(session, 999999), 11000);
  assert.equal(
    transitionWorkout(session, { kind: "pause", now: 13000 }),
    session,
  );
  session = JSON.parse(JSON.stringify(session));
  session = transitionWorkout(session, { kind: "resume", now: 112000 });
  assert.equal(session.restUntil, 192000);
  assert.equal(session.runner?.pausedMs, 100000);
  assert.equal(workoutElapsed(session, 113000), 12000);
  assert.equal(
    transitionWorkout(session, { kind: "resume", now: 114000 }),
    session,
  );
});
test("pause at ready does not reset rest, exercise pause blocks completion, finishing excludes pause", () => {
  let session = transitionWorkout(fixture(), { kind: "pause", now: 2000 });
  assert.equal(complete(session, "a1", 3000), session);
  session = transitionWorkout(session, { kind: "resume", now: 12000 });
  session = complete(session, "a1", 13000);
  session = transitionWorkout(session, { kind: "pause", now: 104000 });
  assert.equal(restRemaining(session, 105000), 0);
  const finished = finishRunner(session, 114000);
  assert.equal(finished.restUntil, null);
  assert.equal(finished.runner?.pausedAt, null);
  assert.equal(workoutElapsed(finished, 999999), 93000);
  session = transitionWorkout(session, { kind: "resume", now: 115000 });
  assert.equal(restRemaining(session, 115000), 0);
});
test("last set completes without rest and unfinished legacy sessions recover their next set", () => {
  const session = fixture();
  session.sets[0].complete = true;
  session.sets[2].complete = true;
  const finished = complete(session, "b1");
  assert.equal(finished.runner?.phase, "complete");
  assert.equal(finished.runner?.currentSetId, null);
  assert.equal(finished.restUntil, null);
  assert.equal(session.completedAt, null);
  assert.equal(runnerFor({ ...session, restUntil: 50000 }).phase, "rest");
  assert.equal(runnerFor(session).currentSetId, "b1");
});
test("invalid quantities and out-of-order set IDs cannot advance the workout", () => {
  const session = fixture();
  assert.equal(complete(session, "b1"), session);
  for (const entry of [{ reps: 0 }, { weightKg: NaN }, { weightKg: -1 }]) {
    assert.equal(
      transitionWorkout(session, {
        kind: "complete",
        now: 2000,
        setId: "a1",
        entry,
      }),
      session,
    );
  }
  assert.equal(transitionWorkout(session, { kind: "pause", now: 0 }), session);
});
test("reducer reconciles added/removed sets, retains completed history and round trips runner state", () => {
  let state = { ...emptyState(), sessions: [fixture()] };
  state = reducer(state, {
    type: "workoutFlow",
    id: "workout",
    event: { kind: "init", now: 2000 },
  });
  state = reducer(state, {
    type: "removeSessionSet",
    sessionId: "workout",
    setId: "a1",
  });
  assert.equal(state.sessions[0].runner?.currentSetId, "a2"); // retain the established exercise order
  state = reducer(state, {
    type: "workoutFlow",
    id: "workout",
    event: { kind: "complete", setId: "a2", now: 3000, entry: { reps: 10 } },
  });
  state = reducer(state, {
    type: "workoutFlow",
    id: "workout",
    event: { kind: "pause", now: 4000 },
  });
  assert.deepEqual(
    decodeBackup(JSON.stringify(state)).sessions[0],
    state.sessions[0],
  );
  assert.throws(() =>
    decodeBackup(
      JSON.stringify({
        ...state,
        sessions: [
          {
            ...state.sessions[0],
            runner: { ...state.sessions[0].runner, pausedMs: -1 },
          },
        ],
      }),
    ),
  );
  state = reducer(state, {
    type: "finishSession",
    id: "workout",
    completedAt: 5000,
  });
  assert.equal(state.sessions[0].runner?.pausedAt, null);
  const saved = state.sessions[0];
  state = reducer(state, {
    type: "workoutFlow",
    id: "workout",
    event: { kind: "resume", now: 6000 },
  });
  assert.deepEqual(state.sessions[0], saved);
});
test("duration and distance sets retain their recorded metric", () => {
  for (const entry of [{ durationSeconds: 45 }, { distanceMetres: 500 }]) {
    const session = fixture();
    const result = transitionWorkout(session, {
      kind: "complete",
      now: 2000,
      setId: "a1",
      entry,
    });
    assert.equal(result.sets[0].complete, true);
    assert.equal(result.sets[0].reps, 8);
    for (const [key, value] of Object.entries(entry))
      assert.equal(
        result.sets[0][key as "durationSeconds" | "distanceMetres"],
        value,
      );
  }
});
test("selectExercise jumps to an incomplete exercise and skips completed ones", () => {
  let session = fixture();
  session = transitionWorkout(session, {
    kind: "selectExercise",
    now: 2000,
    exerciseId: "pulldown",
  });
  assert.equal(session.runner?.currentSetId, "b1");
  assert.equal(session.runner?.phase, "exercise");
  session = transitionWorkout(session, {
    kind: "complete",
    now: 3000,
    setId: "b1",
    entry: { reps: 10 },
  });
  assert.equal(session.runner?.phase, "rest");
  // Jumping back to an already completed exercise is a no-op.
  assert.equal(
    transitionWorkout(session, {
      kind: "selectExercise",
      now: 4000,
      exerciseId: "pulldown",
    }),
    session,
  );
  // Jumping to an incomplete exercise cancels rest and switches straight to it.
  session = transitionWorkout(session, {
    kind: "selectExercise",
    now: 4000,
    exerciseId: "bench",
  });
  assert.equal(session.runner?.currentSetId, "a1");
  assert.equal(session.runner?.phase, "exercise");
  assert.equal(session.restUntil, null);
});
test("weightUnit preference validates and round-trips through backup", () => {
  let state = emptyState();
  state = reducer(state, {
    type: "preferences",
    preferences: { autoplayDemos: true, weightUnit: "lb" },
  });
  assert.equal(state.preferences?.weightUnit, "lb");
  assert.equal(
    decodeBackup(JSON.stringify(state)).preferences?.weightUnit,
    "lb",
  );
});
test("completing a set carries weight and reps forward to the next unedited set", () => {
  const session: Session = {
    ...fixture(),
    sets: [
      { id: "a1", exerciseId: "bench", weightKg: 0, reps: 8, complete: false },
      { id: "a2", exerciseId: "bench", weightKg: 0, reps: 8, complete: false },
      { id: "a3", exerciseId: "bench", weightKg: 50, reps: 5, complete: false },
    ],
  };
  const afterSet1 = transitionWorkout(session, {
    kind: "complete",
    setId: "a1",
    now: 2000,
    entry: { weightKg: 60, reps: 10 },
  });
  assert.equal(afterSet1.sets[1].weightKg, 60);
  assert.equal(afterSet1.sets[1].reps, 10);
  // Set 3 already has an explicit weight, so it must stay untouched.
  assert.equal(afterSet1.sets[2].weightKg, 50);
  assert.equal(afterSet1.sets[2].reps, 5);
});
test("swapExercise replaces only incomplete sets, preserves completed work and rest timer, and recommends related alternatives first", () => {
  const session: Session = {
    ...fixture(),
    sets: [
      { id: "a1", exerciseId: "barbellBench", weightKg: 60, reps: 8, complete: true },
      { id: "a2", exerciseId: "barbellBench", weightKg: 60, reps: 8, complete: false },
      { id: "b1", exerciseId: "pulldown", weightKg: 40, reps: 10, complete: false },
    ],
    restUntil: 92000,
    runner: {
      exerciseOrder: ["barbellBench", "pulldown"],
      currentSetId: "a2",
      phase: "rest",
      restSeconds: 90,
      pausedAt: null,
      pausedMs: 0,
      remainingRestMs: null,
      lastCompletedSetId: "a1",
    },
  };
  const swapped = transitionWorkout(session, {
    kind: "swapExercise",
    now: 5000,
    fromExerciseId: "barbellBench",
    toExerciseId: "flatPress",
    prefill: { weightKg: 24, reps: 10 },
  });
  // Completed set 1 stays Barbell bench press; pending set 2 becomes Flat dumbbell press.
  assert.equal(swapped.sets[0].exerciseId, "barbellBench");
  assert.equal(swapped.sets[0].complete, true);
  assert.equal(swapped.sets[1].exerciseId, "flatPress");
  assert.equal(swapped.sets[1].weightKg, 24);
  assert.equal(swapped.sets[1].reps, 10);
  assert.equal(swapped.restUntil, 92000);
  assert.deepEqual(swapped.runner?.exerciseOrder, [
    "barbellBench",
    "flatPress",
    "pulldown",
  ]);

  const { recommended, others } = recommendSwapExercises({
    currentExerciseId: "barbellBench",
    session,
    routines: [
      {
        id: "routine",
        name: "Push",
        exerciseIds: ["barbellBench", "pulldown"],
        weekdays: [1],
        alternatives: { barbellBench: ["machineChestPress"] },
      },
    ],
    favourites: [],
  });
  assert.equal(recommended[0].exercise.id, "machineChestPress");
  assert.equal(recommended[0].isRoutineAlt, true);
  assert.ok(recommended.some((item) => item.exercise.muscles.includes("chest")));
  assert.ok(others.length > 0);
  assert.equal(
    recommended.some((item) => item.exercise.id === "barbellBench"),
    false,
  );
});
