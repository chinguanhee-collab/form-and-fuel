import test from "node:test";
import assert from "node:assert/strict";
import type { Session } from "../src/model";
import { orderedSets, runnerFor, transitionWorkout } from "../src/workout-flow";

function fixture(): Session {
  return {
    id: "current",
    routineId: "r",
    name: "Sample",
    date: "2026-11-16",
    startedAt: 1000,
    completedAt: null,
    sets: [
      {
        id: "a1",
        exerciseId: "dbCurl",
        weightKg: 12.5,
        reps: 10,
        complete: false,
      },
      {
        id: "b1",
        exerciseId: "frontPlank",
        weightKg: 0,
        reps: 0,
        durationSeconds: 30,
        complete: false,
      },
      {
        id: "a2",
        exerciseId: "dbCurl",
        weightKg: 12.5,
        reps: 8,
        complete: false,
      },
    ],
  };
}
const complete = (s: Session, setId = "a1", now = 2000) =>
  transitionWorkout(s, {
    kind: "complete",
    setId,
    now,
    entry: { weightKg: 15, reps: 9 },
  });
test("last completed marker drives undo; repeated undo is idempotent and preserves entered values", () => {
  const rest = complete(fixture());
  assert.equal(rest.runner?.lastCompletedSetId, "a1");
  const undo = transitionWorkout(rest, {
    kind: "undoLast",
    now: 3000,
    setId: "a1",
  });
  assert.equal(undo.runner?.phase, "exercise");
  assert.equal(undo.runner?.currentSetId, "a1");
  assert.equal(undo.runner?.lastCompletedSetId, null);
  assert.equal(undo.restUntil, null);
  assert.deepEqual(undo.sets[0], {
    id: "a1",
    exerciseId: "dbCurl",
    weightKg: 15,
    reps: 9,
    complete: false,
  });
  assert.equal(
    transitionWorkout(undo, { kind: "undoLast", now: 4000, setId: "a1" }),
    undo,
  );
  assert.equal(
    transitionWorkout(undo, {
      kind: "editLast",
      now: 4000,
      setId: "a1",
      entry: { reps: 12 },
    }),
    undo,
  );
});
test("edit last set keeps completion, next cursor, rest deadline and ordering intact", () => {
  const rest = complete(fixture());
  const edit = transitionWorkout(rest, {
    kind: "editLast",
    now: 5000,
    setId: "a1",
    entry: { weightKg: 17.5, reps: 11 },
  });
  assert.equal(edit.sets[0].complete, true);
  assert.equal(edit.sets[0].weightKg, 17.5);
  assert.equal(edit.sets[0].reps, 11);
  assert.equal(edit.restUntil, rest.restUntil);
  assert.deepEqual(edit.runner, rest.runner);
  assert.deepEqual(
    orderedSets(edit).map((s) => s.id),
    ["a1", "a2", "b1"],
  );
});
test("only the actual last completion can be undone or edited", () => {
  let s = complete(fixture());
  s = transitionWorkout(s, { kind: "skipRest", now: 3000 });
  s = transitionWorkout(s, { kind: "startNext", setId: "a2", now: 3000 });
  assert.equal(
    transitionWorkout(s, { kind: "undoLast", setId: "a1", now: 3500 }),
    s,
  );
  s = complete(s, "a2", 4000);
  assert.equal(s.runner?.lastCompletedSetId, "a2");
  assert.equal(
    transitionWorkout(s, { kind: "undoLast", setId: "a1", now: 5000 }),
    s,
  );
  assert.equal(
    transitionWorkout(s, {
      kind: "editLast",
      setId: "a1",
      now: 5000,
      entry: { weightKg: 99 },
    }),
    s,
  );
});
test("legacy fallback stays within the current session and before its cursor", () => {
  const s = fixture();
  s.sets[0].complete = true;
  s.sets[1].complete = true;
  s.restUntil = 20000;
  assert.equal(runnerFor(s).currentSetId, "a2");
  assert.equal(runnerFor(s).lastCompletedSetId, "a1");
  const undo = transitionWorkout(s, {
    kind: "undoLast",
    setId: "a1",
    now: 5000,
  });
  assert.equal(undo.sets[0].complete, false);
  assert.equal(undo.sets[1].complete, true);
  const explicit = {
    ...s,
    runner: { ...runnerFor(s), lastCompletedSetId: null },
  };
  assert.equal(runnerFor(explicit).lastCompletedSetId, null);
  assert.equal(
    transitionWorkout(explicit, { kind: "undoLast", setId: "a1", now: 6000 }),
    explicit,
  );
});
test("last-set actions survive reload, work at final summary, and reject paused/finished sessions", () => {
  const s = fixture();
  s.sets = s.sets.slice(0, 1);
  let done = complete(s);
  assert.equal(done.runner?.phase, "complete");
  done = JSON.parse(JSON.stringify(done));
  assert.equal(
    transitionWorkout(done, { kind: "undoLast", setId: "a1", now: 5000 }).runner
      ?.phase,
    "exercise",
  );
  const paused = transitionWorkout(complete(fixture()), {
    kind: "pause",
    now: 3000,
  });
  assert.equal(
    transitionWorkout(paused, { kind: "undoLast", setId: "a1", now: 5000 }),
    paused,
  );
  assert.equal(
    transitionWorkout(paused, {
      kind: "editLast",
      setId: "a1",
      now: 5000,
      entry: { reps: 11 },
    }),
    paused,
  );
  const finished = { ...done, completedAt: 6000 };
  assert.equal(
    transitionWorkout(finished, { kind: "undoLast", setId: "a1", now: 7000 }),
    finished,
  );
});
test("invalid last-set edits cannot affect records or restart rest", () => {
  const rest = complete(fixture());
  for (const entry of [{ weightKg: -1 }, { weightKg: NaN }, { reps: 0 }])
    assert.equal(
      transitionWorkout(rest, {
        kind: "editLast",
        setId: "a1",
        now: 5000,
        entry,
      }),
      rest,
    );
  assert.equal(
    transitionWorkout(rest, { kind: "undoLast", setId: "missing", now: 5000 }),
    rest,
  );
});
test("last-set corrections and undo retain duration and distance metrics", () => {
  for (const [exerciseId, entry, revised] of [
    ["frontPlank", { durationSeconds: 30 }, { durationSeconds: 45 }],
    ["farmerCarry", { distanceMetres: 100 }, { distanceMetres: 125 }],
  ] as const) {
    const s = fixture();
    s.sets[0] = { ...s.sets[0], exerciseId, reps: 0, ...entry };
    const rest = transitionWorkout(s, {
      kind: "complete",
      setId: "a1",
      now: 2000,
      entry,
    });
    const corrected = transitionWorkout(rest, {
      kind: "editLast",
      setId: "a1",
      now: 3000,
      entry: revised,
    });
    assert.equal(corrected.restUntil, rest.restUntil);
    assert.equal(corrected.sets[0].complete, true);
    const undone = transitionWorkout(corrected, {
      kind: "undoLast",
      setId: "a1",
      now: 4000,
    });
    assert.equal(undone.sets[0].complete, false);
    for (const [key, value] of Object.entries(revised))
      assert.equal(
        undone.sets[0][key as "durationSeconds" | "distanceMetres"],
        value,
      );
  }
});
