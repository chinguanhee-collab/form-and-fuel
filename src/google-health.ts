import { shiftDate, validDate } from "./model";
import type { HealthHistory } from "./health-types";

export const GOOGLE_HEALTH_SCOPE =
  "https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly";
export const GOOGLE_HEALTH_LOCATION_SCOPE =
  "https://www.googleapis.com/auth/googlehealth.location.readonly";
export const GOOGLE_HEALTH_SOURCE = "google-health-api";
export const GOOGLE_HEALTH_SCOPES = [
  GOOGLE_HEALTH_SCOPE,
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly",
  "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
];
export const GOOGLE_HEALTH_REQUEST_SCOPES = [
  ...GOOGLE_HEALTH_SCOPES,
  GOOGLE_HEALTH_LOCATION_SCOPE,
];
type Json = Record<string, unknown>;
const object = (v: unknown): v is Json =>
  !!v && typeof v === "object" && !Array.isArray(v);

export class GoogleHealthError extends Error {
  constructor(
    public code: string,
    public operation?: string,
  ) {
    super(code);
  }
}

// Never surface Google's raw response: it may contain account or credential details.
export function googleHealthMessage(error: unknown): string {
  const code =
    error instanceof GoogleHealthError
      ? error.code
      : (error as { code?: string })?.code;
  switch (code) {
    case "auth/popup-blocked":
      return "Allow the Google sign-in popup in Chrome, then tap connect again.";
    case "auth/unauthorized-domain":
      return "This web address must be added to Firebase Authentication’s authorized domains before Google Health can connect.";
    case "auth/user-mismatch":
      return "Choose the same Google account you use in Form & Fuel.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "SIGN_IN_CANCELLED":
    case "cancelled":
      return "Connection cancelled. Your saved records have not changed.";
    case "account":
      return "Sign in again with the same Google account you use in Form & Fuel, then retry.";
    case "setup":
      return "Google Health API needs to be enabled for this app in Google Cloud.";
    case "permission":
      return "Google Health access was not granted. Check the app’s Google Cloud test-user and read-permission setup, then reconnect.";
    case "unlinked":
      return "This Google account has no accessible Google Health data. Check the account used in Google Health.";
    case "expired":
      return "Your Google access has expired. Reconnect to sync again.";
    case "rate":
      return "Google Health is busy. Please try again later.";
    case "query":
      return `Google Health rejected the app’s request${error instanceof GoogleHealthError && error.operation ? ` (${error.operation})` : ""}. Update the app and retry. Saved records are unchanged.`;
    case "response":
      return `Google Health returned records the app could not safely read${error instanceof GoogleHealthError && error.operation ? ` (${error.operation})` : ""}. Saved records are unchanged.`;
    case "service":
      return "Google Health’s service is temporarily unavailable. Try again later.";
    case "auth/network-request-failed":
      return "Network error while signing in to Google. Check your connection and try again.";
    default: {
      const safeCode =
        typeof code === "string" && /^[a-zA-Z0-9/_-]{1,40}$/.test(code)
          ? code
          : error instanceof Error && /^[a-zA-Z0-9_-]{1,32}$/.test(error.name)
            ? error.name
            : "";
      const op =
        error instanceof GoogleHealthError && error.operation
          ? `:${error.operation}`
          : "";
      const tag = safeCode ? ` (${safeCode}${op})` : "";
      return `Google Health could not sync${tag}. Check your connection and try again. Saved records are unchanged.`;
    }
  }
}

export async function googleHealthJson(
  url: string,
  token: string,
  signal?: AbortSignal,
  request = fetch,
  payload?: unknown,
): Promise<Json> {
  const operation =
    new URL(url).pathname.split("/dataTypes/")[1]?.split("/")[0] ??
    "account check";
  let response: Response;
  try {
    response = await request(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
      ...(payload ? { method: "POST", body: JSON.stringify(payload) } : {}),
      signal,
    });
  } catch (err) {
    if ((err as { name?: string })?.name === "AbortError") throw err;
    throw new GoogleHealthError("network", operation);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new GoogleHealthError(
      response.status >= 500 ? "service" : "response",
      operation,
    );
  }
  if (!response.ok) {
    const error = object(body) && object(body.error) ? body.error : {};
    const disabled =
      Array.isArray(error.details) &&
      error.details.some((d) => object(d) && d.reason === "SERVICE_DISABLED");
    throw new GoogleHealthError(
      disabled
        ? "setup"
        : response.status === 401
          ? "expired"
          : response.status === 403
            ? "permission"
            : response.status === 404
              ? "unlinked"
              : response.status === 429
                ? "rate"
                : response.status === 400
                  ? "query"
                  : response.status >= 500
                    ? "service"
                    : "network",
      operation,
    );
  }
  if (!object(body)) throw new GoogleHealthError("response");
  return body;
}

