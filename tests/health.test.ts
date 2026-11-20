import assert from "node:assert/strict";
import test from "node:test";
import {
  healthDates,
  healthDayRange,
  sleepForDay,
  type SleepRecord,
} from "../src/health-core";
import { createHealthAdapter, type HealthClient } from "../src/health-reader";
import {
  decodeState,
  emptyState,
  localDate,
  recoveryFor,
  reducer,
  shiftDate,
} from "../src/model";
import type { HealthHistory, HealthValue } from "../src/health-types";

const source = "com.fitbit.FitbitMobile";
const iso = (day: string, hour: number, minute = 0) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, hour, minute).toISOString();
};
const value = (amount: number, syncedAt = Date.now()): HealthValue => ({
  value: amount,
  source,
  syncedAt,
  timeZone: "Asia/Singapore",
  recordIds: [],
  estimated: false,
});
const today = localDate();

test("sleep belongs to the wake-up date and awake stages are excluded", () => {
  const day = "2026-11-11";
  const record: SleepRecord = {
    metadata: { id: "night", dataOrigin: source },
    startTime: iso(shiftDate(day, -1), 23),
    endTime: iso(day, 7),
    stages: [
      {
        startTime: iso(shiftDate(day, -1), 23),
        endTime: iso(day, 3),
        stage: 4,
      },
      { startTime: iso(day, 3), endTime: iso(day, 3, 30), stage: 1 },
      { startTime: iso(day, 3, 30), endTime: iso(day, 7), stage: 6 },
    ],
  };
  const now = Date.parse(iso(day, 12));
  assert.equal(
    sleepForDay([record, record], day, source, now, "Asia/Singapore")?.value,
    450,
  );
  assert.equal(
    sleepForDay([record], shiftDate(day, -1), source, now, "Asia/Singapore"),
    null,
  );
  assert.equal(
    sleepForDay([record], day, "another.app", now, "Asia/Singapore"),
    null,
  );
  const noStages = { ...record, stages: undefined };
  assert.equal(
    sleepForDay([noStages], day, source, now, "Asia/Singapore")?.estimated,
    true,
  );
  const awakeOnly = {
    ...record,
    stages: [{ startTime: iso(day, 3), endTime: iso(day, 3, 30), stage: 1 }],
  };
  assert.equal(
    sleepForDay([awakeOnly], day, source, now, "Asia/Singapore")?.value,
    450,
  );
});

test("sleep merges overlapping records, includes naps, and skips unfinished sessions", () => {
  const day = "2026-11-11",
    now = Date.parse(iso(day, 18));
  const record = (id: string, start: number, end: number): SleepRecord => ({
    startTime: iso(day, start),
    endTime: iso(day, end),
    metadata: { id, dataOrigin: source },
  });
  const result = sleepForDay(
    [
      record("a", 1, 7),
      record("duplicate", 2, 7),
      record("nap", 14, 15),
      record("future", 17, 19),
    ],
    day,
    source,
    now,
    "Asia/Singapore",
  );
  assert.equal(result?.value, 420);
  assert.deepEqual(result?.recordIds, ["a", "duplicate", "nap"]);
});

test("calendar ranges respect local midnight, daylight saving and read history limits", () => {
  const previous =
    process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  process.env.TZ = "America/New_York";
  try {
    const now = new Date(2026, 2, 15, 12);
    const range = healthDayRange("2026-03-08", now);
    assert.equal(
      (Date.parse(range.endTime) - Date.parse(range.startTime)) / 3600000,
      23,
    );
    assert.throws(() => healthDayRange("2026-03-16", now));
    assert.throws(() => healthDayRange("2026-02-01", now));
    assert.equal(healthDates("2026-03-15").length, 7);
  } finally {
    // Explicitly restore the effective zone. Deleting TZ leaves Node on Windows
    // using the test zone for subsequent Date calculations.
    process.env.TZ = previous;
  }
});

