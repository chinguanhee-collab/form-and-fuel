import assert from "node:assert/strict";
import test from "node:test";
import { parseHeartSamples, readHeartTimeline } from "../src/heart-rate-detail";
const start = Date.parse("2026-11-13T12:00:00Z"),
  end = start + 3600000;
const point = (time: number, bpm: unknown = "80") => ({
  heartRate: {
    beatsPerMinute: bpm,
    sampleTime: { physicalTime: new Date(time).toISOString() },
  },
});
test("timeline sorts, deduplicates and uses a half-open workout window", () => {
  assert.deepEqual(
    parseHeartSamples(
      [
        point(end),
        point(start + 1000),
        point(start),
        point(start),
        point(start - 1),
      ],
      start,
      end,
    ),
    [
      { time: start, bpm: 80 },
      { time: start + 1000, bpm: 80 },
    ],
  );
});
test("timeline rejects malformed values instead of plotting fabricated zeros", () => {
  for (const value of [null, "", 0, 301, "abc", 3.5])
    assert.throws(() => parseHeartSamples([point(start, value)], start, end));
});
test("timeline verifies account, follows all pages and sends the physical-time filter", async () => {
  const bodies = [
    { sub: "owner" },
    { dataPoints: [point(start)], nextPageToken: "next" },
    { dataPoints: [point(start + 1000)] },
  ];
  const urls: string[] = [];
  const request = (async (url: unknown) => {
    urls.push(String(url));
    return new Response(JSON.stringify(bodies.shift()));
  }) as typeof fetch;
  assert.equal(
    (await readHeartTimeline("token", "owner", start, end, undefined, request))
      .length,
    2,
  );
  const query = new URL(urls[1]);
  assert.equal(
    query.pathname,
    "/v4/users/me/dataTypes/heart-rate/dataPoints:reconcile",
  );
  assert.equal(
    query.searchParams.get("filter"),
    'heart_rate.sample_time.physical_time >= "2026-11-13T12:00:00.000Z" AND heart_rate.sample_time.physical_time < "2026-11-13T13:00:00.000Z"',
  );
  assert.equal(new URL(urls[2]).searchParams.get("pageToken"), "next");
});
test("timeline refuses another account before fetching readings", async () => {
  let calls = 0;
  await assert.rejects(
    readHeartTimeline("token", "owner", start, end, undefined, (async () => {
      calls++;
      return new Response('{"sub":"other"}');
    }) as typeof fetch),
  );
  assert.equal(calls, 1);
});
test("timeline rejects repeated pagination tokens and handles empty results", async () => {
  const request = (async (url: unknown) =>
    new Response(
      JSON.stringify(
        String(url).includes("userinfo")
          ? { sub: "owner" }
          : { nextPageToken: "same" },
      ),
    )) as typeof fetch;
  await assert.rejects(
    readHeartTimeline("token", "owner", start, end, undefined, request),
  );
  const empty = (async (url: unknown) =>
    new Response(
      JSON.stringify(String(url).includes("userinfo") ? { sub: "owner" } : {}),
    )) as typeof fetch;
  assert.deepEqual(
    await readHeartTimeline("token", "owner", start, end, undefined, empty),
    [],
  );
});
