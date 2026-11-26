import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { ArrowUpRight } from "./icons";
import Svg, { Circle } from "react-native-svg";
import { kgToLb, Session } from "./model";
import { useStoreSelector } from "./store";
import { trainingInsights, weeklyStreak } from "./training-insights";
import { C, Panel, Row, T } from "./ui";
import { font } from "./typography";

type Props = {
  sessions: Session[];
  date: string;
  weight: number | null;
  onProfile: () => void;
  onProgress: () => void;
  wide: boolean;
  showActivityOnWide?: boolean;
};

export function TrainingOverview({
  sessions,
  date,
  weight,
  onProfile,
  onProgress,
  wide,
  showActivityOnWide = true,
}: Props) {
  const insight = useMemo(
    () => trainingInsights(sessions, date),
    [sessions, date],
  );
  const streak = useMemo(
    () => weeklyStreak(sessions, date),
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
  const displayVolume =
    weightUnit === "lb"
      ? Math.round(kgToLb(insight.volume))
      : Math.round(insight.volume);
  const compactVolume =
    displayVolume >= 10000
      ? `${(displayVolume / 1000).toFixed(1)}k`
      : displayVolume.toLocaleString();

  return (
    <View
      style={{
        flexDirection: wide && showActivityOnWide ? "row" : "column",
        gap: 12,
        alignItems: "stretch",
      }}
    >
      <View
        style={{
          flex: wide && showActivityOnWide ? 1 : undefined,
          width: wide && showActivityOnWide ? undefined : "100%",
          gap: 10,
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Panel
            style={{
              flex: 1,
              padding: 14,
              borderRadius: 20,
              gap: 4,
              minHeight: 102,
              justifyContent: "space-between",
            }}
          >
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              Last 7 days
            </T>
            <T
              accessibilityLabel={`${insight.completed} completed sessions in the last 7 days`}
              style={{
                fontFamily: font.semibold,
                fontSize: 26,
                lineHeight: 32,
                fontVariant: ["tabular-nums"],
              }}
            >
              {insight.completed}
            </T>
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              {insight.completed === 1 ? "Session" : "Sessions"}
            </T>
          </Panel>

          <Panel
            style={{
              flex: 1,
              padding: 14,
              borderRadius: 20,
              gap: 4,
              minHeight: 102,
              justifyContent: "space-between",
            }}
          >
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              7d volume
            </T>
            <T
              accessibilityLabel={`${displayVolume} ${weightUnit} logged in the last 7 days`}
              style={{
                fontFamily: font.semibold,
                fontSize: 24,
                lineHeight: 32,
                fontVariant: ["tabular-nums"],
              }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {compactVolume}
            </T>
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              {weightUnit} lifted
            </T>
          </Panel>

          <Panel
            style={{
              flex: 1,
              padding: 14,
              borderRadius: 20,
              gap: 4,
              minHeight: 102,
              justifyContent: "space-between",
            }}
          >
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              Streak
            </T>
            <T
              accessibilityLabel={`${streak} active week streak`}
              style={{
                fontFamily: font.semibold,
                fontSize: 26,
                lineHeight: 32,
                fontVariant: ["tabular-nums"],
                color: streak > 0 ? "#8dcfa5" : C.ink,
              }}
            >
              {streak}w
            </T>
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              {streak > 0 ? "Active wks" : "Start now"}
            </T>
          </Panel>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Update body weight"
          onPress={onProfile}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#141414",
            borderWidth: 1,
            borderColor: "#262626",
            borderRadius: 16,
            paddingHorizontal: 14,
            minHeight: 44,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <T kind="small" style={{ color: C.muted }}>
            Body weight
          </T>
          <Row style={{ gap: 6 }}>
            <T
              kind="small"
              style={{
                fontFamily: font.semibold,
                color: displayWeight == null ? C.muted : C.ink,
              }}
            >
              {displayWeight == null
                ? "Add in profile"
                : `${displayWeight} ${weightUnit}`}
            </T>
            <ArrowUpRight size={15} color={C.muted} />
          </Row>
        </Pressable>
      </View>

      {wide && showActivityOnWide && (
        <View style={{ flex: 1.15 }}>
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
    weightUnit === "lb"
      ? Math.round(kgToLb(insight.volume))
      : Math.round(insight.volume);
  const activeDays = insight.activity.filter((d) => d.count > 0).length;

  return (
    <Panel style={{ padding: 18, borderRadius: 22, gap: 12, flex: 1 }}>
      <Row>
        <View style={{ flex: 1, gap: 2 }}>
          <T kind="heading" style={{ fontSize: 18, lineHeight: 24 }}>
            Consistency
          </T>
          <T kind="small" style={{ color: C.muted }}>
            12 weeks · {activeDays} training {activeDays === 1 ? "day" : "days"}
          </T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View training activity"
          onPress={onProgress}
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
            backgroundColor: "#242424",
          }}
        >
          <ArrowUpRight size={18} color={C.ink} />
        </Pressable>
      </Row>

      <Row style={{ gap: 8, alignItems: "center" }}>
        <View
          style={{
            height: 92,
            justifyContent: "space-between",
            paddingVertical: 4,
          }}
        >
          <T kind="small" style={{ color: C.faint, fontSize: 10, lineHeight: 12 }}>
            M
          </T>
          <T kind="small" style={{ color: C.faint, fontSize: 10, lineHeight: 12 }}>
            W
          </T>
          <T kind="small" style={{ color: C.faint, fontSize: 10, lineHeight: 12 }}>
            F
          </T>
          <T kind="small" style={{ color: C.faint, fontSize: 10, lineHeight: 12 }}>
            S
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <Svg
            viewBox="0 0 280 96"
            width="100%"
            height={92}
            accessible
            accessibilityLabel={`${activeDays} training days over the displayed 12 weeks`}
          >
            {insight.activity.map((day, i) => (
              <Circle
                key={day.date}
                cx={10 + Math.floor(i / 7) * 23.6}
                cy={8 + (i % 7) * 13.5}
                r={day.count ? 4 : 2.6}
                fill={
                  day.count ? C.accent : day.future ? "#222222" : "#3f3f3f"
                }
              />
            ))}
          </Svg>
        </View>
      </Row>

      <Row
        style={{
          borderTopWidth: 1,
          borderTopColor: "#262626",
          paddingTop: 12,
          alignItems: "center",
        }}
      >
        <T kind="small" style={{ color: C.muted, flex: 1 }}>
          7-day logged load × reps
        </T>
        <T
          style={{
            fontFamily: font.semibold,
            fontSize: 18,
            lineHeight: 24,
            fontVariant: ["tabular-nums"],
          }}
        >
          {displayVolume.toLocaleString()}{" "}
          <T kind="small" style={{ color: C.muted }}>
            {weightUnit}
          </T>
        </T>
      </Row>
    </Panel>
  );
}