test("manual recovery overrides synced values and health sync does not alter workout burn", () => {
  const initial = emptyState();
  initial.recovery[today] = {
    sleepMinutes: 430,
    workoutCalories: 350,
    totalCalories: null,
  };
  const history: HealthHistory = {
    syncedAt: Date.now(),
    days: {
      [today]: {
        sleep: value(480),
        totalCalories: value(2900),
        activeCalories: value(800),
      },
    },
  };
  const synced = reducer(initial, { type: "healthSync", history });
  assert.deepEqual(recoveryFor(synced, today), {
    sleepMinutes: 430,
    workoutCalories: 350,
    totalCalories: 2900,
    activeCalories: 800,
  });
  assert.deepEqual(synced.recovery, initial.recovery);
  assert.deepEqual(decodeState(JSON.stringify(synced)), synced);
  assert.deepEqual(reducer(synced, { type: "clearHealthData" }), initial);
  assert.deepEqual(decodeState(JSON.stringify(initial)), initial);
});

test("repeated imports replace snapshots and source deletions clear imported values", () => {
  const timestamp = Date.now();
  const first = reducer(emptyState(), {
    type: "healthSync",
    history: {
      syncedAt: timestamp,
      days: {
        [today]: {
          sleep: value(480, timestamp),
          totalCalories: value(2800, timestamp),
        },
      },
    },
  });
  const updated = reducer(first, {
    type: "healthSync",
    history: {
      syncedAt: timestamp + 1,
      days: { [today]: { totalCalories: value(2900, timestamp + 1) } },
    },
  });
  assert.equal(recoveryFor(updated, today).totalCalories, 2900);
  assert.equal(recoveryFor(updated, today).sleepMinutes, 480);
  const removed = reducer(updated, {
    type: "healthSync",
    history: {
      syncedAt: timestamp + 2,
      days: { [today]: { sleep: null, totalCalories: null } },
    },
  });
  assert.equal(recoveryFor(removed, today).sleepMinutes, null);
  assert.equal(recoveryFor(removed, today).totalCalories, null);
  assert.equal(
    reducer(updated, { type: "healthSync", history: first.healthConnect! }),
    updated,
  );
  const sample = { ...emptyState(), sample: true };
  assert.equal(
    reducer(sample, { type: "healthSync", history: first.healthConnect! }),
    sample,
  );
});

function fakeClient(overrides: Partial<HealthClient> = {}): HealthClient {
  return {
    SdkAvailabilityStatus: {
      SDK_AVAILABLE: 3,
      SDK_UNAVAILABLE: 1,
      SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2,
    },
    getSdkStatus: async () => 3,
    initialize: async () => true,
    getGrantedPermissions: async () => [
      { accessType: "read", recordType: "SleepSession" },
      { accessType: "read", recordType: "TotalCaloriesBurned" },
    ],
    requestPermission: async (permissions) => permissions,
    openHealthConnectSettings() {},
    readRecords: async () => ({ records: [] }),
    aggregateRecord: async () => ({ dataOrigins: [] }) as never,
    ...overrides,
  };
}

test("connection requests read-only permissions without write access", async () => {
  let requested: unknown;
  const adapter = createHealthAdapter(
    fakeClient({
      requestPermission: async (permissions) => {
        requested = permissions;
        return permissions;
      },
    }),
  );
  assert.deepEqual(await adapter.permissions(true), [
    "restingHeartRate",
    "workouts",
    "heartRate",
    "distance",
    "steps",
    "elevation",
    "sleep",
    "totalCalories",
    "activeCalories",
  ]);
  assert.deepEqual(requested, [
    { accessType: "read", recordType: "RestingHeartRate" },
    { accessType: "read", recordType: "ExerciseSession" },
    { accessType: "read", recordType: "HeartRate" },
    { accessType: "read", recordType: "Distance" },
    { accessType: "read", recordType: "Steps" },
    { accessType: "read", recordType: "ElevationGained" },
    { accessType: "read", recordType: "SleepSession" },
    { accessType: "read", recordType: "TotalCaloriesBurned" },
    { accessType: "read", recordType: "ActiveCaloriesBurned" },
  ]);
});

