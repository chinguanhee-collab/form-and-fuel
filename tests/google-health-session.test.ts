import test from "node:test";
import assert from "node:assert/strict";
import {
  usableAuthorization,
  claimHealthSync,
  releaseHealthSync,
  healthSyncBusy,
} from "../src/google-health-session-core";
test("temporary access is account scoped and rejects expired or excessive lifetimes", () => {
  const now = 100000000;
  const value = {
    accountId: "one",
    googleUserId: "g",
    token: "test",
    expiresAt: now + 1800000,
  };
  assert.equal(usableAuthorization(value, "one", "g", now), true);
  assert.equal(usableAuthorization(value, "two", "g", now), false);
  assert.equal(usableAuthorization(value, "one", "other", now), false);
  assert.equal(
    usableAuthorization({ ...value, expiresAt: now }, "one", "g", now),
    false,
  );
  assert.equal(
    usableAuthorization(
      { ...value, expiresAt: now + 7200000 },
      "one",
      "g",
      now,
    ),
    false,
  );
});
test("automatic sync is throttled and cannot overlap manual sync", () => {
  const now = 100000000;
  assert.equal(claimHealthSync("one", false, now), true);
  assert.equal(healthSyncBusy("one"), true);
  assert.equal(claimHealthSync("one", true, now + 1000), false);
  releaseHealthSync("one");
  assert.equal(claimHealthSync("one", true, now + 1000), false);
  assert.equal(claimHealthSync("one", true, now + 900001), true);
  releaseHealthSync("one");
  assert.equal(claimHealthSync("one", false, now + 900002), true);
  releaseHealthSync("one");
});
