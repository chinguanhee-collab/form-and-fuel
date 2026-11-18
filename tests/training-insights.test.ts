import test from "node:test";
import assert from "node:assert/strict";
import { trainingInsights } from "../src/training-insights";
import { Session } from "../src/model";

function session(date: string, patch: Partial<Session> = {}): Session {
  return {
    id: date,
    routineId: "r",
    name: "Strength",
    date,
    startedAt: 1,
    completedAt: 2,
    sets: [
      {
        id: "a",
        exerciseId: "dbCurl",
        reps: 10,
        weightKg: 12.5,
        complete: true,
      },
    ],
    ...patch,
  };
}
test("seven-day training summaries follow the selected date and count completed work only", () => {
  const s = [
    session("2026-11-07"),
    session("2026-11-08"),
    session("2026-11-14", {
      sets: [
        {
          id: "a",
          exerciseId: "dbCurl",
          reps: 8,
          weightKg: 10,
          complete: true,
        },
        {
          id: "b",
          exerciseId: "dbCurl",
          reps: 20,
          weightKg: 20,
          complete: false,
        },
        {
          id: "c",
          exerciseId: "frontPlank",
          reps: 99,
          weightKg: 20,
          complete: true,
          durationSeconds: 30,
        },
        {
          id: "d",
          exerciseId: "farmerCarry",
          reps: 99,
          weightKg: 20,
          complete: true,
          distanceMetres: 20,
        },
      ],
    }),
    session("2026-11-15"),
    session("2026-11-10", { completedAt: null }),
  ];
  const result = trainingInsights(s, "2026-11-14");
  assert.equal(result.completed, 2);
  assert.equal(result.volume, 205);
  assert.equal(trainingInsights(s, "2026-11-13").volume, 250);
});
test("activity grid uses real recorded days, Monday columns, and an honest future state", () => {
  const result = trainingInsights(
    [
      session("2027-01-01"),
      session("2027-01-01", { id: "second" }),
      session("2027-01-04"),
      session("2026-01-01"),
    ],
    "2027-01-01",
  );
  assert.equal(result.activity.length, 84);
  assert.equal(new Date(result.activity[0].date + "T12:00:00").getDay(), 1);
  assert.equal(result.activity.find((d) => d.date === "2027-01-01")?.count, 2);
  assert.equal(result.activity.filter((d) => d.count > 0).length, 1);
  assert.ok(
    result.activity.filter((d) => d.future).every((d) => d.count === 0),
  );
});
