import assert from "node:assert/strict";
import test from "node:test";
import {
  activeSession,
  ageAt,
  decodeBackup,
  decodeState,
  emptyState,
  localDate,
  reducer,
  sampleState,
  shiftDate,
  sleepLabel,
  targetsFor,
  totalsFor,
  validDate,
  weekDates,
} from "../src/model";
import {
  anatomy,
  canonicalExerciseId,
  createLoggedSet,
  exercises,
  exerciseById,
  findExercises,
  motionIds,
  muscles,
  isFavouriteExercise,
  trackingKind,
} from "../src/library";
import { exercisePose } from "../src/exercise-poses";
import type { AppState, Session } from "../src/model";
test("calendar keys use local date and survive year, leap day and week boundaries", () => {
  assert.equal(localDate(new Date(2026, 10, 9, 0, 1)), "2026-11-09");
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDate("2024-03-01", -1), "2024-02-29");
  assert.deepEqual(weekDates("2026-11-09"), [
    "2026-11-09",
    "2026-11-10",
    "2026-11-11",
    "2026-11-12",
    "2026-11-13",
    "2026-11-14",
    "2026-11-15",
  ]);
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2024-02-29"), true);
});
test("a target applies to the chosen day immediately without changing previous days", () => {
  const old = {
    calories: 2500,
    protein: 110,
    carbs: 340,
    fat: 70,
    sleepMinutes: 480,
  };
  let s = reducer(emptyState(), {
    type: "targets",
    date: "2026-11-01",
    targets: old,
  });
  s = reducer(s, {
    type: "targets",
    date: "2026-11-09",
    targets: { ...old, calories: 2700 },
  });
  assert.equal(targetsFor(s, "2026-11-08")?.calories, 2500);
  assert.equal(targetsFor(s, "2026-11-09")?.calories, 2700);
  assert.equal(targetsFor(s, "2026-11-10")?.calories, 2700);
  assert.equal(targetsFor(s, "2026-10-31"), null);
});
test("editing, moving and deleting a meal never duplicates daily totals", () => {
  let s = emptyState();
  const meal = {
    id: "m",
    date: "2026-11-09",
    name: "Test meal",
    calories: 500,
    protein: 25,
    carbs: 60,
    fat: 15,
  };
  s = reducer(s, { type: "meal", meal });
  s = reducer(s, { type: "meal", meal: { ...meal, calories: 600 } });
  assert.equal(s.meals.length, 1);
  assert.equal(totalsFor(s, "2026-11-09").calories, 600);
  s = reducer(s, { type: "meal", meal: { ...meal, date: "2026-11-08" } });
  assert.equal(totalsFor(s, "2026-11-09").calories, 0);
  assert.equal(totalsFor(s, "2026-11-08").calories, 500);
  s = reducer(s, { type: "removeMeal", id: "m" });
  assert.equal(s.meals.length, 0);
});
test("sleep remains in minutes and total-day burn is separate from workout burn", () => {
  let s = reducer(emptyState(), {
    type: "recovery",
    date: "2026-11-09",
    recovery: { sleepMinutes: 445, workoutCalories: 300, totalCalories: 3000 },
  });
  assert.equal(sleepLabel(s.recovery["2026-11-09"].sleepMinutes), "7 h 25 m");
  assert.equal(s.recovery["2026-11-09"].totalCalories, 3000);
  assert.equal(sleepLabel(null), "Not logged");
  assert.equal(sleepLabel(0), "0 h 0 m");
});
test("unfinished sessions and completed sets survive a storage round trip", () => {
  let s = sampleState("2026-11-09");
  const session = {
    id: "active",
    routineId: "sample-a",
    name: "Full body A",
    date: "2026-11-09",
    startedAt: 10,
    completedAt: null,
    sets: [
      { id: "set", exerciseId: "squat", reps: 8, weightKg: 30, complete: true },
    ],
  };
  s = reducer(s, { type: "session", session });
  const copy = decodeState(JSON.stringify(s));
  assert.deepEqual(activeSession(copy), session);
  s = reducer(copy, {
    type: "session",
    session: { ...session, completedAt: 100 },
  });
  assert.equal(activeSession(s), undefined);
});
test("invalid or incompatible storage is rejected instead of silently reset", () => {
  assert.throws(() => decodeState("{broken"));
  assert.throws(() =>
    decodeState(JSON.stringify({ ...emptyState(), schema: 99 })),
  );
  const corrupt = sampleState("2026-11-09");
  (corrupt.meals[0] as any).calories = "500";
  assert.throws(() => decodeState(JSON.stringify(corrupt)));
  assert.deepEqual(decodeState(JSON.stringify(emptyState())), emptyState());
});
test("age updates on birthday and does not accept impossible dates", () => {
  assert.equal(ageAt("2007-11-10", "2026-11-09"), 18);
  assert.equal(ageAt("2007-11-10", "2026-11-10"), 19);
  assert.equal(ageAt("2026-11-10", "2026-11-09"), null);
  assert.equal(ageAt("2007-02-29", "2026-11-09"), null);
});
test("the catalogue contains unique guides with valid anatomy and honest motion labels", () => {
  assert.equal(exercises.length, 109);
  assert.equal(new Set(exercises.map((e) => e.id)).size, exercises.length);
  for (const m of Object.values(muscles))
    for (const p of m.parts)
      for (const id of p.moves) assert.ok(exerciseById[id], id);
  for (const e of exercises) {
    assert.equal(e.steps.length, 3);
    assert.ok(e.name && e.equipment && e.tip);
    assert.ok(e.muscles.length > 0);
    for (const muscle of e.muscles) assert.ok(muscle in muscles, muscle);
    assert.ok(
      Object.values(muscles).some((m) =>
        m.parts.some((p) => p.moves.includes(e.id)),
      ),
      `${e.id} missing from muscle explorer strips`,
    );
  }
  for (const side of Object.values(anatomy))
    for (const region of side.regions)
      assert.ok((muscles as any)[region.muscle]);
  assert.equal(motionIds.length, exercises.length);
  for (const exercise of exercises) {
    assert.ok(
      motionIds.includes(exercise.id),
      `${exercise.id} missing from motionIds`,
    );
  }
  for (const id of motionIds) {
    assert.ok(exerciseById[id]);
    assert.notDeepEqual(exercisePose(id, 0), exercisePose(id, 1));
    for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
      const pose = exercisePose(id, phase)!;
      for (const point of [pose.head, pose.joint, ...pose.body.flat()]) {
        assert.ok(
          point.every(
            (value) => Number.isFinite(value) && value >= 0 && value <= 300,
          ),
        );
      }
    }
  }
  assert.ok(
    findExercises("pull up").some((exercise) => exercise.id === "pullup"),
  );
  assert.ok(
    findExercises("back cable row").some(
      (exercise) => exercise.id === "seatedCableRow",
    ),
  );
});

