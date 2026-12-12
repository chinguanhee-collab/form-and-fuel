import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Check, Plus, RotateCcw, Sparkles } from "./icons";
import {
  MEAL_SUGGESTION_SOURCES,
  type MealSuggestion,
  type MealSuggestionSource,
  pickLocalMealSuggestions,
  remainingMacros,
  suggestNextMealsWithAI,
} from "./meal-suggestions-core";
import type { Macros, Meal, Profile, Targets } from "./model";
import type { WeightTrendSummary } from "./training-insights";
import { font } from "./typography";
import { Button, C, Panel, Row, T } from "./ui";

const FALLBACK_RING_REF: Macros = {
  calories: 2800,
  protein: 130,
  carbs: 390,
  fat: 70,
};

const RING_COLORS = {
  calories: "#ef5d6c",
  caloriesOver: "#efa474",
  protein: "#8dcfa5",
  carbs: "#7ab8ff",
  fat: "#f3c46b",
};

function ringRatio(value: number, goal: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(goal) || goal <= 0) return 0;
  return Math.min(1, Math.max(0, value / goal));
}

function diffLabel(diff: number, unit: string): { text: string; color: string } {
  const rounded = Math.round(diff);
  if (rounded > 0) {
    return {
      text: `${rounded.toLocaleString()}${unit} left`,
      color: C.faint,
    };
  }
  if (rounded === 0) {
    return { text: "Target met", color: RING_COLORS.protein };
  }
  return {
    text: `+${Math.abs(rounded).toLocaleString()}${unit} over`,
    color: RING_COLORS.caloriesOver,
  };
}

