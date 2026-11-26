import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { ArrowUpRight } from "./icons";
import Svg, { Circle } from "react-native-svg";
import { kgToLb, Session } from "./model";
import { useStoreSelector } from "./store";
import { trainingInsights } from "./training-insights";
import { C, Panel, Row, T } from "./ui";
import { font } from "./typography";

type Props = {
  sessions: Session[];
  date: string;
  weight: number | null;
  onProfile: () => void;
  onProgress: () => void;
  wide: boolean;
};
export function TrainingOverview({
  sessions,
  date,
  weight,
  onProfile,
  onProgress,
  wide,
}: Props) {
  const insight = useMemo(
    () => trainingInsights(sessions, date),
    [sessions, date],
  );
  const weightUnit = useStoreSelector(
    (s) => s.state.preferences?.weightUnit ?? "kg",
  );
  const displayWeight =
    weight == null
      ? null
      : weightUnit === "lb"
        ? Math.round(kgToLb(weight) * 10) / 10
        : weight;
  return (
    <View
      style={{
        flexDirection: wide ? "row" : "column",
        gap: 14,
        alignItems: "flex-start",
      }}
    >
      <View
        style={{ flex: wide ? 1 : undefined, width: wide ? undefined : "100%" }}
      >
        <Row style={{ gap: 14, alignItems: "stretch" }}>
          <Panel
            style={{
              flex: 1,
              padding: 18,
              minHeight: 168,
              justifyContent: "space-between",
            }}
          >
            <T kind="small" style={{ color: C.muted }}>
              Last 7 days
            </T>
            <T
              kind="number"
              accessibilityLabel={`${insight.completed} completed sessions in the last 7 days`}
            >
              {insight.completed}
            </T>
            <T style={{ fontFamily: font.semibold }}>Sessions</T>
          </Panel>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              displayWeight == null
                ? "Body weight not set, update in profile"
                : `Body weight ${displayWeight} ${weightUnit}, update in profile`
            }
            onPress={onProfile}
            style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}
          >
            <Panel
              style={{
                flex: 1,
                padding: 18,
                minHeight: 168,
                justifyContent: "space-between",
              }}
            >
              <Row>
                <T kind="small" style={{ color: C.muted }}>
                  Body weight
                </T>
                <ArrowUpRight size={16} color={C.muted} />
              </Row>
              <T
                kind="number"
                style={{
                  fontSize: 34,
                  lineHeight: 42,
                  color: displayWeight == null ? C.muted : C.ink,
                }}
              >
                {displayWeight ?? "—"}
                <T kind="small" style={{ color: C.muted }}>
                  {" "}
                  {weightUnit}
                </T>
              </T>
              <T kind="small" style={{ color: C.muted }}>
                {weight == null ? "Add to your profile" : "From your profile"}
              </T>
            </Panel>
          </Pressable>
        </Row>
      </View>
      {wide && (
        <View style={{ flex: 1.2 }}>
          <TrainingActivity
            sessions={sessions}
            date={date}
            onProgress={onProgress}
          />
        </View>
      )}
    </View>
  );
}
export function TrainingActivity({
  sessions,
  date,
  onProgress,
}: Pick<Props, "sessions" | "date" | "onProgress">) {
  const insight = useMemo(
    () => trainingInsights(sessions, date),
    [sessions, date],
  );
  const weightUnit = useStoreSelector(
    (s) => s.state.preferences?.weightUnit ?? "kg",
  );
  const displayVolume =
    weightUnit === "lb" ? Math.round(kgToLb(insight.volume)) : Math.round(insight.volume);
  return (
    <Panel>
      <Row>
        <T kind="heading" style={{ flex: 1 }}>
          Consistency
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View training activity"
          onPress={onProgress}
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ArrowUpRight size={20} color={C.muted} />
        </Pressable>
      </Row>
      <Row>
        <T kind="small" style={{ color: C.muted }}>
          12 weeks
        </T>
        <Row style={{ gap: 6 }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: C.accent,
            }}
          />
          <T kind="small" style={{ color: C.muted }}>
            Training days
          </T>
        </Row>
      </Row>
      <Svg
        viewBox="0 0 280 100"
        width="100%"
        height={100}
        accessible
        accessibilityLabel={`${insight.activity.filter((d) => d.count > 0).length} training days over the displayed 12 weeks`}
      >
        {insight.activity.map((day, i) => (
          <Circle
            key={day.date}
            cx={10 + Math.floor(i / 7) * 23.6}
            cy={8 + (i % 7) * 14}
            r={day.count ? 3.8 : 2.5}
            fill={day.count ? C.accent : day.future ? "#252525" : "#454545"}
          />
        ))}
      </Svg>
      <Row
        style={{
          borderTopWidth: 1,
          borderTopColor: C.line,
          paddingTop: 16,
          alignItems: "center",
        }}
      >
        <View style={{ gap: 3, flex: 1 }}>
          <T>Logged load × reps</T>
          <T kind="small" style={{ color: C.muted }}>
            Last 7 days · completed sets
          </T>
        </View>
        <T
          style={{
            fontFamily: font.medium,
            fontSize: 26,
            lineHeight: 34,
            fontVariant: ["tabular-nums"],
          }}
        >
          {displayVolume.toLocaleString()}
          <T kind="small" style={{ color: C.muted }}>
            {" "}
            {weightUnit}
          </T>
        </T>
      </Row>
    </Panel>
  );
}
