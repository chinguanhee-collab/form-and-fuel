import assert from "node:assert/strict";
import test from "node:test";
import { createWorkoutClock } from "../src/workout-clock-core";

function fixture() {
  let now = 1000,
    nextId = 0;
  const timers = new Map<number, { at: number; run: () => void }>();
  const clock = createWorkoutClock({
    now: () => now,
    setTimer: (run, delay) => {
      const id = ++nextId;
      timers.set(id, { at: now + delay, run });
      return id;
    },
    clearTimer: (id) => {
      timers.delete(id as number);
    },
  });
  function advance(ms: number) {
    const end = now + ms;
    while (true) {
      const next = [...timers.entries()]
        .filter(([, t]) => t.at <= end)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].run();
    }
    now = end;
  }
  return { clock, timers, advance };
}
test("display clock stops while paused and after unsubscribe", () => {
  const { clock, timers, advance } = fixture();
  const unsubscribe = clock.subscribe(() => {});
  clock.configure(true);
  assert.equal(timers.size, 1);
  advance(1000);
  assert.equal(clock.getSnapshot().now, 2000);
  clock.configure(false);
  assert.equal(timers.size, 0);
  advance(20000);
  assert.equal(clock.getSnapshot().now, 2000);
  clock.configure(true);
  assert.equal(clock.getSnapshot().now, 22000);
  unsubscribe();
  assert.equal(timers.size, 0);
});
test("hidden clocks have no polling and catch up immediately on return", () => {
  const { clock, timers, advance } = fixture();
  const unsubscribe = clock.subscribe(() => {});
  clock.configure(true, 11500);
  clock.setVisible(false);
  assert.equal(timers.size, 0);
  advance(20000);
  assert.equal(clock.getSnapshot().now, 1000);
  clock.setVisible(true);
  assert.equal(clock.getSnapshot().now, 21000);
  assert.equal(timers.size, 0);
  unsubscribe();
});
test("rest display wakes at exact deadline then stops", () => {
  const { clock, timers, advance } = fixture();
  const unsubscribe = clock.subscribe(() => {});
  clock.configure(true, 3500);
  advance(499);
  assert.equal(clock.getSnapshot().now, 1000);
  advance(1);
  assert.equal(clock.getSnapshot().now, 1500);
  advance(2000);
  assert.equal(clock.getSnapshot().now, 3500);
  assert.equal(timers.size, 0);
  advance(5000);
  assert.equal(clock.getSnapshot().now, 3500);
  unsubscribe();
});
test("complete clocks stay frozen when visibility changes and StrictMode re-subscription restarts only one timer", () => {
  const { clock, timers, advance } = fixture();
  let unsubscribe = clock.subscribe(() => {});
  clock.configure(true);
  unsubscribe();
  unsubscribe = clock.subscribe(() => {});
  clock.configure(true);
  assert.equal(timers.size, 1);
  clock.configure(false);
  advance(5000);
  clock.setVisible(false);
  clock.setVisible(true);
  assert.equal(clock.getSnapshot().now, 1000);
  assert.equal(timers.size, 0);
  unsubscribe();
});
