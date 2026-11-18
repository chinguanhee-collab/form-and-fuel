import assert from "node:assert/strict";
import test from "node:test";
import { dailyTraining } from "../src/daily-training";
import { emptyState, type Session } from "../src/model";

const date = "2026-11-16"; // Monday
function session(
  id: string,
  routineId: string,
  completedAt: number | null,
  day = date,
): Session {
  return {
    id,
    routineId,
    name: id,
    date: day,
    startedAt: 100,
    completedAt,
    sets: [],
  };
}
test("a completed scheduled routine is complete rather than still scheduled", () => {
  const state = emptyState();
  state.routines = [{ id: "a", name: "A", weekdays: [1], exerciseIds: [] }];
  state.sessions = [session("done", "a", 200)];
  const result = dailyTraining(state, date);
  assert.equal(result.status, "complete");
  assert.equal(result.pending.length, 0);
  assert.equal(result.completed.length, 1);
});
test("multiple planned routines stay scheduled until each is completed", () => {
  const state = emptyState();
  state.routines = ["a", "b"].map((id) => ({
    id,
    name: id,
    weekdays: [1],
    exerciseIds: [],
  }));
  state.sessions = [session("done", "a", 200)];
  assert.deepEqual(
    dailyTraining(state, date).pending.map((r) => r.id),
    ["b"],
  );
  assert.equal(dailyTraining(state, date).status, "scheduled");
});
test("an active workout is resumable even when viewing another calendar day", () => {
  const state = emptyState();
  state.sessions = [session("active", "a", null, "2026-11-15")];
  assert.equal(dailyTraining(state, date).status, "active");
  assert.equal(dailyTraining(state, date).active?.date, "2026-11-15");
});
test("unscheduled completions, rest days and a new account have distinct states", () => {
  const state = emptyState();
  assert.equal(dailyTraining(state, date).status, "empty");
  state.routines = [{ id: "a", name: "A", weekdays: [2], exerciseIds: [] }];
  assert.equal(dailyTraining(state, date).status, "rest");
  state.sessions = [session("done", "other", 200)];
  assert.equal(dailyTraining(state, date).status, "complete");
  assert.equal(dailyTraining(state, "2026-11-17").completed.length, 0);
});
