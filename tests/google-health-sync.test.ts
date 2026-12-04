import test from "node:test";
import assert from "node:assert/strict";
import {
  parseGoogleSessions,
  readGoogleHealth,
} from "../src/google-health-sync";
import { emptyState, recoveryFor, reducer, decodeState } from "../src/model";
const dates = ["2020-01-01", "2020-01-02"];
const syncedAt = Date.parse("2020-01-03T00:00:00Z");
const sleep = {
  dataPointName: "sleep-1",
  sleep: {
    interval: {
      startTime: "2020-01-01T16:00:00Z",
      endTime: "2020-01-02T00:00:00Z",
      startUtcOffset: "28800s",
      endUtcOffset: "28800s",
    },
    summary: { minutesAsleep: "420" },
  },
};
const exercise = {
  dataPointName: "exercise-1",
  exercise: {
    interval: {
      startTime: "2020-01-02T12:00:00Z",
      endTime: "2020-01-02T13:00:00Z",
      startUtcOffset: "28800s",
      endUtcOffset: "28800s",
    },
    activeDuration: "3000s",
    displayName: "Badminton",
    metricsSummary: {
      caloriesKcal: 300.4,
      averageHeartRateBeatsPerMinute: "130",
    },
  },
};

test("sleep follows wake-up civil date, uses actual asleep minutes and deduplicates", () => {
  const h = parseGoogleSessions([sleep, sleep], "sleep", dates, syncedAt);
  assert.equal(h.days[dates[0]].sleep, null);
  assert.equal(h.days[dates[1]].sleep?.value, 420);
  assert.equal(h.days[dates[1]].sleep?.estimated, false);
  assert.throws(() =>
    parseGoogleSessions(
      [sleep, { ...sleep, dataPointName: "overlap" }],
      "sleep",
      dates,
      syncedAt,
    ),
  );
  const noSummary = { ...sleep, sleep: { ...sleep.sleep, summary: undefined } };
  assert.equal(
    parseGoogleSessions([noSummary], "sleep", dates, syncedAt).days[dates[1]]
      .sleep,
    null,
  );
});
test("workout imports preserve active duration, calories and average HR without inventing peak samples", () => {
  const h = parseGoogleSessions(
    [exercise, exercise],
    "exercise",
    dates,
    syncedAt,
  );
  const w = h.days[dates[1]].workouts!;
  assert.equal(w.length, 1);
  assert.equal(w[0].durationMinutes, 50);
  assert.equal(w[0].caloriesKcal, 300.4);
  assert.equal(w[0].averageHeartRate, 130);
  assert.equal(w[0].heartRate, null);
  assert.equal(
    parseGoogleSessions(
      [exercise],
      "exercise",
      dates,
      Date.parse("2020-01-02T12:30:00Z"),
    ).days[dates[1]].workouts!.length,
    0,
  );
  const state = reducer(emptyState(), { type: "googleHealthSync", history: h });
  assert.equal(recoveryFor(state, dates[1]).workoutCalories, 300);
  assert.deepEqual(decodeState(JSON.stringify(state)).googleHealth, h);
});