test("date-only navigation handles DST, early years and impossible input explicitly", () => {
  assert.equal(shiftDate("2026-03-07", 1), "2026-03-08");
  assert.equal(shiftDate("2026-03-07", 2), "2026-03-09");
  assert.equal(shiftDate("2026-10-31", 2), "2026-11-02");
  assert.equal(validDate("0005-01-01"), true);
  assert.equal(shiftDate("0005-01-01", 1), "0005-01-02");
  for (const date of [
    "2026-04-31",
    "2026-13-01",
    "2026-00-01",
    "2026-01-00",
    "0000-01-01",
    "2026-1-01",
    "",
  ])
    assert.equal(validDate(date), false, date);
  assert.throws(() => shiftDate("2026-02-30", 1));
  assert.throws(() => shiftDate("2026-11-09", 0.5));
  assert.throws(() => localDate(new Date(NaN)));
  assert.equal(targetsFor(emptyState(), "invalid"), null);
});

test("decimal nutrition totals are stable and do not affect saved meal precision", () => {
  let state = emptyState();
  for (const [id, protein] of [
    ["one", 0.1],
    ["two", 0.2],
    ["three", 5.555],
  ] as const) {
    state = reducer(state, {
      type: "meal",
      meal: {
        id,
        name: id,
        date: "2026-11-09",
        calories: 100,
        protein,
        carbs: 0.1,
        fat: 0.2,
      },
    });
  }
  assert.deepEqual(totalsFor(state, "2026-11-09"), {
    calories: 300,
    protein: 5.86,
    carbs: 0.3,
    fat: 0.6,
  });
  assert.equal(state.meals[2].protein, 5.555);
  assert.deepEqual(totalsFor(state, "2026-11-08"), {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });
});

