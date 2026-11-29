import React, { useEffect, useRef, useState } from "react";
import { Animated, Platform, ScrollView } from "react-native";
import Svg, {
  Circle,
  G,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { useReducedMotion } from "./motion";
import { C, T } from "./ui";
import { font } from "./typography";
import { useSurfaceTransition } from "./MotionSurface";
import { motionTiming } from "./motion-tokens";
type Point = { date: string; value: number | null };
function DayTarget({
  label,
  onPress,
  date,
  tabStop,
  onMove,
  children,
}: {
  label: string;
  onPress: () => void;
  date: string;
  tabStop: boolean;
  onMove: (key: string, node: SVGGElement) => void;
  children: React.ReactNode;
}) {
  return Platform.OS === "web" ? (
    React.createElement(
      "g",
      {
        role: "button",
        tabIndex: tabStop ? 0 : -1,
        "data-chart-day": date,
        "aria-label": label,
        onClick: onPress,
        onFocus: onPress,
        onKeyDown: (event: React.KeyboardEvent<SVGGElement>) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            onMove(event.key, event.currentTarget);
            return;
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onPress();
          }
        },
        style: {
          cursor: "pointer",
          WebkitTapHighlightColor: "transparent",
        },
      },
      children,
    )
  ) : (
    <G onPress={onPress} accessible accessibilityLabel={label}>
      {children}
    </G>
  );
}
export function DailyValueChart({
  points,
  color,
  label,
  unit,
  bars = false,
  goal,
}: {
  points: Point[];
  color: string;
  label: string;
  unit: string;
  bars?: boolean;
  goal?: number | null;
}) {
  const [width, setWidth] = useState(Platform.OS === "web" ? 0 : 300),
    [selected, setSelected] = useState<string | null>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const lastDate = points.at(-1)?.date;
  useEffect(() => {
    if (width <= 0 || points.length <= 7) return;
    const frame = requestAnimationFrame(() =>
      scroller.current?.scrollToEnd({ animated: false }),
    );
    return () => cancelAnimationFrame(frame);
  }, [width, points.length, lastDate]);
  const reduced = useReducedMotion();
  const surface = useSurfaceTransition(
    `${points.map((point) => `${point.date}:${point.value}`).join("|")}`,
    width > 0,
    motionTiming.data,
    0,
  );
  const [opacity] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (Platform.OS === "web") return;
    Animated.timing(opacity, {
      toValue: 1,
      duration: reduced ? 0 : motionTiming.data,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
    return () => opacity.stopAnimation();
  }, [opacity, reduced]);
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value])),
    tight = unit === "bpm" || unit === "kg";
  const rangeValues =
    goal != null && goal > 0 ? [...values, goal] : values;
  const lo = rangeValues.length ? Math.min(...rangeValues) : 0,
    hi = rangeValues.length ? Math.max(...rangeValues) : 1;
  const pad = Math.max(
    unit === "bpm" ? 2 : unit === "kg" ? 0.5 : 1,
    (hi - lo) * 0.2,
  );
  const bottom = tight ? Math.max(0, Math.floor(lo - pad)) : 0,
    top = bars ? Math.max(2, Math.ceil(hi + 1)) : Math.ceil(hi + pad);
  const chartWidth = Math.max(
    width,
    points.length > 7 ? points.length * 46 + 48 : 296,
  );
  const leftEdge = unit === "kcal" ? 38 : 32;
  const x = (i: number) =>
      leftEdge + 8 + (i / Math.max(1, points.length - 1)) * (chartWidth - leftEdge - 24),
    y = (v: number) => 120 - ((v - bottom) / Math.max(1, top - bottom)) * 85;
  const format = (v: number) =>
    unit === "kg" || unit === "h" ? v.toFixed(1) : String(Math.round(v));
  const formatCompact = (v: number) =>
    unit === "kcal" && v >= 1000
      ? `${(v / 1000).toFixed(1)}k`
      : format(v);
  const formatReadableDate = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  let path = "";
  points.forEach((p, i) => {
    if (p.value !== null)
      path += `${i && points[i - 1].value !== null ? "L" : "M"}${x(i)},${y(p.value)}`;
  });
  const selectedPoint = points.find((p) => p.date === selected),
    selectedIndex = points.findIndex((p) => p.date === selected);
  const keyboardIndex =
    selectedIndex >= 0 ? selectedIndex : Math.max(0, points.length - 1);
  const move = (key: string, source: SVGGElement) => {
    const index =
      key === "Home"
        ? 0
        : key === "End"
          ? points.length - 1
          : Math.max(
              0,
              Math.min(
                points.length - 1,
                keyboardIndex + (key === "ArrowLeft" ? -1 : 1),
              ),
            );
    const point = points[index];
    if (!point) return;
    setSelected(point.date);
    const target = source
      .closest("svg")
      ?.querySelectorAll<SVGGElement>("[data-chart-day]")[index];
    if (target) {
      (target as unknown as HTMLElement).focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };
  return (
    <Animated.View
      ref={surface}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        gap: 4,
        ...(Platform.OS === "web"
          ? { opacity: width > 0 ? 1 : 0 }
          : { opacity }),
      }}
    >
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={points.length > 7}
        contentContainerStyle={{ width: chartWidth }}
      >
        <Svg
          width={chartWidth}
          height={153}
          viewBox={`0 0 ${chartWidth} 153`}
          {...(Platform.OS === "web"
            ? { role: "group" as const, "aria-label": `${label}, daily values` }
            : { accessibilityLabel: `${label}, daily values` })}
        >
          {[bottom, (top + bottom) / 2, top].map((value) => (
            <React.Fragment key={value}>
              <Line
                x1={leftEdge}
                x2={chartWidth - 10}
                y1={y(value)}
                y2={y(value)}
                stroke={C.line}
              />
              <SvgText
                fontFamily={font.regular}
                x={0}
                y={y(value) + 4}
                fontSize={11}
                fill={C.muted}
              >
                {formatCompact(value)}
              </SvgText>
            </React.Fragment>
          ))}
          {goal != null && goal > bottom && goal < top && (
            <Line
              x1={leftEdge}
              x2={chartWidth - 10}
              y1={y(goal)}
              y2={y(goal)}
              stroke={color}
              strokeOpacity={0.55}
              strokeDasharray="4 4"
            />
          )}
          {!bars && (
            <Path d={path} fill="none" stroke={color} strokeWidth={2} />
          )}
          {selectedPoint && (
            <Line
              x1={x(selectedIndex)}
              x2={x(selectedIndex)}
              y1={22}
              y2={123}
              stroke={color}
              strokeDasharray="3 4"
            />
          )}
          {points.map((p, i) => (
            <DayTarget
              key={p.date}
              date={p.date}
              tabStop={i === keyboardIndex}
              onMove={move}
              label={`${p.date}: ${p.value === null ? "not recorded" : format(p.value) + " " + unit}`}
              onPress={() => setSelected(p.date)}
            >
              <Rect
                x={x(i) - 21}
                y={15}
                width={42}
                height={133}
                fill="transparent"
              />
              {p.value !== null &&
                (bars ? (
                  <Rect
                    x={x(i) - 5}
                    y={y(p.value)}
                    width={10}
                    height={120 - y(p.value)}
                    fill={color}
                    rx={2}
                  />
                ) : (
                  <Circle
                    cx={x(i)}
                    cy={y(p.value)}
                    r={selected === p.date ? 5 : 3.5}
                    fill={color}
                    stroke={selected === p.date ? C.ink : "none"}
                    strokeWidth={1.5}
                  />
                ))}
              <SvgText
                x={x(i)}
                y={p.value === null ? 110 : y(p.value) - 10}
                textAnchor="middle"
                fill={p.value === null ? C.muted : C.ink}
                fontSize={11}
                fontFamily={font.medium}
              >
                {p.value === null ? "—" : formatCompact(p.value)}
              </SvgText>
              <SvgText
                x={x(i)}
                y={145}
                fontFamily={font.regular}
                textAnchor="middle"
                fill={selected === p.date ? C.ink : C.muted}
                fontSize={11}
              >
                {p.date.slice(8)}/{p.date.slice(5, 7)}
              </SvgText>
            </DayTarget>
          ))}
        </Svg>
      </ScrollView>
      {selectedPoint ? (
        <T kind="small" accessibilityLiveRegion="polite" style={{ color }}>
          {formatReadableDate(selectedPoint.date)} ·{" "}
          {selectedPoint.value === null
            ? "Not recorded"
            : format(selectedPoint.value) + " " + unit}
        </T>
      ) : points.length > 7 ? (
        <T kind="small" style={{ color: C.muted }}>
          Swipe for dates · Tap for detail
        </T>
      ) : null}
    </Animated.View>
  );
}