function mock(
  denySleep = false,
  requests: { url: string; body: unknown }[] = [],
): typeof fetch {
  return (async (input, init) => {
    const url = String(input);
    requests.push({
      url,
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    let body: unknown = {};
    let status = 200;
    if (url.includes("userinfo")) body = { sub: "google-id" };
    else if (url.includes("daily-resting-heart-rate"))
      body = {
        dataPoints: [
          {
            name: "rest-1",
            dailyRestingHeartRate: {
              date: { year: 2020, month: 1, day: 2 },
              beatsPerMinute: "58",
            },
          },
        ],
      };
    else if (url.includes("sleep/")) {
      body = denySleep ? { error: {} } : { dataPoints: [sleep] };
      status = denySleep ? 403 : 200;
    } else if (url.includes("exercise/")) body = { dataPoints: [exercise] };
    else if (url.includes("total-calories/"))
      body = {
        rollupDataPoints: [
          {
            civilStartTime: { date: { year: 2020, month: 1, day: 2 } },
            totalCalories: { kcalSum: 2400.4 },
          },
        ],
      };
    else if (url.includes("active-energy-burned/"))
      body = {
        rollupDataPoints: [
          {
            civilStartTime: { date: { year: 2020, month: 1, day: 2 } },
            activeEnergyBurned: { kcalSum: 600 },
          },
        ],
      };
    else if (
      url.includes("daily-vo2-max/") ||
      url.includes("vo2-max/") ||
      url.includes("daily-heart-rate-variability/") ||
      url.includes("daily-oxygen-saturation/") ||
      url.includes("daily-respiratory-rate/") ||
      url.includes("weight/") ||
      url.includes("body-fat/") ||
      url.includes("daily-sleep-temperature-derivations/")
    )
      body = { dataPoints: [] };
    else if (
      url.includes("steps/") ||
      url.includes("active-zone-minutes/") ||
      url.includes("distance/") ||
      url.includes("floors/") ||
      url.includes("sedentary-period/") ||
      url.includes("time-in-heart-rate-zone/")
    )
      body = { rollupDataPoints: [] };
    else throw Error("unexpected URL " + url);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
}
test("full direct import uses Google rollups, sources and all dashboard metrics", async () => {
  const requests: { url: string; body: unknown }[] = [];
  const { history, unavailable } = await readGoogleHealth(
    "token",
    "google-id",
    dates,
    undefined,
    mock(false, requests),
  );
  assert.deepEqual(unavailable, []);
  const s = reducer(emptyState(), { type: "googleHealthSync", history });
  assert.deepEqual(recoveryFor(s, dates[1]), {
    sleepMinutes: 420,
    workoutCalories: 300,
    totalCalories: 2400,
    activeCalories: 600,
  });
  const manual = {
    ...s,
    recovery: {
      [dates[1]]: {
        sleepMinutes: 480,
        workoutCalories: 450,
        totalCalories: 2600,
      },
    },
  };
  assert.equal(recoveryFor(manual, dates[1]).sleepMinutes, 480);
  assert.equal(recoveryFor(manual, dates[1]).workoutCalories, 450);
  assert.ok(
    requests.some(
      (r) =>
        r.url.includes("total-calories/dataPoints:dailyRollUp") &&
        (r.body as { windowSizeDays: number }).windowSizeDays === 1,
    ),
  );
});
test("partial sleep consent keeps old sleep but permits activity and resting sync", async () => {
  const { history, unavailable } = await readGoogleHealth(
    "token",
    "google-id",
    dates,
    undefined,
    mock(true),
  );
  assert.deepEqual(unavailable, ["Sleep"]);
  assert.equal("sleep" in history.days[dates[1]], false);
  const previous = parseGoogleSessions([sleep], "sleep", dates, syncedAt);
  const s = reducer(
    { ...emptyState(), googleHealth: previous },
    { type: "googleHealthSync", history },
  );
  assert.equal(recoveryFor(s, dates[1]).sleepMinutes, 420);
  assert.equal(recoveryFor(s, dates[1]).totalCalories, 2400);
});
test("overlapping workouts or incomplete calorie summaries never inflate workout burn", () => {
  const h = parseGoogleSessions(
    [exercise, { ...exercise, dataPointName: "duplicate-other-source" }],
    "exercise",
    dates,
    syncedAt,
  );
  assert.equal(
    recoveryFor({ ...emptyState(), googleHealth: h }, dates[1]).workoutCalories,
    null,
  );
  h.days[dates[1]].workouts = [
    { ...h.days[dates[1]].workouts![0], caloriesKcal: undefined },
  ];
  assert.equal(
    recoveryFor({ ...emptyState(), googleHealth: h }, dates[1]).workoutCalories,
    null,
  );
});
