import { ageAt, shiftDate, type AppState, type Profile, type Session } from "./model";
import { watchExerciseTypeName, type WatchWorkout } from "./health-workouts";
import type { HeartSample } from "./heart-rate-detail";

export type WatchCategory =
  | "run"
  | "walk"
  | "cycle"
  | "swim"
  | "strength"
  | "racket"
  | "hiit"
  | "mind"
  | "other";

export type RoutePoint = { lat: number; lng: number; time?: number };
export type SleepWindow = { start: number; end: number };
export type KilometerSplit = {
  km: number;
  seconds: number;
  pace: string;
  avgHr: number | null;
};

export function watchCategory(workout: WatchWorkout): WatchCategory {
  const name = (watchExerciseTypeName(workout.exerciseType) || workout.title)
    .toLowerCase()
    .replace(/[_-]/g, " ");
  if (/\b(?:run|running|jog|jogging|treadmill|sprint)\b/.test(name))
    return "run";
  if (/\b(?:walk|walking|steps|hike|hiking|climb|climbing|trail)\b/.test(name))
    return "walk";
  if (/\b(?:bike|biking|bicycle|cycling|spinning)\b/.test(name))
    return "cycle";
  if (/\b(?:swim|swimming|pool)\b/.test(name)) return "swim";
  if (
    /\b(?:strength|weights?|weightlifting|lifting|calisthenics|resistance|bodybuilding|gym|functional)\b/.test(
      name,
    )
  )
    return "strength";
  if (
    /\b(?:badminton|tennis|pickleball|squash|racquetball|padel|ping pong|table tennis|football|soccer|volleyball|basketball)\b/.test(
      name,
    )
  )
    return "racket";
  if (/\b(?:hiit|intervals?|circuit|crossfit|boot ?camp|boxing|mma)\b/.test(name))
    return "hiit";
  if (/\b(?:yoga|pilates|stretch|stretching|mobility|recovery)\b/.test(name))
    return "mind";
  return "other";
}