// Daily summaries use Google's civil date, not UTC timestamps or the lowest HR sample.
export function parseRestingHeartRate(
  points: unknown[],
  dates: string[],
  syncedAt: number,
): HealthHistory {
  const days: HealthHistory["days"] = Object.fromEntries(
    dates.map((d) => [d, { restingHeartRate: null }]),
  );
  for (const raw of points) {
    if (!object(raw) || !object(raw.dailyRestingHeartRate))
      throw new GoogleHealthError("response");
    const entry = raw.dailyRestingHeartRate;
    if (!object(entry.date)) throw new GoogleHealthError("response");
    const { year, month, day } = entry.date;
    if (
      ![year, month, day].every(
        (n) => typeof n === "number" && Number.isInteger(n),
      )
    )
      throw new GoogleHealthError("response");
    const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const value =
      typeof entry.beatsPerMinute === "string" &&
      /^\d+$/.test(entry.beatsPerMinute)
        ? Number(entry.beatsPerMinute)
        : NaN;
    if (
      !validDate(date) ||
      !Number.isInteger(value) ||
      value <= 0 ||
      value > 300 ||
      (raw.name !== undefined && typeof raw.name !== "string")
    )
      throw new GoogleHealthError("response");
    if (!dates.includes(date)) continue;
    const existing = days[date].restingHeartRate;
    // Refuse conflicting daily summaries instead of silently choosing a source.
    if (existing && existing.value !== value)
      throw new GoogleHealthError("response");
    days[date] = {
      restingHeartRate: {
        value,
        source: GOOGLE_HEALTH_SOURCE,
        syncedAt,
        timeZone: "Google Health civil date",
        recordIds: typeof raw.name === "string" && raw.name ? [raw.name] : [],
        estimated: false,
      },
    };
  }
  return { days, syncedAt };
}

export async function readGoogleRestingHeartRate(
  token: string,
  googleUserId: string,
  dates: string[],
  signal?: AbortSignal,
  request = fetch,
  verified = false,
): Promise<HealthHistory> {
  if (!dates.length || dates.length > 28 || dates.some((d) => !validDate(d)))
    throw new GoogleHealthError("date");
  const syncedAt = Date.now();
  if (!verified) {
    const identity = await googleHealthJson(
      "https://openidconnect.googleapis.com/v1/userinfo",
      token,
      signal,
      request,
    );
    if (identity.sub !== googleUserId) throw new GoogleHealthError("account");
  }
  const sorted = [...dates].sort();
  const filter = `daily_resting_heart_rate.date >= "${sorted[0]}" AND daily_resting_heart_rate.date < "${shiftDate(sorted[sorted.length - 1], 1)}"`;
  const points: unknown[] = [];
  let pageToken = "";
  const seen = new Set<string>();
  do {
    const query = new URLSearchParams({
      filter,
      pageSize: "100",
      dataSourceFamily: "users/me/dataSourceFamilies/google-sources",
      ...(pageToken ? { pageToken } : {}),
    });
    const body = await googleHealthJson(
      `https://health.googleapis.com/v4/users/me/dataTypes/daily-resting-heart-rate/dataPoints?${query}`,
      token,
      signal,
      request,
    );
    if (body.dataPoints !== undefined && !Array.isArray(body.dataPoints))
      throw new GoogleHealthError("response");
    points.push(...((body.dataPoints ?? []) as unknown[]));
    if (
      body.nextPageToken !== undefined &&
      typeof body.nextPageToken !== "string"
    )
      throw new GoogleHealthError("response");
    pageToken = (body.nextPageToken as string) || "";
    if (pageToken && (seen.has(pageToken) || seen.size >= 20))
      throw new GoogleHealthError("response");
    seen.add(pageToken);
  } while (pageToken);
  return parseRestingHeartRate(points, dates, syncedAt);
}
