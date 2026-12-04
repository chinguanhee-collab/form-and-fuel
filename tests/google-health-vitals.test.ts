import assert from "node:assert/strict";
import test from "node:test";
import { parseGoogleSessions, readGoogleHealth } from "../src/google-health-sync";
import {
  computeSleepScore,
  parseDailyHrv,
  parseDailyRespiratoryRate,
  parseDailyRollupVital,
  parseDailySpO2,
  parseDailyVo2Max,
  vo2FitnessBand,
} from "../src/google-health-vitals";
import { decodeState, emptyState, reducer } from "../src/model";

const dates = ["2020-01-01", "2020-01-02"];
const syncedAt = Date.parse("2020-01-03T00:00:00Z");

test("parseGoogleSessions extracts sleep stages, efficiency, latency and round-trips through decodeState", () => {
  const sleepWithStages = {
    dataPointName: "sleep-stages-1",
    sleep: {
      interval: {
        startTime: "2020-01-01T15:00:00Z",
        endTime: "2020-01-01T23:10:00Z",
        startUtcOffset: "28800s",
        endUtcOffset: "28800s",
      },
      summary: {
        minutesInSleepPeriod: "490",
        minutesAsleep: "450",
        minutesAwake: "40",
        minutesToFallAsleep: "12",
        stagesSummary: [
          { type: "DEEP", minutes: "95", count: "4" },
          { type: "REM", minutes: "105", count: "5" },
          { type: "LIGHT", minutes: "250", count: "18" },
          { type: "AWAKE", minutes: "40", count: "10" },
        ],
      },
    },
  };

  const h = parseGoogleSessions([sleepWithStages], "sleep", dates, syncedAt);
  const details = h.days[dates[1]].sleepDetails;
  assert.ok(details);
  assert.equal(details.asleepMinutes, 450);
  assert.equal(details.inBedMinutes, 490);
  assert.equal(details.deepMinutes, 95);
  assert.equal(details.remMinutes, 105);
  assert.equal(details.lightMinutes, 250);
  assert.equal(details.awakeMinutes, 40);
  assert.equal(details.latencyMinutes, 12);
  assert.equal(details.efficiencyPct, 92);

  const state = reducer(emptyState(), { type: "googleHealthSync", history: h });
  assert.deepEqual(decodeState(JSON.stringify(state)).googleHealth, h);
});

test("computeSleepScore and vo2FitnessBand score restorative stages and fitness tiers", () => {
  const strong = computeSleepScore({
    asleepMinutes: 465,
    inBedMinutes: 495,
    deepMinutes: 98,
    remMinutes: 102,
    awakeMinutes: 30,
    latencyMinutes: 10,
    targetMinutes: 480,
  });
  assert.ok(strong.total >= 88 && strong.total <= 100);
  assert.equal(strong.quality, "Optimal");
  assert.equal(strong.efficiencyPct, 94);

  const short = computeSleepScore({
    asleepMinutes: 270,
    inBedMinutes: 350,
    deepMinutes: 30,
    remMinutes: 45,
    awakeMinutes: 80,
    latencyMinutes: 45,
    targetMinutes: 480,
  });
  assert.ok(short.total < 65);

  const manual = computeSleepScore({ asleepMinutes: 480, targetMinutes: 480 });
  assert.ok(manual.total >= 80);

  assert.equal(vo2FitnessBand(54.2, "male").label, "Superior");
  assert.equal(vo2FitnessBand(48.0, "male").label, "Excellent");
  assert.equal(vo2FitnessBand(40.5, "female").label, "Excellent");
  assert.equal(vo2FitnessBand(35.0, "male").label, "Fair");
});