function sessionFixture(): Session {
  return {
    id: "training",
    routineId: "routine",
    name: "Strength",
    date: "2026-11-09",
    startedAt: 100,
    completedAt: null,
    sets: [
      { id: "a", exerciseId: "squat", reps: 8, weightKg: 20, complete: false },
      { id: "b", exerciseId: "row", reps: 8, weightKg: 10, complete: false },
    ],
  };
}
function trainingState(): AppState {
  return reducer(emptyState(), { type: "session", session: sessionFixture() });
}
test("independent set patches preserve rapid edits and a running rest deadline", () => {
  let state = trainingState();
  state = reducer(state, {
    type: "sessionSet",
    sessionId: "training",
    setId: "a",
    patch: { reps: 12, complete: true },
  });
  state = reducer(state, {
    type: "patchSession",
    id: "training",
    patch: { restUntil: 200000 },
  });
  state = reducer(state, {
    type: "sessionSet",
    sessionId: "training",
    setId: "b",
    patch: { weightKg: 15 },
  });
  const saved = decodeState(JSON.stringify(state)).sessions[0];
  assert.equal(saved.sets[0].reps, 12);
  assert.equal(saved.sets[0].complete, true);
  assert.equal(saved.sets[1].weightKg, 15);
  assert.equal(saved.restUntil, 200000);
  assert.equal(saved.sets.length, 2);
});

test("finishing is atomic, refuses an empty workout and clears the timer once", () => {
  let state = trainingState();
  assert.equal(
    reducer(state, {
      type: "finishSession",
      id: "training",
      completedAt: 1000,
    }),
    state,
  );
  state = reducer(state, {
    type: "sessionSet",
    sessionId: "training",
    setId: "a",
    patch: { complete: true },
  });
  state = reducer(state, {
    type: "patchSession",
    id: "training",
    patch: { restUntil: 5000 },
  });
  assert.equal(
    reducer(state, { type: "finishSession", id: "training", completedAt: 99 }),
    state,
  );
  state = reducer(state, {
    type: "finishSession",
    id: "training",
    completedAt: 1000,
  });
  assert.equal(state.sessions[0].completedAt, 1000);
  assert.equal(state.sessions[0].restUntil, null);
  assert.equal(activeSession(state), undefined);
  assert.equal(
    reducer(state, {
      type: "finishSession",
      id: "training",
      completedAt: 2000,
    }),
    state,
  );
});

test("zero-quantity checkmarks cannot turn an empty workout into a completed session", () => {
  let state = trainingState();
  state = reducer(state, {
    type: "sessionSet",
    sessionId: "training",
    setId: "a",
    patch: { reps: 0, complete: true },
  });
  assert.equal(
    reducer(state, {
      type: "finishSession",
      id: "training",
      completedAt: 1000,
    }),
    state,
  );
  const hold = {
    ...createLoggedSet("frontPlank", "hold"),
    durationSeconds: 0,
    complete: true,
  };
  state = reducer(state, {
    type: "addSessionSet",
    sessionId: "training",
    set: hold,
  });
  assert.equal(
    reducer(state, {
      type: "finishSession",
      id: "training",
      completedAt: 1000,
    }),
    state,
  );
  state = reducer(state, {
    type: "sessionSet",
    sessionId: "training",
    setId: "hold",
    patch: { durationSeconds: 20 },
  });
  assert.equal(
    reducer(state, { type: "finishSession", id: "training", completedAt: 1000 })
      .sessions[0].completedAt,
    1000,
  );
});

test("saved workouts allow corrections without erasing the last completed set", () => {
  let state = trainingState();
  state = reducer(state, {
    type: "sessionSet",
    sessionId: "training",
    setId: "a",
    patch: { complete: true },
  });
  state = reducer(state, {
    type: "finishSession",
    id: "training",
    completedAt: 1000,
  });
  state = reducer(state, {
    type: "sessionSet",
    sessionId: "training",
    setId: "a",
    patch: { reps: 10 },
  });
  assert.equal(state.sessions[0].sets[0].reps, 10);
  assert.equal(
    reducer(state, {
      type: "removeSessionSet",
      sessionId: "training",
      setId: "a",
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "sessionSet",
      sessionId: "training",
      setId: "a",
      patch: { complete: false },
    }),
    state,
  );
  state = reducer(state, {
    type: "removeSessionSet",
    sessionId: "training",
    setId: "b",
  });
  assert.equal(state.sessions[0].sets.length, 1);
});

