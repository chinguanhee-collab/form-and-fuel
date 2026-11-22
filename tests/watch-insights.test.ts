import assert from "node:assert/strict";
import test from "node:test";
import { decodeState, emptyState } from "../src/model";
import { parseGoogleSessions } from "../src/google-health-sync";
import { packCharts, unpackCharts } from "../src/chart-cache-core";
import { workoutsForDay } from "../src/health-workouts";
import {
  parseRoutePoints,
  parseTcxRoute,
  readWorkoutRoute,
} from "../src/watch-route";
import {
  computeKilometerSplits,
  formatBurnRate,
  formatDistance,
  formatPace,
  formatSpeed,
  heartRateRecovery,
  matchedStrengthSession,
  projectRoutePoints,
  restingHeartDelta,
  sessionHeartChange,
  watchCategory,
} from "../src/watch-insights";

test("watchCategory classifies activities accurately", () => {
  const base = {
    id: "1",
    source: "google-health-api",
    startTime: "2026-11-20T08:00:00Z",
    endTime: "2026-11-20T08:30:00Z",
    durationMinutes: 30,
    heartRate: null,
  };
  assert.equal(watchCategory({ ...base, title: "Morning Run", exerciseType: 0 }), "run");
  assert.equal(watchCategory({ ...base, title: "Walk", exerciseType: 79 }), "walk");
  assert.equal(watchCategory({ ...base, title: "Outdoor Cycling", exerciseType: 8 }), "cycle");
  assert.equal(watchCategory({ ...base, title: "Pool Swim", exerciseType: 74 }), "swim");
  assert.equal(watchCategory({ ...base, title: "Strength Training", exerciseType: 70 }), "strength");
  assert.equal(watchCategory({ ...base, title: "Badminton", exerciseType: 2 }), "racket");
  assert.equal(watchCategory({ ...base, title: "HIIT", exerciseType: 36 }), "hiit");
  assert.equal(watchCategory({ ...base, title: "Yoga", exerciseType: 83 }), "mind");
});

test("distance, pace, speed, and burn rate formatters handle valid and edge values", () => {
  assert.equal(formatDistance(5420), "5.42 km");
  assert.equal(formatDistance(850), "850 m");
  assert.equal(formatDistance(1500, true), "1,500 m");
  assert.equal(formatPace(25, 5000), "5:00 /km");
  assert.equal(formatPace(30, 1500, true), "2:00 /100m");
  assert.equal(formatSpeed(60, 22400), "22.4 km/h");
  assert.equal(formatBurnRate(360, 40), "9.0 kcal/min");
  assert.equal(formatPace(0, 5000), null);
});

test("restingHeartDelta compares against prior 7-day average", () => {
  const state = emptyState();
  state.googleHealth = {
    syncedAt: 1000,
    days: {
      "2026-11-18": {
        restingHeartRate: {
          value: 56,
          source: "google-health-api",
          syncedAt: 1000,
          timeZone: "UTC",
          recordIds: ["a"],
          estimated: false,
        },
      },
      "2026-11-19": {
        restingHeartRate: {
          value: 58,
          source: "google-health-api",
          syncedAt: 1000,
          timeZone: "UTC",
          recordIds: ["b"],
          estimated: false,
        },
      },
    },
  };
  const delta = restingHeartDelta(state, "2026-11-20", 54);
  assert.deepEqual(delta, { average: 57, delta: -3, label: "-3 vs 7d avg" });
});

test("matchedStrengthSession links a watch strength session to same-day logged workout", () => {
  const state = emptyState();
  const start = Date.parse("2026-11-20T09:00:00Z");
  state.sessions.push({
    id: "s1",
    routineId: "r1",
    name: "Upper A",
    date: "2026-11-20",
    startedAt: start,
    completedAt: start + 45 * 60000,
    sets: [
      { id: "set1", exerciseId: "pushup", reps: 12, weightKg: 0, complete: true },
    ],
  });
  const match = matchedStrengthSession(state, {
    id: "w1",
    source: "google-health-api",
    title: "Strength training",
    exerciseType: 70,
    startTime: "2026-11-20T09:05:00Z",
    endTime: "2026-11-20T09:50:00Z",
    durationMinutes: 45,
    heartRate: null,
  });
  assert.equal(match?.name, "Upper A");
});

