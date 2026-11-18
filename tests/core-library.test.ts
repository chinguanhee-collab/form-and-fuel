import test from "node:test";
import assert from "node:assert/strict";
import { coreAdditions } from "../src/data/core-additions";
import {
  exerciseById,
  findExercises,
  muscles,
  createLoggedSet,
} from "../src/library";
test("all twelve new core exercises are searchable and linked from the muscle map", () => {
  assert.equal(Object.keys(coreAdditions).length, 12);
  const moves = new Set(
    [...muscles.abs.parts, ...muscles.obliques.parts].flatMap((p) => p.moves),
  );
  for (const id of Object.keys(coreAdditions)) {
    assert.ok(exerciseById[id]);
    assert.ok(findExercises("core").some((e) => e.id === id));
    assert.ok(moves.has(id));
  }
});
test("new core holds log seconds rather than repetitions", () => {
  for (const id of [
    "bentKneeSidePlank",
    "kneelingForearmPlank",
    "bearHover",
    "standingPallofHold",
  ]) {
    const set = createLoggedSet(id);
    assert.equal(set.reps, 0);
    assert.equal(set.durationSeconds, 20);
  }
});