test("stale editor actions cannot resurrect a deleted workout or duplicate a set", () => {
  let state = trainingState();
  const duplicate = { ...state.sessions[0].sets[0], reps: 99 };
  assert.equal(
    reducer(state, {
      type: "addSessionSet",
      sessionId: "training",
      set: duplicate,
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "removeSessionSet",
      sessionId: "training",
      setId: "missing",
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "sessionSet",
      sessionId: "training",
      setId: "missing",
      patch: { complete: true },
    }),
    state,
  );
  state = reducer(state, { type: "removeSession", id: "training" });
  assert.equal(
    reducer(state, {
      type: "addSessionSet",
      sessionId: "training",
      set: duplicate,
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "sessionSet",
      sessionId: "training",
      setId: "a",
      patch: { reps: 12 },
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "finishSession",
      id: "training",
      completedAt: 1000,
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "patchSession",
      id: "training",
      patch: { name: "New name" },
    }),
    state,
  );
});

test("starting another routine cannot strand the current workout", () => {
  const state = trainingState();
  const second = { ...sessionFixture(), id: "second" };
  assert.equal(reducer(state, { type: "session", session: second }), state);
  const complete = {
    ...second,
    completedAt: 2000,
    sets: [{ ...second.sets[0], complete: true }],
  };
  assert.equal(
    reducer(state, { type: "session", session: complete }).sessions.length,
    2,
  );
});

test("domain boundaries refuse malformed new records instead of corrupting storage", () => {
  const state = trainingState();
  assert.equal(
    reducer(state, {
      type: "targets",
      date: "2026-02-30",
      targets: {
        calories: 2500,
        protein: 100,
        carbs: 300,
        fat: 80,
        sleepMinutes: 480,
      },
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "profile",
      profile: { ...state.profile, heightCm: 0 },
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "profile",
      profile: { ...state.profile, birthDate: "9999-01-01" },
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "sessionSet",
      sessionId: "training",
      setId: "a",
      patch: { reps: 1.5 },
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "sessionSet",
      sessionId: "training",
      setId: "a",
      patch: { weightKg: Infinity },
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "patchSession",
      id: "training",
      patch: { restUntil: NaN },
    }),
    state,
  );
  assert.equal(
    reducer(state, {
      type: "recovery",
      date: "2026-11-09",
      recovery: {
        sleepMinutes: 1441,
        workoutCalories: null,
        totalCalories: null,
      },
    }),
    state,
  );
});

test("backup parsing accepts original exports and validates all nested records before replacement", () => {
  const state = sampleState("2026-11-09");
  assert.deepEqual(
    decodeBackup(
      JSON.stringify({ exportedAt: "2026-11-09T00:00:00.000Z", ...state }),
    ),
    state,
  );
  assert.deepEqual(
    decodeBackup(
      JSON.stringify({ exportedAt: "2026-11-09T00:00:00.000Z", state }),
    ),
    state,
  );
  assert.throws(() =>
    decodeBackup(JSON.stringify({ state: { ...state, schema: 2 } })),
  );
  assert.throws(() => decodeBackup(JSON.stringify({ meals: state.meals })));
  const corruptions: ((copy: AppState) => void)[] = [
    (s) => s.meals.push(s.meals[0]),
    (s) => (s.meals[0].id = " "),
    (s) => (s.meals[0].date = "2026-02-30"),
    (s) => (s.meals[0].fat = -1),
    (s) => (s.routines[0].weekdays = [1, 1]),
    (s) => s.routines[0].exerciseIds.push(s.routines[0].exerciseIds[0]),
    (s) => s.sessions[0].sets.push(s.sessions[0].sets[0]),
    (s) => (s.sessions[0].sets[0].reps = 0.5),
    (s) => (s.sessions[0].completedAt = s.sessions[0].startedAt - 1),
    (s) => (s.favourites = ["squat", "squat"]),
    (s) => (s.recovery["2026-11-09"].sleepMinutes = 1.5),
  ];
  for (const corrupt of corruptions) {
    const copy = structuredClone(state);
    corrupt(copy);
    assert.throws(() => decodeBackup(JSON.stringify(copy)));
  }
  assert.equal(state.meals.length, 2);
});

