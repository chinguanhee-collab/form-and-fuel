import React, { useMemo, useState, useRef } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { ChevronLeft, ChevronRight } from "./icons";
import { metricPalette } from "./metric-palette";
import { DailyValueChart } from "./DailyValueChart";
import { useStore } from "./store";
import {
  localDate,
  recoveryFor,
  shiftDate,
  sleepLabel,
  targetsFor,
  totalsFor,
  uid,
} from "./model";
import type { Meal, Tab } from "./model";
import type { Editor } from "./editors";
import { progressDays } from "./progress-core";
import { Button, C, Field, IconButton, Panel, Row, T } from "./ui";
import { scaleMeal } from "./quick-meal-core";
import { restingHeartDelta } from "./watch-insights";
import { WatchDetail } from "./WatchDetail";
import { computeSleepScore } from "./google-health-vitals";
import { HealthVitalDetailSheet } from "./HealthVitalsCards";

function formatShortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

export function DailyOverview({
  date,
  open,
  go,
}: {
  date: string;
  open: (editor: Editor) => void;
  go: (tab: Tab) => void;
}) {
  const { state } = useStore(),
    wide = useWindowDimensions().width >= 800,
    target = targetsFor(state, date),
    total = totalsFor(state, date),
    recovery = recoveryFor(state, date);
  const [hrOpen, setHrOpen] = useState(false);
  const [sleepOpen, setSleepOpen] = useState(false);
  const sleepDetails = state.googleHealth?.days[date]?.sleepDetails;
  const sleepScore =
    recovery.sleepMinutes != null
      ? computeSleepScore({
          asleepMinutes: sleepDetails?.asleepMinutes ?? recovery.sleepMinutes,
          inBedMinutes: sleepDetails?.inBedMinutes,
          deepMinutes: sleepDetails?.deepMinutes,
          remMinutes: sleepDetails?.remMinutes,
          awakeMinutes: sleepDetails?.awakeMinutes,
          latencyMinutes: sleepDetails?.latencyMinutes,
          targetMinutes: target?.sleepMinutes ?? 480,
        })
      : null;
  const rawCalRatio = target?.calories ? total.calories / target.calories : 0;
  const calRatio = Math.min(1, rawCalRatio);
  const proRatio = target?.protein
    ? Math.min(1, total.protein / target.protein)
    : 0;
  const sleepRatio =
    target?.sleepMinutes && recovery.sleepMinutes != null
      ? Math.min(1, recovery.sleepMinutes / target.sleepMinutes)
      : recovery.sleepMinutes != null
        ? Math.min(1, recovery.sleepMinutes / 480)
        : 0;
  const rhr =
    state.googleHealth?.days[date]?.restingHeartRate?.value ??
    state.healthConnect?.days[date]?.restingHeartRate?.value ??
    null;
  const rhrDelta = useMemo(
    () => (rhr !== null ? restingHeartDelta(state, date, rhr) : null),
    [state, date, rhr],
  );
  const over = !!target && total.calories > target.calories;
  const overBy = over ? Math.round(total.calories - target!.calories) : 0;
  const calLeft = target ? Math.max(0, Math.round(target.calories - total.calories)) : null;
  const proLeft = target ? Math.round(target.protein - total.protein) : null;
  const sleepDiff =
    target?.sleepMinutes && recovery.sleepMinutes != null
      ? recovery.sleepMinutes - target.sleepMinutes
      : null;
  const cardStyle = {
    flexBasis: (wide ? "22%" : "47%") as "22%" | "47%",
    flexGrow: 1,
    minWidth: 140,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.lineSubtle,
    borderRadius: 20,
    padding: 14,
    gap: 8,
    justifyContent: "space-between" as const,
  };
  return (
    <View
      accessibilityLabel="Daily summary"
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
      }}
    >
      {sleepOpen && (
        <HealthVitalDetailSheet
          kind="sleep"
          date={date}
          open={open}
          onOpenWatch={() => {
            setSleepOpen(false);
            setHrOpen(true);
          }}
          onClose={() => setSleepOpen(false)}
        />
      )}
      {hrOpen && (
        <WatchDetail
          date={date}
          resting={rhr ?? undefined}
          onOpenServices={() => {
            setHrOpen(false);
            open({ kind: "services", date });
          }}
          onClose={() => setHrOpen(false)}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Calories ${total.calories.toLocaleString()}${target ? ` of ${target.calories.toLocaleString()} kcal` : " kcal"}, open nutrition`}
        onPress={() => go("Nutrition")}
        style={({ pressed }) => [
          cardStyle,
          over && { borderColor: "rgba(239,164,116,0.45)" },
          pressed && { opacity: 0.85 },
        ]}
      >
        <Row>
          <T kind="small" style={{ color: C.muted }}>
            Calories
          </T>
          {over ? (
            <View
              style={{
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: "rgba(239,164,116,0.16)",
                borderWidth: 1,
                borderColor: "rgba(239,164,116,0.38)",
              }}
            >
              <T
                kind="small"
                style={{ color: "#efa474", fontSize: 11, lineHeight: 14 }}
              >
                +{overBy.toLocaleString()}
              </T>
            </View>
          ) : calLeft !== null ? (
            <View
              style={{
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: "rgba(230,188,114,0.14)",
                borderWidth: 1,
                borderColor: "rgba(230,188,114,0.34)",
              }}
            >
              <T
                kind="small"
                style={{ color: metricPalette.nutrition, fontSize: 11, lineHeight: 14 }}
              >
                {calLeft === 0 ? "Goal met" : `${calLeft.toLocaleString()} left`}
              </T>
            </View>
          ) : (
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: metricPalette.nutrition,
              }}
            />
          )}
        </Row>
        <T
          kind="heading"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ fontSize: 25, lineHeight: 30 }}
        >
          {total.calories.toLocaleString()}
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.09)",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.round(calRatio * 100)}%`,
              backgroundColor: over ? "#efa474" : metricPalette.nutrition,
              borderRadius: 999,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }}>
          {target
            ? `${Math.round(rawCalRatio * 100)}% of ${target.calories.toLocaleString()} kcal`
            : "Set target"}
        </T>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Protein ${Math.round(total.protein)} grams${target ? ` of ${target.protein} gram target` : ""}, log a meal`}
        onPress={() => open({ kind: "meal", date })}
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.85 }]}
      >
        <Row>
          <T kind="small" style={{ color: C.muted }}>
            Protein
          </T>
          <View
            style={{
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: "rgba(141,207,165,0.14)",
              borderWidth: 1,
              borderColor: "rgba(141,207,165,0.34)",
            }}
          >
            <T
              kind="small"
              style={{ color: metricPalette.protein, fontSize: 11, lineHeight: 14 }}
            >
              {proLeft !== null
                ? proLeft <= 0
                  ? "Goal met"
                  : `${proLeft}g left`
                : "+ Log"}
            </T>
          </View>
        </Row>
        <T
          kind="heading"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ fontSize: 25, lineHeight: 30 }}
        >
          {Math.round(total.protein)}g
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.09)",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.round(proRatio * 100)}%`,
              backgroundColor: metricPalette.protein,
              borderRadius: 999,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }}>
          {target ? `of ${target.protein}g · Tap to log` : "Tap to log"}
        </T>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sleep ${recovery.sleepMinutes === null ? "not logged" : sleepLabel(recovery.sleepMinutes)}${sleepScore ? `, score ${sleepScore.total}` : ""}, view sleep details`}
        onPress={() =>
          recovery.sleepMinutes !== null
            ? setSleepOpen(true)
            : open({ kind: "recovery", date })
        }
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.85 }]}
      >
        <Row>
          <T kind="small" style={{ color: C.muted }}>
            Sleep
          </T>
          {sleepScore ? (
            <View
              style={{
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: "rgba(183,160,223,0.14)",
                borderWidth: 1,
                borderColor: "rgba(183,160,223,0.34)",
              }}
            >
              <T
                kind="small"
                style={{ color: sleepScore.qualityColor, fontSize: 11, lineHeight: 14 }}
              >
                {sleepScore.total}
              </T>
            </View>
          ) : (
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: metricPalette.sleep,
              }}
            />
          )}
        </Row>
        <T
          kind="heading"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ fontSize: 25, lineHeight: 30 }}
        >
          {recovery.sleepMinutes === null
            ? "—"
            : sleepLabel(recovery.sleepMinutes)}
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.09)",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.round(sleepRatio * 100)}%`,
              backgroundColor: metricPalette.sleep,
              borderRadius: 999,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }}>
          {sleepDiff !== null
            ? sleepDiff >= 0
              ? "Goal met"
              : `${sleepLabel(Math.abs(sleepDiff))} under goal`
            : state.googleHealth?.days[date]?.sleep
              ? "Google Health"
              : state.healthConnect?.days[date]?.sleep
                ? "Health Connect"
                : target?.sleepMinutes
                  ? `Goal ${sleepLabel(target.sleepMinutes)}`
                  : "Tap to log"}
        </T>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          rhr !== null
            ? `Resting heart rate ${Math.round(rhr)} bpm, view heart rate chart`
            : "Resting heart rate not synced, connect watch"
        }
        onPress={() =>
          rhr !== null ? setHrOpen(true) : open({ kind: "services", date })
        }
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.85 }]}
      >
        <Row>
          <T kind="small" style={{ color: C.muted }}>
            Resting HR
          </T>
          {rhrDelta ? (
            <View
              style={{
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: "rgba(242,119,126,0.14)",
                borderWidth: 1,
                borderColor: "rgba(242,119,126,0.34)",
              }}
            >
              <T
                kind="small"
                style={{
                  color: metricPalette.heartRate,
                  fontSize: 11,
                  lineHeight: 14,
                }}
              >
                {rhrDelta.delta === 0
                  ? "On avg"
                  : `${rhrDelta.delta > 0 ? "+" : ""}${rhrDelta.delta} bpm`}
              </T>
            </View>
          ) : (
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: metricPalette.heartRate,
              }}
            />
          )}
        </Row>
        <T
          kind="heading"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ fontSize: 25, lineHeight: 30 }}
        >
          {rhr !== null ? `${Math.round(rhr)} bpm` : "—"}
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.09)",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${rhr !== null ? Math.min(100, Math.max(20, Math.round(((100 - rhr) / 60) * 100))) : 0}%`,
              backgroundColor: metricPalette.heartRate,
              borderRadius: 999,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }} numberOfLines={1}>
          {rhrDelta
            ? `7d avg ${rhrDelta.average} · Tap chart`
            : rhr !== null
              ? "Watch · Tap chart"
              : "Connect watch"}
        </T>
      </Pressable>
    </View>
  );
}
export function ProgressTrends({
  date,
  setDate,
  open,
}: {
  date: string;
  setDate: (date: string) => void;
  open: (editor: Editor) => void;
}) {
  const { state } = useStore(),
    { width } = useWindowDimensions(),
    wide = width >= 800;
  const [period, setPeriod] = useState(7),
    [selected, setSelected] = useState<string | null>(null);
  const days = useMemo(
    () => progressDays(state, date, period),
    [state, date, period],
  );
  const prevDays = useMemo(
    () => progressDays(state, shiftDate(date, -period), period),
    [state, date, period],
  );
  const target = targetsFor(state, date);
  const series = [
    {
      key: "sessions" as const,
      label: "Workouts",
      unit: "sessions",
      color: metricPalette.training,
      goal: null as number | null,
    },
    {
      key: "protein" as const,
      label: "Protein",
      unit: "g",
      color: metricPalette.protein,
      goal: target?.protein ?? null,
    },
    {
      key: "calories" as const,
      label: "Calories",
      unit: "kcal",
      color: metricPalette.nutrition,
      goal: target?.calories ?? null,
    },
    {
      key: "sleep" as const,
      label: "Sleep",
      unit: "h",
      color: metricPalette.sleep,
      goal: target?.sleepMinutes ? target.sleepMinutes / 60 : null,
    },
    {
      key: "restingHeartRate" as const,
      label: "Resting HR",
      unit: "bpm",
      color: metricPalette.heartRate,
      goal: null as number | null,
    },
    {
      key: "weight" as const,
      label: "Weight",
      unit: "kg",
      color: metricPalette.weight,
      goal: null as number | null,
    },
  ];
  type Metric = (typeof series)[number];
  function extractValues(source: typeof days, metric: Metric) {
    return source.map((day) => ({
      date: day.date,
      value:
        day[metric.key] === null
          ? null
          : metric.key === "sleep"
            ? day.sleep! / 60
            : day[metric.key],
    }));
  }
  function aggregate(source: typeof days, metric: Metric): number | null {
    const vals = extractValues(source, metric).flatMap((p) =>
      p.value === null ? [] : [p.value],
    );
    if (!vals.length) return null;
    if (metric.key === "sessions")
      return vals.reduce((sum, v) => sum + v, 0);
    if (metric.key === "weight") return vals[vals.length - 1];
    return vals.reduce((sum, v) => sum + v, 0) / vals.length;
  }
  function summary(metric: Metric) {
    const val = aggregate(days, metric);
    if (val === null) return "—";
    if (metric.key === "sessions") return `${val} ${val === 1 ? "session" : "sessions"}`;
    const decimals =
      metric.key === "calories" ||
      metric.key === "protein" ||
      metric.key === "restingHeartRate"
        ? 0
        : 1;
    return `${val.toFixed(decimals)} ${metric.unit}`;
  }
  function deltaLabel(metric: Metric) {
    const cur = aggregate(days, metric);
    const prev = aggregate(prevDays, metric);
    if (cur === null || prev === null) return null;
    if (metric.key === "sessions" && cur === 0 && prev === 0) return null;
    const diff = cur - prev;
    if (Math.abs(diff) < 0.05) return "Same";
    const decimals =
      metric.key === "weight" || metric.key === "sleep" ? 1 : 0;
    const sign = diff > 0 ? "+" : "−";
    return `${sign}${Math.abs(diff).toFixed(decimals)}${metric.key === "sessions" ? "" : ` ${metric.unit}`}`;
  }
  const autoKey =
    series.find((m) =>
      days.some((d) =>
        m.key === "sessions" ? (d.sessions ?? 0) > 0 : d[m.key] !== null,
      ),
    )?.key ?? "sessions";
  const activeKey = selected ?? autoKey;
  const featured =
    series.find((metric) => metric.key === activeKey) ?? series[0];
  const points = extractValues(days, featured);
  const valid = points.filter((p) => p.value !== null);
  const featDelta = deltaLabel(featured);
  return (
    <View style={{ gap: 14 }}>
      <Row>
        <T kind="heading">Your trends</T>
        <View
          style={{
            flexDirection: "row",
            backgroundColor: C.surfaceSubtle,
            borderWidth: 1,
            borderColor: C.lineSubtle,
            borderRadius: 999,
            padding: 3,
            gap: 4,
          }}
        >
          {[7, 30].map((count) => (
            <Button
              key={count}
              compact
              variant={period === count ? "subtle" : "ghost"}
              selected={period === count}
              label={`${count} days`}
              onPress={() => setPeriod(count)}
            />
          ))}
        </View>
      </Row>
      <Row
        style={{
          gap: 8,
          backgroundColor: C.surfaceSubtle,
          borderWidth: 1,
          borderColor: C.lineSubtle,
          borderRadius: 999,
          paddingHorizontal: 4,
          paddingVertical: 3,
        }}
      >
        <IconButton
          label="Previous period"
          onPress={() => setDate(shiftDate(date, -period))}
        >
          <ChevronLeft size={18} color={C.ink} />
        </IconButton>
        <T kind="small" style={{ flex: 1, textAlign: "center", color: C.ink }}>
          {formatShortDate(shiftDate(date, 1 - period))} – {formatShortDate(date)}
        </T>
        <IconButton
          label="Next period"
          disabled={date >= localDate()}
          onPress={() =>
            setDate(
              shiftDate(date, period) > localDate()
                ? localDate()
                : shiftDate(date, period),
            )
          }
        >
          <ChevronRight size={18} color={C.ink} />
        </IconButton>
      </Row>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {series.map((metric) => {
          const active = metric.key === featured.key;
          const delta = deltaLabel(metric);
          return (
            <Pressable
              key={metric.key}
              accessibilityRole="button"
              accessibilityLabel={`Show ${metric.label.toLowerCase()} trend`}
              accessibilityState={{ selected: active }}
              onPress={() => setSelected(metric.key)}
              style={({ pressed }) => ({
                flexBasis: wide ? "15.5%" : "31%",
                flexGrow: 1,
                minWidth: 100,
                backgroundColor: active ? "#222423" : C.surface,
                borderWidth: 1,
                borderColor: active ? metric.color : C.lineSubtle,
                borderRadius: 16,
                padding: 11,
                gap: 4,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Row style={{ gap: 4 }}>
                <T
                  kind="small"
                  numberOfLines={1}
                  style={{ color: active ? C.ink : C.muted, flex: 1, fontSize: 12 }}
                >
                  {metric.label}
                </T>
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: metric.color,
                  }}
                />
              </Row>
              <T style={{ fontSize: 16 }} numberOfLines={1} adjustsFontSizeToFit>
                {summary(metric)}
              </T>
              <T kind="small" style={{ color: C.faint, fontSize: 11 }} numberOfLines={1}>
                {delta ? `${delta} vs prev` : `Last ${period}d`}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Panel style={{ padding: 16, gap: 10, width: "100%" }}>
        <Row>
          <View style={{ flex: 1, gap: 2 }}>
            <T kind="small" style={{ color: C.muted }}>
              {featured.label}
              {featured.goal != null
                ? ` · Goal ${featured.key === "sleep" ? `${featured.goal.toFixed(1)} h` : `${Math.round(featured.goal)} ${featured.unit}`}`
                : ""}
            </T>
            {featDelta && (
              <T kind="small" style={{ color: featured.color }}>
                {featDelta} vs previous {period}d
              </T>
            )}
          </View>
          <T kind="heading">{summary(featured)}</T>
        </Row>
        {valid.length ? (
          <DailyValueChart
            key={`${featured.key}:${date}:${period}`}
            points={points}
            label={featured.label}
            color={featured.color}
            unit={featured.unit}
            bars={featured.key === "sessions"}
            goal={featured.goal}
          />
        ) : (
          <T kind="small" style={{ color: C.muted }}>
            {featured.key === "restingHeartRate"
              ? "Sync your watch to see daily resting heart rate."
              : "Log your first entry to see this trend."}
          </T>
        )}
        {featured.key !== "sessions" && valid.length > 0 && (
          <T kind="small" style={{ color: C.muted }}>
            {valid.length} of {period} days recorded
          </T>
        )}
        {featured.key === "weight" && (
          <Button
            compact
            label="Update weight"
            onPress={() => open({ kind: "weighIn", date })}
          />
        )}
        {featured.key === "restingHeartRate" && !valid.length && (
          <Button
            compact
            label="Connect watch"
            onPress={() => open({ kind: "services", date })}
          />
        )}
      </Panel>
    </View>
  );
}
export function QuickMeals({ date }: { date: string }) {
  const { state, dispatch } = useStore();
  const [notice, setNotice] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  const [addedDate, setAddedDate] = useState(date);
  const [portion, setPortion] = useState(1);
  const [source, setSource] = useState<"saved" | "recent">("saved");
  const [editPortion, setEditPortion] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const lastTap = useRef({ key: "", at: 0 });
  const [pending, setPending] = useState<{ date: string; meals: Meal[] } | null>(
    null,
  );
  const yesterday = useMemo(
    () => state.meals.filter((m) => m.date === shiftDate(date, -1)),
    [state.meals, date],
  );
  const recent = useMemo(
    () =>
      [...state.meals]
        .filter((m) => m.date < date)
        .sort((a, b) => b.date.localeCompare(a.date))
        .filter((m, i, all) => all.findIndex((x) => x.name === m.name) === i)
        .slice(0, 12),
    [state.meals, date],
  );
  const activePool = useMemo(
    () =>
      (source === "saved" && state.dishes.length) || !recent.length
        ? state.dishes
        : recent,
    [source, state.dishes, recent],
  );
  const filteredPool = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? activePool.filter((item) => item.name.toLowerCase().includes(q))
      : activePool;
  }, [activePool, query]);
  const visibleItems =
    showAll || query.trim() ? filteredPool : filteredPool.slice(0, 3);
  function add(meals: Meal[], now: number, mult = portion) {
    const key = `${meals.map((m) => m.id).join("|")}:${date}:${mult}`;
    if (lastTap.current.key === key && now - lastTap.current.at < 1000) return;
    lastTap.current = { key, at: now };
    const copies = meals.map((m) => scaleMeal(m, mult, uid(), date));
    copies.forEach((meal) => dispatch({ type: "meal", meal }));
    setAdded(copies.map((m) => m.id));
    setAddedDate(date);
    setNotice(`${copies.length} meal${copies.length === 1 ? "" : "s"} added`);
    setPending(null);
  }
  function undo() {
    added.forEach((id) => dispatch({ type: "removeMeal", id }));
    setAdded([]);
    setNotice("Added meals removed");
    lastTap.current = { key: "", at: 0 };
  }
  return (
    <Panel style={{ padding: 16, borderRadius: 22, gap: 12 }}>
      <Row>
        <T kind="heading">Quick add</T>
        {(recent.length > 0 || state.dishes.length > 0) && (
          <Button
            compact
            variant="subtle"
            label={`Portion · ${portion}×`}
            selected={editPortion}
            onPress={() => setEditPortion(!editPortion)}
          />
        )}
      </Row>
      {editPortion && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {[0.5, 1, 1.5, 2].map((value) => (
            <Button
              key={value}
              compact
              label={`${value}×`}
              selected={portion === value}
              onPress={() => {
                setPortion(value);
                setEditPortion(false);
              }}
            />
          ))}
        </View>
      )}
      {state.dishes.length > 0 && recent.length > 0 && (
        <View
          style={{
            flexDirection: "row",
            backgroundColor: C.surfaceSubtle,
            borderWidth: 1,
            borderColor: C.lineSubtle,
            borderRadius: 999,
            padding: 4,
            gap: 4,
          }}
        >
          {(
            [
              ["saved", "Saved dishes"],
              ["recent", "Recent meals"],
            ] as const
          ).map(([key, label]) => {
            const active = source === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSource(key)}
                style={{
                  flex: 1,
                  minHeight: 40,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? "#2c2c2c" : "transparent",
                }}
              >
                <T
                  kind="small"
                  style={{ color: active ? C.ink : C.muted }}
                >
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>
      )}
      {activePool.length > 3 && (
        <Field
          label="Search quick meals"
          hideLabel
          value={query}
          onChangeText={setQuery}
          placeholder="Search dishes or recent meals"
        />
      )}
      {visibleItems.length > 0 && (
        <View
          style={{
            backgroundColor: C.surfaceSubtle,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: C.lineSubtle,
            paddingHorizontal: 12,
          }}
        >
          {visibleItems.map((item, idx) => (
            <Row
              key={item.id}
              style={{
                paddingVertical: 10,
                borderBottomWidth: idx === visibleItems.length - 1 ? 0 : 1,
                borderBottomColor: "#222222",
              }}
            >
              <View style={{ flex: 1 }}>
                <T>{item.name}</T>
                <T kind="small" style={{ color: C.muted }}>
                  {Math.round(item.calories * portion)} kcal · P{" "}
                  {Math.round(item.protein * portion)}g
                </T>
              </View>
              <Button
                compact
                variant="subtle"
                label="Add"
                accessibilityLabel={`Add ${item.name}`}
                onPress={() => add([{ ...item, date }], Date.now())}
              />
            </Row>
          ))}
        </View>
      )}
      {!query.trim() && filteredPool.length > 3 && (
        <Button
          compact
          variant="ghost"
          label={showAll ? "Show less" : `Show all (${filteredPool.length})`}
          onPress={() => setShowAll((v) => !v)}
        />
      )}
      {!!query.trim() && !filteredPool.length && (
        <T kind="small" style={{ color: C.muted }}>
          No matching meals.
        </T>
      )}
      {yesterday.length > 0 && (
        <Button
          compact
          variant="subtle"
          label="Copy yesterday’s meals"
          onPress={() => setPending({ date, meals: yesterday })}
        />
      )}
      {pending && pending.date === date && (
        <View style={{ gap: 10 }}>
          <T>Add {pending.meals.length} meals to this day?</T>
          <Row>
            <Button
              compact
              variant="ghost"
              label="Cancel"
              onPress={() => setPending(null)}
            />
            <Button
              compact
              primary
              label="Add meals"
              onPress={() => add(pending.meals, Date.now(), 1)}
            />
          </Row>
        </View>
      )}
      {!recent.length && !state.dishes.length && (
        <T kind="small" style={{ color: C.muted }}>
          Recent meals and saved dishes appear here.
        </T>
      )}
      {added.length > 0 && addedDate === date && (
        <Button
          compact
          variant="subtle"
          label="Undo added meals"
          onPress={undo}
        />
      )}
      {!!notice && addedDate === date && (
        <T kind="small" accessibilityLiveRegion="polite">
          {notice}
        </T>
      )}
    </Panel>
  );
}
