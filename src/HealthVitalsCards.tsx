import React, { useMemo, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Svg, {
  Circle,
  Line,
  Path,
  Polygon,
  Rect,
} from "react-native-svg";
import {
  Activity,
  ChevronRight,
  Flame,
  HeartPulse,
  Sparkles,
  Zap,
} from "./icons";
import { DailyValueChart } from "./DailyValueChart";
import type { Editor } from "./editors";
import {
  computeBodyComposition,
  computeDailyReadiness,
  computeSleepScore,
  vo2FitnessBand,
} from "./google-health-vitals";
import type { SleepDetails, SleepStageSegment } from "./health-types";
import { healthSourceName } from "./health-core";
import { metricPalette } from "./metric-palette";
import {
  type AppState,
  kgToLb,
  recoveryFor,
  shiftDate,
  sleepLabel,
  targetsFor,
  totalsFor,
} from "./model";
import { useStore } from "./store";
import { font } from "./typography";
import { Button, C, Panel, Row, Sheet, T } from "./ui";
import { WatchDetail } from "./WatchDetail";
import { restingHeartDelta } from "./watch-insights";

export type VitalSheetKind = "sleep" | "burn" | "vo2" | "heart" | "body";

type NumericPoint = { date: string; value: number | null };

function dayRecord(state: AppState, d: string) {
  return {
    gh: state.googleHealth?.days[d],
    hc: state.healthConnect?.days[d],
    rec: recoveryFor(state, d),
  };
}

function getSleepDetailsForDay(state: AppState, d: string): SleepDetails | null {
  return state.googleHealth?.days[d]?.sleepDetails ?? null;
}

function getVo2ForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.vo2Max ?? null;
}

function getHrvForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.hrv ?? null;
}

function getStepsForDay(state: AppState, d: string) {
  const fromDaily = state.googleHealth?.days[d]?.steps?.value ?? null;
  if (fromDaily !== null) return fromDaily;
  const workouts =
    state.googleHealth?.days[d]?.workouts ??
    state.healthConnect?.days[d]?.workouts ??
    [];
  const sum = workouts.reduce((acc, w) => acc + (w.steps ?? 0), 0);
  return sum > 0 ? sum : null;
}

function getAzmForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.activeZoneMinutes?.value ?? null;
}

function getSpO2ForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.spO2?.value ?? null;
}

function getRespRateForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.respiratoryRate?.value ?? null;
}

function getRhrForDay(state: AppState, d: string) {
  return (
    state.googleHealth?.days[d]?.restingHeartRate?.value ??
    state.healthConnect?.days[d]?.restingHeartRate?.value ??
    null
  );
}

function getWeightKgForDay(state: AppState, d: string) {
  return (
    state.weightHistory?.[d] ??
    state.googleHealth?.days[d]?.weightKg?.value ??
    null
  );
}

function getBodyFatForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.bodyFatPct?.value ?? null;
}

function getSkinTempForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.skinTempDeltaC?.value ?? null;
}

function getDistanceMetersForDay(state: AppState, d: string) {
  const daily = state.googleHealth?.days[d]?.distanceMeters?.value ?? null;
  if (daily !== null) return daily;
  const workouts =
    state.googleHealth?.days[d]?.workouts ??
    state.healthConnect?.days[d]?.workouts ??
    [];
  const sum = workouts.reduce((acc, w) => acc + (w.distanceMeters ?? 0), 0);
  return sum > 0 ? Math.round(sum) : null;
}

function getFloorsForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.floors?.value ?? null;
}

function getSedentaryMinutesForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.sedentaryMinutes?.value ?? null;
}

function getHrZonesForDay(state: AppState, d: string) {
  return state.googleHealth?.days[d]?.hrZoneMinutes ?? null;
}

function averageValid(values: (number | null)[]): number | null {
  const nums = values.filter((v): v is number => v !== null);
  if (!nums.length) return null;
  return nums.reduce((sum, n) => sum + n, 0) / nums.length;
}

function latestVitalWithin(
  state: AppState,
  endDate: string,
  lookbackDays: number,
  getter: (d: string) => number | null,
): { date: string; value: number } | null {
  for (let i = 0; i < lookbackDays; i++) {
    const d = shiftDate(endDate, -i);
    const val = getter(d);
    if (val !== null) return { date: d, value: val };
  }
  return null;
}

function formatClockTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Date(ms).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatShortDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function MiniTrendSparkline({
  points,
  color,
  height = 38,
}: {
  points: NumericPoint[];
  color: string;
  height?: number;
}) {
  const valid = points
    .map((p, i) => (p.value !== null ? { i, v: p.value } : null))
    .filter((x): x is { i: number; v: number } => x !== null);

  const w = 148;
  const h = height;
  const padX = 5;
  const padY = 6;

  if (valid.length === 0) {
    return (
      <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
        <Line
          x1={padX}
          y1={h / 2}
          x2={w - padX}
          y2={h / 2}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={1.5}
          strokeDasharray="3 4"
        />
      </Svg>
    );
  }

  const values = valid.map((p) => p.v);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(rawMax - rawMin, Math.max(1, Math.abs(rawMax) * 0.12));
  const min = rawMin - span * 0.15;
  const max = rawMax + span * 0.15;
  const denom = Math.max(1, points.length - 1);

  const coords = valid.map((pt) => {
    const x =
      points.length === 1
        ? w / 2
        : padX + (pt.i / denom) * (w - padX * 2);
    const y =
      h - padY - ((pt.v - min) / Math.max(0.001, max - min)) * (h - padY * 2);
    return { x, y };
  });

  if (coords.length === 1) {
    const pt = coords[0];
    return (
      <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
        <Line
          x1={padX}
          y1={pt.y}
          x2={w - padX}
          y2={pt.y}
          stroke={color}
          strokeOpacity={0.35}
          strokeWidth={1.6}
          strokeDasharray="3 4"
        />
        <Circle cx={pt.x} cy={pt.y} r={4} fill={color} />
      </Svg>
    );
  }

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");
  const areaPoints = [
    `${coords[0].x.toFixed(1)},${h - 2}`,
    ...coords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`),
    `${coords[coords.length - 1].x.toFixed(1)},${h - 2}`,
  ].join(" ");
  const last = coords[coords.length - 1];

  return (
    <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
      <Polygon points={areaPoints} fill={color} fillOpacity={0.14} />
      <Path
        d={linePath}
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx={last.x} cy={last.y} r={5.5} fill={color} fillOpacity={0.22} />
      <Circle cx={last.x} cy={last.y} r={3.2} fill={color} />
    </Svg>
  );
}

function SleepHypnogramChart({
  segments,
  bedTime,
  wakeTime,
}: {
  segments: SleepStageSegment[];
  bedTime: string | null;
  wakeTime: string | null;
}) {
  const maxEnd = Math.max(1, ...segments.map((seg) => seg.e));
  const w = 320;
  const h = 76;
  const yMap: Record<SleepStageSegment["t"], { y: number; color: string }> = {
    A: { y: 8, color: "#efa474" },
    R: { y: 26, color: "#b7a0df" },
    L: { y: 44, color: "#76c6cb" },
    D: { y: 60, color: "#6b8afd" },
  };
  return (
    <View style={{ gap: 6 }}>
      <Row>
        <T kind="small" style={{ color: C.muted, fontSize: 11.5 }}>
          Overnight sleep stages
        </T>
        <T kind="small" style={{ color: C.faint, fontSize: 11 }}>
          {formatClockTime(bedTime)} – {formatClockTime(wakeTime)}
        </T>
      </Row>
      <View
        style={{
          backgroundColor: "rgba(255,255,255,0.03)",
          borderRadius: 12,
          padding: 8,
          borderWidth: 1,
          borderColor: C.lineSubtle,
        }}
      >
        <Svg
          width="100%"
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
        >
          {[14, 32, 50, 66].map((yLine) => (
            <Line
              key={yLine}
              x1={0}
              x2={w}
              y1={yLine}
              y2={yLine}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth={1}
            />
          ))}
          {segments.map((seg, idx) => {
            const x = (seg.s / maxEnd) * w;
            const segW = Math.max(2, ((seg.e - seg.s) / maxEnd) * w);
            const meta = yMap[seg.t];
            if (!meta) return null;
            return (
              <Rect
                key={idx}
                x={x}
                y={meta.y}
                width={segW}
                height={10}
                rx={3}
                fill={meta.color}
              />
            );
          })}
        </Svg>
        <Row style={{ justifyContent: "space-between", marginTop: 4 }}>
          {[
            { label: "Awake", color: "#efa474" },
            { label: "REM", color: "#b7a0df" },
            { label: "Light", color: "#76c6cb" },
            { label: "Deep", color: "#6b8afd" },
          ].map((k) => (
            <Row key={k.label} style={{ gap: 4 }}>
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: k.color,
                }}
              />
              <T kind="small" style={{ color: C.faint, fontSize: 10 }}>
                {k.label}
              </T>
            </Row>
          ))}
        </Row>
      </View>
    </View>
  );
}

function ScoreRing({
  score,
  color,
  size = 94,
}: {
  score: number | null;
  color: string;
  size?: number;
}) {
  const strokeWidth = 8;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const ratio = score !== null ? Math.min(1, Math.max(0, score / 100)) : 0;
  const dashOffset = c * (1 - ratio);
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {ratio > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${c}`}
            strokeDashoffset={dashOffset}
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        )}
      </Svg>
      <T kind="number" style={{ fontSize: 24, lineHeight: 28, fontFamily: font.semibold }}>
        {score !== null ? score : "—"}
      </T>
      <T kind="small" style={{ color: C.muted, fontSize: 10 }}>
        / 100
      </T>
    </View>
  );
}

