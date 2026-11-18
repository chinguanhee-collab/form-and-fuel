import assert from "node:assert/strict";
import test from "node:test";
import { illustratedMovementFor } from "../src/exercise-media";

test("illustrated clip is reused only for the matching floor push-up", () => {
  assert.equal(illustratedMovementFor("pushUp"), "pushUp");
  for (const id of [
    "kneePushup",
    "inclinePushup",
    "closePushup",
    "barbellBench",
    "dumbbellFloorPress",
    "dbCurl",
    "bodySquat",
    "frontPlank",
    "missing",
  ])
    assert.equal(illustratedMovementFor(id), undefined, id);
});
