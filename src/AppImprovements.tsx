import React, { useMemo, useState, useRef } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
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
    target = targetsFor(state, date),
    total = totalsFor(state, date),
    recovery = recoveryFor(state, date);
  const [hrOpen, setHrOpen] = useState(false);
  const calRatio = target?.calories
    ? Math.min(1, total.calories / target.calories)
    : 0;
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
    () => (rhr !== null ? restingHeartDelta(state, date) : null),
    [state, date, rhr],
  );
  const over = !!target && total.calories > target.calories;
  const overBy = over ? Math.round(total.calories - target!.calories) : 0;
  const cardStyle = {
    flexBasis: "47%" as const,
    flexGrow: 1,
    minWidth: 140,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: "#2d2d2d",
    borderRadius: 24,
    padding: 16,
    gap: 8,
  };
  return (
    <View
      accessibilityLabel="Daily summary"
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
      }}
    >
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
          over && { borderColor: "rgba(249,115,22,0.45)" },
          pressed && { opacity: 0.85 },
        ]}
      >
        <Row>
          <T
            kind="small"
            style={{ color: over ? "#fb923c" : C.muted }}
          >
            {over ? `+${overBy.toLocaleString()} over` : "Calories"}
          </T>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: over ? "#f97316" : metricPalette.nutrition,
            }}
          />
        </Row>
        <T kind="heading" style={{ fontSize: 26, lineHeight: 32 }}>
          {total.calories.toLocaleString()}
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: "#2a2a2a",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.round(calRatio * 100)}%`,
              backgroundColor: over ? "#f97316" : metricPalette.nutrition,
              borderRadius: 3,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }}>
          {target
            ? `of ${target.calories.toLocaleString()} kcal`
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
          <T kind="small" style={{ color: "#6ee7b7" }}>
            + Log
          </T>
        </Row>
        <T kind="heading" style={{ fontSize: 26, lineHeight: 32 }}>
          {Math.round(total.protein)}g
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: "#2a2a2a",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.round(proRatio * 100)}%`,
              backgroundColor: metricPalette.protein,
              borderRadius: 3,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }}>
          {target ? `of ${target.protein}g target` : "Tap to log"}
        </T>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sleep ${recovery.sleepMinutes === null ? "not logged" : sleepLabel(recovery.sleepMinutes)}, log sleep`}
        onPress={() => open({ kind: "recovery", date })}
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.85 }]}
      >
        <Row>
          <T kind="small" style={{ color: C.muted }}>
            Sleep
          </T>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: metricPalette.sleep,
            }}
          />
        </Row>
        <T kind="heading" style={{ fontSize: 26, lineHeight: 32 }}>
          {recovery.sleepMinutes === null
            ? "—"
            : sleepLabel(recovery.sleepMinutes)}
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: "#2a2a2a",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.round(sleepRatio * 100)}%`,
              backgroundColor: metricPalette.sleep,
              borderRadius: 3,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }}>
          {state.googleHealth?.days[date]?.sleep
            ? target?.sleepMinutes
              ? `of ${sleepLabel(target.sleepMinutes)} · Watch`
              : "Google Health"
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
            <T kind="small" style={{ color: metricPalette.heartRate }}>
              {rhrDelta.label}
            </T>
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
        <T kind="heading" style={{ fontSize: 26, lineHeight: 32 }}>
          {rhr !== null ? `${Math.round(rhr)} bpm` : "—"}
        </T>
        <View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: "#2a2a2a",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width:
                rhr !== null
                  ? `${Math.min(100, Math.max(15, Math.round(((100 - rhr) / 60) * 100)))}%`
                  : "0%",
              backgroundColor: metricPalette.heartRate,
              borderRadius: 3,
            }}
          />
        </View>
        <T kind="small" style={{ color: C.faint }}>
          {rhr !== null ? "Tap for HR chart" : "Connect watch"}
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
    [selected, setSelected] = useState<string | null>(null),
    [expanded, setExpanded] = useState(false);
  const days = useMemo(
    () => progressDays(state, date, period),
    [state, date, period],
  );
  const series = [
    {
      key: "sessions" as const,
      label: "Completed workouts",
      tab: "Workouts",
      unit: "sessions",
      color: metricPalette.training,
    },
    {
      key: "restingHeartRate" as const,
      label: "Resting heart rate",
      tab: "Heart rate",
      unit: "bpm",
      color: metricPalette.heartRate,
    },
    {
      key: "sleep" as const,
      label: "Sleep",
      tab: "Sleep",
      unit: "h",
      color: metricPalette.sleep,
    },
    {
      key: "calories" as const,
      label: "Nutrition logged",
      tab: "Nutrition",
      unit: "kcal",
      color: metricPalette.nutrition,
    },
    {
      key: "weight" as const,
      label: "Body weight",
      tab: "Weight",
      unit: "kg",
      color: metricPalette.weight,
    },
  ];
  type Metric = (typeof series)[number];
  function values(metric: Metric) {
    return days.map((day) => ({
      date: day.date,
      value:
        day[metric.key] === null
          ? null
          : metric.key === "sleep"
            ? day.sleep! / 60
            : day[metric.key],
    }));
  }
  function summary(metric: Metric) {
    const vals = values(metric).flatMap((point) =>
      point.value === null ? [] : [point.value],
    );
    return metric.key === "sessions"
      ? `${vals.reduce((sum, value) => sum + value, 0)} sessions`
      : vals.length
        ? `${(metric.key === "weight" ? vals[vals.length - 1] : vals.reduce((sum, value) => sum + value, 0) / vals.length).toFixed(metric.key === "calories" || metric.key === "restingHeartRate" ? 0 : 1)} ${metric.unit}${metric.key === "weight" ? " latest" : " avg"}`
        : "No entries";
  }
  function chart(metric: Metric) {
    const points = values(metric),
      valid = points.filter((point) => point.value !== null);
    return (
      <Panel key={metric.key} style={{ padding: 16, gap: 8, width: "100%" }}>
        <Row>
          <T kind="small" style={{ color: C.muted, flex: 1 }}>
            {metric.label}
          </T>
          <T kind="heading">{summary(metric)}</T>
        </Row>
        {valid.length ? (
          <DailyValueChart
            key={`${metric.key}:${date}:${period}`}
            points={points}
            label={metric.label}
            color={metric.color}
            unit={metric.unit}
            bars={metric.key === "sessions"}
          />
        ) : (
          <T kind="small" style={{ color: C.muted }}>
            {metric.key === "restingHeartRate"
              ? "Sync your watch to see daily resting heart rate."
              : "Log your first entry to see this trend."}
          </T>
        )}
        {metric.key !== "sessions" && valid.length > 0 && (
          <T kind="small" style={{ color: C.muted }}>
            {valid.length} of {period} days recorded
          </T>
        )}
        {metric.key === "weight" && (
          <Button
            compact
            label="Update weight"
            onPress={() => open({ kind: "weighIn", date })}
          />
        )}
        {metric.key === "restingHeartRate" && !valid.length && (
          <Button
            compact
            label="Connect watch"
            onPress={() => open({ kind: "services", date })}
          />
        )}
      </Panel>
    );
  }
  const autoKey =
    series.find((m) =>
      days.some((d) =>
        m.key === "sessions" ? (d.sessions ?? 0) > 0 : d[m.key] !== null,
      ),
    )?.key ?? "restingHeartRate";
  const activeKey = selected ?? autoKey;
  const featured =
    series.find((metric) => metric.key === activeKey) ?? series[0];
  return (
    <View style={{ gap: 16 }}>
      <Row>
        <T kind="heading">Your trends</T>
        <Row>
          {[7, 30].map((count) => (
            <Button
              key={count}
              compact
              selected={period === count}
              label={`${count} days`}
              onPress={() => setPeriod(count)}
            />
          ))}
        </Row>
      </Row>
      <Row style={{ gap: 8 }}>
        <IconButton
          label="Previous period"
          onPress={() => setDate(shiftDate(date, -period))}
        >
          <ChevronLeft size={18} color={C.ink} />
        </IconButton>
        <T kind="small" style={{ flex: 1, textAlign: "center" }}>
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {series.map((metric) => (
          <Button
            key={metric.key}
            compact
            label={metric.tab}
            selected={metric.key === activeKey}
            accessibilityLabel={`Show ${metric.label.toLowerCase()} trend`}
            onPress={() => setSelected(metric.key)}
          />
        ))}
      </ScrollView>
      {chart(featured)}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {series
          .filter((metric) => metric.key !== featured.key)
          .map((metric) => (
            <Pressable
              key={metric.key}
              accessibilityRole="button"
              accessibilityLabel={`View ${metric.label.toLowerCase()} summary`}
              onPress={() => setSelected(metric.key)}
              style={{
                width: wide ? "23.9%" : "48%",
                paddingVertical: 12,
                paddingHorizontal: 12,
                gap: 6,
                borderBottomWidth: 1,
                borderBottomColor: C.line,
              }}
            >
              <T kind="small" style={{ color: C.muted }}>
                {metric.label}
              </T>
              <T style={{ fontSize: 16 }}>{summary(metric)}</T>
            </Pressable>
          ))}
      </View>
      <Button
        compact
        label={expanded ? "Hide all trends" : "All trends"}
        selected={expanded}
        onPress={() => setExpanded((value) => !value)}
      />
      {expanded && (
        <View
          style={{
            flexDirection: wide ? "row" : "column",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          {series
            .filter((metric) => metric.key !== featured.key)
            .map((metric) => (
              <View key={metric.key} style={{ width: wide ? "48.8%" : "100%" }}>
                {chart(metric)}
              </View>
            ))}
        </View>
      )}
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
  const [pending, setPending] = useState<Meal[] | null>(null);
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
  function add(meals: Meal[], now: number) {
    const key = meals.map((m) => m.id).join("|") + ":" + date;
    if (lastTap.current.key === key && now - lastTap.current.at < 1000) return;
    lastTap.current = { key, at: now };
    const copies = meals.map((m) => scaleMeal(m, portion, uid(), date));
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
    <Panel>
      <Row>
        <T kind="heading">Quick add</T>
        {(recent.length > 0 || state.dishes.length > 0) && (
          <Button
            compact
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
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button
            compact
            label="Saved dishes"
            selected={source === "saved"}
            onPress={() => setSource("saved")}
          />
          <Button
            compact
            label="Recent meals"
            selected={source === "recent"}
            onPress={() => setSource("recent")}
          />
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
      {visibleItems.map((item) => (
        <Row key={item.id}>
          <View style={{ flex: 1 }}>
            <T>{item.name}</T>
            <T kind="small" style={{ color: C.muted }}>
              {Math.round(item.calories * portion)} kcal · P{" "}
              {Math.round(item.protein * portion)}g
            </T>
          </View>
          <Button
            compact
            label="Add"
            accessibilityLabel={`Add ${item.name}`}
            onPress={() => add([{ ...item, date }], Date.now())}
          />
        </Row>
      ))}
      {!query.trim() && filteredPool.length > 3 && (
        <Button
          compact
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
          label="Copy yesterday’s meals"
          onPress={() => setPending(yesterday)}
        />
      )}
      {pending && (
        <View style={{ gap: 10 }}>
          <T>Add {pending.length} meals to this day?</T>
          <Row>
            <Button compact label="Cancel" onPress={() => setPending(null)} />
            <Button
              compact
              label="Add meals"
              onPress={() => add(pending, Date.now())}
            />
          </Row>
        </View>
      )}
      {!recent.length && !state.dishes.length && (
        <T kind="small">Recent meals and saved dishes appear here.</T>
      )}
      {added.length > 0 && addedDate === date && (
        <Button compact label="Undo added meals" onPress={undo} />
      )}
      {!!notice && addedDate === date && (
        <T kind="small" accessibilityLiveRegion="polite">
          {notice}
        </T>
      )}
    </Panel>
  );
}
