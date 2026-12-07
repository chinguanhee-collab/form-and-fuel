import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, {
  Circle,
  Line,
  Polyline,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { useAccount } from "./account";
import { useStore } from "./store";
import type { HeartSample } from "./heart-rate-detail";
import {
  peekChart,
  readChartCache,
  workoutChartKey,
} from "./heart-chart-cache";
import type { WatchWorkout } from "./health-workouts";
import { heartRangeBars } from "./heart-trend";
import { heartBands, bandColors, bandNames } from "./heart-bands";
import { healthSourceName } from "./health-core";
import { metricPalette } from "./metric-palette";
import { Button, C, ErrorText, Field, Row, Sheet, T } from "./ui";
import { ChevronRight } from "./icons";
import { font } from "./typography";
import {
  WatchActivityIcon,
  WatchRestingHeartIcon,
} from "./WatchActivityIcon";
import {
  computeKilometerSplits,
  effectiveMaxHeartRate,
  formatBurnRate,
  formatDistance,
  formatPace,
  formatSpeed,
  heartRateRecovery,
  matchedStrengthSession,
  projectRoutePoints,
  restingHeartDelta,
  sessionHeartChange,
  watchCategory,
  type RoutePoint,
  type SleepWindow,
} from "./watch-insights";

const shortClock = (time: number | string) =>
  new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function HeartTimeline({
  samples,
  sleepWindow,
}: {
  samples: HeartSample[];
  sleepWindow?: SleepWindow;
}) {
  const [marker, setMarker] = useState("");
  const [middle, setMiddle] = useState("");
  const [editing, setEditing] = useState(false);
  if (!samples.length) return null;
  const low = samples.reduce((n, p) => Math.min(n, p.bpm), 300),
    high = samples.reduce((n, p) => Math.max(n, p.bpm), 1);
  const bottom = Math.floor((low - 5) / 10) * 10,
    top = Math.ceil((high + 5) / 10) * 10;
  const first = samples[0].time,
    last = samples[samples.length - 1].time;
  const suggested = Math.min(
    300,
    Math.max(2, Math.ceil(low + ((high - low) * 2) / 3)),
  );
  const suggestedMiddle = Math.min(
    suggested - 1,
    Math.max(1, Math.ceil(low + (high - low) / 3)),
  );
  const medium = middle === "" ? suggestedMiddle : Number(middle);
  const threshold = marker === "" ? suggested : Number(marker);
  const validMarker =
    Number.isInteger(threshold) &&
    Number.isInteger(medium) &&
    medium >= 1 &&
    threshold > medium &&
    threshold <= 300;
  const x = (time: number) =>
    last === first ? 252 : 36 + ((time - first) / (last - first)) * 432;
  const y = (bpm: number) => 155 - ((bpm - bottom) / (top - bottom)) * 135;
  const limits = validMarker
    ? [medium, threshold]
    : [suggestedMiddle, suggested];
  const { spans, durations } = heartBands(samples, limits[0], limits[1]);
  const timeline: typeof spans = [];
  for (const span of spans) {
    const previous = timeline[timeline.length - 1];
    if (
      previous &&
      previous.band === span.band &&
      Math.abs(previous.end - span.start) < 1
    )
      previous.end = span.end;
    else timeline.push({ ...span });
  }
  const bars = heartRangeBars(samples);
  const average = Math.round(
    samples.reduce((sum, p) => sum + p.bpm, 0) / samples.length,
  );
  const ranges = [
    `< ${limits[0]} bpm`,
    `${limits[0]}–${limits[1] - 1} bpm`,
    `≥ ${limits[1]} bpm`,
    "Missing readings",
  ];
  return (
    <View style={{ gap: 16 }}>
      <Row style={{ flexWrap: "wrap" }}>
        <T kind="heading">Heart rate</T>
        <T kind="small" style={{ color: C.muted }}>
          Low {low} · Avg {average} · Peak {high} bpm
        </T>
      </Row>
      {sleepWindow && (
        <Row style={{ justifyContent: "flex-start", gap: 6 }}>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              backgroundColor: metricPalette.sleep,
              opacity: 0.45,
            }}
          />
          <T kind="small" style={{ color: C.muted }}>
            Sleep {shortClock(sleepWindow.start)}–{shortClock(sleepWindow.end)}
          </T>
        </Row>
      )}
      <Svg
        width="100%"
        height={240}
        viewBox="0 0 480 210"
        accessibilityLabel={`Heart-rate range bars; recorded range ${low} to ${high} beats per minute`}
      >
        {sleepWindow &&
          (() => {
            const sx = Math.max(36, Math.min(468, x(sleepWindow.start)));
            const ex = Math.max(36, Math.min(468, x(sleepWindow.end)));
            return ex > sx ? (
              <Rect
                x={sx}
                y={20}
                width={ex - sx}
                height={135}
                rx={6}
                fill={metricPalette.sleep}
                opacity={0.14}
              />
            ) : null;
          })()}
        {[bottom, (top + bottom) / 2, top].map((value) => {
          const y = 155 - ((value - bottom) / (top - bottom)) * 135;
          return (
            <React.Fragment key={value}>
              <Line x1={36} x2={468} y1={y} y2={y} stroke={C.line} />
              <SvgText
                fontFamily={font.regular}
                x={0}
                y={y + 4}
                fill={C.muted}
                fontSize={17}
              >
                {value}
              </SvgText>
            </React.Fragment>
          );
        })}
        {[first, (first + last) / 2, last].map((time, idx) => (
          <Line
            key={`grid-${idx}`}
            x1={x(time)}
            x2={x(time)}
            y1={20}
            y2={155}
            stroke={C.line}
            strokeDasharray="3 5"
          />
        ))}
        {bars.map((bar, i) => {
          const cx = x((bar.start + bar.end) / 2);
          const barWidth = Math.max(3, Math.min(10, 432 / 36 - 4));
          const height = Math.max(8, y(bar.low) - y(bar.high));
          const centerY = (y(bar.low) + y(bar.high)) / 2;
          return (
            <Rect
              key={i}
              x={Math.min(463, cx) - barWidth / 2}
              y={centerY - height / 2}
              width={barWidth}
              height={height}
              rx={barWidth / 2}
              fill={
                bandColors[
                  bar.average < limits[0] ? 0 : bar.average < limits[1] ? 1 : 2
                ]
              }
            />
          );
        })}
        <SvgText
          fontFamily={font.regular}
          x={first === last ? 252 : 36}
          y={194}
          textAnchor={first === last ? "middle" : "start"}
          fill={C.muted}
          fontSize={17}
        >
          {shortClock(first)}
        </SvgText>
        {first !== last && (
          <>
            <SvgText
              fontFamily={font.regular}
              x={252}
              y={194}
              textAnchor="middle"
              fill={C.muted}
              fontSize={17}
            >
              {shortClock((first + last) / 2)}
            </SvgText>
            <SvgText
              fontFamily={font.regular}
              x={468}
              y={194}
              textAnchor="end"
              fill={C.muted}
              fontSize={17}
            >
              {shortClock(last)}
            </SvgText>
          </>
        )}
      </Svg>
      {first !== last && (
        <>
          <Row>
            <T kind="heading">Intensity over time</T>
            <Button
              compact
              label={editing ? "Done" : "Edit ranges"}
              onPress={() => setEditing(!editing)}
            />
          </Row>
          <Svg
            width="100%"
            height={28}
            viewBox="0 0 480 28"
            preserveAspectRatio="none"
            accessibilityLabel="Heart-rate ranges over time: blue low, amber medium, red high, grey missing"
          >
            <Rect x={0} y={0} width={480} height={28} fill={bandColors[3]} />
            {timeline.map((span, i) => (
              <Rect
                key={i}
                x={((span.start - first) / Math.max(1, last - first)) * 480}
                y={0}
                width={
                  ((span.end - span.start) / Math.max(1, last - first)) * 480
                }
                height={28}
                fill={bandColors[span.band]}
              />
            ))}
          </Svg>
          <Row>
            <T kind="small">{shortClock(first)}</T>
            <T kind="small">{shortClock(last)}</T>
          </Row>
        </>
      )}
      {bandNames.map((name, i) =>
        i === 3 && !durations[3] ? null : (
          <View key={name} style={{ gap: 6 }}>
            <Row>
              <T style={{ color: i === 3 ? C.muted : bandColors[i] }}>{name}</T>
              <T kind="small">
                {ranges[i]} · {(durations[i] / 60000).toFixed(1)} min
              </T>
            </Row>
            <View
              style={{
                height: 6,
                backgroundColor: C.line,
                borderRadius: 3,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  height: 6,
                  width: `${(durations[i] / Math.max(1, last - first)) * 100}%`,
                  backgroundColor: bandColors[i],
                }}
              />
            </View>
          </View>
        ),
      )}
      {editing && (
        <Row style={{ gap: 12, alignItems: "flex-start" }}>
          <Field
            label="Medium from (bpm)"
            keyboardType="numeric"
            value={middle}
            placeholder={String(suggestedMiddle)}
            onChangeText={setMiddle}
          />
          <Field
            label="High from (bpm)"
            keyboardType="numeric"
            value={marker}
            placeholder={String(suggested)}
            onChangeText={setMarker}
          />
        </Row>
      )}
      {!validMarker && (
        <ErrorText message="Use 1–300 bpm. High must exceed Medium." />
      )}
      <T kind="small" style={{ color: C.muted }}>
        Estimated time · Chart ranges, not medical zones.
      </T>
    </View>
  );
}

