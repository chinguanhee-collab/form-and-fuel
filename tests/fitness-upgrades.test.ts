import assert from "node:assert/strict";
import test from "node:test";
import { tryAutoMergeStates } from "../src/cloud-merge";
import {
  calculateBarbellPlates,
  computeAdaptiveTdee,
  computeBodyRecompSummary,
  computeDailyReadiness,
  computeMuscleRecovery,
  computeWeightTrendSeries,
  dailyMicronutrients,
  groupMealsBySlot,
  habitStreak,
} from "../src/fitness-upgrades-core";
import {
  decodeBackup,
  decodeState,
  emptyState,
  reducer,
  shiftDate,
} from "../src/model";
import { estimatedOneRepMax, strengthHistory } from "../src/strength-progress";
import { sessionSummary, weeklyMuscleSets } from "../src/training-insights";

test("daily readiness combines sleep, RHR delta, HRV, and recent load", () => {
  const day = "2026-12-12";
  const base = emptyState();
  assert.equal(computeDailyReadiness(base, day).hasSignals, false);

  let state = reducer(base, {
    type: "recovery",
    date: day,
    recovery: { sleepMinutes: 495, workoutCalories: 350, totalCalories: 2600 },
  });
  state = {
    ...state,
    googleHealth: {
      syncedAt: Date.parse(`${day}T09:00:00Z`),
      days: {
        [shiftDate(day, -3)]: {
          restingHeartRate: {
            value: 58,
            source: "watch",
            syncedAt: 1000,
            timeZone: "Asia/Singapore",
            estimated: false,
            recordIds: ["r1"],
          },
        },
        [shiftDate(day, -2)]: {
          restingHeartRate: {
            value: 57,
            source: "watch",
            syncedAt: 1000,
            timeZone: "Asia/Singapore",
            estimated: false,
            recordIds: ["r2"],
          },
        },
        [day]: {
          restingHeartRate: {
            value: 54,
            source: "watch",
            syncedAt: 1000,
            timeZone: "Asia/Singapore",
            estimated: false,
            recordIds: ["r3"],
          },
          hrv: {
            value: 74,
            source: "watch",
            syncedAt: 1000,
          },
        },
      },
    },
  };

  const peak = computeDailyReadiness(state, day);
  assert.equal(peak.hasSignals, true);
  assert.equal(peak.tier, "peak");
  assert(peak.score >= 85);

  const poorSleep = reducer(state, {
    type: "recovery",
    date: day,
    recovery: { sleepMinutes: 270, workoutCalories: 350, totalCalories: 2400 },
  });
  const low = computeDailyReadiness(poorSleep, day);
  assert(low.score < peak.score);
});

test("habit reducer and streak calculation work for water and creatine", () => {
  const day = "2026-12-12";
  let state = emptyState();
  state = reducer(state, {
    type: "habit",
    date: shiftDate(day, -2),
    patch: { creatine: true, waterMl: 2500 },
  });
  state = reducer(state, {
    type: "habit",
    date: shiftDate(day, -1),
    patch: { creatine: true, waterMl: 2750 },
  });
  state = reducer(state, {
    type: "habit",
    date: day,
    patch: { creatine: true, waterMl: 1500 },
  });

  assert.equal(habitStreak(state.habits, "creatine", day), 3);
  assert.equal(habitStreak(state.habits, "water", day, 2500), 2);
});

test("barbell plate calculator resolves empty bar, standard, and micro loads", () => {
  assert.equal(calculateBarbellPlates(20).plates.length, 0);
  const p60 = calculateBarbellPlates(60);
  assert.deepEqual(
    p60.plates.map((p) => p.weightKg),
    [20],
  );
  const p1025 = calculateBarbellPlates(102.5);
  assert.deepEqual(
    p1025.plates.map((p) => p.weightKg),
    [25, 15, 1.25],
  );
  const p140 = calculateBarbellPlates(140);
  assert.deepEqual(
    p140.plates.map((p) => p.weightKg),
    [25, 25, 10],
  );
});

test("trend weight EMA and adaptive TDEE compute realistic adjustment", () => {
  const day = "2026-12-12";
  const series = computeWeightTrendSeries([
    { date: "2026-12-01", weightKg: 64.0 },
    { date: "2026-12-02", weightKg: 65.2 },
    { date: "2026-12-03", weightKg: 64.1 },
  ]);
  assert.equal(series.length, 3);
  assert(series[1].trendKg < series[1].rawKg);

  let state = emptyState();
  state = reducer(state, {
    type: "profile",
    profile: { ...state.profile, weightKg: 64, heightCm: 179, goal: "Build muscle" },
  });
  state = reducer(state, {
    type: "targets",
    date: day,
    targets: {
      calories: 2700,
      protein: 140,
      carbs: 360,
      fat: 75,
      sleepMinutes: 480,
    },
  });

  // Weight completely flat across 6 weigh-ins while eating 2700 kcal -> surplus needed for Build muscle
  for (let i = 10; i >= 0; i -= 2) {
    const d = shiftDate(day, -i);
    state = reducer(state, { type: "weighIn", date: d, weightKg: 64.0 });
  }
  for (let i = 7; i >= 0; i--) {
    const d = shiftDate(day, -i);
    state = reducer(state, {
      type: "meal",
      meal: {
        id: `m-${i}`,
        date: d,
        name: "Daily total",
        calories: 2700,
        protein: 140,
        carbs: 360,
        fat: 75,
      },
    });
  }

  const tdee = computeAdaptiveTdee(state, day);
  assert.equal(tdee.ready, true);
  assert.equal(tdee.estimatedTdee, 2700);
  assert(tdee.deltaKcal > 0);
});

