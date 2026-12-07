import assert from "node:assert/strict";
import test from "node:test";
import { birthDateSelection } from "../src/birth-date";
import { normalizeDecimalInput, parseEditorNumber } from "../src/editor-core";
import {
  parseDailyActiveZoneMinutes,
  parseDailyBodyFat,
  parseDailyHrZones,
  parseDailyRollupVital,
  parseDailySkinTemp,
  parseDailyVo2Max,
  parseDailyWeight,
} from "../src/google-health-vitals";
import { healthDayRange, mergeHealthDay } from "../src/health-core";
import { sniffBase64Mime } from "../src/meal-photo-core";
import { decodeBackup, emptyState, type Session } from "../src/model";
import { recordedExercises, strengthHistory } from "../src/strength-progress";
import { matchedStrengthSession, projectRoutePoints } from "../src/watch-insights";
import { transitionWorkout } from "../src/workout-flow";

test("normalizeDecimalInput and parseEditorNumber accept European decimal commas", () => {
  assert.equal(normalizeDecimalInput(" 72,5 "), "72.5");
  assert.equal(normalizeDecimalInput("1,25"), "1.25");
  assert.equal(normalizeDecimalInput("1,200.5"), "1,200.5");
  assert.equal(parseEditorNumber("72,5", "Weight", 400), 72.5);
  assert.equal(parseEditorNumber(" 0,75 ", "Protein", 500), 0.75);
});

test("decodeBackup preserves healthConnect and googleHealth histories", () => {
  const base = emptyState();
  const payload = {
    ...base,
    healthConnect: {
      syncedAt: 1700000000000,
      days: {
        "2026-12-01": {
          steps: { value: 9200, source: "com.fitbit.FitbitMobile", syncedAt: 1700000000000 },
        },
      },
    },
    googleHealth: {
      syncedAt: 1700000500000,
      days: {
        "2026-12-01": {
          vo2Max: { value: 48.5, source: "google-health-api", syncedAt: 1700000500000 },
        },
      },
    },
  };
  const decoded = decodeBackup(JSON.stringify(payload));
  assert.equal(decoded.healthConnect?.days["2026-12-01"]?.steps?.value, 9200);
  assert.equal(decoded.googleHealth?.days["2026-12-01"]?.vo2Max?.value, 48.5);
});

test("birthDateSelection clamps values below minimumDate and above maximumDate", () => {
  const min = new Date("1906-01-02T12:00:00");
  const max = new Date("2026-12-07T12:00:00");
  assert.equal(birthDateSelection("1880-05-01", max, min).getTime(), min.getTime());
  assert.equal(birthDateSelection("2030-01-01", max, min).getTime(), max.getTime());
  assert.equal(
    birthDateSelection("1995-06-15", max, min).getFullYear(),
    1995,
  );
});

test("healthDayRange stays positive at exact midnight and mergeHealthDay avoids null clobbering", () => {
  const midnight = new Date(2026, 11, 7, 0, 0, 0, 0);
  const range = healthDayRange("2026-12-07", midnight);
  assert.ok(Date.parse(range.endTime) > Date.parse(range.startTime));

  const merged = mergeHealthDay(
    {
      steps: { value: 7800, source: "hc", syncedAt: 100 },
      workouts: [
        {
          id: "w1",
          exerciseType: 56,
          title: "Morning Run",
          startTime: "2026-12-07T07:00:00Z",
          endTime: "2026-12-07T07:35:00Z",
          durationMinutes: 35,
          heartRate: { average: 148, peak: 172, samples: 120 },
          source: "hc",
        },
      ],
    },
    {
      steps: undefined,
      workouts: [],
      vo2Max: { value: 49.2, source: "google-health-api", syncedAt: 200 },
    },
  );
  assert.equal(merged?.steps?.value, 7800);
  assert.equal(merged?.workouts?.length, 1);
  assert.equal(merged?.vo2Max?.value, 49.2);
});

