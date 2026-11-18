import assert from "node:assert/strict";
import test from "node:test";
import { createSaveQueue, SaveStatus } from "../src/persistence";

test("save queue keeps newest edits when a slow write is still in flight", async () => {
  const writes: string[] = [];
  const statuses: SaveStatus[] = [];
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queue = createSaveQueue(
    async (value) => {
      writes.push(value);
      if (value === "first") await gate;
    },
    (value) => statuses.push(value),
  );
  queue.save("first");
  await Promise.resolve();
  queue.save("middle");
  queue.save("latest");
  assert.equal(statuses.at(-1), "saving");
  release();
  assert.equal(await queue.flush(), true);
  assert.deepEqual(writes, ["first", "latest"]);
  assert.equal(statuses.filter((s) => s === "saved").length, 1);
});

test("failed save remains retryable without replacing the user's last copy", async () => {
  let fails = true;
  let stored = "original";
  const statuses: SaveStatus[] = [];
  const queue = createSaveQueue(
    async (value) => {
      if (fails) throw Error("quota");
      stored = value;
    },
    (value) => statuses.push(value),
  );
  queue.save("edited");
  assert.equal(await queue.flush(), false);
  assert.equal(stored, "original");
  assert.equal(statuses.at(-1), "error");
  fails = false;
  assert.equal(await queue.flush(), true);
  assert.equal(stored, "edited");
  assert.equal(statuses.at(-1), "saved");
});

test("duplicate renders do not write unchanged data again", async () => {
  let count = 0;
  const queue = createSaveQueue(
    async () => {
      count++;
    },
    () => {},
  );
  queue.save("same");
  queue.save("same");
  await queue.flush();
  queue.save("same");
  await queue.flush();
  assert.equal(count, 1);
});
