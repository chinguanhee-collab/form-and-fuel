import test from "node:test";
import assert from "node:assert/strict";
import {
  anatomyRig,
  segmentTransform,
  trainingFocus,
} from "../src/anatomy-rig";
import { motionIds, Point } from "../src/exercise-poses";
import { exercises } from "../src/library";

test("every exercise in the library has an anatomical rig and training focus", () => {
  for (const exercise of exercises) {
    assert.ok(
      motionIds.includes(exercise.id),
      `${exercise.id} is missing an anatomical rig`,
    );
    assert.ok(
      trainingFocus[exercise.id]?.label,
      `${exercise.id} is missing trainingFocus.label`,
    );
    assert.ok(
      trainingFocus[exercise.id]?.regions.length > 0,
      `${exercise.id} is missing trainingFocus.regions`,
    );
  }
});

test("anatomical rig keeps bones attached and constant-length through the entire repetition", () => {
  const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const id of motionIds) {
    const lengths: number[][] = [];
    for (let step = 0; step <= 200; step++) {
      const rig = anatomyRig(id, step / 200)!;
      assert.ok(trainingFocus[id].label);
      const pairs = [
        [rig.shoulder, rig.hip],
        [rig.hip, rig.knee],
        [rig.knee, rig.ankle],
        [rig.shoulder, rig.elbow],
        [rig.elbow, rig.wrist],
      ] as const;
      pairs.forEach(([a, b], index) => {
        for (const point of [a, b]) assert.ok(point.every(Number.isFinite));
        (lengths[index] ??= []).push(distance(a, b));
        const transform = segmentTransform(a, b);
        assert.ok(
          !/NaN|Infinity/.test(transform),
          `${id} has an invalid transform`,
        );
      });
    }
    lengths.forEach((values, index) =>
      assert.ok(
        Math.max(...values) - Math.min(...values) < 0.00001,
        `${id}: bone ${index} changes length`,
      ),
    );
  }
  assert.equal(anatomyRig("not-an-exercise", 0.5), undefined);
});

test("anatomical transforms map each atlas bone onto its own two joints", () => {
  for (const id of motionIds)
    for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
      const rig = anatomyRig(id, phase)!;
      for (const [start, end] of [
        [rig.shoulder, rig.elbow],
        [rig.elbow, rig.wrist],
        [rig.hip, rig.knee],
        [rig.knee, rig.ankle],
      ]) {
        const values = segmentTransform(start, end)
          .slice(7, -1)
          .split(" ")
          .map(Number);
        assert.deepEqual(values.slice(4), start);
        assert.ok(Math.abs(values[2] * 70 + values[4] - end[0]) < 0.00001);
        assert.ok(Math.abs(values[3] * 70 + values[5] - end[1]) < 0.00001);
      }
    }
});

test("the bridge stops at a straight shoulder-to-knee line with feet still planted", () => {
  const start = anatomyRig("gluteBridge", 0)!;
  const top = anatomyRig("gluteBridge", 1)!;
  assert.deepEqual(start.ankle, top.ankle);
  const torso = [top.hip[0] - top.shoulder[0], top.hip[1] - top.shoulder[1]];
  const thigh = [top.knee[0] - top.hip[0], top.knee[1] - top.hip[1]];
  assert.ok(Math.abs(torso[0] * thigh[1] - torso[1] * thigh[0]) < 0.00001);
  assert.ok(torso[0] * thigh[0] + torso[1] * thigh[1] > 0);
  assert.ok(top.hip[1] < start.hip[1]);
});