test("HR recovery, session change, and SVG route projection work cleanly", () => {
  const t0 = Date.parse("2026-11-20T09:00:00Z");
  const samples = [
    { time: t0, bpm: 120 },
    { time: t0 + 60_000, bpm: 155 },
    { time: t0 + 120_000, bpm: 162 },
    { time: t0 + 180_000, bpm: 138 },
  ];
  assert.equal(heartRateRecovery(samples), 24);
  assert.equal(sessionHeartChange(samples), 18);

  const route = projectRoutePoints(
    [
      { lat: 1.300, lng: 103.850 },
      { lat: 1.305, lng: 103.855 },
      { lat: 1.308, lng: 103.852 },
    ],
    320,
    148,
  );
  assert.ok(route);
  assert.equal(route.polyline.split(" ").length, 3);
});

test("parseGoogleSessions extracts optional distance, steps, elevation, and elapsed time and round-trips through decodeState", () => {
  const syncedAt = Date.parse("2026-11-20T12:00:00Z");
  const history = parseGoogleSessions(
    [
      {
        dataPointName: "ex-run-1",
        exercise: {
          displayName: "Outdoor Run",
          activeDuration: "1800s",
          interval: {
            startTime: "2026-11-20T07:00:00Z",
            endTime: "2026-11-20T07:35:00Z",
            civilStartTime: { date: { year: 2026, month: 11, day: 20 } },
          },
          metricsSummary: {
            caloriesKcal: 340,
            averageHeartRateBeatsPerMinute: 152,
            distanceMillimeters: 5420000,
            steps: 5120,
            elevationGainMillimeters: 48000,
          },
        },
      },
    ],
    "exercise",
    ["2026-11-20"],
    syncedAt,
  );
  const workout = history.days["2026-11-20"].workouts?.[0];
  assert.ok(workout);
  assert.equal(workout.durationMinutes, 30);
  assert.equal(workout.elapsedMinutes, 35);
  assert.equal(workout.distanceMeters, 5420);
  assert.equal(workout.steps, 5120);
  assert.equal(workout.elevationGainMeters, 48);

  const state = emptyState();
  state.googleHealth = history;
  const decoded = decodeState(JSON.stringify(state));
  assert.deepEqual(decoded.googleHealth?.days["2026-11-20"].workouts?.[0], workout);
});

test("chart cache packs and unpacks optional GPS route points safely", () => {
  const packed = packCharts({
    "run-1": {
      syncedAt: 5000,
      samples: [{ time: 1000, bpm: 145 }],
      route: [
        { lat: 1.3001, lng: 103.8501 },
        { lat: 1.3052, lng: 103.8554 },
      ],
    },
  });
  const unpacked = unpackCharts(packed);
  assert.deepEqual(unpacked["run-1"]?.route, [
    { lat: 1.3001, lng: 103.8501 },
    { lat: 1.3052, lng: 103.8554 },
  ]);
});

test("workoutsForDay aggregates Health Connect distance, steps, and elevation within the session window", () => {
  const syncedAt = Date.parse("2026-11-20T12:00:00Z");
  const list = workoutsForDay(
    [
      {
        startTime: "2026-11-20T07:00:00Z",
        endTime: "2026-11-20T07:30:00Z",
        exerciseType: 56,
        title: "Morning Run",
        metadata: { id: "ex-1", dataOrigin: "com.watch" },
      },
    ],
    [],
    "2026-11-20",
    "com.watch",
    syncedAt,
    {
      distances: [
        {
          startTime: "2026-11-20T07:00:00Z",
          endTime: "2026-11-20T07:15:00Z",
          distance: { inMeters: 2500 },
          metadata: { dataOrigin: "com.watch" },
        },
        {
          startTime: "2026-11-20T07:15:00Z",
          endTime: "2026-11-20T07:30:00Z",
          distance: { inMeters: 2650 },
          metadata: { dataOrigin: "com.watch" },
        },
        // Outside window & wrong source should be ignored
        {
          startTime: "2026-11-20T08:00:00Z",
          endTime: "2026-11-20T08:10:00Z",
          distance: { inMeters: 999 },
          metadata: { dataOrigin: "com.watch" },
        },
        {
          startTime: "2026-11-20T07:05:00Z",
          endTime: "2026-11-20T07:10:00Z",
          distance: { inMeters: 500 },
          metadata: { dataOrigin: "com.other" },
        },
      ],
      steps: [
        {
          startTime: "2026-11-20T07:00:00Z",
          endTime: "2026-11-20T07:30:00Z",
          count: 4820,
          metadata: { dataOrigin: "com.watch" },
        },
      ],
      elevations: [
        {
          startTime: "2026-11-20T07:00:00Z",
          endTime: "2026-11-20T07:30:00Z",
          elevation: { inMeters: 42.4 },
          metadata: { dataOrigin: "com.watch" },
        },
      ],
    },
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].distanceMeters, 5150);
  assert.equal(list[0].steps, 4820);
  assert.equal(list[0].elevationGainMeters, 42);
});

