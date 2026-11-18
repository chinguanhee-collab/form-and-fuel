import test from "node:test";
import assert from "node:assert/strict";
import { packCharts, unpackCharts } from "../src/chart-cache-core";
test("cached charts survive reload with original timestamps and values", () => {
  const chart = {
    workout: {
      syncedAt: 12,
      samples: [
        { time: 1794830400000, bpm: 123 },
        { time: 1794830402000, bpm: 140 },
      ],
    },
    empty: { syncedAt: 12, samples: [] },
  };
  assert.deepEqual(unpackCharts(packCharts(chart)), chart);
});
test("malformed cached health data does not enter charts", () => {
  for (const raw of [
    null,
    "bad",
    "null",
    '{"bad":{"syncedAt":1,"base":0,"points":[[0,999]]}}',
  ])
    assert.deepEqual(unpackCharts(raw), {});
});