export function RouteMap({
  points,
  color = metricPalette.training,
  distanceLabel,
}: {
  points: RoutePoint[];
  color?: string;
  distanceLabel?: string;
}) {
  const projected = projectRoutePoints(points, 320, 148, 18);
  if (!projected) return null;
  return (
    <View
      style={{
        backgroundColor: "#141414",
        borderWidth: 1,
        borderColor: "#2a2a2a",
        borderRadius: 20,
        padding: 12,
        gap: 8,
      }}
    >
      <Row>
        <T kind="small" style={{ color: C.muted }}>
          Route
        </T>
        {distanceLabel && (
          <T kind="small" style={{ color: C.ink }}>
            {distanceLabel}
          </T>
        )}
      </Row>
      <Svg
        width="100%"
        height={148}
        viewBox="0 0 320 148"
        accessibilityLabel="Recorded workout route map"
      >
        <Polyline
          points={projected.polyline}
          fill="none"
          stroke={color}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle
          cx={projected.start.x}
          cy={projected.start.y}
          r={4.5}
          fill={metricPalette.protein}
        />
        <Circle
          cx={projected.end.x}
          cy={projected.end.y}
          r={4.5}
          fill={color}
          stroke="#141414"
          strokeWidth={1.5}
        />
      </Svg>
    </View>
  );
}

