import assert from "node:assert/strict";
import test from "node:test";
import { illustratedMovementFor } from "../src/exercise-media";

test("illustrated movement is reused only for matching exercises", () => {
  assert.equal(illustratedMovementFor("pushUp"), "pushUp");
  assert.equal(illustratedMovementFor("barbellBench"), "barbellBench");
  assert.equal(illustratedMovementFor("pullup"), "pullup");
  for (const id of [
    "kneePushup",
    "inclinePushup",
    "closePushup",
    "flatPress",
    "inclinePress",
    "dumbbellFloorPress",
    "chinUp",
    "assistedPullup",
    "dbCurl",
    "bodySquat",
    "frontPlank",
    "missing",
  ])
    assert.equal(illustratedMovementFor(id), undefined, id);
});
