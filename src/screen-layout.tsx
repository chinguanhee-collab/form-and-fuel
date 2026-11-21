import React from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { localDate, shiftDate, type Tab } from "./model";
import type { Editor } from "./editors";
import { Button, C, Row, T } from "./ui";

export type ScreenProps = {
  date: string;
  setDate: (d: string) => void;
  open: (e: Editor) => void;
  go: (t: Tab) => void;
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
}: Pick<ScreenProps, "date" | "setDate">) {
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
          backgroundColor: "#161616",
          borderWidth: 1,
          borderColor: "#2a2a2a",
          borderRadius: 999,
          paddingHorizontal: 4,
          paddingVertical: 2,
          gap: 6,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          onPress={() => setDate(shiftDate(date, -1))}
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
          }}
        >
          <T kind="small" style={{ color: C.muted }}>
            ‹
          </T>
        </Pressable>
        <T kind="small" style={{ color: C.ink }}>
          {dateLabel}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next day"
          onPress={() => setDate(shiftDate(date, 1))}
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
          }}
        >
          <T kind="small" style={{ color: C.muted }}>
            ›
          </T>
        </Pressable>
      </View>
      {date !== localDate() && (
        <Button compact label="Today" onPress={() => setDate(localDate())} />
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