test("parseRoutePoints and computeKilometerSplits calculate 1 km splits and avg HR", () => {
  const t0 = Date.parse("2026-11-20T07:00:00Z");
  // ~1.11 km per 0.01 deg latitude
  const parsed = parseRoutePoints(
    [
      {
        exerciseRoute: {
          locations: [
            { latitude: 1.300, longitude: 103.850, time: new Date(t0).toISOString() },
            { latitude: 1.310, longitude: 103.850, time: new Date(t0 + 333_000).toISOString() },
            { latitude: 1.320, longitude: 103.850, time: new Date(t0 + 666_000).toISOString() },
          ],
        },
      },
    ],
    t0,
    t0 + 700_000,
  );
  assert.equal(parsed.length, 3);
  const splits = computeKilometerSplits(parsed, [
    { time: t0 + 100_000, bpm: 150 },
    { time: t0 + 200_000, bpm: 154 },
    { time: t0 + 450_000, bpm: 162 },
  ]);
  assert.equal(splits.length, 2);
  assert.equal(splits[0].km, 1);
  assert.equal(splits[0].avgHr, 152);
  assert.match(splits[0].pace, /^\d+:\d{2} \/km$/);

  // Verify timed route + sleepWindow round-trip through packCharts/unpackCharts
  const packed = packCharts({
    "day-1": {
      syncedAt: 9000,
      samples: [{ time: t0, bpm: 58 }],
      route: parsed,
      sleepWindow: { start: t0 - 25200_000, end: t0 - 1800_000 },
    },
  });
  const unpacked = unpackCharts(packed);
  assert.equal(unpacked["day-1"]?.route?.length, 3);
  assert.equal(unpacked["day-1"]?.route?.[1]?.time, t0 + 333_000);
  assert.deepEqual(unpacked["day-1"]?.sleepWindow, {
    start: t0 - 25200_000,
    end: t0 - 1800_000,
  });
});

test("parseTcxRoute and readWorkoutRoute fetch and parse Google Health TCX tracks", async () => {
  const t0 = Date.parse("2026-11-20T07:00:00Z");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase>
  <Activities><Activity Sport="Running"><Lap><Track>
    <Trackpoint>
      <Time>2026-11-20T07:00:05Z</Time>
      <Position><LatitudeDegrees>1.300</LatitudeDegrees><LongitudeDegrees>103.850</LongitudeDegrees></Position>
    </Trackpoint>
    <Trackpoint>
      <Time>2026-11-20T07:05:05Z</Time>
      <Position><LatitudeDegrees>1.310</LatitudeDegrees><LongitudeDegrees>103.852</LongitudeDegrees></Position>
    </Trackpoint>
  </Track></Lap></Activity></Activities>
</TrainingCenterDatabase>`;
  const direct = parseTcxRoute(xml, t0, t0 + 600_000);
  assert.equal(direct.length, 2);
  assert.equal(direct[0].lat, 1.3);
  assert.equal(direct[1].lng, 103.852);

  let requestedUrl = "";
  const mockFetch = (async (input: string | URL | Request) => {
    requestedUrl = String(input);
    return new Response(xml, { status: 200 });
  }) as typeof fetch;
  const route = await readWorkoutRoute(
    "tok",
    "users/12345/dataTypes/exercise/dataPoints/ex-99",
    t0,
    t0 + 600_000,
    undefined,
    mockFetch,
  );
  assert.equal(
    requestedUrl,
    "https://health.googleapis.com/v4/users/me/dataTypes/exercise/dataPoints/ex-99:exportExerciseTcx?alt=media",
  );
  assert.equal(route.length, 2);
});
