import test from "node:test";
import assert from "node:assert/strict";
import {
  type AppState,
  decodeBackup,
  decodeState,
  emptyState,
  localDate,
  reducer,
  shiftDate,
} from "../src/model";
const { byteRange } = require("../scripts/cached-range.cjs");

test("dated weigh-ins backfill history without replacing a newer body weight", () => {
  const today = localDate(),
    yesterday = shiftDate(today, -1);
  let state: AppState = {
    ...emptyState(),
    profile: { ...emptyState().profile, weightKg: 70 },
  };
  state = reducer(state, { type: "weighIn", date: yesterday, weightKg: 69 });
  assert.equal(state.profile.weightKg, 70);
  assert.equal(state.weightHistory?.[yesterday], 69);
  state = reducer(state, { type: "weighIn", date: today, weightKg: 71 });
  assert.equal(state.profile.weightKg, 71);
  const before = state;
  for (const [date, weightKg] of [
    [shiftDate(today, 1), 72],
    [today, 0],
    [today, NaN],
  ] as const)
    assert.equal(reducer(state, { type: "weighIn", date, weightKg }), before);
});
test("preferences and calculator choices preserve targets, validate, and round trip backups", () => {
  let state = emptyState();
  state = reducer(state, {
    type: "preferences",
    preferences: { autoplayDemos: false },
  });
  state = reducer(state, {
    type: "targetPreferences",
    preferences: {
      sex: "female",
      activity: "Moderately active",
      goal: "Build muscle",
    },
  });
  state = reducer(state, { type: "weighIn", date: localDate(), weightKg: 65 });
  assert.deepEqual(state.targets, {});
  const restored = decodeBackup(JSON.stringify(state));
  assert.deepEqual(restored.preferences, state.preferences);
  assert.deepEqual(restored.targetPreferences, state.targetPreferences);
  assert.deepEqual(restored.weightHistory, state.weightHistory);
  assert.throws(() =>
    decodeState(
      JSON.stringify({ ...state, preferences: { autoplayDemos: "no" } }),
    ),
  );
  assert.throws(() =>
    decodeState(
      JSON.stringify({
        ...state,
        targetPreferences: {
          sex: "female",
          activity: "invalid",
          goal: "Build muscle",
        },
      }),
    ),
  );
  assert.deepEqual(decodeState(JSON.stringify(emptyState())), emptyState());
});
test("cached media ranges accept fixed/open/suffix ranges and reject unsatisfiable requests", () => {
  assert.deepEqual(byteRange("bytes=0-99", 1000), { start: 0, end: 99 });
  assert.deepEqual(byteRange("bytes=900-", 1000), { start: 900, end: 999 });
  assert.deepEqual(byteRange("bytes=-100", 1000), { start: 900, end: 999 });
  assert.deepEqual(byteRange("bytes=990-2000", 1000), { start: 990, end: 999 });
  assert.deepEqual(byteRange("bytes=-2000", 1000), { start: 0, end: 999 });
  for (const value of [
    "bytes=1000-",
    "bytes=-0",
    "bytes=5-3",
    "bytes=-",
    "bytes=0-9,20-29",
    "bytes=999999999999999999999-",
  ])
    assert.equal(byteRange(value, 1000), null);
});
