import assert from "node:assert/strict";
import test from "node:test";
import {
  getTabDirection,
  motionElasticEase,
  motionSpringEase,
  motionTiming,
  recordTabTransition,
  resetTabDirectionForTest,
  sparkleBurstVectors,
} from "../src/motion-tokens";

test("Fluid Elastic motion tokens and easing curves expose tuned durations", () => {
  assert.equal(motionTiming.page, 235);
  assert.equal(motionTiming.dialogIn, 320);
  assert.ok(motionSpringEase.includes("1.4"));
  assert.ok(motionElasticEase.includes("1.56"));
});

test("recordTabTransition tracks forward, backward, and same-tab directions cleanly", () => {
  resetTabDirectionForTest();
  assert.equal(recordTabTransition("Training"), 1);
  assert.equal(getTabDirection("Training"), 1);
  assert.equal(recordTabTransition("Progress"), 1);
  assert.equal(getTabDirection("Progress"), 1);
  assert.equal(recordTabTransition("Muscle"), -1);
  assert.equal(getTabDirection("Muscle"), -1);
  assert.equal(recordTabTransition("Muscle"), 0);
  assert.equal(getTabDirection("Unknown"), 0);
});

test("sparkleBurstVectors generates deterministic non-zero radial vectors and colors", () => {
  const vectors = sparkleBurstVectors(10);
  assert.equal(vectors.length, 10);
  assert.deepEqual(sparkleBurstVectors(10), vectors);
  for (const v of vectors) {
    assert.ok(Math.hypot(v.dx, v.dy) >= 20);
    assert.ok(v.color.startsWith("#"));
  }
});