test("Google Health v4 parsers handle nested zones, skin temp derivation, civil offsets, and divisors", () => {
  const dates = ["2026-12-06", "2026-12-07"];
  const syncedAt = 1700000000000;

  const hrZones = parseDailyHrZones(
    [
      {
        civilStartTime: { date: { year: 2026, month: 12, day: 7 } },
        timeInHeartRateZone: {
          timeInHeartRateZones: [
            { heartRateZone: "FAT_BURN", duration: "1800s" },
            { heartRateZone: "CARDIO", duration: "900s" },
            { heartRateZone: "PEAK", duration: "300s" },
          ],
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.deepEqual(hrZones.days["2026-12-07"]?.hrZoneMinutes, {
    fatBurn: 30,
    cardio: 15,
    peak: 5,
    source: "google-health-api",
    syncedAt,
  });

  const azm = parseDailyActiveZoneMinutes(
    [
      {
        civilStartTime: { date: { year: 2026, month: 12, day: 7 } },
        activeZoneMinutes: {
          sumInFatBurnHeartZone: 12,
          sumInCardioHeartZone: 18,
          sumInPeakHeartZone: 4,
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(azm.days["2026-12-07"]?.activeZoneMinutes?.value, 34);

  const skinTemp = parseDailySkinTemp(
    [
      {
        civilStartTime: { date: { year: 2026, month: 12, day: 7 } },
        dailySleepTemperatureDerivations: {
          nightlyTemperatureCelsius: 34.42,
          baselineTemperatureCelsius: 34.1,
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(skinTemp.days["2026-12-07"]?.skinTempDeltaC?.value, 0.32);

  const vo2 = parseDailyVo2Max(
    [
      {
        dailyVo2Max: {
          sampleTime: {
            physicalTime: "2026-12-06T22:30:00Z",
            utcOffset: "28800s",
          },
          vo2Max: 51.4,
          cardioFitnessLevel: "EXCELLENT",
          estimated: true,
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(vo2.days["2026-12-07"]?.vo2Max?.value, 51.4);

  const weight = parseDailyWeight(
    [
      {
        weight: {
          weightGrams: 71200,
          sampleTime: {
            physicalTime: "2026-12-06T23:00:00Z",
            utcOffset: "28800s",
          },
        },
      },
      {
        weight: {
          weightGrams: 72000,
          sampleTime: {
            physicalTime: "2026-12-06T20:00:00Z",
            utcOffset: "28800s",
          },
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(weight.days["2026-12-07"]?.weightKg?.value, 71.2);

  const bodyFat = parseDailyBodyFat(
    [
      {
        bodyFat: {
          percentage: 15.8,
          sampleTime: {
            physicalTime: "2026-12-06T23:30:00Z",
            utcOffset: "28800s",
          },
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(bodyFat.days["2026-12-07"]?.bodyFatPct?.value, 15.8);

  const distance = parseDailyRollupVital(
    [
      {
        civilStartTime: { date: { year: 2026, month: 12, day: 7 } },
        distance: { millimetersSum: 5250000 },
      },
    ],
    "distanceMeters",
    "distance",
    ["millimetersSum", "metersSum"],
    300000,
    dates,
    syncedAt,
    1,
    { millimetersSum: 1000, metersSum: 1 },
  );
  assert.equal(distance.days["2026-12-07"]?.distanceMeters?.value, 5250);
});

test("sniffBase64Mime detects image headers accurately", () => {
  assert.equal(sniffBase64Mime("/9j/4AAQSkZJRg=="), "image/jpeg");
  assert.equal(sniffBase64Mime("iVBORw0KGgoAAAANS"), "image/png");
  assert.equal(sniffBase64Mime("UklGRh4AAABXRUJQ"), "image/webp");
  assert.equal(sniffBase64Mime("AAAA", "image/png"), "image/png");
  assert.equal(sniffBase64Mime("AAAA"), "image/jpeg");
});

test("strengthHistory and recordedExercises respect per-set trackingMode", () => {
  const session: Session = {
    id: "s-mode",
    routineId: "r1",
    name: "Hybrid Session",
    date: "2026-12-07",
    startedAt: 1000,
    completedAt: 5000,
    sets: [
      {
        id: "set-1",
        exerciseId: "pushUp",
        weightKg: 0,
        reps: 0,
        durationSeconds: 40,
        trackingMode: "duration",
        complete: true,
      },
    ],
  };
  assert.ok(recordedExercises([session], "2026-12-07").includes("pushUp"));
  const hist = strengthHistory([session], "pushUp", "2026-12-07");
  assert.equal(hist.length, 1);
  assert.equal(hist[0].seconds, 40);
  assert.equal(hist[0].volume, null);
});

test("matchedStrengthSession enforces overlap or 90m proximity and projectRoutePoints caps points", () => {
  const state = emptyState();
  const morningStart = Date.parse("2026-12-07T08:00:00Z");
  const morningEnd = Date.parse("2026-12-07T09:00:00Z");
  state.sessions = [
    {
      id: "s-morning",
      routineId: "quick",
      name: "Morning Lift",
      date: "2026-12-07",
      startedAt: morningStart,
      completedAt: morningEnd,
      sets: [{ id: "1", exerciseId: "bench", weightKg: 60, reps: 8, complete: true }],
    },
  ];
  assert.equal(
    matchedStrengthSession(state, {
      id: "w-near",
      exerciseType: 80,
      title: "Strength",
      startTime: "2026-12-07T08:15:00Z",
      endTime: "2026-12-07T09:05:00Z",
      durationMinutes: 50,
      heartRate: { average: 128, peak: 155, samples: 90 },
      source: "hc",
    })?.id,
    "s-morning",
  );
  assert.equal(
    matchedStrengthSession(state, {
      id: "w-far",
      exerciseType: 80,
      title: "Evening Lift",
      startTime: "2026-12-07T19:00:00Z",
      endTime: "2026-12-07T19:45:00Z",
      durationMinutes: 45,
      heartRate: { average: 124, peak: 150, samples: 80 },
      source: "hc",
    }),
    null,
  );

  const track = Array.from({ length: 1000 }, (_, i) => ({
    lat: 3.1 + i * 0.0001,
    lng: 101.6 + i * 0.0001,
    time: 1700000000000 + i * 1000,
  }));
  const projected = projectRoutePoints(track, 240, 140);
  assert.ok(projected);
  const renderedPoints = projected.polyline.split(" ");
  assert.ok(renderedPoints.length <= 300);
});

test("transitionWorkout swapExercise preserves compatible tracking and prevents reps zeroing", () => {
  const session: Session = {
    id: "swap-test",
    routineId: "quick",
    name: "Swap Check",
    date: "2026-12-07",
    startedAt: 1000,
    completedAt: null,
    sets: [
      { id: "s1", exerciseId: "frontPlank", weightKg: 0, reps: 0, durationSeconds: 45, complete: false },
    ],
  };
  const swapped = transitionWorkout(session, {
    kind: "swapExercise",
    now: 2000,
    fromExerciseId: "frontPlank",
    toExerciseId: "barbellBench",
    prefill: {
      weightKg: 60,
      reps: 0,
      loadMode: "weighted",
      trackingMode: "duration",
    },
  });
  const s1 = swapped.sets[0];
  assert.equal(s1.exerciseId, "barbellBench");
  assert.equal(s1.weightKg, 60);
  // Rep target should never be clobbered to 0 and invalid duration mode without seconds should fallback cleanly.
  assert.ok(s1.reps > 0);
  assert.notEqual(s1.trackingMode, "duration");

  const timedBench = transitionWorkout(session, {
    kind: "swapExercise",
    now: 2000,
    fromExerciseId: "frontPlank",
    toExerciseId: "barbellBench",
    prefill: {
      weightKg: 40,
      reps: 0,
      loadMode: "weighted",
      trackingMode: "duration",
      durationSeconds: 30,
    },
  });
  assert.equal(timedBench.sets[0].trackingMode, "duration");
  assert.equal(timedBench.sets[0].durationSeconds, 30);
  assert.ok(timedBench.sets[0].reps > 0);
});
