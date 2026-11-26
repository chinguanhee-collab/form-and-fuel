import assert from "node:assert/strict";
import test from "node:test";
import { movementClock } from "../src/exercise-playback";
import { anatomyFrame } from "../src/anatomy-frame";
import { anatomyRig } from "../src/anatomy-rig";
import { motionIds } from "../src/exercise-poses";
import { exercises } from "../src/library";

test("display-capped exercise clock retains fractional frames at 60/120/144Hz", () => {
  for (const rate of [60, 120, 144]) {
    const clock = movementClock(0);
    let draws = 0;
    for (let frame = 1; frame <= rate * 4; frame++)
      if (clock((frame * 1000) / rate)) draws++;
    assert.ok(draws >= 239 && draws <= 240, `${rate}Hz made ${draws} draws`);
  }
});
test("four-second loop, half speed and exact displayed pause position are preserved", () => {
  const clock = movementClock(0);
  assert.equal(clock(1000)?.phase, 0.49999999999999994);
  assert.equal(clock(2000)?.phase, 1);
  assert.equal(clock(4000)?.phase, 0);
  const slow = movementClock(0, 0, 0.5);
  const paused = slow(2000)!;
  assert.ok(Math.abs(paused.phase - 0.5) < 1e-12);
  const resumed = movementClock(10000, paused.elapsed, 0.5);
  assert.equal(resumed(10000), null);
  const next = resumed(10000 + 1000 / 60)!;
  assert.ok(Math.abs(next.phase - paused.phase) < 0.01);
});
test("jittered display callbacks retain real elapsed time instead of truncating to under 30fps", () => {
  const clock = movementClock(0);
  let now = 0,
    draws = 0,
    last = 0;
  for (let i = 0; i < 600; i++) {
    now += i % 2 ? 7 : 9;
    const frame = clock(now);
    if (frame) {
      draws++;
      last = frame.elapsed;
    }
  }
  assert.ok(draws >= 285 && draws <= 288);
  assert.ok(Math.abs(last - (now % 4000)) < 17);
});
test("all anatomical drawings retain finite transform/foot geometry through a repetition", () => {
  assert.equal(motionIds.length, exercises.length);
  for (const id of motionIds)
    for (let step = 0; step <= 200; step++) {
      const frame = anatomyFrame(id, anatomyRig(id, step / 200)!);
      assert.equal(Object.keys(frame).length, 18);
      for (const attrs of Object.values(frame))
        for (const value of Object.values(attrs))
          assert.ok(!/NaN|Infinity/.test(value!));
      assert.ok(frame["near-foot"].transform);
      assert.ok(frame["far-foot"].transform);
    }
});