test("reader filters the selected source, follows pages and imports granted metrics only", async () => {
  const day = shiftDate(today, -1);
  const calls: string[] = [];
  let pages = 0;
  const adapter = createHealthAdapter(
    fakeClient({
      readRecords: async (type, options) => {
        calls.push(type);
        assert.deepEqual(options.dataOriginFilter, [source]);
        pages++;
        return {
          records: [
            {
              recordType: "SleepSession",
              metadata: { id: `page-${pages}`, dataOrigin: source },
              startTime: iso(day, pages === 1 ? 1 : 2),
              endTime: iso(day, 7),
            },
          ],
          ...(pages === 1 ? { pageToken: "second" } : {}),
        } as never;
      },
      aggregateRecord: async (request) => {
        calls.push(request.recordType);
        assert.deepEqual(request.dataOriginFilter, [source]);
        return {
          dataOrigins: [source],
          ENERGY_TOTAL: { inKilocalories: 2750.4 },
        } as never;
      },
    }),
  );
  const result = await adapter.read([day], source, [
    "sleep",
    "totalCalories",
    "activeCalories",
  ]);
  assert.equal(result.days[day].sleep?.value, 360);
  assert.equal(result.days[day].totalCalories?.value, 2750);
  assert.equal(result.days[day].activeCalories, undefined);
  assert.equal(pages, 2);
  assert.ok(!calls.includes("ActiveCaloriesBurned"));
});

test("revoked permissions and pagination failures do not produce a partial import", async () => {
  const revoked = createHealthAdapter(
    fakeClient({ getGrantedPermissions: async () => [] }),
  );
  await assert.rejects(
    revoked.read([today], source, ["sleep"]),
    /permission is off/,
  );
  const broken = createHealthAdapter(
    fakeClient({
      readRecords: async () => ({ records: [], pageToken: "repeat" }),
    }),
  );
  await assert.rejects(
    broken.read([today], source, ["sleep"]),
    /incomplete record list/,
  );
});

test("workout and resting imports survive save/reload without changing logged sessions", async () => {
  const day = shiftDate(today, -1);
  const adapter = createHealthAdapter(
    fakeClient({
      getGrantedPermissions: async () => [
        { accessType: "read", recordType: "RestingHeartRate" },
        { accessType: "read", recordType: "ExerciseSession" },
        { accessType: "read", recordType: "HeartRate" },
      ],
      readRecords: async (type, options) => {
        assert.deepEqual(options.dataOriginFilter, [source]);
        const metadata = { id: type, dataOrigin: source };
        const record =
          type === "RestingHeartRate"
            ? { metadata, time: iso(day, 7), beatsPerMinute: 59 }
            : type === "ExerciseSession"
              ? {
                  metadata,
                  startTime: iso(day, 18),
                  endTime: iso(day, 20),
                  exerciseType: 2,
                }
              : {
                  metadata,
                  samples: [{ time: iso(day, 19), beatsPerMinute: 145 }],
                };
        return { records: [record] } as never;
      },
    }),
  );
  const history = await adapter.read([day], source, [
    "restingHeartRate",
    "workouts",
    "heartRate",
  ]);
  assert.equal(history.days[day].restingHeartRate?.value, 59);
  assert.equal(history.days[day].workouts?.[0].heartRate?.average, 145);
  const state = reducer(emptyState(), { type: "healthSync", history });
  assert.deepEqual(state.healthConnect, history);
  assert.deepEqual(decodeState(JSON.stringify(state)), state);
  assert.deepEqual(state.sessions, []);
  const removed = reducer(state, {
    type: "healthSync",
    history: {
      days: { [day]: { workouts: [] } },
      syncedAt: history.syncedAt + 1,
    },
  });
  assert.deepEqual(removed.healthConnect?.days[day].workouts, []);
  assert.equal(removed.healthConnect?.days[day].restingHeartRate?.value, 59);
});