function StatTile({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <View
      style={{
        flexBasis: "47%",
        flexGrow: 1,
        minWidth: 130,
        backgroundColor: C.surfaceSubtle,
        borderWidth: 1,
        borderColor: C.lineSubtle,
        borderRadius: 16,
        padding: 12,
        gap: 3,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {color && (
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: color,
            }}
          />
        )}
        <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
          {label}
        </T>
      </View>
      <T
        kind="heading"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontSize: 20, lineHeight: 24, fontVariant: ["tabular-nums"] }}
      >
        {value}
      </T>
      {sub && (
        <T kind="small" style={{ color: C.faint, fontSize: 11.5 }} numberOfLines={1}>
          {sub}
        </T>
      )}
    </View>
  );
}

export function HealthVitalDetailSheet({
  kind,
  date,
  open,
  onOpenWatch,
  onClose,
}: {
  kind: VitalSheetKind;
  date: string;
  open: (editor: Editor) => void;
  onOpenWatch?: () => void;
  onClose: () => void;
}) {
  const { state } = useStore();
  const [period, setPeriod] = useState<7 | 30>(7);
  const [chartTab, setChartTab] = useState<string>("primary");

  const rec = recoveryFor(state, date);
  const target = targetsFor(state, date);
  const intake = totalsFor(state, date);
  const sleepDetails = getSleepDetailsForDay(state, date);
  const sex = state.targetPreferences?.sex ?? "male";

  const dayList = useMemo(
    () =>
      Array.from({ length: period }, (_, idx) =>
        shiftDate(date, idx - (period - 1)),
      ),
    [date, period],
  );

  const sleepInfo = useMemo(() => {
    const mins = sleepDetails?.asleepMinutes ?? rec.sleepMinutes;
    if (mins == null) return null;
    return computeSleepScore({
      asleepMinutes: mins,
      inBedMinutes: sleepDetails?.inBedMinutes,
      deepMinutes: sleepDetails?.deepMinutes,
      remMinutes: sleepDetails?.remMinutes,
      awakeMinutes: sleepDetails?.awakeMinutes,
      latencyMinutes: sleepDetails?.latencyMinutes,
      targetMinutes: target?.sleepMinutes ?? 480,
    });
  }, [sleepDetails, rec.sleepMinutes, target?.sleepMinutes]);

  const title =
    kind === "sleep"
      ? "Sleep score & stages"
      : kind === "burn"
        ? "Energy burn & activity"
        : kind === "vo2"
          ? "VO2 max & cardio fitness"
          : kind === "body"
            ? "Body composition & pace"
            : "Heart & recovery vitals";

  const weightUnit = state.preferences?.weightUnit ?? "kg";

  const sheetChart = useMemo(() => {
    if (kind === "sleep") {
      if (chartTab === "duration") {
        return {
          label: "Sleep duration",
          unit: "h",
          color: metricPalette.sleep,
          goal: target?.sleepMinutes ? target.sleepMinutes / 60 : 8,
          points: dayList.map((d) => {
            const mins =
              getSleepDetailsForDay(state, d)?.asleepMinutes ??
              recoveryFor(state, d).sleepMinutes;
            return {
              date: d,
              value: mins != null ? Math.round((mins / 60) * 10) / 10 : null,
            };
          }),
        };
      }
      return {
        label: "Sleep score",
        unit: "pts",
        color: sleepInfo?.qualityColor ?? metricPalette.sleep,
        goal: 85,
        points: dayList.map((d) => {
          const sd = getSleepDetailsForDay(state, d);
          const mins = sd?.asleepMinutes ?? recoveryFor(state, d).sleepMinutes;
          if (mins == null) return { date: d, value: null };
          return {
            date: d,
            value: computeSleepScore({
              asleepMinutes: mins,
              inBedMinutes: sd?.inBedMinutes,
              deepMinutes: sd?.deepMinutes,
              remMinutes: sd?.remMinutes,
              awakeMinutes: sd?.awakeMinutes,
              latencyMinutes: sd?.latencyMinutes,
              targetMinutes: targetsFor(state, d)?.sleepMinutes ?? 480,
            }).total,
          };
        }),
      };
    }

    if (kind === "burn") {
      if (chartTab === "active") {
        return {
          label: "Active calories",
          unit: "kcal",
          color: metricPalette.workoutBurn,
          goal: null as number | null,
          points: dayList.map((d) => ({
            date: d,
            value: recoveryFor(state, d).activeCalories,
          })),
        };
      }
      if (chartTab === "steps") {
        return {
          label: "Daily steps",
          unit: "steps",
          color: metricPalette.nutrition,
          goal: 8000,
          points: dayList.map((d) => ({
            date: d,
            value: getStepsForDay(state, d),
          })),
        };
      }
      if (chartTab === "distance") {
        return {
          label: "Distance",
          unit: "km",
          color: metricPalette.heartRate,
          goal: null as number | null,
          points: dayList.map((d) => {
            const meters = getDistanceMetersForDay(state, d);
            return {
              date: d,
              value: meters != null ? Math.round((meters / 1000) * 10) / 10 : null,
            };
          }),
        };
      }
      return {
        label: "Total energy burn",
        unit: "kcal",
        color: metricPalette.workoutBurn,
        goal: target?.totalBurnTarget ?? null,
        points: dayList.map((d) => ({
          date: d,
          value: recoveryFor(state, d).totalCalories,
        })),
      };
    }

    if (kind === "vo2") {
      return {
        label: "VO2 max",
        unit: "mL/kg/min",
        color: metricPalette.protein,
        goal: null as number | null,
        points: dayList.map((d) => ({
          date: d,
          value: getVo2ForDay(state, d)?.value ?? null,
        })),
      };
    }

    if (kind === "body") {
      if (chartTab === "fat") {
        return {
          label: "Body fat",
          unit: "%",
          color: metricPalette.nutrition,
          goal: null as number | null,
          points: dayList.map((d) => ({
            date: d,
            value: getBodyFatForDay(state, d),
          })),
        };
      }
      return {
        label: "Body weight",
        unit: weightUnit,
        color: metricPalette.weight,
        goal: null as number | null,
        points: dayList.map((d) => {
          const kg = getWeightKgForDay(state, d);
          return {
            date: d,
            value:
              kg != null
                ? weightUnit === "lb"
                  ? Math.round(kgToLb(kg) * 10) / 10
                  : kg
                : null,
          };
        }),
      };
    }

    if (chartTab === "hrv") {
      return {
        label: "HRV (RMSSD)",
        unit: "ms",
        color: metricPalette.heartRate,
        goal: null as number | null,
        points: dayList.map((d) => ({
          date: d,
          value: getHrvForDay(state, d)?.value ?? null,
        })),
      };
    }
    return {
      label: "Resting heart rate",
      unit: "bpm",
      color: metricPalette.heartRate,
      goal: null as number | null,
      points: dayList.map((d) => ({
        date: d,
        value: getRhrForDay(state, d),
      })),
    };
  }, [kind, chartTab, dayList, state, target, sleepInfo, weightUnit]);

  const asleepMin = sleepDetails?.asleepMinutes ?? rec.sleepMinutes;
  const totalBurn = rec.totalCalories;
  const activeBurn = rec.activeCalories;
  const workoutBurn = rec.workoutCalories;
  const restingBurn =
    totalBurn != null && activeBurn != null
      ? Math.max(0, Math.round(totalBurn - activeBurn))
      : null;
  const neatBurn =
    activeBurn != null && workoutBurn != null
      ? Math.max(0, Math.round(activeBurn - workoutBurn))
      : activeBurn;
  const stepsToday = getStepsForDay(state, date);
  const azmToday = getAzmForDay(state, date);
  const distMetersToday = getDistanceMetersForDay(state, date);
  const floorsToday = getFloorsForDay(state, date);
  const sedentaryToday = getSedentaryMinutesForDay(state, date);
  const hrZonesToday = getHrZonesForDay(state, date);

  const latestVo2 = latestVitalWithin(state, date, 30, (d) =>
    getVo2ForDay(state, d)?.value ?? null,
  );
  const vo2Entry = latestVo2 ? getVo2ForDay(state, latestVo2.date) : null;
  const vo2Band = latestVo2 ? vo2FitnessBand(latestVo2.value, sex) : null;
  const rhrToday = getRhrForDay(state, date);
  const rhrDelta =
    rhrToday !== null ? restingHeartDelta(state, date, rhrToday) : null;
  const hrvToday = getHrvForDay(state, date)?.value ?? null;
  const hrvBaseline = averageValid(
    Array.from({ length: 7 }, (_, i) => getHrvForDay(state, shiftDate(date, -i))?.value ?? null),
  );
  const spo2Today = getSpO2ForDay(state, date);
  const respToday = getRespRateForDay(state, date);
  const skinTempToday = getSkinTempForDay(state, date);
  const readiness = computeDailyReadiness({
    sleepScore: sleepInfo?.total,
    hrv: hrvToday,
    hrvBaseline,
    rhr: rhrToday,
    rhrBaseline: rhrDelta?.average ?? null,
    skinTempDeltaC: skinTempToday,
  });

  const latestWeight = latestVitalWithin(state, date, 30, (d) =>
    getWeightKgForDay(state, d),
  );
  const priorWeight = latestWeight
    ? latestVitalWithin(state, shiftDate(latestWeight.date, -7), 14, (d) =>
        getWeightKgForDay(state, d),
      )
    : null;
  const weeklyPaceKg =
    latestWeight && priorWeight
      ? Math.round((latestWeight.value - priorWeight.value) * 100) / 100
      : null;
  const latestBodyFat = latestVitalWithin(state, date, 30, (d) =>
    getBodyFatForDay(state, d),
  );
  const comp = computeBodyComposition(
    latestWeight?.value ?? null,
    latestBodyFat?.value ?? null,
  );
  const ghSyncTime = state.googleHealth?.syncedAt;

  return (
    <Sheet title={title} onClose={onClose} wide>
      <Row style={{ flexWrap: "wrap", gap: 8 }}>
        <T kind="small" style={{ color: C.muted }}>
          {formatShortDay(date)}
          {ghSyncTime
            ? ` · Synced ${new Date(ghSyncTime).toLocaleDateString()}`
            : ""}
        </T>
        <View
          style={{
            flexDirection: "row",
            backgroundColor: C.surfaceSubtle,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: C.lineSubtle,
            padding: 2,
            gap: 4,
          }}
        >
          {([7, 30] as const).map((days) => (
            <Button
              key={days}
              compact
              variant={period === days ? "subtle" : "ghost"}
              selected={period === days}
              label={`${days}d`}
              onPress={() => setPeriod(days)}
            />
          ))}
        </View>
      </Row>

      {kind === "sleep" && (
        <View style={{ gap: 12 }}>
          <Panel
            style={{
              padding: 16,
              borderRadius: 20,
              backgroundColor: C.surfaceSubtle,
              gap: 14,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <ScoreRing
                score={sleepInfo?.total ?? null}
                color={sleepInfo?.qualityColor ?? metricPalette.sleep}
              />
              <View style={{ flex: 1, gap: 6 }}>
                <Row style={{ justifyContent: "flex-start", gap: 8, flexWrap: "wrap" }}>
                  <View
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: "rgba(183, 160, 223, 0.16)",
                      borderWidth: 1,
                      borderColor: sleepInfo?.qualityColor ?? metricPalette.sleep,
                    }}
                  >
                    <T
                      kind="small"
                      style={{
                        color: sleepInfo?.qualityColor ?? metricPalette.sleep,
                        fontFamily: font.semibold,
                        fontSize: 12,
                      }}
                    >
                      {sleepInfo ? sleepInfo.quality : "No sleep logged"}
                    </T>
                  </View>
                  {sleepDetails?.bedTime && sleepDetails?.wakeTime && (
                    <T kind="small" style={{ color: C.muted }}>
                      {formatClockTime(sleepDetails.bedTime)} –{" "}
                      {formatClockTime(sleepDetails.wakeTime)}
                    </T>
                  )}
                </Row>

                {sleepInfo ? (
                  <View style={{ gap: 5 }}>
                    {[
                      {
                        label: "Duration",
                        score: sleepInfo.durationScore,
                        max: 50,
                        color: metricPalette.sleep,
                      },
                      {
                        label: "Deep + REM",
                        score: sleepInfo.restorativeScore,
                        max: 25,
                        color: "#7ab8ff",
                      },
                      {
                        label: "Efficiency",
                        score: sleepInfo.efficiencyScore,
                        max: 25,
                        color: metricPalette.protein,
                      },
                    ].map((pillar) => (
                      <View key={pillar.label} style={{ gap: 2 }}>
                        <Row>
                          <T kind="small" style={{ color: C.muted, fontSize: 11.5 }}>
                            {pillar.label}
                          </T>
                          <T kind="small" style={{ color: C.ink, fontSize: 11.5 }}>
                            {pillar.score}/{pillar.max}
                          </T>
                        </Row>
                        <View
                          style={{
                            height: 4,
                            borderRadius: 999,
                            backgroundColor: "rgba(255,255,255,0.08)",
                            overflow: "hidden",
                          }}
                        >
                          <View
                            style={{
                              height: 4,
                              width: `${Math.round((pillar.score / pillar.max) * 100)}%`,
                              backgroundColor: pillar.color,
                              borderRadius: 999,
                            }}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <T kind="small" style={{ color: C.muted }}>
                    Sync Google Health or log sleep duration to unlock your score and stage breakdown.
                  </T>
                )}
              </View>
            </View>
          </Panel>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <StatTile
              label="Sleep duration"
              value={sleepLabel(asleepMin)}
              sub={
                target?.sleepMinutes
                  ? `Goal ${sleepLabel(target.sleepMinutes)}`
                  : "Recommended 8h"
              }
              color={metricPalette.sleep}
            />
            <StatTile
              label="Sleep efficiency"
              value={
                sleepDetails?.efficiencyPct != null
                  ? `${sleepDetails.efficiencyPct}%`
                  : sleepInfo
                    ? `~${sleepInfo.efficiencyPct}%`
                    : "—"
              }
              sub={
                sleepDetails?.inBedMinutes
                  ? `${sleepLabel(sleepDetails.inBedMinutes)} in bed`
                  : "Asleep vs in bed"
              }
              color={metricPalette.protein}
            />
            <StatTile
              label="Deep sleep"
              value={
                sleepDetails?.deepMinutes != null
                  ? sleepLabel(sleepDetails.deepMinutes)
                  : "—"
              }
              sub={
                sleepDetails?.deepMinutes != null && asleepMin
                  ? `${Math.round((sleepDetails.deepMinutes / asleepMin) * 100)}% restorative`
                  : "Wear watch for stages"
              }
              color="#7ab8ff"
            />
            <StatTile
              label="REM sleep"
              value={
                sleepDetails?.remMinutes != null
                  ? sleepLabel(sleepDetails.remMinutes)
                  : "—"
              }
              sub={
                sleepDetails?.remMinutes != null && asleepMin
                  ? `${Math.round((sleepDetails.remMinutes / asleepMin) * 100)}% cognitive`
                  : "Wear watch for stages"
              }
              color="#b7a0df"
            />
          </View>

          {sleepDetails && (
            <Panel style={{ padding: 14, borderRadius: 18, gap: 10 }}>
              <Row>
                <T style={{ fontFamily: font.semibold }}>Sleep architecture</T>
                <T kind="small" style={{ color: C.muted }}>
                  {healthSourceName(sleepDetails.source)}
                </T>
              </Row>

              {(() => {
                const total = Math.max(
                  1,
                  (sleepDetails.deepMinutes ?? 0) +
                    (sleepDetails.remMinutes ?? 0) +
                    (sleepDetails.lightMinutes ?? 0) +
                    sleepDetails.awakeMinutes,
                );
                const hasStages =
                  sleepDetails.deepMinutes != null ||
                  sleepDetails.remMinutes != null ||
                  sleepDetails.lightMinutes != null;
                if (!hasStages) return null;
                const segments = [
                  {
                    key: "Deep",
                    mins: sleepDetails.deepMinutes ?? 0,
                    color: "#6b8afd",
                  },
                  {
                    key: "REM",
                    mins: sleepDetails.remMinutes ?? 0,
                    color: "#b7a0df",
                  },
                  {
                    key: "Light",
                    mins: sleepDetails.lightMinutes ?? 0,
                    color: "#76c6cb",
                  },
                  {
                    key: "Awake",
                    mins: sleepDetails.awakeMinutes,
                    color: "#efa474",
                  },
                ];
                return (
                  <View
                    style={{
                      flexDirection: "row",
                      height: 10,
                      borderRadius: 999,
                      overflow: "hidden",
                      backgroundColor: "rgba(255,255,255,0.08)",
                    }}
                  >
                    {segments
                      .filter((s) => s.mins > 0)
                      .map((s) => (
                        <View
                          key={s.key}
                          style={{
                            width: `${(s.mins / total) * 100}%`,
                            backgroundColor: s.color,
                            height: 10,
                          }}
                        />
                      ))}
                  </View>
                );
              })()}

              {[
                {
                  label: "Light sleep",
                  val:
                    sleepDetails.lightMinutes != null
                      ? sleepLabel(sleepDetails.lightMinutes)
                      : "—",
                  color: "#76c6cb",
                },
                {
                  label: "Awake time",
                  val: sleepLabel(sleepDetails.awakeMinutes),
                  color: "#efa474",
                },
                {
                  label: "Time to fall asleep",
                  val:
                    sleepDetails.latencyMinutes != null
                      ? `${sleepDetails.latencyMinutes} min`
                      : "—",
                  color: C.muted,
                },
              ].map((row, idx, arr) => (
                <Row
                  key={row.label}
                  style={{
                    paddingVertical: 6,
                    borderBottomWidth: idx === arr.length - 1 ? 0 : 1,
                    borderBottomColor: "#222222",
                  }}
                >
                  <Row style={{ gap: 8 }}>
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 4,
                        backgroundColor: row.color,
                      }}
                    />
                    <T kind="small" style={{ color: C.muted }}>
                      {row.label}
                    </T>
                  </Row>
                  <T kind="small" style={{ color: C.ink, fontFamily: font.medium }}>
                    {row.val}
                  </T>
                </Row>
              ))}

              {sleepDetails.hypnogram && sleepDetails.hypnogram.length > 0 && (
                <SleepHypnogramChart
                  segments={sleepDetails.hypnogram}
                  bedTime={sleepDetails.bedTime}
                  wakeTime={sleepDetails.wakeTime}
                />
              )}
            </Panel>
          )}

          <Row style={{ justifyContent: "flex-start", gap: 6 }}>
            {[
              { id: "primary", label: "Score trend" },
              { id: "duration", label: "Hours slept" },
            ].map((tab) => (
              <Button
                key={tab.id}
                compact
                variant={chartTab === tab.id ? "subtle" : "ghost"}
                selected={chartTab === tab.id}
                label={tab.label}
                onPress={() => setChartTab(tab.id)}
              />
            ))}
          </Row>
        </View>
      )}

      {kind === "burn" && (
        <View style={{ gap: 12 }}>
          <Panel
            style={{
              padding: 16,
              borderRadius: 20,
              backgroundColor: C.surfaceSubtle,
              gap: 10,
            }}
          >
            <Row>
              <View style={{ gap: 2 }}>
                <T kind="small" style={{ color: C.muted }}>
                  Total energy expenditure
                </T>
                <T kind="number" style={{ fontSize: 30, lineHeight: 34 }}>
                  {totalBurn != null ? totalBurn.toLocaleString() : "—"}
                  <T kind="small" style={{ color: C.muted }}>
                    {" "}
                    kcal
                  </T>
                </T>
              </View>
              {totalBurn != null && intake.calories > 0 && (
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <T kind="small" style={{ color: C.muted }}>
                    Net balance
                  </T>
                  <T
                    style={{
                      fontFamily: font.semibold,
                      color:
                        Math.round(intake.calories - totalBurn) >= 0
                          ? metricPalette.protein
                          : metricPalette.workoutBurn,
                    }}
                  >
                    {Math.round(intake.calories - totalBurn) > 0 ? "+" : ""}
                    {Math.round(intake.calories - totalBurn).toLocaleString()} kcal
                  </T>
                </View>
              )}
            </Row>

            {totalBurn != null && totalBurn > 0 && activeBurn != null && (
              <View style={{ gap: 6 }}>
                <View
                  style={{
                    flexDirection: "row",
                    height: 10,
                    borderRadius: 999,
                    overflow: "hidden",
                    backgroundColor: "rgba(255,255,255,0.08)",
                  }}
                >
                  {restingBurn != null && restingBurn > 0 && (
                    <View
                      style={{
                        width: `${(restingBurn / totalBurn) * 100}%`,
                        backgroundColor: "#6e737b",
                      }}
                    />
                  )}
                  {(neatBurn ?? 0) > 0 && (
                    <View
                      style={{
                        width: `${((neatBurn ?? 0) / totalBurn) * 100}%`,
                        backgroundColor: metricPalette.nutrition,
                      }}
                    />
                  )}
                  {(workoutBurn ?? 0) > 0 && (
                    <View
                      style={{
                        width: `${((workoutBurn ?? 0) / totalBurn) * 100}%`,
                        backgroundColor: metricPalette.training,
                      }}
                    />
                  )}
                </View>
                <T kind="small" style={{ color: C.muted, fontSize: 11.5 }}>
                  {restingBurn != null ? `Resting ${restingBurn} kcal · ` : ""}
                  Active {activeBurn} kcal
                  {workoutBurn != null ? ` (${workoutBurn} kcal workouts)` : ""}
                </T>
              </View>
            )}
          </Panel>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <StatTile
              label="Active burn"
              value={activeBurn != null ? `${activeBurn.toLocaleString()} kcal` : "—"}
              sub={
                target?.workoutBurnTarget
                  ? `Workout goal ${target.workoutBurnTarget} kcal`
                  : "Movement + exercise"
              }
              color={metricPalette.workoutBurn}
            />
            <StatTile
              label="Workout burn"
              value={workoutBurn != null ? `${workoutBurn.toLocaleString()} kcal` : "—"}
              sub="Synced watch sessions"
              color={metricPalette.training}
            />
            <StatTile
              label="Daily steps"
              value={stepsToday != null ? stepsToday.toLocaleString() : "—"}
              sub="Google Health steps"
              color={metricPalette.nutrition}
            />
            <StatTile
              label="Active zone min"
              value={azmToday != null ? `${azmToday} min` : "—"}
              sub="Moderate & vigorous"
              color={metricPalette.protein}
            />
            <StatTile
              label="Distance"
              value={
                distMetersToday != null
                  ? `${(distMetersToday / 1000).toFixed(1)} km`
                  : "—"
              }
              sub={floorsToday != null ? `${floorsToday} floors climbed` : "Walking & workouts"}
              color={metricPalette.heartRate}
            />
            <StatTile
              label="Sedentary time"
              value={sedentaryToday != null ? sleepLabel(sedentaryToday) : "—"}
              sub="Daily inactive time"
              color={C.muted}
            />
          </View>

          {hrZonesToday && (
            <Panel style={{ padding: 14, borderRadius: 18, gap: 8 }}>
              <Row>
                <T style={{ fontFamily: font.semibold }}>Heart-rate zones</T>
                <T kind="small" style={{ color: C.muted }}>
                  {hrZonesToday.fatBurn + hrZonesToday.cardio + hrZonesToday.peak} min total
                </T>
              </Row>
              {(() => {
                const sum = Math.max(
                  1,
                  hrZonesToday.fatBurn + hrZonesToday.cardio + hrZonesToday.peak,
                );
                return (
                  <View
                    style={{
                      flexDirection: "row",
                      height: 10,
                      borderRadius: 999,
                      overflow: "hidden",
                      backgroundColor: "rgba(255,255,255,0.08)",
                    }}
                  >
                    {hrZonesToday.fatBurn > 0 && (
                      <View
                        style={{
                          width: `${(hrZonesToday.fatBurn / sum) * 100}%`,
                          backgroundColor: metricPalette.protein,
                        }}
                      />
                    )}
                    {hrZonesToday.cardio > 0 && (
                      <View
                        style={{
                          width: `${(hrZonesToday.cardio / sum) * 100}%`,
                          backgroundColor: metricPalette.nutrition,
                        }}
                      />
                    )}
                    {hrZonesToday.peak > 0 && (
                      <View
                        style={{
                          width: `${(hrZonesToday.peak / sum) * 100}%`,
                          backgroundColor: metricPalette.training,
                        }}
                      />
                    )}
                  </View>
                );
              })()}
              <T kind="small" style={{ color: C.muted, fontSize: 11.5 }}>
                Fat Burn {hrZonesToday.fatBurn}m · Cardio {hrZonesToday.cardio}m · Peak{" "}
                {hrZonesToday.peak}m
              </T>
            </Panel>
          )}

          <Row style={{ justifyContent: "flex-start", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "primary", label: "Total burn" },
              { id: "active", label: "Active burn" },
              { id: "steps", label: "Steps" },
              { id: "distance", label: "Distance" },
            ].map((tab) => (
              <Button
                key={tab.id}
                compact
                variant={chartTab === tab.id ? "subtle" : "ghost"}
                selected={chartTab === tab.id}
                label={tab.label}
                onPress={() => setChartTab(tab.id)}
              />
            ))}
          </Row>
        </View>
      )}

      {kind === "vo2" && (
        <View style={{ gap: 12 }}>
          <Panel
            style={{
              padding: 16,
              borderRadius: 20,
              backgroundColor: C.surfaceSubtle,
              gap: 12,
            }}
          >
            <Row>
              <View style={{ gap: 2 }}>
                <T kind="small" style={{ color: C.muted }}>
                  Cardio fitness (VO2 max)
                </T>
                <T kind="number" style={{ fontSize: 32, lineHeight: 36 }}>
                  {latestVo2 ? latestVo2.value.toFixed(1) : "—"}
                  <T kind="small" style={{ color: C.muted }}>
                    {" "}
                    mL/kg/min
                  </T>
                </T>
              </View>
              {vo2Band && (
                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: "rgba(141, 207, 165, 0.14)",
                    borderWidth: 1,
                    borderColor: vo2Band.color,
                  }}
                >
                  <T
                    kind="small"
                    style={{
                      color: vo2Band.color,
                      fontFamily: font.semibold,
                    }}
                  >
                    {vo2Band.label}
                  </T>
                </View>
              )}
            </Row>

            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {(["Fair", "Good", "Excellent", "Superior"] as const).map(
                  (tier, idx) => {
                    const active = vo2Band?.index === idx;
                    const colors = ["#efa474", "#e6bc72", "#76c6cb", "#8dcfa5"];
                    return (
                      <View key={tier} style={{ flex: 1, gap: 4 }}>
                        <View
                          style={{
                            height: 6,
                            borderRadius: 999,
                            backgroundColor: active
                              ? colors[idx]
                              : "rgba(255,255,255,0.1)",
                          }}
                        />
                        <T
                          kind="small"
                          style={{
                            fontSize: 10.5,
                            textAlign: "center",
                            color: active ? colors[idx] : C.faint,
                            fontFamily: active ? font.semibold : font.regular,
                          }}
                        >
                          {tier}
                        </T>
                      </View>
                    );
                  },
                )}
              </View>
              <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
                {latestVo2
                  ? `Latest reading on ${formatShortDay(latestVo2.date)}${vo2Entry?.level ? ` (${vo2Entry.level.replace(/_/g, " ").toLowerCase()})` : ""}. Higher VO2 max speeds recovery between heavy compound sets.`
                  : "Record an outdoor run/walk with GPS + heart rate or sync Google Health to populate VO2 max."}
              </T>
            </View>
          </Panel>
        </View>
      )}

      {kind === "body" && (
        <View style={{ gap: 12 }}>
          <Panel
            style={{
              padding: 16,
              borderRadius: 20,
              backgroundColor: C.surfaceSubtle,
              gap: 10,
            }}
          >
            <Row>
              <View style={{ gap: 2 }}>
                <T kind="small" style={{ color: C.muted }}>
                  Current body weight
                </T>
                <T kind="number" style={{ fontSize: 32, lineHeight: 36 }}>
                  {latestWeight
                    ? (weightUnit === "lb"
                        ? kgToLb(latestWeight.value)
                        : latestWeight.value
                      ).toFixed(1)
                    : "—"}
                  <T kind="small" style={{ color: C.muted }}>
                    {" "}
                    {weightUnit}
                  </T>
                </T>
              </View>
              {weeklyPaceKg !== null && (
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <T kind="small" style={{ color: C.muted }}>
                    Weekly pace
                  </T>
                  <T
                    style={{
                      fontFamily: font.semibold,
                      color:
                        weeklyPaceKg >= 0.1 && weeklyPaceKg <= 0.45
                          ? metricPalette.protein
                          : metricPalette.nutrition,
                    }}
                  >
                    {weeklyPaceKg > 0 ? "+" : ""}
                    {weightUnit === "lb"
                      ? (Math.round(kgToLb(weeklyPaceKg) * 10) / 10).toFixed(1)
                      : weeklyPaceKg.toFixed(2)}{" "}
                    {weightUnit}/wk
                  </T>
                </View>
              )}
            </Row>

            {comp.leanMassKg !== null &&
              comp.fatMassKg !== null &&
              latestWeight &&
              latestWeight.value > 0 && (
              <View style={{ gap: 6 }}>
                <View
                  style={{
                    flexDirection: "row",
                    height: 10,
                    borderRadius: 999,
                    overflow: "hidden",
                    backgroundColor: "rgba(255,255,255,0.08)",
                  }}
                >
                  <View
                    style={{
                      width: `${(comp.leanMassKg / latestWeight.value) * 100}%`,
                      backgroundColor: metricPalette.weight,
                    }}
                  />
                  <View
                    style={{
                      width: `${(comp.fatMassKg / latestWeight.value) * 100}%`,
                      backgroundColor: metricPalette.nutrition,
                    }}
                  />
                </View>
                <T kind="small" style={{ color: C.muted, fontSize: 11.5 }}>
                  Lean mass{" "}
                  {(weightUnit === "lb" ? kgToLb(comp.leanMassKg) : comp.leanMassKg).toFixed(1)}{" "}
                  {weightUnit} · Fat mass{" "}
                  {(weightUnit === "lb" ? kgToLb(comp.fatMassKg) : comp.fatMassKg).toFixed(1)}{" "}
                  {weightUnit}
                </T>
              </View>
            )}
          </Panel>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <StatTile
              label="Body fat"
              value={latestBodyFat ? `${latestBodyFat.value.toFixed(1)}%` : "—"}
              sub={
                latestBodyFat
                  ? formatShortDay(latestBodyFat.date)
                  : "Sync smart scale"
              }
              color={metricPalette.nutrition}
            />
            <StatTile
              label="Lean mass"
              value={
                comp.leanMassKg !== null
                  ? `${(weightUnit === "lb" ? kgToLb(comp.leanMassKg) : comp.leanMassKg).toFixed(1)} ${weightUnit}`
                  : "—"
              }
              sub="Muscle, bone & water"
              color={metricPalette.weight}
            />
          </View>

          <Row style={{ justifyContent: "flex-start", gap: 6 }}>
            {[
              { id: "primary", label: "Weight trend" },
              { id: "fat", label: "Body fat %" },
            ].map((tab) => (
              <Button
                key={tab.id}
                compact
                variant={chartTab === tab.id ? "subtle" : "ghost"}
                selected={chartTab === tab.id}
                label={tab.label}
                onPress={() => setChartTab(tab.id)}
              />
            ))}
          </Row>
        </View>
      )}

      {kind === "heart" && (
        <View style={{ gap: 12 }}>
          {readiness && (
            <Panel
              style={{
                padding: 14,
                borderRadius: 18,
                backgroundColor: C.surfaceSubtle,
                gap: 6,
              }}
            >
              <Row>
                <T style={{ fontFamily: font.semibold }}>
                  Daily readiness · {readiness.score}/100
                </T>
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: readiness.color,
                    backgroundColor: "rgba(255,255,255,0.04)",
                  }}
                >
                  <T
                    kind="small"
                    style={{ color: readiness.color, fontFamily: font.semibold }}
                  >
                    {readiness.label}
                  </T>
                </View>
              </Row>
              <T kind="small" style={{ color: C.muted }}>
                {readiness.summary}
              </T>
            </Panel>
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <StatTile
              label="Resting HR"
              value={rhrToday !== null ? `${rhrToday} bpm` : "—"}
              sub={
                rhrDelta
                  ? `7d avg ${rhrDelta.average} bpm`
                  : "Overnight baseline"
              }
              color={metricPalette.heartRate}
            />
            <StatTile
              label="HRV (RMSSD)"
              value={hrvToday !== null ? `${hrvToday} ms` : "—"}
              sub="Autonomic recovery"
              color="#7ab8ff"
            />
            <StatTile
              label="Blood oxygen"
              value={spo2Today !== null ? `${spo2Today}%` : "—"}
              sub="Overnight SpO2"
              color={metricPalette.protein}
            />
            <StatTile
              label="Skin temp"
              value={
                skinTempToday !== null
                  ? `${skinTempToday > 0 ? "+" : ""}${skinTempToday.toFixed(1)}°C`
                  : "—"
              }
              sub={
                respToday !== null
                  ? `Breathing ${respToday} br/m`
                  : "Sleep baseline delta"
              }
              color={metricPalette.sleep}
            />
          </View>

          <Row style={{ justifyContent: "flex-start", gap: 6 }}>
            {[
              { id: "primary", label: "Resting HR" },
              { id: "hrv", label: "HRV (ms)" },
            ].map((tab) => (
              <Button
                key={tab.id}
                compact
                variant={chartTab === tab.id ? "subtle" : "ghost"}
                selected={chartTab === tab.id}
                label={tab.label}
                onPress={() => setChartTab(tab.id)}
              />
            ))}
          </Row>
        </View>
      )}

      <Panel style={{ padding: 14, borderRadius: 18, gap: 8 }}>
        <Row>
          <T kind="small" style={{ color: C.muted }}>
            {sheetChart.label} ({period} days)
          </T>
          {sheetChart.goal != null && (
            <T kind="small" style={{ color: sheetChart.color }}>
              Goal {sheetChart.goal} {sheetChart.unit}
            </T>
          )}
        </Row>
        {sheetChart.points.some((p) => p.value !== null) ? (
          <DailyValueChart
            key={`${kind}:${chartTab}:${date}:${period}`}
            points={sheetChart.points}
            label={sheetChart.label}
            color={sheetChart.color}
            unit={sheetChart.unit}
            goal={sheetChart.goal}
          />
        ) : (
          <T kind="small" style={{ color: C.muted }}>
            No {sheetChart.label.toLowerCase()} readings recorded in this {period}-day window.
          </T>
        )}
      </Panel>

      <Row style={{ flexWrap: "wrap", gap: 8, justifyContent: "flex-start" }}>
        {kind === "sleep" && (
          <Button
            compact
            variant="subtle"
            label="Edit sleep manually"
            onPress={() => {
              onClose();
              open({ kind: "recovery", date });
            }}
          />
        )}
        {kind === "heart" && onOpenWatch && (
          <Button
            compact
            variant="subtle"
            label="24h HR timeline"
            onPress={() => {
              onClose();
              onOpenWatch();
            }}
          />
        )}
        {kind === "body" && (
          <Button
            compact
            variant="subtle"
            label="Log weigh-in"
            onPress={() => {
              onClose();
              open({ kind: "weighIn", date });
            }}
          />
        )}
        <Button
          compact
          variant="subtle"
          label="Google Health sync"
          onPress={() => {
            onClose();
            open({ kind: "services", date });
          }}
        />
      </Row>
    </Sheet>
  );
}

