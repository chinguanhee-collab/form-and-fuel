import assert from "node:assert/strict";
import test from "node:test";
import { tryAutoMergeStates } from "../src/cloud-merge";
import { exerciseById } from "../src/library";
import { decodeBackup, emptyState, type Meal, type Session } from "../src/model";
import { estimatedOneRepMax, strengthHistory } from "../src/strength-progress";
import { computeWeightTrend, weeklyMuscleSets } from "../src/training-insights";
import { effectiveMaxHeartRate } from "../src/watch-insights";

test("estimatedOneRepMax and strengthHistory compute Epley e1RM up to 15 reps", () => {
  assert.equal(estimatedOneRepMax(100, 1), 100);
  assert.equal(estimatedOneRepMax(100, 5), 116.5);
  assert.equal(estimatedOneRepMax(60, 20), null);
  assert.equal(estimatedOneRepMax(0, 8), null);

  const session: Session = {
    id: "s-e1rm",
    routineId: "r1",
    name: "Push",
    date: "2026-12-07",
    startedAt: 1000,
    completedAt: 5000,
    sets: [
      { id: "1", exerciseId: "barbellBench", weightKg: 80, reps: 5, complete: true },
      { id: "2", exerciseId: "barbellBench", weightKg: 70, reps: 8, complete: true },
    ],
  };
  const hist = strengthHistory([session], "barbellBench", "2026-12-07");
  assert.equal(hist.length, 1);
  assert.equal(hist[0].bestE1rm, estimatedOneRepMax(80, 5));
});

test("weeklyMuscleSets aggregates trailing 7-day completed sets by muscle", () => {
  const sessions: Session[] = [
    {
      id: "in-window",
      routineId: "r1",
      name: "Upper",
      date: "2026-12-05",
      startedAt: 1000,
      completedAt: 4000,
      sets: [
        { id: "s1", exerciseId: "seatedDbPress", weightKg: 20, reps: 10, complete: true },
        { id: "s2", exerciseId: "shoulderPress", weightKg: 25, reps: 8, complete: true },
        { id: "s3", exerciseId: "shoulderPress", weightKg: 25, reps: 8, complete: false },
      ],
    },
    {
      id: "too-old",
      routineId: "r1",
      name: "Old",
      date: "2026-11-29",
      startedAt: 1000,
      completedAt: 4000,
      sets: [{ id: "old1", exerciseId: "shoulderPress", weightKg: 25, reps: 8, complete: true }],
    },
  ];
  const sets = weeklyMuscleSets(sessions, "2026-12-07");
  const primaryMuscle = exerciseById.shoulderPress.muscles[0];
  assert.equal(sets[primaryMuscle], 2);
});

test("computeWeightTrend computes 14-day delta per week and requires >=2 samples per week", () => {
  const s = emptyState();
  s.weightHistory = {
    "2026-11-24": 80.4,
    "2026-11-26": 80.2,
    "2026-12-03": 79.8,
    "2026-12-06": 79.6,
  };
  const trend = computeWeightTrend(s, "2026-12-07");
  assert.ok(trend);
  assert.equal(trend.priorAvgKg, 80.3);
  assert.equal(trend.recentAvgKg, 79.7);
  assert.equal(trend.deltaKgPerWeek, -0.6);

  const sparse = emptyState();
  sparse.weightHistory = { "2026-12-06": 79.6 };
  assert.equal(computeWeightTrend(sparse, "2026-12-07"), null);
});

test("effectiveMaxHeartRate honors custom override and falls back cleanly", () => {
  const base = emptyState().profile;
  assert.equal(
    effectiveMaxHeartRate({ ...base, birthDate: "1996-12-07" }, "2026-12-07"),
    190,
  );
  assert.equal(
    effectiveMaxHeartRate(
      { ...base, birthDate: "1996-12-07", maxHeartRate: 202 },
      "2026-12-07",
    ),
    202,
  );
  assert.equal(effectiveMaxHeartRate(base, "2026-12-07"), 190);
});

test("tryAutoMergeStates merges disjoint meals and sessions while blocking collisions", () => {
  const mealA: Meal = {
    id: "m-web",
    date: "2026-12-07",
    name: "Lunch Bowl",
    calories: 620,
    protein: 45,
    carbs: 65,
    fat: 18,
  };
  const sessionB: Session = {
    id: "s-apk",
    routineId: "r1",
    name: "Evening Push",
    date: "2026-12-07",
    startedAt: 1000,
    completedAt: 4000,
    sets: [{ id: "1", exerciseId: "barbellBench", weightKg: 70, reps: 8, complete: true }],
  };

  const remote = { ...emptyState(), meals: [mealA] };
  const local = { ...emptyState(), sessions: [sessionB] };

  const merged = tryAutoMergeStates(local, remote);
  assert.ok(merged);
  assert.equal(merged.meals.length, 1);
  assert.equal(merged.sessions.length, 1);
  assert.equal(merged.meals[0].id, "m-web");
  assert.equal(merged.sessions[0].id, "s-apk");

  // Profile difference triggers null (manual conflict resolution required).
  assert.equal(
    tryAutoMergeStates(
      { ...local, profile: { ...local.profile, name: "Phone" } },
      remote,
    ),
    null,
  );

  // Same meal ID edited differently triggers null.
  assert.equal(
    tryAutoMergeStates(
      { ...emptyState(), meals: [{ ...mealA, calories: 700 }] },
      remote,
    ),
    null,
  );
});

test("decodeBackup validates v0.4.0 profile.maxHeartRate and preference alert settings", () => {
  const base = emptyState();
  const decoded = decodeBackup(
    JSON.stringify({
      ...base,
      profile: { ...base.profile, maxHeartRate: 194 },
      preferences: {
        autoplayDemos: true,
        weightUnit: "lb",
        hapticsEnabled: false,
        restAlerts: "vibrate",
      },
    }),
  );
  assert.equal(decoded.profile.maxHeartRate, 194);
  assert.equal(decoded.preferences?.hapticsEnabled, false);
  assert.equal(decoded.preferences?.restAlerts, "vibrate");
});
