import assert from "node:assert/strict";
import test from "node:test";
import {
  commitRestore,
  initialSetAmount,
  moveExercise,
  parseEditorNumber,
  parseSetEntry,
  parseSleepDuration,
} from "../src/editor-core";
import { decodeBackup, emptyState } from "../src/model";

test("numeric fields reject JavaScript syntax, non-finite and out-of-range entries", () => {
  for (const text of [
    "",
    " ",
    "0x10",
    "2e2",
    "Infinity",
    "NaN",
    "-1",
    "1,000",
    "1001",
  ])
    assert.throws(() => parseEditorNumber(text, "Weight", 1000));
  assert.equal(parseEditorNumber(" 15.5 ", "Weight", 1000), 15.5);
  assert.equal(parseEditorNumber(".5", "Weight", 1000), 0.5);
  assert.equal(parseEditorNumber("0", "Weight", 1000), 0);
  assert.throws(() => parseEditorNumber("2.5", "Reps", 200, true));
});

test("sleep keeps missing separate from zero and supports hours/minutes without rounding", () => {
  assert.equal(parseSleepDuration(" ", ""), null);
  assert.equal(parseSleepDuration("", "0"), 0);
  assert.equal(parseSleepDuration(" ", "35"), 35);
  assert.equal(parseSleepDuration("7", "20"), 440);
  assert.equal(parseSleepDuration("24", "0"), 1440);
  assert.throws(() => parseSleepDuration("24", "1"));
  assert.throws(() => parseSleepDuration("7", "60"));
  assert.throws(() => parseSleepDuration("7.5", "0"));
  assert.throws(() => parseSleepDuration("", "", true));
  assert.throws(() => parseSleepDuration("0", "0", true));
});

test("set entry preserves the metric appropriate to repetitions, holds or carries", () => {
  assert.deepEqual(parseSetEntry("15", "10", "reps"), {
    weightKg: 15,
    reps: 10,
  });
  assert.deepEqual(parseSetEntry("0", "45", "duration"), {
    weightKg: 0,
    durationSeconds: 45,
  });
  assert.deepEqual(parseSetEntry("20", "25.5", "distance"), {
    weightKg: 20,
    distanceMetres: 25.5,
  });
  assert.throws(() => parseSetEntry("15", "0", "reps"));
  assert.throws(() => parseSetEntry("0", "0", "duration"));
  assert.throws(() => parseSetEntry("20", "-1", "distance"));
  const old = {
    id: "old",
    exerciseId: "plank",
    weightKg: 0,
    reps: 8,
    complete: false,
  };
  assert.equal(initialSetAmount(old, "duration"), "20");
  assert.equal(
    initialSetAmount({ ...old, durationSeconds: 35 }, "duration"),
    "35",
  );
  assert.equal(
    initialSetAmount({ ...old, distanceMetres: 12.5 }, "distance"),
    "12.5",
  );
  assert.equal("durationSeconds" in old, false);
});

test("routine reordering supports both directions and handles stale IDs and boundaries", () => {
  const ids = ["squat", "row", "curl"];
  assert.deepEqual(moveExercise(ids, "row", -1), ["row", "squat", "curl"]);
  assert.deepEqual(moveExercise(ids, "row", 1), ["squat", "curl", "row"]);
  assert.deepEqual(moveExercise(ids, "squat", -1), ids);
  assert.deepEqual(moveExercise(ids, "curl", 1), ids);
  assert.deepEqual(moveExercise(ids, "removed", 1), ids);
  assert.deepEqual(ids, ["squat", "row", "curl"]);
});

test("restore never replaces records until the prior snapshot has been saved", async () => {
  const original = emptyState();
  original.profile.name = "Original profile";
  const replacement = emptyState();
  replacement.profile.name = "Restored profile";
  const events: string[] = [];
  let stored = "";
  let release: () => void = () => {};
  const operation = commitRestore(
    original,
    replacement,
    async (raw) => {
      stored = raw;
      events.push("writing");
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      events.push("saved");
    },
    (next) => {
      assert.equal(next, replacement);
      events.push("replaced");
    },
  );
  assert.deepEqual(events, ["writing"]);
  release();
  await operation;
  assert.deepEqual(events, ["writing", "saved", "replaced"]);
  assert.equal(decodeBackup(stored).profile.name, "Original profile");
  let replaced = false;
  await assert.rejects(
    commitRestore(
      original,
      replacement,
      async () => {
        throw Error("Device storage is full");
      },
      () => {
        replaced = true;
      },
    ),
  );
  assert.equal(replaced, false);
  const damaged = '{"schema":1,"truncated":';
  let originalBytes = "";
  await commitRestore(
    damaged,
    replacement,
    async (raw) => {
      originalBytes = raw;
    },
    () => {},
  );
  assert.equal(originalBytes, damaged);
});