export function formatDistance(meters: number, swim = false): string {
  if (!Number.isFinite(meters) || meters <= 0) return "—";
  if (swim || meters < 1000) return `${Math.round(meters).toLocaleString()} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatPace(
  durationMinutes: number,
  distanceMeters: number,
  swim = false,
): string | null {
  if (
    !Number.isFinite(durationMinutes) ||
    !Number.isFinite(distanceMeters) ||
    durationMinutes <= 0 ||
    distanceMeters <= 0
  )
    return null;
  const unitMeters = swim ? 100 : 1000;
  const totalSeconds = Math.round(
    (durationMinutes * 60) / (distanceMeters / unitMeters),
  );
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0 || totalSeconds > 3600)
    return null;
  const min = Math.floor(totalSeconds / 60);
  const sec = String(totalSeconds % 60).padStart(2, "0");
  return `${min}:${sec} ${swim ? "/100m" : "/km"}`;
}

export function formatSpeed(
  durationMinutes: number,
  distanceMeters: number,
): string | null {
  if (
    !Number.isFinite(durationMinutes) ||
    !Number.isFinite(distanceMeters) ||
    durationMinutes <= 0 ||
    distanceMeters <= 0
  )
    return null;
  const kmh = distanceMeters / 1000 / (durationMinutes / 60);
  if (!Number.isFinite(kmh) || kmh <= 0 || kmh > 120) return null;
  return `${kmh.toFixed(1)} km/h`;
}

export function formatBurnRate(
  caloriesKcal: number | undefined,
  durationMinutes: number,
): string | null {
  if (
    caloriesKcal == null ||
    !Number.isFinite(caloriesKcal) ||
    caloriesKcal <= 0 ||
    durationMinutes <= 0
  )
    return null;
  return `${(caloriesKcal / durationMinutes).toFixed(1)} kcal/min`;
}

/** Compares a day's resting HR against the prior 7-day average of synced values. */
export function restingHeartDelta(
  state: AppState,
  date: string,
  resting?: number,
): { average: number; delta: number; label: string } | null {
  if (resting == null || !Number.isFinite(resting)) return null;
  const values: number[] = [];
  for (let i = 1; i <= 7; i++) {
    const day = shiftDate(date, -i);
    const val =
      state.googleHealth?.days[day]?.restingHeartRate?.value ??
      state.healthConnect?.days[day]?.restingHeartRate?.value;
    if (typeof val === "number" && Number.isFinite(val)) values.push(val);
  }
  if (!values.length) return null;
  const average = Math.round(
    values.reduce((sum, v) => sum + v, 0) / values.length,
  );
  const delta = Math.round(resting - average);
  const label =
    delta === 0
      ? "On 7d avg"
      : `${delta > 0 ? "+" : ""}${delta} vs 7d avg`;
  return { average, delta, label };
}

/** Matches a watch strength session to a completed Form & Fuel session within 90 minutes. */
export function matchedStrengthSession(
  state: AppState,
  workout: WatchWorkout,
): Session | null {
  if (watchCategory(workout) !== "strength") return null;
  const watchStart = Date.parse(workout.startTime);
  const watchEnd = Date.parse(workout.endTime);
  if (!Number.isFinite(watchStart) || !Number.isFinite(watchEnd)) return null;
  const watchMid = (watchStart + watchEnd) / 2;
  const MAX_GAP_MS = 90 * 60 * 1000;
  const candidates = state.sessions
    .filter((s) => s.completedAt !== null)
    .map((s) => {
      const sStart = s.startedAt;
      const sEnd = s.completedAt ?? s.startedAt;
      const overlap = Math.min(watchEnd, sEnd) - Math.max(watchStart, sStart);
      const midDiff = Math.abs((sStart + sEnd) / 2 - watchMid);
      return { session: s, overlap, midDiff };
    })
    .filter((c) => c.overlap > 0 || c.midDiff <= MAX_GAP_MS);
  if (!candidates.length) return null;
  candidates.sort((a, b) => {
    if (a.overlap > 0 !== b.overlap > 0) return a.overlap > 0 ? -1 : 1;
    if (a.overlap !== b.overlap) return b.overlap - a.overlap;
    return a.midDiff - b.midDiff;
  });
  return candidates[0].session;
}

export function effectiveMaxHeartRate(profile: Profile, date: string): number {
  if (
    typeof profile.maxHeartRate === "number" &&
    Number.isFinite(profile.maxHeartRate) &&
    profile.maxHeartRate >= 120 &&
    profile.maxHeartRate <= 230
  ) {
    return Math.round(profile.maxHeartRate);
  }
  const age = profile.birthDate ? ageAt(profile.birthDate, date) : null;
  if (age !== null) return Math.max(140, Math.min(220, 220 - age));
  return 190;
}

/** Drop from peak in the final 3 minutes to the last reading (useful for HIIT/cardio). */
export function heartRateRecovery(samples?: HeartSample[]): number | null {
  if (!samples || samples.length < 4) return null;
  const last = samples[samples.length - 1];
  const windowStart = last.time - 3 * 60 * 1000;
  const tail = samples.filter((s) => s.time >= windowStart);
  if (tail.length < 2) return null;
  const peak = tail.reduce((max, s) => Math.max(max, s.bpm), 0);
  const drop = Math.round(peak - last.bpm);
  return drop > 0 ? drop : null;
}

/** Net HR change from start to finish (useful for yoga/stretching/recovery). */
export function sessionHeartChange(samples?: HeartSample[]): number | null {
  if (!samples || samples.length < 4) return null;
  const first = samples[0].bpm;
  const last = samples[samples.length - 1].bpm;
  return Math.round(last - first);
}

/** Projects lat/lng route points into a simplified SVG polyline with aspect-ratio correction. */
export function projectRoutePoints(
  points: RoutePoint[],
  width: number,
  height: number,
  pad = 16,
  maxPoints = 300,
): { polyline: string; start: { x: number; y: number }; end: { x: number; y: number } } | null {
  const valid = points.filter(
    (p) =>
      Number.isFinite(p.lat) &&
      Number.isFinite(p.lng) &&
      Math.abs(p.lat) <= 90 &&
      Math.abs(p.lng) <= 180,
  );
  if (valid.length < 2) return null;
  let sampled = valid;
  if (valid.length > maxPoints && maxPoints >= 2) {
    const out: RoutePoint[] = [];
    const step = (valid.length - 1) / (maxPoints - 1);
    for (let i = 0; i < maxPoints - 1; i++) {
      out.push(valid[Math.round(i * step)]);
    }
    out.push(valid[valid.length - 1]);
    sampled = out;
  }
  const avgLat =
    sampled.reduce((sum, p) => sum + p.lat, 0) / sampled.length;
  const cosLat = Math.max(0.15, Math.cos((avgLat * Math.PI) / 180));
  const projected = sampled.map((p) => ({ x: p.lng * cosLat, y: -p.lat }));
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of projected) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const innerW = Math.max(1, width - pad * 2);
  const innerH = Math.max(1, height - pad * 2);
  const scale =
    spanX === 0 && spanY === 0
      ? 1
      : Math.min(
          spanX > 0 ? innerW / spanX : innerH / spanY,
          spanY > 0 ? innerH / spanY : innerW / spanX,
        );
  const offsetX = pad + (innerW - spanX * scale) / 2;
  const offsetY = pad + (innerH - spanY * scale) / 2;
  const coords = projected.map((p) => ({
    x: Number((offsetX + (p.x - minX) * scale).toFixed(1)),
    y: Number((offsetY + (p.y - minY) * scale).toFixed(1)),
  }));
  return {
    polyline: coords.map((p) => `${p.x},${p.y}`).join(" "),
    start: coords[0],
    end: coords[coords.length - 1],
  };
}

/** Great-circle distance in meters between two WGS84 coordinates. */
export function haversineMeters(a: RoutePoint, b: RoutePoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Computes completed 1 km splits from timestamped GPS points and optional HR samples. */
export function computeKilometerSplits(
  points?: RoutePoint[],
  samples?: HeartSample[],
): KilometerSplit[] {
  if (!points || points.length < 2) return [];
  const timed = points.filter(
    (p): p is RoutePoint & { time: number } =>
      typeof p.time === "number" && Number.isFinite(p.time),
  );
  if (timed.length < 2) return [];
  const splits: KilometerSplit[] = [];
  let accumMeters = 0;
  let splitStartTime = timed[0].time;
  let kmIndex = 1;
  for (let i = 1; i < timed.length; i++) {
    const prev = timed[i - 1];
    const curr = timed[i];
    const segDist = haversineMeters(prev, curr);
    const segTime = curr.time - prev.time;
    if (segDist <= 0 || segTime <= 0) continue;
    let remaining = segDist;
    let cursorTime = prev.time;
    while (accumMeters + remaining >= 1000) {
      const needed = 1000 - accumMeters;
      const frac = needed / remaining;
      const crossTime = cursorTime + frac * (curr.time - cursorTime);
      const seconds = Math.round((crossTime - splitStartTime) / 1000);
      if (seconds > 0 && seconds <= 3600) {
        const splitSamples = (samples ?? []).filter(
          (s) => s.time >= splitStartTime && s.time <= crossTime,
        );
        const avgHr = splitSamples.length
          ? Math.round(
              splitSamples.reduce((sum, s) => sum + s.bpm, 0) /
                splitSamples.length,
            )
          : null;
        const min = Math.floor(seconds / 60);
        const sec = String(seconds % 60).padStart(2, "0");
        splits.push({
          km: kmIndex,
          seconds,
          pace: `${min}:${sec} /km`,
          avgHr,
        });
      }
      kmIndex++;
      splitStartTime = crossTime;
      cursorTime = crossTime;
      remaining -= needed;
      accumMeters = 0;
    }
    accumMeters += remaining;
  }
  return splits;
}
