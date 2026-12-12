import React, { useMemo, useState } from "react";
import { Platform, Pressable, Share, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { ChevronRight, Sparkles } from "./icons";
import {
  calculateBarbellPlates,
  computeAdaptiveTdee,
  computeBodyRecompSummary,
  computeDailyReadiness,
  dailyMicronutrients,
  formatWorkoutShareText,
  groupMealsBySlot,
  habitStreak,
} from "./fitness-upgrades-core";
import {
  type BodyMeasurement,
  type LoggedSet,
  type Meal,
  type Session,
  type SetType,
  type WeightUnit,
  formatWeight,
  targetsFor,
} from "./model";
import { useStore } from "./store";
import { sessionSummary } from "./training-insights";
import { font } from "./typography";
import { Button, C, ErrorText, Field, Panel, Row, styles, T } from "./ui";

export function DailyReadinessAndHabitsCard({
  date,
  onOpenRecovery,
}: {
  date: string;
  onOpenRecovery: () => void;
}) {
  const { state, dispatch } = useStore();
  const readiness = useMemo(
    () => computeDailyReadiness(state, date),
    [state, date],
  );
  const todayHabit = state.habits?.[date] ?? {};
  const waterMl = todayHabit.waterMl ?? 0;
  const waterTargetMl = 2500;
  const waterPct = Math.min(100, Math.round((waterMl / waterTargetMl) * 100));
  const creatineDone = todayHabit.creatine === true;
  const creatineStreak = useMemo(
    () => habitStreak(state.habits, "creatine", date),
    [state.habits, date],
  );

  const ringColor = !readiness.hasSignals
    ? "#3a3a40"
    : readiness.tier === "peak"
      ? "#6ee7b7"
      : readiness.tier === "moderate"
        ? "#fbbf24"
        : "#f2777e";
  const r = 30;
  const circ = 2 * Math.PI * r;
  const dashOffset = readiness.hasSignals
    ? circ * (1 - readiness.score / 100)
    : circ;

  return (
    <View style={{ gap: 10 }}>
      <Panel style={{ padding: 14, borderRadius: 20, gap: 10 }}>
        <Row style={{ gap: 14, alignItems: "center" }}>
          <View
            style={{
              width: 72,
              height: 72,
              position: "relative",
              flexShrink: 0,
            }}
          >
            <Svg width={72} height={72} viewBox="0 0 76 76">
              <Circle
                cx={38}
                cy={38}
                r={r}
                fill="none"
                stroke="#222226"
                strokeWidth={6.5}
              />
              <Circle
                cx={38}
                cy={38}
                r={r}
                fill="none"
                stroke={ringColor}
                strokeWidth={6.5}
                strokeDasharray={`${circ}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                rotation={-90}
                origin="38, 38"
              />
            </Svg>
            <View
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                alignItems: "center",
                justifyContent: "center",
              }}
              pointerEvents="none"
            >
              <T
                style={{
                  fontSize: 15,
                  fontFamily: font.semibold,
                  color: C.ink,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {readiness.hasSignals ? `${readiness.score}%` : "—"}
              </T>
              <T kind="small" style={{ fontSize: 9, color: C.faint }}>
                READY
              </T>
            </View>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T
              style={{
                fontSize: 14.5,
                fontFamily: font.semibold,
                color: readiness.hasSignals ? ringColor : C.ink,
              }}
            >
              {readiness.title}
            </T>
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              {readiness.summary}
            </T>
            <T kind="small" style={{ color: C.ink, fontSize: 12 }}>
              {readiness.advice}
            </T>
          </View>
          {!readiness.hasSignals && (
            <Button
              compact
              variant="subtle"
              label="Log sleep"
              onPress={onOpenRecovery}
            />
          )}
        </Row>
      </Panel>

      <Row style={{ gap: 10, alignItems: "stretch" }}>
        <Panel
          style={{
            flex: 1,
            padding: 13,
            borderRadius: 18,
            gap: 7,
          }}
        >
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <T kind="small" style={{ color: C.muted }}>
              Water
            </T>
            <Row style={{ gap: 6, alignItems: "center" }}>
              {waterMl >= 250 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove 250 ml water"
                  onPress={() =>
                    dispatch({
                      type: "habit",
                      date,
                      patch: { waterMl: Math.max(0, waterMl - 250) },
                    })
                  }
                  style={{ paddingHorizontal: 4, paddingVertical: 2 }}
                >
                  <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
                    -250
                  </T>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                testID="habit-water-add"
                accessibilityLabel="Add 250 ml water"
                onPress={() =>
                  dispatch({
                    type: "habit",
                    date,
                    patch: { waterMl: waterMl + 250 },
                  })
                }
                style={({ pressed }) => ({
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 999,
                  backgroundColor: "rgba(96, 165, 250, 0.14)",
                  borderWidth: 1,
                  borderColor: "rgba(96, 165, 250, 0.4)",
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <T
                  kind="small"
                  style={{
                    color: "#60a5fa",
                    fontSize: 11,
                    fontFamily: font.semibold,
                  }}
                >
                  +250 ml
                </T>
              </Pressable>
            </Row>
          </Row>
          <T
            style={{
              fontSize: 17,
              fontFamily: font.semibold,
              fontVariant: ["tabular-nums"],
            }}
          >
            {(waterMl / 1000).toFixed(2)} / 2.5 L
          </T>
          <View
            style={{
              height: 5,
              borderRadius: 999,
              backgroundColor: "#232327",
              overflow: "hidden",
            }}
          >
            <View
              style={{
                height: 5,
                width: `${waterPct}%`,
                backgroundColor: "#60a5fa",
                borderRadius: 999,
              }}
            />
          </View>
        </Panel>

        <Pressable
          accessibilityRole="button"
          testID="habit-creatine-toggle"
          accessibilityLabel={
            creatineDone ? "Creatine 5g taken, tap to undo" : "Log Creatine 5g"
          }
          onPress={() =>
            dispatch({
              type: "habit",
              date,
              patch: { creatine: !creatineDone },
            })
          }
          style={({ pressed }) => ({
            flex: 1,
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: creatineDone ? "rgba(110, 231, 183, 0.42)" : C.line,
            borderRadius: 18,
            padding: 13,
            gap: 6,
            justifyContent: "space-between",
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <T kind="small" style={{ color: C.muted }}>
              Creatine 5g
            </T>
            {creatineStreak > 0 && (
              <T
                kind="small"
                style={{
                  color: "#6ee7b7",
                  fontSize: 11,
                  fontFamily: font.semibold,
                }}
              >
                {creatineStreak}d streak
              </T>
            )}
          </Row>
          <T
            style={{
              fontSize: 16,
              fontFamily: font.semibold,
              color: creatineDone ? "#6ee7b7" : C.ink,
            }}
          >
            {creatineDone ? "✓ Taken" : "Tap to log"}
          </T>
          <T kind="small" style={{ color: C.faint, fontSize: 11 }}>
            Daily habit
          </T>
        </Pressable>
      </Row>
    </View>
  );
}

const SET_TYPE_CYCLE: SetType[] = ["working", "warmup", "drop", "failure"];
const SET_TYPE_META: Record<
  SetType,
  { badge: string; color: string; bg: string; border: string }
> = {
  working: {
    badge: "Working",
    color: C.ink,
    bg: C.surfaceSubtle,
    border: C.lineSubtle,
  },
  warmup: {
    badge: "Warm-up",
    color: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.14)",
    border: "rgba(251, 191, 36, 0.45)",
  },
  drop: {
    badge: "Drop set",
    color: "#a78bfa",
    bg: "rgba(167, 139, 250, 0.14)",
    border: "rgba(167, 139, 250, 0.45)",
  },
  failure: {
    badge: "Failure",
    color: "#f2777e",
    bg: "rgba(242, 119, 126, 0.16)",
    border: "#f2777e",
  },
};

export function WorkoutProToolbar({
  set,
  note,
  weightUnit,
  onPatchSet,
  onSaveNote,
}: {
  set: LoggedSet;
  note?: string;
  weightUnit: WeightUnit;
  onPatchSet: (patch: Partial<Pick<LoggedSet, "setType" | "rir" | "weightKg">>) => void;
  onSaveNote: (nextNote: string) => void;
}) {
  const [showPlates, setShowPlates] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState(note ?? "");

  const curType: SetType = set.setType ?? "working";
  const typeStyle = SET_TYPE_META[curType];
  const rirCycle: (number | undefined)[] = [undefined, 3, 2, 1, 0];

  const platesInfo = useMemo(
    () => calculateBarbellPlates(set.weightKg, 20),
    [set.weightKg],
  );

  return (
    <View style={{ gap: 8 }}>
      {!!note && !editingNote && (
        <View
          style={{
            backgroundColor: "rgba(251, 191, 36, 0.08)",
            borderWidth: 1,
            borderColor: "rgba(251, 191, 36, 0.28)",
            borderRadius: 10,
            paddingHorizontal: 10,
            paddingVertical: 6,
          }}
        >
          <T kind="small" style={{ color: "#fbbf24", fontSize: 11.5 }}>
            Cue: {note}
          </T>
        </View>
      )}

      <Row style={{ flexWrap: "wrap", gap: 6 }}>
        <Pressable
          accessibilityRole="button"
          testID="runner-set-type"
          accessibilityLabel={`Set type: ${typeStyle.badge}. Tap to switch`}
          onPress={() => {
            const idx = SET_TYPE_CYCLE.indexOf(curType);
            const next = SET_TYPE_CYCLE[(idx + 1) % SET_TYPE_CYCLE.length];
            onPatchSet({ setType: next });
          }}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor: typeStyle.bg,
            borderWidth: 1,
            borderColor: typeStyle.border,
          }}
        >
          <T
            kind="small"
            style={{
              color: typeStyle.color,
              fontSize: 11.5,
              fontFamily: font.semibold,
            }}
          >
            {typeStyle.badge}
          </T>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          testID="runner-set-rir"
          accessibilityLabel="Cycle reps in reserve"
          onPress={() => {
            const idx = rirCycle.indexOf(set.rir);
            const next = rirCycle[(idx + 1) % rirCycle.length];
            onPatchSet({ rir: next });
          }}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor:
              set.rir !== undefined && set.rir <= 1
                ? "rgba(242, 119, 126, 0.16)"
                : C.surfaceSubtle,
            borderWidth: 1,
            borderColor:
              set.rir !== undefined && set.rir <= 1 ? "#f2777e" : C.lineSubtle,
          }}
        >
          <T
            kind="small"
            style={{
              color:
                set.rir !== undefined && set.rir <= 1 ? "#ffe4e6" : C.muted,
              fontSize: 11.5,
              fontFamily: font.semibold,
            }}
          >
            {set.rir === undefined ? "RIR —" : `RIR ${set.rir}`}
          </T>
        </Pressable>

        {set.loadMode !== "bodyweight" && (
          <Pressable
            accessibilityRole="button"
            testID="runner-plate-toggle"
            accessibilityLabel="Toggle barbell plate calculator"
            onPress={() => setShowPlates((v) => !v)}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: showPlates
                ? "rgba(242, 119, 126, 0.16)"
                : C.surfaceSubtle,
              borderWidth: 1,
              borderColor: showPlates ? "#f2777e" : C.lineSubtle,
            }}
          >
            <T
              kind="small"
              style={{
                color: showPlates ? "#ffe4e6" : C.muted,
                fontSize: 11.5,
                fontFamily: font.semibold,
              }}
            >
              Plates
            </T>
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          testID="runner-cue-toggle"
          accessibilityLabel="Edit exercise cue note"
          onPress={() => {
            setDraftNote(note ?? "");
            setEditingNote((v) => !v);
          }}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor: editingNote
              ? "rgba(242, 119, 126, 0.16)"
              : C.surfaceSubtle,
            borderWidth: 1,
            borderColor: editingNote ? "#f2777e" : C.lineSubtle,
          }}
        >
          <T
            kind="small"
            style={{
              color: editingNote ? "#ffe4e6" : C.muted,
              fontSize: 11.5,
              fontFamily: font.semibold,
            }}
          >
            {note ? "Edit cue" : "+ Cue"}
          </T>
        </Pressable>
      </Row>

      {showPlates && (
        <View
          style={{
            backgroundColor: "#0c0c0f",
            borderWidth: 1,
            borderColor: C.lineSubtle,
            borderRadius: 14,
            padding: 12,
            gap: 8,
          }}
        >
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <T kind="small" style={{ color: C.ink, fontFamily: font.semibold }}>
              {formatWeight(set.weightKg, weightUnit)} · {platesInfo.label}
            </T>
            <Row style={{ gap: 6 }}>
              <Button
                compact
                variant="subtle"
                label="-2.5"
                onPress={() =>
                  onPatchSet({ weightKg: Math.max(0, set.weightKg - 2.5) })
                }
              />
              <Button
                compact
                variant="subtle"
                label="+2.5"
                onPress={() =>
                  onPatchSet({ weightKg: Math.min(500, set.weightKg + 2.5) })
                }
              />
            </Row>
          </Row>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              height: 60,
              backgroundColor: C.bg,
              borderRadius: 10,
              paddingHorizontal: 10,
            }}
          >
            <View style={{ flex: 1, height: 6, backgroundColor: "#71717a", borderRadius: 2 }} />
            {[...platesInfo.plates].reverse().map((p, idx) => (
              <View
                key={`l-${idx}`}
                style={{
                  width: p.widthPx,
                  height: p.heightPx,
                  backgroundColor: p.color,
                  borderRadius: 2,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <T kind="small" style={{ fontSize: 8, color: p.textColor }}>
                  {p.weightKg}
                </T>
              </View>
            ))}
            <View style={{ width: 6, height: 18, backgroundColor: "#a1a1aa", borderRadius: 2 }} />
            <View style={{ flex: 1, height: 6, backgroundColor: "#71717a", borderRadius: 2 }} />
            <View style={{ width: 6, height: 18, backgroundColor: "#a1a1aa", borderRadius: 2 }} />
            {platesInfo.plates.map((p, idx) => (
              <View
                key={`r-${idx}`}
                style={{
                  width: p.widthPx,
                  height: p.heightPx,
                  backgroundColor: p.color,
                  borderRadius: 2,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <T kind="small" style={{ fontSize: 8, color: p.textColor }}>
                  {p.weightKg}
                </T>
              </View>
            ))}
            <View style={{ flex: 1, height: 6, backgroundColor: "#71717a", borderRadius: 2 }} />
          </View>
        </View>
      )}

      {editingNote && (
        <Row style={{ alignItems: "flex-end", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field
              label="Sticky exercise cue"
              value={draftNote}
              onChangeText={setDraftNote}
              placeholder="e.g. Seat height 4 · 1s chest pause"
              maxLength={200}
            />
          </View>
          <Button
            compact
            primary
            label="Save"
            onPress={() => {
              onSaveNote(draftNote);
              setEditingNote(false);
            }}
          />
        </Row>
      )}
    </View>
  );
}

export function WorkoutShareCard({
  session,
  prCount,
  weightUnit,
}: {
  session: Session;
  prCount: number;
  weightUnit: WeightUnit;
}) {
  const [copied, setCopied] = useState(false);
  const summary = useMemo(() => sessionSummary(session), [session]);
  const shareText = useMemo(
    () => formatWorkoutShareText(session, prCount, weightUnit),
    [session, prCount, weightUnit],
  );

  async function handleShare() {
    if (Platform.OS === "web") {
      try {
        await navigator.clipboard?.writeText(shareText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      } catch {
        // Clipboard unavailable; ignore quietly
      }
    } else {
      await Share.share({ message: shareText }).catch(() => {});
    }
  }

  return (
    <View
      style={{
        backgroundColor: "#141013",
        borderWidth: 1,
        borderColor: "rgba(242, 119, 126, 0.4)",
        borderRadius: 18,
        padding: 14,
        gap: 10,
      }}
    >
      <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
        <T
          kind="small"
          style={{
            color: C.accent,
            fontSize: 11,
            fontFamily: font.semibold,
            letterSpacing: 0.6,
          }}
        >
          SESSION HIGHLIGHT
        </T>
        <T kind="small" style={{ color: C.muted, fontSize: 11.5 }}>
          {session.date}
        </T>
      </Row>
      <Row style={{ flexWrap: "wrap", gap: 6 }}>
        {prCount > 0 && (
          <View
            style={{
              paddingHorizontal: 9,
              paddingVertical: 3,
              borderRadius: 999,
              backgroundColor: "rgba(251, 191, 36, 0.16)",
            }}
          >
            <T
              kind="small"
              style={{
                color: "#fbbf24",
                fontSize: 11.5,
                fontFamily: font.semibold,
              }}
            >
              🏆 {prCount} New {prCount === 1 ? "PR" : "PRs"}
            </T>
          </View>
        )}
        <View
          style={{
            paddingHorizontal: 9,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: "rgba(110, 231, 183, 0.12)",
          }}
        >
          <T
            kind="small"
            style={{
              color: "#6ee7b7",
              fontSize: 11.5,
              fontFamily: font.semibold,
            }}
          >
            {summary.completedSets} working sets ·{" "}
            {formatWeight(Math.round(summary.volumeKg), weightUnit)}
          </T>
        </View>
      </Row>
      <Button
        compact
        variant="subtle"
        label={copied ? "Copied summary ✓" : "Copy / share summary"}
        onPress={() => void handleShare()}
      />
    </View>
  );
}

export function AdaptiveTdeeCard({
  date,
  onOpenTargets,
}: {
  date: string;
  onOpenTargets: () => void;
}) {
  const { state, dispatch } = useStore();
  const [applied, setApplied] = useState(false);
  const tdee = useMemo(() => computeAdaptiveTdee(state, date), [state, date]);

  const chartPath = useMemo(() => {
    const pts = tdee.series;
    if (pts.length < 2) return null;
    const minW = Math.min(...pts.map((p) => Math.min(p.rawKg, p.trendKg)));
    const maxW = Math.max(...pts.map((p) => Math.max(p.rawKg, p.trendKg)));
    const span = Math.max(0.5, maxW - minW);
    const w = 280;
    const h = 72;
    const mapX = (idx: number) =>
      pts.length <= 1 ? 10 : 10 + (idx / (pts.length - 1)) * (w - 20);
    const mapY = (kg: number) => h - 10 - ((kg - minW) / span) * (h - 20);
    const d = pts
      .map(
        (p, idx) =>
          `${idx === 0 ? "M" : "L"}${mapX(idx).toFixed(1)} ${mapY(p.trendKg).toFixed(1)}`,
      )
      .join(" ");
    const dots = pts.map((p, idx) => ({
      cx: mapX(idx),
      cy: mapY(p.rawKg),
    }));
    return { d, dots };
  }, [tdee.series]);

  function applyNudge() {
    if (!tdee.ready || !tdee.recommendedKcal || tdee.deltaKcal === 0) return;
    const current = targetsFor(state, date) ?? {
      calories: tdee.currentTargetKcal,
      protein: 130,
      carbs: 350,
      fat: 70,
      sleepMinutes: 480,
    };
    const nextCalories = Math.max(1200, current.calories + tdee.deltaKcal);
    const nextCarbs = Math.max(0, current.carbs + Math.round(tdee.deltaKcal / 4));
    dispatch({
      type: "targets",
      date,
      targets: {
        ...current,
        calories: nextCalories,
        carbs: nextCarbs,
      },
    });
    setApplied(true);
  }

  return (
    <Panel style={{ padding: 16, borderRadius: 22, gap: 10 }}>
      <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
        <Row style={{ gap: 6, alignItems: "center" }}>
          <Sparkles size={15} color="#60a5fa" />
          <T kind="heading" style={{ fontSize: 16 }}>
            Adaptive TDEE &amp; Trend Weight
          </T>
        </Row>
        {tdee.ready && tdee.estimatedTdee !== null && (
          <T
            kind="small"
            style={{ color: "#6ee7b7", fontFamily: font.semibold }}
          >
            {tdee.estimatedTdee.toLocaleString()} kcal TDEE
          </T>
        )}
      </Row>

      {chartPath && (
        <View
          style={{
            backgroundColor: C.bg,
            borderRadius: 14,
            padding: 8,
            borderWidth: 1,
            borderColor: C.lineSubtle,
          }}
        >
          <Svg width="100%" height={76} viewBox="0 0 280 76">
            {chartPath.dots.map((dot, idx) => (
              <Circle
                key={idx}
                cx={dot.cx}
                cy={dot.cy}
                r={3}
                fill="#636369"
              />
            ))}
            <Path
              d={chartPath.d}
              fill="none"
              stroke="#60a5fa"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          </Svg>
          <T kind="small" style={{ color: C.faint, fontSize: 11 }}>
            Gray dots: raw scale weight · Blue curve: smoothed trend weight
          </T>
        </View>
      )}

      <T kind="small" style={{ color: C.muted, lineHeight: 17 }}>
        {tdee.reason}
      </T>

      <Row style={{ flexWrap: "wrap", gap: 8 }}>
        {tdee.ready && tdee.deltaKcal !== 0 ? (
          <Button
            compact
            primary={!applied}
            disabled={applied}
            testID="adaptive-tdee-apply"
            label={
              applied
                ? `Targets updated (${tdee.recommendedKcal?.toLocaleString()} kcal ✓)`
                : `Apply ${tdee.deltaKcal > 0 ? `+${tdee.deltaKcal}` : tdee.deltaKcal} kcal/day`
            }
            onPress={applyNudge}
          />
        ) : (
          <Button
            compact
            variant="subtle"
            label="Review macro targets"
            onPress={onOpenTargets}
          />
        )}
      </Row>
    </Panel>
  );
}

export function BodyMeasurementsCard({ date }: { date: string }) {
  const { state, dispatch } = useStore();
  const [editing, setEditing] = useState(false);
  const [waist, setWaist] = useState("");
  const [chest, setChest] = useState("");
  const [arms, setArms] = useState("");
  const [thighs, setThighs] = useState("");
  const [formError, setFormError] = useState("");

  const recomp = useMemo(
    () => computeBodyRecompSummary(state.bodyMeasurements, state.weightHistory, date),
    [state.bodyMeasurements, state.weightHistory, date],
  );

  function openForm() {
    const cur = state.bodyMeasurements?.[date];
    setWaist(
      cur?.waistCm !== undefined
        ? String(cur.waistCm)
        : recomp.metrics.waistCm.latestCm !== null
          ? String(recomp.metrics.waistCm.latestCm)
          : "",
    );
    setChest(
      cur?.chestCm !== undefined
        ? String(cur.chestCm)
        : recomp.metrics.chestCm.latestCm !== null
          ? String(recomp.metrics.chestCm.latestCm)
          : "",
    );
    setArms(
      cur?.armsCm !== undefined
        ? String(cur.armsCm)
        : recomp.metrics.armsCm.latestCm !== null
          ? String(recomp.metrics.armsCm.latestCm)
          : "",
    );
    setThighs(
      cur?.thighsCm !== undefined
        ? String(cur.thighsCm)
        : recomp.metrics.thighsCm.latestCm !== null
          ? String(recomp.metrics.thighsCm.latestCm)
          : "",
    );
    setFormError("");
    setEditing((v) => !v);
  }

  function save() {
    const parseOpt = (raw: string, label: string) => {
      const cleaned = raw.replace(",", ".").trim();
      if (!cleaned) return undefined;
      const n = Number(cleaned);
      if (!Number.isFinite(n) || n < 10 || n > 300) {
        throw Error(`Enter a valid ${label} measurement (10–300 cm).`);
      }
      return Math.round(n * 10) / 10;
    };
    try {
      const entry: BodyMeasurement = {};
      const w = parseOpt(waist, "waist");
      const c = parseOpt(chest, "chest");
      const a = parseOpt(arms, "arms");
      const t = parseOpt(thighs, "thighs");
      if (w !== undefined) entry.waistCm = w;
      if (c !== undefined) entry.chestCm = c;
      if (a !== undefined) entry.armsCm = a;
      if (t !== undefined) entry.thighsCm = t;
      if (Object.keys(entry).length === 0) {
        throw Error("Enter at least one measurement in cm.");
      }
      dispatch({ type: "bodyMeasurement", date, entry });
      setFormError("");
      setEditing(false);
    } catch (e) {
      setFormError((e as Error).message);
    }
  }

  const tiles: { key: keyof BodyMeasurement; label: string }[] = [
    { key: "waistCm", label: "Waist" },
    { key: "chestCm", label: "Chest" },
    { key: "armsCm", label: "Arms" },
    { key: "thighsCm", label: "Thighs" },
  ];

  return (
    <Panel style={{ padding: 16, borderRadius: 22, gap: 12 }}>
      <Row style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T kind="heading" style={{ fontSize: 16 }}>
            Body measurements
          </T>
          <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
            Track waist &amp; muscle size for body recomposition
          </T>
        </View>
        <Button
          compact
          variant="subtle"
          testID="body-meas-toggle"
          label={editing ? "Cancel" : "Log cm"}
          onPress={openForm}
        />
      </Row>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {tiles.map(({ key, label }) => {
          const item = recomp.metrics[key];
          return (
            <View
              key={key}
              style={{
                flexBasis: "47%",
                flexGrow: 1,
                backgroundColor: C.bg,
                borderWidth: 1,
                borderColor: C.lineSubtle,
                borderRadius: 14,
                padding: 11,
                gap: 3,
              }}
            >
              <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
                {label}
              </T>
              <T style={{ fontSize: 18, fontFamily: font.semibold }}>
                {item.latestCm !== null ? `${item.latestCm.toFixed(1)} cm` : "—"}
              </T>
              {item.deltaCm !== null && (
                <T
                  kind="small"
                  style={{
                    fontSize: 11,
                    color:
                      key === "waistCm"
                        ? item.deltaCm <= 0
                          ? "#6ee7b7"
                          : "#f2777e"
                        : item.deltaCm >= 0
                          ? "#6ee7b7"
                          : C.muted,
                  }}
                >
                  {item.deltaCm > 0 ? `+${item.deltaCm}` : item.deltaCm} cm (30d)
                </T>
              )}
            </View>
          );
        })}
      </View>

      {recomp.recompSignal && (
        <T kind="small" style={{ color: "#6ee7b7", fontSize: 12 }}>
          {recomp.recompSignal}
        </T>
      )}

      {editing && (
        <View style={{ gap: 10, paddingTop: 4 }}>
          <Row style={{ gap: 8 }}>
            <Field
              label="Waist (cm)"
              value={waist}
              onChangeText={setWaist}
              keyboardType="decimal-pad"
            />
            <Field
              label="Chest (cm)"
              value={chest}
              onChangeText={setChest}
              keyboardType="decimal-pad"
            />
          </Row>
          <Row style={{ gap: 8 }}>
            <Field
              label="Arms (cm)"
              value={arms}
              onChangeText={setArms}
              keyboardType="decimal-pad"
            />
            <Field
              label="Thighs (cm)"
              value={thighs}
              onChangeText={setThighs}
              keyboardType="decimal-pad"
            />
          </Row>
          <ErrorText message={formError} />
          <Button
            compact
            primary
            testID="body-meas-save"
            label="Save measurements"
            onPress={save}
          />
        </View>
      )}
    </Panel>
  );
}

export function NutritionMicrosBar({ meals }: { meals: Meal[] }) {
  const micros = useMemo(() => dailyMicronutrients(meals), [meals]);
  const sodiumGoal = 2300;
  const fiberGoal = 35;
  const sodiumPct = Math.min(100, Math.round((micros.sodiumMg / sodiumGoal) * 100));
  const fiberPct = Math.min(100, Math.round((micros.fiberG / fiberGoal) * 100));
  const highSodium = micros.sodiumMg > sodiumGoal;

  return (
    <Panel style={{ padding: 14, borderRadius: 20, gap: 10 }}>
      <View style={{ gap: 5 }}>
        <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
          <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
            Sodium {highSodium ? "· Hawker Alert" : ""}
          </T>
          <T
            kind="small"
            style={{
              color: highSodium ? "#f2777e" : "#fbbf24",
              fontFamily: font.semibold,
              fontSize: 12,
              fontVariant: ["tabular-nums"],
            }}
          >
            {micros.sodiumMg.toLocaleString()} / {sodiumGoal.toLocaleString()} mg
          </T>
        </Row>
        <View
          style={{
            height: 5,
            borderRadius: 999,
            backgroundColor: "#232327",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 5,
              width: `${sodiumPct}%`,
              backgroundColor: highSodium ? "#f2777e" : "#fbbf24",
              borderRadius: 999,
            }}
          />
        </View>
      </View>

      <View style={{ gap: 5 }}>
        <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
          <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
            Fiber
          </T>
          <T
            kind="small"
            style={{
              color: "#6ee7b7",
              fontFamily: font.semibold,
              fontSize: 12,
              fontVariant: ["tabular-nums"],
            }}
          >
            {micros.fiberG} / {fiberGoal} g
          </T>
        </Row>
        <View
          style={{
            height: 5,
            borderRadius: 999,
            backgroundColor: "#232327",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 5,
              width: `${fiberPct}%`,
              backgroundColor: "#6ee7b7",
              borderRadius: 999,
            }}
          />
        </View>
      </View>
    </Panel>
  );
}

export function GroupedMealJournal({
  meals,
  onEditMeal,
}: {
  meals: Meal[];
  onEditMeal: (id: string) => void;
}) {
  const groups = useMemo(() => groupMealsBySlot(meals), [meals]);

  return (
    <View style={{ gap: 12 }}>
      {groups.map((group) => (
        <Panel
          key={group.slot}
          style={{
            padding: 0,
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 22,
            gap: 0,
          }}
        >
          <Row
            style={{
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: 6,
              borderBottomWidth: 1,
              borderBottomColor: "#222222",
            }}
          >
            <T kind="small" style={{ color: C.ink, fontFamily: font.semibold }}>
              {group.label} · {group.calories} kcal
            </T>
            <View
              style={{
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: group.mpsHit
                  ? "rgba(110, 231, 183, 0.12)"
                  : C.surfaceSubtle,
              }}
            >
              <T
                kind="small"
                style={{
                  fontSize: 11,
                  color: group.mpsHit ? "#6ee7b7" : C.muted,
                  fontFamily: font.semibold,
                }}
              >
                {group.protein}g P {group.mpsHit ? "· MPS ✓" : ""}
              </T>
            </View>
          </Row>

          {group.meals.map((m, idx) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${m.name}`}
              onPress={() => onEditMeal(m.id)}
              style={({ pressed }) => ({
                paddingVertical: 12,
                borderBottomWidth: idx === group.meals.length - 1 ? 0 : 1,
                borderBottomColor: "#222222",
                opacity: pressed ? 0.78 : 1,
              })}
            >
              <Row>
                <View style={{ flex: 1, gap: 3 }}>
                  <T style={{ fontFamily: font.medium }}>{m.name}</T>
                  <T kind="small" style={{ color: C.muted }}>
                    P {m.protein} g · C {m.carbs} g · F {m.fat} g
                    {m.sodiumMg ? ` · ${m.sodiumMg} mg Na` : ""}
                  </T>
                </View>
                <T style={styles.numeric}>{m.calories} kcal</T>
                <ChevronRight size={16} color={C.muted} />
              </Row>
            </Pressable>
          ))}
        </Panel>
      ))}
    </View>
  );
}
