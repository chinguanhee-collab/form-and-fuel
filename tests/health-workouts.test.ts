import test from "node:test";
import assert from "node:assert/strict";
import { restingHeartRateForDay, workoutsForDay } from "../src/health-workouts";

const source = "com.fitbit.FitbitMobile";
const metadata = { id: "badminton-1", dataOrigin: source };
const date = "2026-11-13";
const at = (hour: number, minute = 0) =>
  new Date(2026, 10, 13, hour, minute).toISOString();
const now = Date.parse(at(23));
const session = {
  metadata,
  startTime: at(18),
  endTime: at(20),
  exerciseType: 2,
};

test("badminton uses only same-source, in-session samples and deduplicates imports", () => {
  const heart = {
    metadata,
    samples: [
      { time: at(17), beatsPerMinute: 80 },
      { time: at(18), beatsPerMinute: 120 },
      { time: at(19), beatsPerMinute: 160 },
      { time: at(20), beatsPerMinute: 180 },
      { time: at(19, 30), beatsPerMinute: NaN },
    ],
  };
  const result = workoutsForDay(
    [session, session],
    [
      heart,
      heart,
      {
        metadata: { dataOrigin: "other" },
        samples: [{ time: at(18, 30), beatsPerMinute: 250 }],
      },
    ],
    date,
    source,
    now,
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Badminton");
  assert.equal(result[0].durationMinutes, 120);
  assert.deepEqual(result[0].heartRate, {
    average: 140,
    peak: 160,
    samples: 2,
  });
});

test("missing HR is unavailable and incomplete/future/other-source sessions are excluded", () => {
  assert.equal(
    workoutsForDay([session], [], date, source, now)[0].heartRate,
    null,
  );
  assert.equal(
    workoutsForDay([session], [], date, source, Date.parse(at(19))).length,
    0,
  );
  assert.equal(
    workoutsForDay(
      [{ ...session, metadata: { dataOrigin: "other" } }],
      [],
      date,
      source,
      now,
    ).length,
    0,
  );
  assert.equal(
    workoutsForDay([{ ...session, endTime: at(17) }], [], date, source, now)
      .length,
    0,
  );
});

test("resting HR uses latest explicit measurement for this local day", () => {
  assert.equal(
    restingHeartRateForDay([], date, source, now, "Asia/Singapore"),
    null,
  );
  const records = [
    { metadata, time: at(6), beatsPerMinute: 60 },
    { metadata, time: at(7), beatsPerMinute: 62 },
    { metadata: { dataOrigin: "other" }, time: at(8), beatsPerMinute: 50 },
  ];
  assert.equal(
    restingHeartRateForDay(records, date, source, now, "Asia/Singapore")?.value,
    62,
  );
  assert.equal(
    restingHeartRateForDay(
      records,
      "2026-11-12",
      source,
      now,
      "Asia/Singapore",
    ),
    null,
  );
});