test("old schema1 records keep unfamiliar exercise IDs and do not require new fields", () => {
  const state = trainingState();
  state.sessions[0].sets[0].exerciseId = "exercise-from-a-future-library";
  const copy = decodeState(JSON.stringify(state));
  assert.deepEqual(copy, state);
  assert.equal(copy.sessions[0].restUntil, undefined);
  assert.equal(copy.sessions[0].sets[0].durationSeconds, undefined);
  const epoch = { ...sessionFixture(), startedAt: 0, completedAt: 0 };
  assert.equal(activeSession({ ...state, sessions: [epoch] }), undefined);
});

test("hold and carry defaults use their own units and survive storage", () => {
  assert.equal(trackingKind("frontPlank"), "duration");
  assert.equal(trackingKind("farmerCarry"), "distance");
  assert.equal(createLoggedSet("hollowHold").durationSeconds, 20);
  assert.equal(createLoggedSet("suitcaseCarry").distanceMetres, 20);
  const hold = createLoggedSet("neckSideHold", "hold");
  const carry = createLoggedSet("farmerCarry", "carry");
  const lift = createLoggedSet("squat", "lift");
  assert.equal(hold.durationSeconds, 5);
  assert.equal(hold.reps, 0);
  assert.equal(carry.distanceMetres, 20);
  assert.equal(carry.reps, 0);
  assert.equal(lift.reps, 8);
  const state = reducer(emptyState(), {
    type: "session",
    session: { ...sessionFixture(), sets: [hold, carry, lift] },
  });
  assert.deepEqual(decodeState(JSON.stringify(state)), state);
});

test("legacy duplicate press IDs still resolve and favourite toggles handle aliases", () => {
  assert.equal(canonicalExerciseId("seatedDbPress"), "shoulderPress");
  assert.equal(exerciseById.seatedDbPress.aliasOf, "shoulderPress");
  assert.equal(
    exerciseById.seatedDbPress.name,
    exerciseById.shoulderPress.name,
  );
  assert.equal(
    exercises.some((e) => e.id === "seatedDbPress"),
    false,
  );
  const state = { ...emptyState(), favourites: ["seatedDbPress"] };
  assert.equal(isFavouriteExercise(state.favourites, "shoulderPress"), true);
  const removed = reducer(state, { type: "favourite", id: "shoulderPress" });
  assert.deepEqual(removed.favourites, []);
  assert.deepEqual(
    reducer(removed, { type: "favourite", id: "seatedDbPress" }).favourites,
    ["shoulderPress"],
  );
});

test("routines support 1 to 6 sets per exercise and survive storage round-trip", () => {
  for (const setsPerExercise of [1, 2, 3, 4, 5, 6]) {
    const state = reducer(emptyState(), {
      type: "routine",
      routine: {
        id: `r-${setsPerExercise}`,
        name: `Routine ${setsPerExercise}`,
        exerciseIds: ["squat", "barbellBench"],
        weekdays: [1, 4],
        setsPerExercise,
      },
    });
    assert.equal(state.routines.length, 1);
    assert.equal(state.routines[0].setsPerExercise, setsPerExercise);
    assert.deepEqual(decodeState(JSON.stringify(state)), state);
  }
});

test("reorderRoutines updates order safely and ignores invalid ID lists", () => {
  let state = emptyState();
  state = reducer(state, {
    type: "addRoutines",
    routines: [
      { id: "r1", name: "A", exerciseIds: ["squat"], weekdays: [1] },
      { id: "r2", name: "B", exerciseIds: ["barbellBench"], weekdays: [3] },
    ],
  });
  const reordered = reducer(state, {
    type: "reorderRoutines",
    ids: ["r2", "r1"],
  });
  assert.deepEqual(
    reordered.routines.map((r) => r.id),
    ["r2", "r1"],
  );
  // Mismatched or duplicate IDs must leave routines untouched.
  assert.equal(
    reducer(reordered, { type: "reorderRoutines", ids: ["r2", "r2"] }),
    reordered,
  );
  assert.equal(
    reducer(reordered, { type: "reorderRoutines", ids: ["r2"] }),
    reordered,
  );
});