test("warmup sets are excluded from volume, e1RM, and muscle sets, while recovery decays over time", () => {
  const day = "2026-12-12";
  const completedAt = Date.parse(`${day}T12:00:00Z`);
  let state = emptyState();
  state = reducer(state, {
    type: "session",
    session: {
      id: "s-pro",
      routineId: "r1",
      name: "Bench Day",
      date: day,
      startedAt: completedAt - 3600000,
      completedAt,
      sets: [
        {
          id: "w1",
          exerciseId: "barbellBench",
          weightKg: 40,
          reps: 10,
          complete: true,
          setType: "warmup",
        },
        {
          id: "s1",
          exerciseId: "barbellBench",
          weightKg: 100,
          reps: 5,
          complete: true,
          setType: "working",
          rir: 1,
        },
      ],
    },
  });

  const summary = sessionSummary(state.sessions[0]);
  assert.equal(summary.volumeKg, 500);
  const heat = weeklyMuscleSets(state.sessions, day);
  assert.equal(heat.chest, 1);

  const hist = strengthHistory(state.sessions, "barbellBench", day);
  assert.equal(hist[0].bestE1rm, estimatedOneRepMax(100, 5));

  const recNow = computeMuscleRecovery(
    state.sessions,
    day,
    completedAt + 2 * 3600000,
  );
  assert(recNow.chest.pct < 80);

  const recLater = computeMuscleRecovery(
    state.sessions,
    day,
    completedAt + 80 * 3600000,
  );
  assert.equal(recLater.chest.pct, 100);
});

test("meal slots, MPS benchmarks, micronutrients, body measurements, backup and merge round-trip cleanly", () => {
  const day = "2026-12-12";
  let state = emptyState();
  state = reducer(state, {
    type: "meal",
    meal: {
      id: "m1",
      date: day,
      name: "Steamed Chicken Rice + Egg",
      slot: "lunch",
      calories: 560,
      protein: 36,
      carbs: 68,
      fat: 14,
      sodiumMg: 1240,
      fiberG: 4,
    },
  });
  state = reducer(state, {
    type: "meal",
    meal: {
      id: "m2",
      date: day,
      name: "Protein Shake",
      slot: "snack",
      calories: 160,
      protein: 28,
      carbs: 6,
      fat: 2,
      fiberG: 2,
    },
  });

  const groups = groupMealsBySlot(state.meals);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].slot, "lunch");
  assert.equal(groups[0].mpsHit, true);
  assert.equal(groups[1].slot, "snack");
  assert.equal(groups[1].mpsHit, false);

  const micros = dailyMicronutrients(state.meals);
  assert.equal(micros.sodiumMg, 1240);
  assert.equal(micros.fiberG, 6);

  state = reducer(state, {
    type: "bodyMeasurement",
    date: shiftDate(day, -20),
    entry: { waistCm: 78.0, chestCm: 101.0 },
  });
  state = reducer(state, {
    type: "bodyMeasurement",
    date: day,
    entry: { waistCm: 76.2, chestCm: 102.4 },
  });
  state = reducer(state, {
    type: "exerciseNote",
    exerciseId: "barbellBench",
    note: "Pinch shoulder blades, 1s pause",
  });

  const recomp = computeBodyRecompSummary(
    state.bodyMeasurements,
    state.weightHistory,
    day,
  );
  assert.equal(recomp.metrics.waistCm.deltaCm, -1.8);
  assert.equal(recomp.metrics.chestCm.deltaCm, 1.4);
  assert(recomp.recompSignal?.includes("Recomp signal"));

  const encoded = JSON.stringify(state);
  const restored = decodeBackup(encoded);
  assert.equal(restored.meals[0].sodiumMg, 1240);
  assert.equal(restored.bodyMeasurements?.[day]?.waistCm, 76.2);
  assert.equal(
    restored.exerciseNotes?.barbellBench,
    "Pinch shoulder blades, 1s pause",
  );
  assert.equal(decodeState(encoded).schema, 1);

  const deviceA = reducer(emptyState(), {
    type: "habit",
    date: shiftDate(day, -1),
    patch: { creatine: true, waterMl: 2000 },
  });
  const deviceB = reducer(emptyState(), {
    type: "habit",
    date: day,
    patch: { waterMl: 1500 },
  });
  const merged = tryAutoMergeStates(deviceA, deviceB);
  assert(merged !== null);
  assert.equal(merged.habits?.[shiftDate(day, -1)]?.creatine, true);
  assert.equal(merged.habits?.[day]?.waterMl, 1500);
});