test("extended Google Health vitals parsers extract VO2 max, HRV, steps, AZM, SpO2, and respiratory rate", () => {
  const vo2 = parseDailyVo2Max(
    [
      {
        dailyVo2Max: {
          date: { year: 2020, month: 1, day: 2 },
          vo2Max: 49.64,
          cardioFitnessLevel: "VERY_GOOD",
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(vo2.days[dates[1]].vo2Max?.value, 49.6);
  assert.equal(vo2.days[dates[1]].vo2Max?.level, "VERY_GOOD");

  const hrv = parseDailyHrv(
    [
      {
        dailyHeartRateVariability: {
          date: { year: 2020, month: 1, day: 2 },
          averageHeartRateVariabilityMilliseconds: "68.4",
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(hrv.days[dates[1]].hrv?.value, 68);

  const steps = parseDailyRollupVital(
    [
      {
        civilStartTime: { date: { year: 2020, month: 1, day: 2 } },
        steps: { countSum: "10432" },
      },
    ],
    "steps",
    "steps",
    ["countSum", "stepsSum"],
    250000,
    dates,
    syncedAt,
  );
  assert.equal(steps.days[dates[1]].steps?.value, 10432);

  const azm = parseDailyRollupVital(
    [
      {
        civilStartTime: { date: { year: 2020, month: 1, day: 2 } },
        activeZoneMinutes: { minutesSum: 46 },
      },
    ],
    "activeZoneMinutes",
    "activeZoneMinutes",
    ["minutesSum", "countSum"],
    1440,
    dates,
    syncedAt,
  );
  assert.equal(azm.days[dates[1]].activeZoneMinutes?.value, 46);

  const spo2 = parseDailySpO2(
    [
      {
        dailyOxygenSaturation: {
          date: { year: 2020, month: 1, day: 2 },
          averagePercentage: 97.63,
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(spo2.days[dates[1]].spO2?.value, 97.6);

  const resp = parseDailyRespiratoryRate(
    [
      {
        dailyRespiratoryRate: {
          date: { year: 2020, month: 1, day: 2 },
          breathsPerMinute: 14.84,
        },
      },
    ],
    dates,
    syncedAt,
  );
  assert.equal(resp.days[dates[1]].respiratoryRate?.value, 14.8);
});

test("readGoogleHealth hydrates extended vitals while ignoring 403/404 on unsupported optional metrics", async () => {
  const fetcher = (async (input) => {
    const url = String(input);
    if (url.includes("userinfo"))
      return new Response(JSON.stringify({ sub: "uid-1" }), { status: 200 });
    if (url.includes("daily-resting-heart-rate"))
      return new Response(
        JSON.stringify({
          dataPoints: [
            {
              name: "rhr-1",
              dailyRestingHeartRate: {
                date: { year: 2020, month: 1, day: 2 },
                beatsPerMinute: "56",
              },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes("sleep/"))
      return new Response(
        JSON.stringify({
          dataPoints: [
            {
              dataPointName: "sleep-1",
              sleep: {
                interval: {
                  startTime: "2020-01-01T15:30:00Z",
                  endTime: "2020-01-01T23:30:00Z",
                  startUtcOffset: "28800s",
                  endUtcOffset: "28800s",
                },
                summary: {
                  minutesAsleep: "440",
                  minutesInSleepPeriod: "480",
                  stagesSummary: [
                    { type: "DEEP", minutes: "90" },
                    { type: "REM", minutes: "100" },
                  ],
                },
              },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes("exercise/"))
      return new Response(JSON.stringify({ dataPoints: [] }), { status: 200 });
    if (url.includes("total-calories/"))
      return new Response(
        JSON.stringify({
          rollupDataPoints: [
            {
              civilStartTime: { date: { year: 2020, month: 1, day: 2 } },
              totalCalories: { kcalSum: 2550 },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes("active-energy-burned/"))
      return new Response(
        JSON.stringify({
          rollupDataPoints: [
            {
              civilStartTime: { date: { year: 2020, month: 1, day: 2 } },
              activeEnergyBurned: { kcalSum: 640 },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes("daily-vo2-max/"))
      return new Response(
        JSON.stringify({
          dataPoints: [
            {
              dailyVo2Max: {
                date: { year: 2020, month: 1, day: 2 },
                vo2Max: 50.2,
              },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes("daily-heart-rate-variability/"))
      return new Response(
        JSON.stringify({
          dataPoints: [
            {
              dailyHeartRateVariability: {
                date: { year: 2020, month: 1, day: 2 },
                averageHeartRateVariabilityMilliseconds: 71,
              },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes("steps/"))
      return new Response(
        JSON.stringify({
          rollupDataPoints: [
            {
              civilStartTime: { date: { year: 2020, month: 1, day: 2 } },
              steps: { countSum: "9200" },
            },
          ],
        }),
        { status: 200 },
      );
    // Simulate unsupported/denied SpO2, AZM, and Respiratory Rate gracefully
    return new Response(JSON.stringify({ error: {} }), { status: 403 });
  }) as typeof fetch;

  const { history, unavailable } = await readGoogleHealth(
    "token",
    "uid-1",
    dates,
    undefined,
    fetcher,
  );
  assert.deepEqual(unavailable, []);
  const day = history.days[dates[1]];
  assert.equal(day.vo2Max?.value, 50.2);
  assert.equal(day.hrv?.value, 71);
  assert.equal(day.steps?.value, 9200);
  assert.equal(day.sleepDetails?.deepMinutes, 90);
  assert.equal(day.spO2, undefined);

  const synced = reducer(emptyState(), { type: "googleHealthSync", history });
  assert.equal(decodeState(JSON.stringify(synced)).googleHealth?.days[dates[1]].vo2Max?.value, 50.2);
});
