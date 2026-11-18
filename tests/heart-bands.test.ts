import test from "node:test";
import assert from "node:assert/strict";
import { heartBands } from "../src/heart-bands";
test("time is split across low medium high at crossings", () => {
  const result = heartBands(
    [
      { time: 0, bpm: 100 },
      { time: 60000, bpm: 160 },
    ],
    120,
    140,
  );
  result.durations.forEach((v, i) =>
    assert.ok(Math.abs(v - (i === 3 ? 0 : 20000)) < 0.01),
  );
  assert.deepEqual(
    result.spans.map((s) => s.band),
    [0, 1, 2],
  );
});
test("missing time is separate and totals match elapsed time", () => {
  const result = heartBands(
    [
      { time: 0, bpm: 100 },
      { time: 60000, bpm: 100 },
      { time: 240000, bpm: 160 },
    ],
    120,
    140,
  );
  assert.deepEqual(result.durations, [60000, 0, 0, 180000]);
  assert.equal(
    result.durations.reduce((a, b) => a + b),
    240000,
  );
});
test("one reading has no fabricated duration; boundaries use the higher band", () => {
  assert.deepEqual(
    heartBands([{ time: 0, bpm: 120 }], 120, 140).durations,
    [0, 0, 0, 0],
  );
  assert.deepEqual(
    heartBands(
      [
        { time: 0, bpm: 120 },
        { time: 1000, bpm: 120 },
      ],
      120,
      140,
    ).durations,
    [0, 1000, 0, 0],
  );
});
