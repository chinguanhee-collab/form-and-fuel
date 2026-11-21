import { GoogleHealthError, googleHealthJson } from "./google-health";

export type HeartSample = { time: number; bpm: number };
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

export function parseHeartSamples(
  points: unknown[],
  start: number,
  end: number,
): HeartSample[] {
  const unique = new Map<string, HeartSample>();
  for (const point of points) {
    if (
      !object(point) ||
      !object(point.heartRate) ||
      !object(point.heartRate.sampleTime)
    )
      throw new GoogleHealthError("response", "Heart-rate timeline");
    const value = point.heartRate.beatsPerMinute;
    const rawTime = point.heartRate.sampleTime.physicalTime;
    const time = typeof rawTime === "string" ? Date.parse(rawTime) : NaN;
    const bpm =
      typeof value === "number" ||
      (typeof value === "string" && /^\d+$/.test(value))
        ? Number(value)
        : NaN;
    if (
      !Number.isFinite(time) ||
      !Number.isInteger(bpm) ||
      bpm < 1 ||
      bpm > 300
    )
      throw new GoogleHealthError("response", "Heart-rate timeline");
    if (time >= start && time < end)
      unique.set(`${time}:${bpm}`, { time, bpm });
  }
  return [...unique.values()].sort((a, b) => a.time - b.time || a.bpm - b.bpm);
}

export async function readHeartTimeline(
  token: string,
  googleUserId: string,
  start: number,
  end: number,
  signal?: AbortSignal,
  request = fetch,
  verified = false,
): Promise<HeartSample[]> {
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    end - start > 48 * 3600000
  )
    throw new GoogleHealthError("date");
  if (!verified) {
    const identity = await googleHealthJson(
      "https://openidconnect.googleapis.com/v1/userinfo",
      token,
      signal,
      request,
    );
    if (identity.sub !== googleUserId) throw new GoogleHealthError("account");
  }
  const points: unknown[] = [],
    seen = new Set<string>();
  let pageToken = "";
  do {
    const query = new URLSearchParams({
      filter: `heart_rate.sample_time.physical_time >= "${new Date(start).toISOString()}" AND heart_rate.sample_time.physical_time < "${new Date(end).toISOString()}"`,
      pageSize: "10000",
      dataSourceFamily: "users/me/dataSourceFamilies/google-sources",
      ...(pageToken ? { pageToken } : {}),
    });
    const body = await googleHealthJson(
      `https://health.googleapis.com/v4/users/me/dataTypes/heart-rate/dataPoints:reconcile?${query}`,
      token,
      signal,
      request,
    );
    if (body.dataPoints !== undefined && !Array.isArray(body.dataPoints))
      throw new GoogleHealthError("response");
    points.push(...((body.dataPoints as unknown[]) ?? []));
    if (
      body.nextPageToken !== undefined &&
      typeof body.nextPageToken !== "string"
    )
      throw new GoogleHealthError("response");
    pageToken = (body.nextPageToken as string) || "";
    if (
      points.length > 200000 ||
      (pageToken && (seen.has(pageToken) || seen.size >= 20))
    )
      throw new GoogleHealthError("response");
    seen.add(pageToken);
  } while (pageToken);
  return parseHeartSamples(points, start, end);
}
