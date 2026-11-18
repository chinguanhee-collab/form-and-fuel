import assert from "node:assert/strict";
import test from "node:test";
import {
  GoogleHealthError,
  googleHealthMessage,
  parseRestingHeartRate,
  readGoogleRestingHeartRate,
} from "../src/google-health";
import { decodeState, emptyState, reducer } from "../src/model";
const dates = ["2026-11-14", "2026-11-15"];
const point = (value = "58", day = 15) => ({
  name: `users/me/dataTypes/dailyRestingHeartRate/dataPoints/${day}`,
  dailyRestingHeartRate: {
    date: { year: 2026, month: 11, day },
    beatsPerMinute: value,
  },
});
test("computed daily summaries may omit an identifier", () => {
  const raw = point();
  const { name, ...unnamed } = raw;
  const result = parseRestingHeartRate([unnamed], dates, Date.now());
  assert.equal(result.days[dates[1]].restingHeartRate?.value, 58);
  assert.deepEqual(result.days[dates[1]].restingHeartRate?.recordIds, []);
});
const mock = (
  bodies: { body: unknown; status?: number }[],
  urls: string[] = [],
) =>
  (async (url: string | URL | Request, init?: RequestInit) => {
    urls.push(String(url));
    assert.equal(
      (init?.headers as Record<string, string>).Authorization,
      "Bearer test-token",
    );
    const next = bodies.shift();
    assert.ok(next, "unexpected request");
    return new Response(JSON.stringify(next.body), {
      status: next.status ?? 200,
    });
  }) as typeof fetch;

test("direct resting HR preserves civil dates and missing days without estimating", () => {
  const history = parseRestingHeartRate([point()], dates, 100);
  assert.equal(history.days[dates[0]].restingHeartRate, null);
  assert.equal(history.days[dates[1]].restingHeartRate?.value, 58);
  assert.equal(history.days[dates[1]].restingHeartRate?.estimated, false);
  assert.equal(
    history.days[dates[1]].restingHeartRate?.source,
    "google-health-api",
  );
  for (const value of ["NaN", "0", "301", "58.2", ""])
    assert.throws(() => parseRestingHeartRate([point(value)], dates, 100));
  assert.throws(() => parseRestingHeartRate([point("58", 31)], dates, 100));
  assert.throws(() =>
    parseRestingHeartRate([point(), point("59")], dates, 100),
  );
});
test("reads all pages with explicit Google source and exclusive end date", async () => {
  const urls: string[] = [];
  const history = await readGoogleRestingHeartRate(
    "test-token",
    "google-id",
    dates,
    undefined,
    mock(
      [
        { body: { sub: "google-id" } },
        { body: { dataPoints: [point()], nextPageToken: "second" } },
        { body: { dataPoints: [point("60", 14)] } },
      ],
      urls,
    ),
  );
  assert.equal(history.days[dates[0]].restingHeartRate?.value, 60);
  const query = new URL(urls[1]).searchParams;
  assert.equal(
    new URL(urls[1]).pathname,
    "/v4/users/me/dataTypes/daily-resting-heart-rate/dataPoints",
  );
  assert.equal(
    query.get("filter"),
    'daily_resting_heart_rate.date >= "2026-11-14" AND daily_resting_heart_rate.date < "2026-11-16"',
  );
  assert.match(query.get("filter")!, /< "2026-11-16"/);
  assert.equal(
    query.get("dataSourceFamily"),
    "users/me/dataSourceFamilies/google-sources",
  );
  assert.equal(new URL(urls[2]).searchParams.get("pageToken"), "second");
});
test("wrong Google account is rejected before health records are requested", async () => {
  const urls: string[] = [];
  await assert.rejects(
    readGoogleRestingHeartRate(
      "test-token",
      "google-id",
      dates,
      undefined,
      mock([{ body: { sub: "another-user" } }], urls),
    ),
    /account/,
  );
  assert.equal(urls.length, 1);
});
test("API disabled, revoked access, and rate limits have safe actionable errors", async () => {
  for (const [status, reason, expected] of [
    [403, "SERVICE_DISABLED", "setup"],
    [403, "ACCESS_TOKEN_SCOPE_INSUFFICIENT", "permission"],
    [401, "", "expired"],
    [429, "", "rate"],
    [400, "INVALID_DATA_POINT_FILTER", "query"],
    [503, "", "service"],
  ] as const) {
    await assert.rejects(
      readGoogleRestingHeartRate(
        "test-token",
        "google-id",
        dates,
        undefined,
        mock([
          { body: { sub: "google-id" } },
          {
            status,
            body: {
              error: { message: "sensitive response", details: [{ reason }] },
            },
          },
        ]),
      ),
      (e: unknown) =>
        e instanceof GoogleHealthError &&
        e.code === expected &&
        !googleHealthMessage(e).includes("sensitive"),
    );
  }
});
test("empty success clears only requested direct days; malformed pages never produce imports", async () => {
  const history = await readGoogleRestingHeartRate(
    "test-token",
    "google-id",
    dates,
    undefined,
    mock([{ body: { sub: "google-id" } }, { body: {} }]),
  );
  assert.deepEqual(
    history.days,
    Object.fromEntries(dates.map((d) => [d, { restingHeartRate: null }])),
  );
  await assert.rejects(
    readGoogleRestingHeartRate(
      "test-token",
      "google-id",
      dates,
      undefined,
      mock([{ body: { sub: "google-id" } }, { body: { dataPoints: "bad" } }]),
    ),
  );
  await assert.rejects(
    readGoogleRestingHeartRate(
      "test-token",
      "google-id",
      dates,
      undefined,
      mock([
        { body: { sub: "google-id" } },
        { body: { nextPageToken: "loop" } },
        { body: { nextPageToken: "loop" } },
      ]),
    ),
  );
});
test("direct imports survive backup, remain separate from Health Connect, reject older syncs and samples", () => {
  const history = parseRestingHeartRate([point()], dates, Date.now());
  const original = { ...emptyState(), healthConnect: history };
  const next = reducer(original, { type: "googleHealthSync", history });
  assert.deepEqual(next.healthConnect, original.healthConnect);
  assert.deepEqual(decodeState(JSON.stringify(next)).googleHealth, history);
  assert.equal(
    reducer(next, {
      type: "googleHealthSync",
      history: { ...history, syncedAt: history.syncedAt - 1 },
    }),
    next,
  );
  const cleared = reducer(next, { type: "clearGoogleHealthData" });
  assert.equal(cleared.googleHealth, undefined);
  assert.deepEqual(cleared.healthConnect, original.healthConnect);
  const sample = { ...original, sample: true };
  assert.equal(reducer(sample, { type: "googleHealthSync", history }), sample);
  assert.throws(() =>
    decodeState(
      JSON.stringify({
        ...next,
        googleHealth: { days: { invalid: {} }, syncedAt: 1 },
      }),
    ),
  );
});
