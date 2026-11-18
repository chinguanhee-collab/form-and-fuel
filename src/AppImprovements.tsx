import React, { useState, useRef, useSyncExternalStore } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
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
import { Button, C, IconButton, Panel, Row, T } from "./ui";
import { useAccount } from "./account";
import {
  subscribeHealthSync,
  healthSyncStatus,
} from "./google-health-session-core";
import { scaleMeal } from "./quick-meal-core";
import { useHealthConnect } from "./HealthConnect";
import { GoogleHealthPanel } from "./GoogleHealthPanel";
import { dailyTraining } from "./daily-training";

export function DailyOverview({
  date,
}: {
  date: string;
  open: (editor: Editor) => void;
  go: (tab: Tab) => void;
}) {
  const { state } = useStore(),
    target = targetsFor(state, date),
    total = totalsFor(state, date),
    recovery = recoveryFor(state, date),
    training = dailyTraining(state, date);
  const trainingLabel =
    training.status === "active"
      ? "In progress"
      : training.status === "complete"
        ? "Complete"
        : training.status === "scheduled"
          ? "Scheduled"
          : training.status === "empty"
            ? "Not planned"
            : "Rest day";
  const over = !!target && total.calories > target.calories;
  return (
    <View
      accessibilityLabel="Daily summary"
      style={{
        flexDirection: "row",
        gap: 14,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: C.line,
        paddingVertical: 14,
      }}
    >
      {[
        ["Training", trainingLabel],
        [
          over ? "Over goal" : target ? "Calories left" : "Calories logged",
          target
            ? `${Math.abs(target.calories - total.calories).toLocaleString()} kcal`
            : `${total.calories.toLocaleString()} kcal`,
        ],
        [
          "Sleep",
          recovery.sleepMinutes === null
            ? "—"
            : sleepLabel(recovery.sleepMinutes),
        ],
      ].map(([label, value]) => (
        <View key={label} style={{ flex: 1, gap: 5, minWidth: 0 }}>
          <T kind="small" style={{ color: C.muted }}>
            {label}
          </T>
          <T style={{ fontSize: 15 }}>{value}</T>
        </View>
      ))}
    </View>
  );
}
export function SyncSummary({
  date,
  open,
}: {
  date: string;
  open: (editor: Editor) => void;
}) {
  const { state, cloudStatus } = useStore();
  const health = useHealthConnect();
  const { user } = useAccount();
  const status = useSyncExternalStore(
    subscribeHealthSync,
    () => healthSyncStatus(user?.uid ?? ""),
    () => healthSyncStatus(""),
  );
  const time = Math.max(
    state.googleHealth?.syncedAt ?? 0,
    state.healthConnect?.syncedAt ?? 0,
  );
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ flexWrap: "wrap", gap: 8 }}>
        <T kind="small" style={{ color: C.muted }}>
          {status.phase !== "idle"
            ? (
                {
                  updating: "Updating watch…",
                  updated: "Watch updated",
                  incomplete: "Charts or categories incomplete",
                  error: "Watch sync failed",
                  reconnect: "Reconnect watch",
                } as Record<string, string>
              )[status.phase]
            : time
              ? `Last watch import ${new Date(time).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
              : health.error || "Waiting for first watch sync"}
          {status.phase !== "idle" && status.completedAt
            ? ` · ${new Date(status.completedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
            : ""}
          {cloudStatus === "offline" ? " · Offline" : ""}
        </T>
        {state.googleHealth ? (
          <GoogleHealthPanel date={date} compact />
        ) : (
          <Button
            compact
            label="Watch settings"
            onPress={() => open({ kind: "services", date })}
          />
        )}
      </Row>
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
    [selected, setSelected] = useState("restingHeartRate"),
    [expanded, setExpanded] = useState(false);
  const days = progressDays(state, date, period);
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
  const featured =
    series.find((metric) => metric.key === selected) ?? series[0];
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
          {shiftDate(date, 1 - period)} — {date}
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
            selected={metric.key === selected}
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
  const lastTap = useRef({ key: "", at: 0 });
  const [pending, setPending] = useState<Meal[] | null>(null);
  const yesterday = state.meals.filter((m) => m.date === shiftDate(date, -1));
  const recent = [...state.meals]
    .filter((m) => m.date < date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((m, i, all) => all.findIndex((x) => x.name === m.name) === i)
    .slice(0, 3);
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
      <T kind="heading">Quick add</T>
      <Row style={{ flexWrap: "wrap", gap: 8 }}>
        <T kind="small">Portion</T>
        {[0.5, 1, 1.5, 2].map((value) => (
          <Button
            key={value}
            compact
            label={`${value}×`}
            selected={portion === value}
            onPress={() => setPortion(value)}
          />
        ))}
      </Row>
      {state.dishes.slice(0, 3).map((d) => (
        <Row key={d.id}>
          <T style={{ flex: 1 }}>{d.name}</T>
          <Button
            compact
            label="Add"
            accessibilityLabel={`Add ${d.name}`}
            onPress={() => add([{ ...d, date }], Date.now())}
          />
        </Row>
      ))}
      {recent.map((m) => (
        <Row key={m.id}>
          <T style={{ flex: 1 }}>{m.name}</T>
          <Button
            compact
            label="Repeat"
            accessibilityLabel={`Repeat ${m.name}`}
            onPress={() => add([m], Date.now())}
          />
        </Row>
      ))}
      <Button
        compact
        label="Copy yesterday’s meals"
        disabled={!yesterday.length}
        onPress={() => setPending(yesterday)}
      />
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