function formatSyncedAgo(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

export function HealthVitalsSection({
  date,
  open,
}: {
  date: string;
  setDate: (date: string) => void;
  open: (editor: Editor) => void;
}) {
  const { state } = useStore();
  const wide = useWindowDimensions().width >= 800;
  const [activeSheet, setActiveSheet] = useState<VitalSheetKind | null>(null);
  const [watchOpen, setWatchOpen] = useState(false);

  const lastSyncedAt = Math.max(
    state.healthConnect?.syncedAt ?? 0,
    state.googleHealth?.syncedAt ?? 0,
  );
  const syncedLabel = lastSyncedAt > 0 ? formatSyncedAgo(lastSyncedAt) : null;

  const rec = recoveryFor(state, date);
  const target = targetsFor(state, date);
  const intake = totalsFor(state, date);
  const sleepDetails = getSleepDetailsForDay(state, date);
  const sex = state.targetPreferences?.sex ?? "male";

  const weekDatesList = useMemo(
    () => Array.from({ length: 7 }, (_, i) => shiftDate(date, i - 6)),
    [date],
  );

  // 1. Sleep Score card
  const sleepMins = sleepDetails?.asleepMinutes ?? rec.sleepMinutes;
  const sleepScore =
    sleepMins != null
      ? computeSleepScore({
          asleepMinutes: sleepMins,
          inBedMinutes: sleepDetails?.inBedMinutes,
          deepMinutes: sleepDetails?.deepMinutes,
          remMinutes: sleepDetails?.remMinutes,
          awakeMinutes: sleepDetails?.awakeMinutes,
          latencyMinutes: sleepDetails?.latencyMinutes,
          targetMinutes: target?.sleepMinutes ?? 480,
        })
      : null;
  const sleepSpark = useMemo(
    () =>
      weekDatesList.map((d) => {
        const sd = getSleepDetailsForDay(state, d);
        const mins = sd?.asleepMinutes ?? recoveryFor(state, d).sleepMinutes;
        if (mins == null) return { date: d, value: null };
        return {
          date: d,
          value: computeSleepScore({
            asleepMinutes: mins,
            inBedMinutes: sd?.inBedMinutes,
            deepMinutes: sd?.deepMinutes,
            remMinutes: sd?.remMinutes,
            awakeMinutes: sd?.awakeMinutes,
            latencyMinutes: sd?.latencyMinutes,
            targetMinutes: targetsFor(state, d)?.sleepMinutes ?? 480,
          }).total,
        };
      }),
    [weekDatesList, state],
  );

  // 2. Energy Burn card
  const burnValue = rec.totalCalories ?? rec.activeCalories ?? rec.workoutCalories;
  const burnSpark = useMemo(
    () =>
      weekDatesList.map((d) => {
        const r = dayRecord(state, d).rec;
        return {
          date: d,
          value: r.totalCalories ?? r.activeCalories ?? r.workoutCalories,
        };
      }),
    [weekDatesList, state],
  );
  const stepsToday = getStepsForDay(state, date);

  // 3. VO2 Max card (uses 30-day lookback since watches update VO2 max intermittently)
  const latestVo2 = useMemo(
    () =>
      latestVitalWithin(state, date, 30, (d) => getVo2ForDay(state, d)?.value ?? null),
    [state, date],
  );
  const vo2Band = latestVo2 ? vo2FitnessBand(latestVo2.value, sex) : null;
  const vo2Spark = useMemo(() => {
    const last14 = Array.from({ length: 14 }, (_, i) => shiftDate(date, i - 13)).map(
      (d) => ({
        date: d,
        value: getVo2ForDay(state, d)?.value ?? null,
      }),
    );
    const firstValid = last14.findIndex((p) => p.value !== null);
    return firstValid >= 0 ? last14.slice(firstValid) : last14;
  }, [state, date]);

  // 4. Heart & Recovery card
  const hrvToday = getHrvForDay(state, date)?.value ?? null;
  const rhrToday = getRhrForDay(state, date);
  const spo2Today = getSpO2ForDay(state, date);
  const respToday = getRespRateForDay(state, date);
  const skinTempToday = getSkinTempForDay(state, date);
  const rhrDelta =
    rhrToday !== null ? restingHeartDelta(state, date, rhrToday) : null;
  const hrvBaseline = averageValid(
    weekDatesList.map((d) => getHrvForDay(state, d)?.value ?? null),
  );
  const readiness = computeDailyReadiness({
    sleepScore: sleepScore?.total,
    hrv: hrvToday,
    hrvBaseline,
    rhr: rhrToday,
    rhrBaseline: rhrDelta?.average ?? null,
    skinTempDeltaC: skinTempToday,
  });
  const heartSpark = weekDatesList.map((d) => ({
    date: d,
    value:
      hrvToday !== null
        ? (getHrvForDay(state, d)?.value ?? null)
        : getRhrForDay(state, d),
  }));

  // 5. Body composition card (weight + body fat % + lean mass)
  const weightUnit = state.preferences?.weightUnit ?? "kg";
  const latestWeight = useMemo(
    () => latestVitalWithin(state, date, 30, (d) => getWeightKgForDay(state, d)),
    [state, date],
  );
  const latestBodyFat = useMemo(
    () => latestVitalWithin(state, date, 30, (d) => getBodyFatForDay(state, d)),
    [state, date],
  );
  const bodyComp = computeBodyComposition(
    latestWeight?.value ?? null,
    latestBodyFat?.value ?? null,
  );
  const weightSpark = useMemo(() => {
    const last14 = Array.from({ length: 14 }, (_, i) => shiftDate(date, i - 13)).map(
      (d) => ({
        date: d,
        value: getWeightKgForDay(state, d),
      }),
    );
    const first = last14.findIndex((p) => p.value !== null);
    return first >= 0 ? last14.slice(first) : last14;
  }, [state, date]);

  const cardStyle = {
    flexBasis: (wide ? "23%" : "47%") as "23%" | "47%",
    flexGrow: 1,
    minWidth: 145,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.lineSubtle,
    borderRadius: 20,
    padding: 14,
    gap: 8,
    justifyContent: "space-between" as const,
  };

  return (
    <View style={{ gap: 12 }}>
      {activeSheet && (
        <HealthVitalDetailSheet
          kind={activeSheet}
          date={date}
          open={open}
          onOpenWatch={() => {
            setActiveSheet(null);
            setWatchOpen(true);
          }}
          onClose={() => setActiveSheet(null)}
        />
      )}
      {!activeSheet && watchOpen && (
        <WatchDetail
          date={date}
          resting={rhrToday ?? undefined}
          onOpenServices={() => {
            setWatchOpen(false);
            open({ kind: "services", date });
          }}
          onClose={() => setWatchOpen(false)}
        />
      )}

      <Row style={{ alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Row style={{ justifyContent: "flex-start", gap: 8, flexWrap: "wrap" }}>
            <T kind="heading">Health & vitals</T>
            {syncedLabel && (
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "rgba(141, 207, 165, 0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(141, 207, 165, 0.28)",
                }}
              >
                <T
                  kind="small"
                  style={{
                    color: "#8dcfa5",
                    fontSize: 11,
                    lineHeight: 14,
                    fontFamily: font.medium,
                  }}
                >
                  Synced {syncedLabel}
                </T>
              </View>
            )}
          </Row>
          <T kind="small" style={{ color: C.muted }}>
            Tap any card for stage, VO2 max & recovery details
          </T>
        </View>
        <Button
          compact
          variant="subtle"
          label={state.googleHealth ? "Sync" : "Connect"}
          onPress={() => open({ kind: "services", date })}
        />
      </Row>

      {readiness && (
        <View testID="daily-readiness-banner">
          <Panel
            style={{
              padding: 13,
              borderRadius: 18,
              backgroundColor: C.surfaceSubtle,
              gap: 4,
            }}
          >
            <Row>
              <T style={{ fontFamily: font.semibold, fontSize: 14 }}>
                Daily readiness · {readiness.score}/100
              </T>
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: readiness.color,
                }}
              >
                <T
                  kind="small"
                  style={{
                    color: readiness.color,
                    fontSize: 11,
                    fontFamily: font.semibold,
                  }}
                >
                  {readiness.label}
                </T>
              </View>
            </Row>
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              {readiness.summary}
            </T>
          </Panel>
        </View>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {/* 1. Sleep Score */}
        <Pressable
          testID="vital-card-sleep"
          accessibilityRole="button"
          accessibilityLabel={`Sleep score ${sleepScore ? sleepScore.total : "not recorded"}, tap for sleep stages`}
          onPress={() => setActiveSheet("sleep")}
          style={({ pressed }) => [cardStyle, pressed && { opacity: 0.84 }]}
        >
          <Row>
            <Row style={{ gap: 6, flexShrink: 1 }}>
              <Sparkles size={13} color={metricPalette.sleep} />
              <T kind="small" numberOfLines={1} style={{ color: C.muted, flexShrink: 1 }}>
                Sleep score
              </T>
            </Row>
            <ChevronRight size={14} color={C.faint} />
          </Row>

          <Row style={{ alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
            <T kind="heading" style={{ fontSize: 26, lineHeight: 30 }}>
              {sleepScore ? sleepScore.total : "—"}
            </T>
            {sleepScore && (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "rgba(183, 160, 223, 0.14)",
                }}
              >
                <T
                  kind="small"
                  style={{
                    color: sleepScore.qualityColor,
                    fontSize: 10.5,
                    fontFamily: font.semibold,
                  }}
                >
                  {sleepScore.quality}
                </T>
              </View>
            )}
          </Row>

          <MiniTrendSparkline
            points={sleepSpark}
            color={sleepScore?.qualityColor ?? metricPalette.sleep}
          />

          <T kind="small" style={{ color: C.faint, fontSize: 11.5 }} numberOfLines={1}>
            {sleepMins != null
              ? `${sleepLabel(sleepMins)}${sleepDetails?.efficiencyPct != null ? ` · ${sleepDetails.efficiencyPct}% eff` : ""}`
              : "Tap to log or sync"}
          </T>
        </Pressable>

        {/* 2. Energy Burn */}
        <Pressable
          testID="vital-card-burn"
          accessibilityRole="button"
          accessibilityLabel={`Energy burn ${burnValue ?? "not recorded"} kcal, tap for breakdown`}
          onPress={() => setActiveSheet("burn")}
          style={({ pressed }) => [cardStyle, pressed && { opacity: 0.84 }]}
        >
          <Row>
            <Row style={{ gap: 6, flexShrink: 1 }}>
              <Flame size={13} color={metricPalette.workoutBurn} />
              <T kind="small" numberOfLines={1} style={{ color: C.muted, flexShrink: 1 }}>
                Energy burn
              </T>
            </Row>
            <ChevronRight size={14} color={C.faint} />
          </Row>

          <Row style={{ alignItems: "baseline", gap: 4, flexWrap: "wrap" }}>
            <T
              kind="heading"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontSize: 24, lineHeight: 30 }}
            >
              {burnValue != null ? burnValue.toLocaleString() : "—"}
            </T>
            <T kind="small" style={{ color: C.muted, fontSize: 11 }}>
              kcal
            </T>
          </Row>

          <MiniTrendSparkline
            points={burnSpark}
            color={metricPalette.workoutBurn}
          />

          <T kind="small" style={{ color: C.faint, fontSize: 11.5 }} numberOfLines={1}>
            {rec.activeCalories != null
              ? `${rec.activeCalories.toLocaleString()} active${stepsToday ? ` · ${(stepsToday / 1000).toFixed(1)}k steps` : ""}`
              : rec.totalCalories != null && intake.calories > 0
                ? `Net ${Math.round(intake.calories - rec.totalCalories) > 0 ? "+" : ""}${Math.round(intake.calories - rec.totalCalories)} kcal`
                : "Total daily & active burn"}
          </T>
        </Pressable>

        {/* 3. VO2 Max */}
        <Pressable
          testID="vital-card-vo2"
          accessibilityRole="button"
          accessibilityLabel={`VO2 max ${latestVo2 ? latestVo2.value : "not recorded"}, tap for cardio fitness`}
          onPress={() => setActiveSheet("vo2")}
          style={({ pressed }) => [cardStyle, pressed && { opacity: 0.84 }]}
        >
          <Row>
            <Row style={{ gap: 6, flexShrink: 1 }}>
              <Zap size={13} color={metricPalette.protein} />
              <T kind="small" numberOfLines={1} style={{ color: C.muted, flexShrink: 1 }}>
                VO2 max
              </T>
            </Row>
            <ChevronRight size={14} color={C.faint} />
          </Row>

          <Row style={{ alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
            <T kind="heading" style={{ fontSize: 26, lineHeight: 30 }}>
              {latestVo2 ? latestVo2.value.toFixed(1) : "—"}
            </T>
            {vo2Band && (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "rgba(141, 207, 165, 0.14)",
                }}
              >
                <T
                  kind="small"
                  style={{
                    color: vo2Band.color,
                    fontSize: 10.5,
                    fontFamily: font.semibold,
                  }}
                >
                  {vo2Band.label}
                </T>
              </View>
            )}
          </Row>

          <MiniTrendSparkline
            points={vo2Spark}
            color={vo2Band?.color ?? metricPalette.protein}
          />

          <T kind="small" style={{ color: C.faint, fontSize: 11.5 }} numberOfLines={1}>
            {latestVo2
              ? `mL/kg/min · ${formatShortDay(latestVo2.date)}`
              : "Sync watch cardio score"}
          </T>
        </Pressable>

        {/* 4. Heart & Recovery */}
        <Pressable
          testID="vital-card-heart"
          accessibilityRole="button"
          accessibilityLabel={`Heart and recovery vitals, tap for details`}
          onPress={() => setActiveSheet("heart")}
          style={({ pressed }) => [cardStyle, pressed && { opacity: 0.84 }]}
        >
          <Row>
            <Row style={{ gap: 6, flexShrink: 1 }}>
              {hrvToday !== null ? (
                <Activity size={13} color={metricPalette.heartRate} />
              ) : (
                <HeartPulse size={13} color={metricPalette.heartRate} />
              )}
              <T kind="small" numberOfLines={1} style={{ color: C.muted, flexShrink: 1 }}>
                {hrvToday !== null ? "HRV · Heart" : "Heart recovery"}
              </T>
            </Row>
            <ChevronRight size={14} color={C.faint} />
          </Row>

          <Row style={{ alignItems: "baseline", gap: 4, flexWrap: "wrap" }}>
            <T kind="heading" style={{ fontSize: 26, lineHeight: 30 }}>
              {hrvToday !== null
                ? hrvToday
                : rhrToday !== null
                  ? rhrToday
                  : "—"}
            </T>
            <T kind="small" style={{ color: C.muted, fontSize: 11 }}>
              {hrvToday !== null ? "ms" : rhrToday !== null ? "bpm" : ""}
            </T>
          </Row>

          <MiniTrendSparkline
            points={heartSpark}
            color={metricPalette.heartRate}
          />

          <T kind="small" style={{ color: C.faint, fontSize: 11.5 }} numberOfLines={1}>
            {hrvToday !== null && rhrToday !== null
              ? `${rhrToday} bpm${spo2Today ? ` · ${spo2Today}% SpO2` : " RHR"}`
              : rhrDelta
                ? `7d avg ${rhrDelta.average} bpm`
                : respToday
                  ? `${respToday} br/min · ${spo2Today ?? "—"}% SpO2`
                  : "Resting HR, HRV & SpO2"}
          </T>
        </Pressable>

        {/* 5. Body & Lean Mass */}
        <Pressable
          testID="vital-card-body"
          accessibilityRole="button"
          accessibilityLabel="Body weight and body fat composition, tap for details"
          onPress={() => setActiveSheet("body")}
          style={({ pressed }) => [
            cardStyle,
            {
              flexBasis: wide ? "100%" : "100%",
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
            },
            pressed && { opacity: 0.84 },
          ]}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Row style={{ justifyContent: "flex-start", gap: 6 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: metricPalette.weight,
                }}
              />
              <T kind="small" style={{ color: C.muted }}>
                Body &amp; fat %
              </T>
            </Row>
            <Row style={{ alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <T kind="heading" style={{ fontSize: 24, lineHeight: 28 }}>
                {latestWeight
                  ? `${(weightUnit === "lb" ? kgToLb(latestWeight.value) : latestWeight.value).toFixed(1)} ${weightUnit}`
                  : "—"}
              </T>
              {latestBodyFat && (
                <View
                  style={{
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                    borderRadius: 999,
                    backgroundColor: "rgba(145, 184, 234, 0.14)",
                  }}
                >
                  <T
                    kind="small"
                    style={{
                      color: metricPalette.weight,
                      fontSize: 10.5,
                      fontFamily: font.semibold,
                    }}
                  >
                    {latestBodyFat.value.toFixed(1)}% BF
                  </T>
                </View>
              )}
            </Row>
            <T kind="small" style={{ color: C.faint, fontSize: 11.5 }} numberOfLines={1}>
              {bodyComp.leanMassKg !== null
                ? `Lean ${(weightUnit === "lb" ? kgToLb(bodyComp.leanMassKg) : bodyComp.leanMassKg).toFixed(1)} ${weightUnit} · ${formatShortDay(latestWeight!.date)}`
                : latestWeight
                  ? `Recorded ${formatShortDay(latestWeight.date)}`
                  : "Sync smart scale or log weigh-in"}
            </T>
          </View>
          <View style={{ width: 120, flexShrink: 0 }}>
            <MiniTrendSparkline
              points={weightSpark}
              color={metricPalette.weight}
              height={42}
            />
          </View>
          <ChevronRight size={14} color={C.faint} />
        </Pressable>
      </View>
    </View>
  );
}
