import React from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { ChevronLeft, ChevronRight } from "./icons";
import { localDate, shiftDate, type Tab } from "./model";
import type { Editor } from "./editors";
import { Button, C, Row, T } from "./ui";
import { font } from "./typography";

export type ScreenProps = {
  date: string;
  setDate: (d: string) => void;
  open: (e: Editor) => void;
  go: (t: Tab) => void;
  today?: string;
  focusSection?: (target: React.ComponentRef<typeof View>) => void;
};

export function Heading({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Row style={{ alignItems: "center", flexWrap: "wrap", gap: 12 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 170, gap: 6 }}>
        <T accessibilityRole="header" kind="title">
          {title}
        </T>
        {typeof sub === "string" ? (
          sub ? (
            <T style={{ color: C.muted, maxWidth: 640 }}>{sub}</T>
          ) : null
        ) : (
          sub
        )}
      </View>
      {action}
    </Row>
  );
}

export function CompactDatePill({
  date,
  setDate,
  today,
}: Pick<ScreenProps, "date" | "setDate" | "today">) {
  const currentToday = today ?? localDate();
  const dateLabel = new Date(date + "T12:00:00").toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: C.surfaceSubtle,
          borderWidth: 1,
          borderColor: C.lineSubtle,
          borderRadius: 999,
          paddingHorizontal: 3,
          paddingVertical: 2,
          gap: 4,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          onPress={() => setDate(shiftDate(date, -1))}
          style={({ pressed }) => ({
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
            backgroundColor: pressed ? C.raised : "transparent",
          })}
        >
          <ChevronLeft size={16} color={C.muted} />
        </Pressable>
        <T
          kind="small"
          style={{
            color: C.ink,
            fontFamily: font.medium,
            paddingHorizontal: 2,
          }}
        >
          {dateLabel}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next day"
          onPress={() => setDate(shiftDate(date, 1))}
          style={({ pressed }) => ({
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
            backgroundColor: pressed ? C.raised : "transparent",
          })}
        >
          <ChevronRight size={16} color={C.muted} />
        </Pressable>
      </View>
      {date !== currentToday && (
        <Button compact label="Today" onPress={() => setDate(currentToday)} />
      )}
    </View>
  );
}

export function useWide() {
  return useWindowDimensions().width >= 800;
}

export function countLabel(count: number, unit: string) {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}
