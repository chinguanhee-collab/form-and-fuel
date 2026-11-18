import test from "node:test";
import assert from "node:assert/strict";
import { gymAbsAdditions } from "../src/data/gym-abs-additions";
import {
  findExercises,
  muscles,
  createLoggedSet,
  exerciseById,
} from "../src/library";
test("leg raises and cable crunches are searchable with plural names", () => {
  assert.ok(findExercises("leg raises").some((e) => e.id === "lyingLegRaise"));
  assert.ok(
    findExercises("cable crunches").some((e) => e.id === "kneelingCableCrunch"),
  );
});
test("six gym ab guides are linked to abdominals and log reps", () => {
  assert.equal(Object.keys(gymAbsAdditions).length, 6);
  for (const id of Object.keys(gymAbsAdditions)) {
    assert.ok(muscles.abs.parts.some((p) => p.moves.includes(id)));
    assert.ok(exerciseById[id]);
    assert.equal(createLoggedSet(id).reps, 8);
    assert.equal(createLoggedSet(id).durationSeconds, undefined);
  }
});