export function WatchDetail({
  date,
  workout,
  resting,
  route,
  onOpenSession,
  onOpenServices,
  onClose,
}: {
  date: string;
  workout?: WatchWorkout;
  resting?: number;
  route?: RoutePoint[];
  onOpenSession?: (sessionId: string, sessionDate: string) => void;
  onOpenServices?: () => void;
  onClose: () => void;
}) {
  const { user } = useAccount();
  const { state } = useStore();
  const cacheAccountId = user?.uid ?? "guest";
  const chartKey = workout
    ? workoutChartKey(workout.startTime, workout.endTime)
    : date;
  const cacheScopeKey = `${cacheAccountId}:${chartKey}`;
  const [asyncCache, setAsyncCache] = useState<{
    key: string;
    data: ReturnType<typeof peekChart>;
    loaded: boolean;
  } | null>(null);
  useEffect(() => {
    let active = true;
    void readChartCache(cacheAccountId).then((charts) => {
      if (active) {
        setAsyncCache({
          key: cacheScopeKey,
          data: charts[chartKey] ?? null,
          loaded: true,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [cacheAccountId, chartKey, cacheScopeKey]);
  const cached =
    asyncCache?.key === cacheScopeKey
      ? asyncCache.data
      : peekChart(cacheAccountId, chartKey);
  const loaded = asyncCache?.key === cacheScopeKey ? asyncCache.loaded : false;
  const samples = cached?.samples;
  const routePoints = route ?? cached?.route;
  const dateLabel = new Date(date + "T12:00:00").toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
  const avgHr = workout?.averageHeartRate ?? workout?.heartRate?.average ?? null;
  const peakHr =
    workout?.heartRate?.peak ??
    (samples?.length
      ? samples.reduce((n, p) => Math.max(n, p.bpm), 0)
      : null);
  const lowHr = samples?.length
    ? samples.reduce((n, p) => Math.min(n, p.bpm), 300)
    : null;
  const category = workout ? watchCategory(workout) : null;
  const matchedSession = workout ? matchedStrengthSession(state, workout) : null;
  const maxHr = effectiveMaxHeartRate(state.profile, date);
  const peakPct = peakHr != null ? Math.round((peakHr / maxHr) * 100) : null;
  const rhrDelta = !workout ? restingHeartDelta(state, date, resting) : null;
  const burnRate = workout
    ? formatBurnRate(workout.caloriesKcal, workout.durationMinutes)
    : null;
  const hrRecovery = heartRateRecovery(samples);
  const hrChange = sessionHeartChange(samples);
  const splits =
    category === "run" || category === "walk" || category === "cycle"
      ? computeKilometerSplits(routePoints, samples)
      : [];
  const fastestSplit = splits.length
    ? splits.reduce((min, s) => Math.min(min, s.seconds), Infinity)
    : null;

  const stats: { label: string; value: string; sub?: string; dot: string }[] =
    [];
  if (workout && category) {
    const durationSub =
      workout.elapsedMinutes && workout.elapsedMinutes > workout.durationMinutes
        ? `${workout.elapsedMinutes} min total`
        : undefined;
    const distance =
      workout.distanceMeters && workout.distanceMeters > 0
        ? formatDistance(workout.distanceMeters, category === "swim")
        : null;
    const pace =
      workout.distanceMeters && workout.distanceMeters > 0
        ? formatPace(
            workout.durationMinutes,
            workout.distanceMeters,
            category === "swim",
          )
        : null;
    const speed =
      workout.distanceMeters && workout.distanceMeters > 0
        ? formatSpeed(workout.durationMinutes, workout.distanceMeters)
        : null;

    if (category === "run" || category === "walk") {
      if (distance)
        stats.push({
          label: "Distance",
          value: distance,
          sub:
            workout.elevationGainMeters != null
              ? `+${workout.elevationGainMeters} m elev`
              : undefined,
          dot:
            category === "run"
              ? metricPalette.workoutBurn
              : metricPalette.protein,
        });
      if (pace)
        stats.push({
          label: "Avg pace",
          value: pace,
          dot: metricPalette.nutrition,
        });
      stats.push({
        label: "Duration",
        value: `${workout.durationMinutes} min`,
        sub: durationSub,
        dot: metricPalette.training,
      });
      if (workout.steps)
        stats.push({
          label: "Steps",
          value: workout.steps.toLocaleString(),
          dot: metricPalette.protein,
        });
      stats.push({
        label: "Avg HR",
        value: avgHr == null ? "—" : `${avgHr} bpm`,
        sub: peakHr != null ? `Peak ${peakHr}` : undefined,
        dot: metricPalette.heartRate,
      });
      if (workout.caloriesKcal != null)
        stats.push({
          label: "Calories",
          value: `${Math.round(workout.caloriesKcal)} kcal`,
          dot: metricPalette.workoutBurn,
        });
    } else if (category === "cycle") {
      if (distance)
        stats.push({
          label: "Distance",
          value: distance,
          sub:
            workout.elevationGainMeters != null
              ? `+${workout.elevationGainMeters} m elev`
              : undefined,
          dot: metricPalette.weight,
        });
      if (speed)
        stats.push({
          label: "Avg speed",
          value: speed,
          dot: metricPalette.nutrition,
        });
      stats.push({
        label: "Duration",
        value: `${workout.durationMinutes} min`,
        sub: durationSub,
        dot: metricPalette.training,
      });
      stats.push({
        label: "Avg HR",
        value: avgHr == null ? "—" : `${avgHr} bpm`,
        sub: peakHr != null ? `Peak ${peakHr}` : undefined,
        dot: metricPalette.heartRate,
      });
      if (workout.caloriesKcal != null)
        stats.push({
          label: "Calories",
          value: `${Math.round(workout.caloriesKcal)} kcal`,
          dot: metricPalette.workoutBurn,
        });
    } else if (category === "swim") {
      if (distance)
        stats.push({
          label: "Distance",
          value: distance,
          dot: metricPalette.heartRate,
        });
      if (pace)
        stats.push({
          label: "Avg pace",
          value: pace,
          dot: metricPalette.nutrition,
        });
      stats.push({
        label: "Duration",
        value: `${workout.durationMinutes} min`,
        sub: durationSub,
        dot: metricPalette.training,
      });
      stats.push({
        label: "Calories",
        value:
          workout.caloriesKcal == null
            ? "—"
            : `${Math.round(workout.caloriesKcal)} kcal`,
        dot: metricPalette.workoutBurn,
      });
    } else if (category === "mind") {
      stats.push(
        {
          label: "Duration",
          value: `${workout.durationMinutes} min`,
          sub: durationSub,
          dot: metricPalette.sleep,
        },
        {
          label: "Lowest HR",
          value: lowHr == null ? "—" : `${lowHr} bpm`,
          sub:
            hrChange != null
              ? `${hrChange > 0 ? "+" : ""}${hrChange} bpm change`
              : undefined,
          dot: metricPalette.heartRate,
        },
        {
          label: "Avg HR",
          value: avgHr == null ? "—" : `${avgHr} bpm`,
          dot: metricPalette.sleep,
        },
        {
          label: "Calories",
          value:
            workout.caloriesKcal == null
              ? "—"
              : `${Math.round(workout.caloriesKcal)} kcal`,
          dot: metricPalette.workoutBurn,
        },
      );
    } else {
      stats.push(
        {
          label: "Duration",
          value: `${workout.durationMinutes} min`,
          sub: durationSub,
          dot: metricPalette.training,
        },
        {
          label: "Calories",
          value:
            workout.caloriesKcal == null
              ? "—"
              : `${Math.round(workout.caloriesKcal)} kcal`,
          sub: burnRate ?? undefined,
          dot: metricPalette.workoutBurn,
        },
        {
          label: "Avg HR",
          value: avgHr == null ? "—" : `${avgHr} bpm`,
          dot: metricPalette.heartRate,
        },
        {
          label: "Peak HR",
          value: peakHr == null ? "—" : `${peakHr} bpm`,
          sub:
            hrRecovery && peakPct != null
              ? `-${hrRecovery} bpm recovery · ${peakPct}% max`
              : hrRecovery
                ? `-${hrRecovery} bpm recovery`
                : peakPct != null
                  ? `${peakPct}% of ${maxHr} max`
                  : undefined,
          dot: metricPalette.nutrition,
        },
      );
    }
  }

  const statCard = {
    flexBasis: "47%" as const,
    flexGrow: 1,
    minWidth: 120,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: "#2d2d2d",
    borderRadius: 20,
    padding: 14,
    gap: 4,
  };
  return (
    <Sheet
      title={workout?.title ?? "Heart rate"}
      onClose={onClose}
      bottomSheet
    >
      <Row style={{ justifyContent: "flex-start" }}>
        {workout ? (
          <WatchActivityIcon workout={workout} />
        ) : (
          <WatchRestingHeartIcon />
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <T kind="small" style={{ color: C.muted }}>
            {workout
              ? `${dateLabel} · ${shortClock(workout.startTime)}–${shortClock(workout.endTime)} · ${healthSourceName(workout.source)}`
              : `${dateLabel} · From your watch`}
          </T>
          {cached && (
            <T kind="small" style={{ color: C.faint }}>
              Synced{" "}
              {new Date(cached.syncedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </T>
          )}
        </View>
      </Row>
      {workout ? (
        <>
          {!!routePoints?.length ? (
            <RouteMap
              points={routePoints}
              color={
                category === "walk"
                  ? metricPalette.protein
                  : category === "cycle"
                    ? metricPalette.weight
                    : metricPalette.training
              }
              distanceLabel={
                workout.distanceMeters
                  ? formatDistance(workout.distanceMeters)
                  : undefined
              }
            />
          ) : (
            loaded &&
            (category === "run" ||
              category === "walk" ||
              category === "cycle") && (
              <T kind="small" style={{ color: C.muted }}>
                No GPS route available for this workout. For outdoor routes,
                reconnect Google Health with Location access and sync again.
              </T>
            )
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {stats.map((stat) => (
              <View key={stat.label} style={statCard}>
                <Row>
                  <T kind="small" style={{ color: C.muted }}>
                    {stat.label}
                  </T>
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: stat.dot,
                    }}
                  />
                </Row>
                <T kind="heading" style={{ fontSize: 22, lineHeight: 28 }}>
                  {stat.value}
                </T>
                {stat.sub && (
                  <T kind="small" style={{ color: C.faint }}>
                    {stat.sub}
                  </T>
                )}
              </View>
            ))}
          </View>
          {matchedSession && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${matchedSession.name}`}
              disabled={!onOpenSession}
              onPress={() => {
                onClose();
                onOpenSession?.(matchedSession.id, matchedSession.date);
              }}
              style={({ pressed }) => ({
                backgroundColor: "#161616",
                borderWidth: 1,
                borderColor: "#3a2a2c",
                borderRadius: 16,
                padding: 14,
                opacity: pressed ? 0.78 : 1,
              })}
            >
              <Row>
                <View style={{ flex: 1, gap: 4 }}>
                  <T kind="small" style={{ color: metricPalette.training }}>
                    Matched Form &amp; Fuel log
                  </T>
                  <T>
                    {matchedSession.name} ·{" "}
                    {matchedSession.sets.filter((s) => s.complete).length} sets
                    logged
                  </T>
                </View>
                {onOpenSession && (
                  <ChevronRight size={18} color={metricPalette.training} />
                )}
              </Row>
            </Pressable>
          )}
          {splits.length > 0 && (
            <View
              style={{
                backgroundColor: "#141414",
                borderWidth: 1,
                borderColor: "#2a2a2a",
                borderRadius: 20,
                padding: 14,
                gap: 10,
              }}
            >
              <T kind="small" style={{ color: C.muted }}>
                1 km splits
              </T>
              {splits.map((split) => (
                <Row
                  key={split.km}
                  style={{
                    paddingVertical: 4,
                    borderTopWidth: split.km === 1 ? 0 : 1,
                    borderTopColor: "#242424",
                  }}
                >
                  <T kind="small" style={{ color: C.muted, width: 44 }}>
                    km {split.km}
                  </T>
                  <T
                    style={{
                      flex: 1,
                      color:
                        fastestSplit != null && split.seconds === fastestSplit
                          ? metricPalette.training
                          : C.ink,
                    }}
                  >
                    {split.pace}
                  </T>
                  {split.avgHr != null && (
                    <T kind="small" style={{ color: C.muted }}>
                      {split.avgHr} bpm
                    </T>
                  )}
                </Row>
              ))}
            </View>
          )}
        </>
      ) : (
        <View
          style={{
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: "#2d2d2d",
            borderRadius: 24,
            padding: 18,
            gap: 6,
          }}
        >
          <Row>
            <T kind="small" style={{ color: C.muted }}>
              Resting heart rate
            </T>
            {rhrDelta && (
              <T kind="small" style={{ color: metricPalette.heartRate }}>
                {rhrDelta.label}
              </T>
            )}
          </Row>
          <T kind="number">
            {resting == null ? "—" : resting}
            {resting != null && (
              <T kind="small" style={{ color: C.muted }}>
                {" "}
                bpm
              </T>
            )}
          </T>
        </View>
      )}
      {!cached && (
        <View style={{ gap: 10 }}>
          <T kind="small" style={{ color: C.muted }}>
            {!loaded
              ? "Opening chart…"
              : user
                ? "Sync Google Health or Health Connect once to view this chart."
                : "Sync Health Connect on Android (or sign in) to view this chart."}
          </T>
          {loaded && onOpenServices && (
            <Button
              compact
              label="Open sync settings"
              onPress={onOpenServices}
            />
          )}
        </View>
      )}
      {samples?.length === 0 && (
        <T kind="small" style={{ color: C.muted }}>
          No readings for this period.
        </T>
      )}
      {!!samples?.length && (
        <HeartTimeline
          key={samples[0].time + ":" + samples.length}
          samples={samples}
          sleepWindow={!workout ? cached?.sleepWindow : undefined}
        />
      )}
    </Sheet>
  );
}