export function NutritionMacroRingsCard({
  total,
  target,
  proteinHitDays,
  netBalance,
  totalBurn,
  weightTrend,
  profileGoal,
  wide = false,
  onOpenTargets,
  onCalculateTargets,
}: {
  total: Macros;
  target: Targets | null;
  proteinHitDays: { hits: number; logged: number };
  netBalance: number | null;
  totalBurn: number | null;
  weightTrend?: WeightTrendSummary | null;
  profileGoal?: string;
  wide?: boolean;
  onOpenTargets: () => void;
  onCalculateTargets: () => void;
}) {
  const narrow = useWindowDimensions().width < 380;
  const ringGoal = target ?? FALLBACK_RING_REF;
  const calOver = target ? total.calories > target.calories : false;
  const calStroke = calOver ? RING_COLORS.caloriesOver : RING_COLORS.calories;
  const calPct = target
    ? Math.round((total.calories / Math.max(1, target.calories)) * 100)
    : null;

  const size = wide ? 124 : narrow ? 98 : 114;
  const center = size / 2;
  const rings = [
    {
      key: "calories" as const,
      r: wide ? 54 : narrow ? 43 : 50,
      strokeWidth: wide ? 8 : narrow ? 6.5 : 7.5,
      color: calStroke,
      ratio: ringRatio(total.calories, ringGoal.calories),
    },
    {
      key: "protein" as const,
      r: wide ? 43 : narrow ? 34 : 40,
      strokeWidth: wide ? 7.5 : narrow ? 6.5 : 7,
      color: RING_COLORS.protein,
      ratio: ringRatio(total.protein, ringGoal.protein),
    },
    {
      key: "carbs" as const,
      r: wide ? 32 : narrow ? 25 : 30,
      strokeWidth: wide ? 7.5 : narrow ? 6.5 : 7,
      color: RING_COLORS.carbs,
      ratio: ringRatio(total.carbs, ringGoal.carbs),
    },
  ];

  const legendRows = [
    {
      key: "calories" as const,
      label: "Calories",
      unit: " kcal",
      shortUnit: " kcal",
      dotColor: calStroke,
      value: Math.round(total.calories),
      goal: target ? Math.round(target.calories) : null,
    },
    {
      key: "protein" as const,
      label: "Protein",
      unit: " g",
      shortUnit: "g",
      dotColor: RING_COLORS.protein,
      value: Math.round(total.protein),
      goal: target ? Math.round(target.protein) : null,
    },
    {
      key: "carbs" as const,
      label: "Carbs",
      unit: " g",
      shortUnit: "g",
      dotColor: RING_COLORS.carbs,
      value: Math.round(total.carbs),
      goal: target ? Math.round(target.carbs) : null,
    },
    {
      key: "fat" as const,
      label: "Fat",
      unit: " g",
      shortUnit: "g",
      dotColor: RING_COLORS.fat,
      value: Math.round(total.fat),
      goal: target ? Math.round(target.fat) : null,
    },
  ];

  return (
    <Panel style={{ padding: 18, borderRadius: 22, gap: 14 }}>
      <Row style={{ flexWrap: "wrap", gap: 8 }}>
        <T
          kind="small"
          style={{
            color: C.muted,
            textTransform: "uppercase",
            letterSpacing: 0.7,
            fontSize: 11,
            fontFamily: font.semibold,
            flexShrink: 1,
          }}
        >
          {target
            ? calOver
              ? "Today · Over goal"
              : "Today's macro rings"
            : "Today's macros"}
        </T>
        <Row style={{ gap: 8 }}>
          {proteinHitDays.logged >= 2 && (
            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: "rgba(141, 207, 165, 0.14)",
                borderWidth: 1,
                borderColor: "rgba(141, 207, 165, 0.34)",
              }}
            >
              <T
                kind="small"
                style={{
                  color: "#8dcfa5",
                  fontSize: 11,
                  lineHeight: 14,
                  fontFamily: font.semibold,
                }}
              >
                Protein {proteinHitDays.hits}/{proteinHitDays.logged}d
              </T>
            </View>
          )}
          <Button
            compact
            variant="subtle"
            label="Targets"
            onPress={onOpenTargets}
          />
        </Row>
      </Row>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: wide ? 20 : 14,
        }}
      >
        <View
          style={{
            width: size,
            height: size,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            style={{ position: "absolute", top: 0, left: 0 }}
          >
            {rings.map((ring) => {
              const circumference = 2 * Math.PI * ring.r;
              const dashOffset = circumference * (1 - ring.ratio);
              return (
                <React.Fragment key={ring.key}>
                  <Circle
                    cx={center}
                    cy={center}
                    r={ring.r}
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth={ring.strokeWidth}
                    fill="none"
                  />
                  {ring.ratio > 0 && (
                    <Circle
                      cx={center}
                      cy={center}
                      r={ring.r}
                      stroke={ring.color}
                      strokeWidth={ring.strokeWidth}
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={`${circumference}`}
                      strokeDashoffset={dashOffset}
                      rotation={-90}
                      origin={`${center}, ${center}`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </Svg>
          <View style={{ alignItems: "center" }}>
            <T
              kind="number"
              testID="nutrition-kcal-pct"
              style={{
                fontSize: wide ? 18 : 16,
                lineHeight: wide ? 20 : 18,
                fontFamily: font.semibold,
                color: calOver ? RING_COLORS.caloriesOver : C.ink,
              }}
            >
              {calPct !== null
                ? `${calPct}%`
                : Math.round(total.calories).toLocaleString()}
            </T>
            <T
              kind="small"
              style={{ color: C.muted, fontSize: 9.5, lineHeight: 12 }}
            >
              kcal
            </T>
          </View>
        </View>

        <View style={{ flex: 1, gap: 9 }}>
          {legendRows.map((row) => {
            const diff = row.goal !== null ? row.goal - row.value : null;
            const status =
              diff !== null ? diffLabel(diff, row.shortUnit) : null;
            return (
              <View
                key={row.key}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 7,
                    flexShrink: 1,
                  }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: row.dotColor,
                      flexShrink: 0,
                    }}
                  />
                  <T
                    kind="small"
                    numberOfLines={1}
                    style={{
                      color: C.ink,
                      fontSize: 12.5,
                      fontFamily: font.medium,
                      flexShrink: 1,
                    }}
                  >
                    {row.label}
                  </T>
                </View>

                <View style={{ alignItems: "flex-end", flexShrink: 0 }}>
                  <T
                    kind="small"
                    style={{
                      color: C.ink,
                      fontSize: 12.5,
                      lineHeight: 16,
                      fontFamily: font.semibold,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {row.value.toLocaleString()}
                    <T
                      kind="small"
                      style={{
                        color: C.muted,
                        fontSize: 11.5,
                        fontFamily: font.regular,
                      }}
                    >
                      {row.goal !== null
                        ? ` / ${row.goal.toLocaleString()}${row.key === "calories" ? "" : "g"}`
                        : row.unit}
                    </T>
                  </T>
                  {status && (
                    <T
                      kind="small"
                      style={{
                        color: status.color,
                        fontSize: 10.5,
                        lineHeight: 13,
                      }}
                    >
                      {status.text}
                    </T>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {netBalance !== null && totalBurn != null && (
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#242424",
            paddingTop: 10,
          }}
        >
          <T kind="small" style={{ color: C.faint }}>
            Total burn {Math.round(totalBurn).toLocaleString()} kcal
            {" · "}Net {netBalance > 0 ? "+" : ""}
            {netBalance.toLocaleString()} kcal
          </T>
        </View>
      )}

      {weightTrend && (
        <View
          style={{
            borderTopWidth: netBalance !== null && totalBurn != null ? 0 : 1,
            borderTopColor: "#242424",
            paddingTop: netBalance !== null && totalBurn != null ? 0 : 10,
          }}
        >
          <T kind="small" style={{ color: C.muted }}>
            {(() => {
              const sign =
                weightTrend.deltaKgPerWeek > 0
                  ? "+"
                  : weightTrend.deltaKgPerWeek < 0
                    ? "−"
                    : "";
              const abs = Math.abs(weightTrend.deltaKgPerWeek).toFixed(1);
              const goalLower = (profileGoal ?? "").toLowerCase();
              const status =
                Math.abs(weightTrend.deltaKgPerWeek) < 0.1
                  ? "Steady"
                  : goalLower.includes("lose") ||
                      goalLower.includes("cut") ||
                      goalLower.includes("fat")
                    ? weightTrend.deltaKgPerWeek < 0
                      ? "On track"
                      : "Trending up"
                    : goalLower.includes("gain") ||
                        goalLower.includes("muscle") ||
                        goalLower.includes("strength")
                      ? weightTrend.deltaKgPerWeek > 0
                        ? "Trending up"
                        : "Flat / cut"
                      : `${weightTrend.recentAvgKg.toFixed(1)} kg avg`;
              return `7d weight trend ${sign}${abs} kg/wk · ${status}`;
            })()}
          </T>
        </View>
      )}

      {!target && (
        <Button
          compact
          variant="subtle"
          label="Calculate targets"
          onPress={onCalculateTargets}
        />
      )}
    </Panel>
  );
}

export function WhatToEatNextCard({
  total,
  target,
  mealsToday,
  profile,
  onLogMeal,
  onCalculateTargets,
}: {
  total: Macros;
  target: Targets | null;
  mealsToday: Meal[];
  profile: Profile;
  onLogMeal: (meal: Omit<Meal, "id" | "date">) => void;
  onCalculateTargets?: () => void;
}) {
  const { width } = useWindowDimensions();
  const narrow = width < 900;
  const [source, setSource] = useState<MealSuggestionSource>("hawker");
  const [offsetBySource, setOffsetBySource] = useState<
    Record<MealSuggestionSource, number>
  >({
    hawker: 0,
    quick: 0,
    home: 0,
  });
  const [aiBySource, setAiBySource] = useState<
    Partial<Record<MealSuggestionSource, MealSuggestion[]>>
  >({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const reqIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const remaining = useMemo(
    () => remainingMacros(total, target),
    [total, target],
  );
  const loggedNames = useMemo(
    () => mealsToday.map((m) => m.name.trim().toLowerCase()),
    [mealsToday],
  );

  const localSuggestions = useMemo(
    () =>
      pickLocalMealSuggestions(
        remaining,
        source,
        offsetBySource[source] ?? 0,
        mealsToday.map((m) => m.name),
        3,
      ),
    [remaining, source, offsetBySource, mealsToday],
  );

  const suggestions = aiBySource[source] ?? localSuggestions;

  const handleRefreshIdeas = async () => {
    if (aiLoading) return;
    const reqSource = source;
    const nextOffset = (offsetBySource[reqSource] ?? 0) + 1;
    const reqId = ++reqIdRef.current;
    setOffsetBySource((prev) => ({ ...prev, [reqSource]: nextOffset }));
    setAiLoading(true);
    setAiStatusNote(null);
    try {
      const result = await suggestNextMealsWithAI({
        total,
        target,
        source: reqSource,
        userContext: { profile, targets: target },
        existingMealNames: mealsToday.map((m) => m.name),
        offset: nextOffset,
      });
      if (!mountedRef.current || reqIdRef.current !== reqId) return;
      if (result.fromAI) {
        setAiBySource((prev) => ({ ...prev, [reqSource]: result.suggestions }));
        setAiStatusNote("Fresh AI picks calibrated to your remaining macros");
      } else {
        setAiBySource((prev) => {
          const next = { ...prev };
          delete next[reqSource];
          return next;
        });
        setAiStatusNote("Showing curated Singapore picks for your gap");
      }
    } catch {
      if (!mountedRef.current || reqIdRef.current !== reqId) return;
      setAiStatusNote("Showing curated Singapore picks for your gap");
    } finally {
      if (mountedRef.current && reqIdRef.current === reqId) {
        setAiLoading(false);
      }
    }
  };

  const gapSummary = !target
    ? total.calories === 0 && total.protein === 0
      ? "Sample daily guide (130g P · 2,800 kcal)"
      : `Sample guide · ${remaining.protein}g P · ${remaining.calories.toLocaleString()} kcal left`
    : remaining.calories === 0 && remaining.protein === 0
      ? "Daily targets reached"
      : `${remaining.protein}g protein · ${remaining.calories.toLocaleString()} kcal left`;

  return (
    <Panel style={{ padding: 16, borderRadius: 22, gap: 12 }}>
      <Row style={{ alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Sparkles size={15} color={RING_COLORS.fat} />
            <T kind="title" style={{ fontSize: 16 }}>
              What should I eat next?
            </T>
          </View>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 8,
            }}
          >
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              {gapSummary}
            </T>
            {!target && onCalculateTargets && (
              <Pressable
                accessibilityRole="button"
                testID="eat-next-set-targets"
                onPress={onCalculateTargets}
                style={({ pressed }) => ({
                  paddingHorizontal: 9,
                  paddingVertical: 2.5,
                  borderRadius: 999,
                  backgroundColor: "rgba(110, 231, 183, 0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(110, 231, 183, 0.4)",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <T
                  kind="small"
                  style={{
                    color: "#6ee7b7",
                    fontSize: 11,
                    lineHeight: 14,
                    fontFamily: font.semibold,
                  }}
                >
                  Set your targets →
                </T>
              </Pressable>
            )}
          </View>
        </View>
        <Button
          compact
          variant="subtle"
          disabled={aiLoading}
          icon={<RotateCcw size={13} color={C.ink} />}
          label={aiLoading ? "Thinking…" : "AI ideas"}
          testID="nutrition-ai-refresh"
          onPress={() => {
            void handleRefreshIdeas();
          }}
        />
      </Row>

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        {MEAL_SUGGESTION_SOURCES.map((tab) => {
          const active = tab.id === source;
          return (
            <Pressable
              key={tab.id}
              testID={`nutrition-eat-source-${tab.id}`}
              onPress={() => {
                setSource(tab.id);
                setAiStatusNote(null);
              }}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: active
                  ? "rgba(239, 93, 108, 0.16)"
                  : C.surfaceSubtle,
                borderWidth: 1,
                borderColor: active ? "rgba(239, 93, 108, 0.55)" : C.lineSubtle,
              }}
            >
              <T
                kind="small"
                style={{
                  fontSize: 12,
                  lineHeight: 15,
                  color: active ? "#ff9ba1" : C.muted,
                  fontFamily: active ? font.semibold : font.medium,
                }}
              >
                {tab.label}
              </T>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 8 }}>
        {suggestions.map((item, idx) => {
          const isLogged = loggedNames.includes(item.name.trim().toLowerCase());
          return (
            <View
              key={item.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                padding: 12,
                paddingRight: narrow && idx === 0 ? 54 : 12,
                borderRadius: 14,
                backgroundColor: "rgba(255,255,255,0.03)",
                borderWidth: 1,
                borderColor: isLogged
                  ? "rgba(141, 207, 165, 0.38)"
                  : C.lineSubtle,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    flexWrap: "wrap",
                  }}
                >
                  <T
                    style={{
                      fontSize: 14,
                      lineHeight: 18,
                      fontFamily: font.semibold,
                      color: C.ink,
                    }}
                  >
                    {item.name}
                  </T>
                  {item.ai && (
                    <View
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                        borderRadius: 999,
                        backgroundColor: "rgba(243, 196, 107, 0.14)",
                      }}
                    >
                      <T
                        kind="small"
                        style={{
                          fontSize: 10,
                          lineHeight: 13,
                          color: RING_COLORS.fat,
                          fontFamily: font.semibold,
                        }}
                      >
                        AI
                      </T>
                    </View>
                  )}
                </View>
                <T
                  kind="small"
                  style={{ color: C.muted, fontSize: 12, lineHeight: 16 }}
                >
                  {item.subtitle}
                </T>
                <T
                  kind="small"
                  style={{
                    color: C.faint,
                    fontSize: 11.5,
                    lineHeight: 15,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  <T
                    kind="small"
                    style={{
                      color: RING_COLORS.protein,
                      fontSize: 11.5,
                      fontFamily: font.semibold,
                    }}
                  >
                    {item.protein}g P
                  </T>
                  {` · ${item.calories} kcal · ${item.carbs}g C · ${item.fat}g F`}
                </T>
              </View>
              <Button
                compact
                variant={isLogged ? "subtle" : "secondary"}
                disabled={isLogged}
                icon={
                  isLogged ? (
                    <Check size={13} color={RING_COLORS.protein} />
                  ) : (
                    <Plus size={13} color={C.ink} />
                  )
                }
                label={isLogged ? "Logged" : "Log"}
                testID={`eat-next-log-${item.id}`}
                onPress={() =>
                  onLogMeal({
                    name: item.name,
                    calories: item.calories,
                    protein: item.protein,
                    carbs: item.carbs,
                    fat: item.fat,
                  })
                }
              />
            </View>
          );
        })}
      </View>

      {aiStatusNote && (
        <T kind="small" style={{ color: C.faint, fontSize: 11.5 }}>
          {aiStatusNote}
        </T>
      )}
    </Panel>
  );
}
