import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useStoreSelector } from "./store";
import { canonicalExerciseId, exerciseById, trackingKind } from "./library";
import { effectiveSetTracking, formatWeight, kgToLb } from "./model";
import { recordedExercises, strengthHistory } from "./strength-progress";
import { C, Empty, Panel, Row, styles, T } from "./ui";
import { font } from "./typography";

function formatShortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatRepsLabel(
  weightKg: number,
  reps: number,
  unit: "kg" | "lb",
) {
  return weightKg > 0
    ? `${formatWeight(weightKg, unit)} × ${reps} reps`
    : `BW × ${reps} reps`;
}

export function StrengthProgress({ date }: { date: string }) {
  const sessions = useStoreSelector((s) => s.state.sessions);
  const weightUnit = useStoreSelector(
    (s) => s.state.preferences?.weightUnit ?? "kg",
  );
  const ids = useMemo(() => {
    const raw = recordedExercises(sessions, date);
    const latestById = new Map<string, string>();
    for (const session of sessions) {
      if (session.completedAt === null || session.date > date) continue;
      for (const set of session.sets) {
        if (!set.complete) continue;
        const mode = effectiveSetTracking(set, trackingKind(set.exerciseId));
        const hasValue =
          mode === "duration"
            ? (set.durationSeconds ?? 0) > 0
            : mode === "distance"
              ? (set.distanceMetres ?? 0) > 0
              : set.reps > 0;
        if (!hasValue) continue;
        const canonical = canonicalExerciseId(set.exerciseId);
        const prevDate = latestById.get(canonical);
        if (!prevDate || session.date > prevDate) {
          latestById.set(canonical, session.date);
        }
      }
    }
    return [...raw].sort((a, b) =>
      (latestById.get(b) ?? "").localeCompare(latestById.get(a) ?? ""),
    );
  }, [sessions, date]);
  const [selection, setSelection] = useState("");
  const id = ids.includes(selection) ? selection : ids[0];
  const history = useMemo(
    () => (id ? strengthHistory(sessions, id, date) : []),
    [sessions, id, date],
  );
  const tracking = id ? trackingKind(id) : "reps";
  const recent = useMemo(() => history.slice(-5).reverse(), [history]);
  const best = useMemo(
    () =>
      history.length
        ? history.reduce((prior, row) => {
            if (tracking === "duration")
              return (row.seconds ?? 0) > (prior.seconds ?? 0) ? row : prior;
            if (tracking === "distance")
              return (row.metres ?? 0) > (prior.metres ?? 0) ? row : prior;
            return row.bestLoad > prior.bestLoad ||
              (row.bestLoad === prior.bestLoad && row.bestReps > prior.bestReps)
              ? row
              : prior;
          })
        : null,
    [history, tracking],
  );
  const trendDelta = useMemo(() => {
    if (recent.length < 2) return null;
    const newest = recent[0],
      oldest = recent[recent.length - 1];
    if (tracking === "duration") {
      const diff = (newest.seconds ?? 0) - (oldest.seconds ?? 0);
      return diff !== 0
        ? `${diff > 0 ? "+" : "−"}${Math.abs(diff)}s over ${recent.length} sessions`
        : null;
    }
    if (tracking === "distance") {
      const diff = (newest.metres ?? 0) - (oldest.metres ?? 0);
      return diff !== 0
        ? `${diff > 0 ? "+" : "−"}${Math.abs(diff)}m over ${recent.length} sessions`
        : null;
    }
    const diff = newest.bestLoad - oldest.bestLoad;
    if (Math.abs(diff) >= 0.25) {
      const shown =
        weightUnit === "lb"
          ? Math.round(kgToLb(Math.abs(diff)) * 10) / 10
          : Math.round(Math.abs(diff) * 10) / 10;
      return `${diff > 0 ? "+" : "−"}${shown} ${weightUnit} over ${recent.length} sessions`;
    }
    const repDiff = newest.bestReps - oldest.bestReps;
    return repDiff !== 0
      ? `${repDiff > 0 ? "+" : "−"}${Math.abs(repDiff)} reps over ${recent.length} sessions`
      : null;
  }, [recent, tracking, weightUnit]);
  return (
    <View style={{ gap: 14 }}>
      <T kind="heading">Exercise progress</T>
      {!ids.length ? (
        <Empty message="Complete a workout to see exercise history." />
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {ids.map((key) => {
              const active = key === id;
              const label = exerciseById[key]?.name ?? key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelection(key)}
                  style={({ pressed }) => ({
                    minHeight: 42,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    justifyContent: "center",
                    backgroundColor: active ? C.ink : C.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: active ? C.ink : C.lineSubtle,
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <T
                    kind="small"
                    style={{
                      color: active ? C.bg : C.ink,
                      fontFamily: active ? font.semibold : font.medium,
                    }}
                  >
                    {label}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
          <Panel style={{ padding: 16, borderRadius: 22, gap: 12 }}>
            <Row style={{ flexWrap: "wrap", gap: 8 }}>
              <T kind="heading" style={{ flex: 1 }}>
                {exerciseById[id]?.name ?? id}
              </T>
              {trendDelta && (
                <T
                  kind="small"
                  style={{ color: "#8dcfa5", fontFamily: font.semibold }}
                >
                  {trendDelta}
                </T>
              )}
            </Row>
            {best && (
              <Row
                style={{
                  backgroundColor: "rgba(242, 119, 126, 0.10)",
                  borderWidth: 1,
                  borderColor: "rgba(242, 119, 126, 0.34)",
                  borderRadius: 16,
                  padding: 12,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T
                    kind="small"
                    style={{
                      color: C.accent,
                      fontFamily: font.semibold,
                    }}
                  >
                    Personal best · {formatShortDate(best.date)}
                  </T>
                  <T
                    style={{
                      fontFamily: font.semibold,
                      fontSize: 18,
                      lineHeight: 24,
                    }}
                  >
                    {tracking === "reps"
                      ? formatRepsLabel(best.bestLoad, best.bestReps, weightUnit)
                      : tracking === "duration"
                        ? `${best.seconds} seconds`
                        : `${best.metres} metres`}
                  </T>
                  {tracking === "reps" && best.bestE1rm !== null && best.bestReps > 1 && (
                    <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
                      Est. 1RM · {formatWeight(best.bestE1rm, weightUnit)}
                    </T>
                  )}
                </View>
                <View
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                    borderRadius: 999,
                    backgroundColor: "rgba(242, 119, 126, 0.16)",
                    borderWidth: 1,
                    borderColor: "rgba(242, 119, 126, 0.4)",
                  }}
                >
                  <T
                    kind="small"
                    style={{
                      color: C.accent,
                      fontSize: 11,
                      lineHeight: 14,
                      fontFamily: font.semibold,
                    }}
                  >
                    PR
                  </T>
                </View>
              </Row>
            )}
            <View
              style={{
                backgroundColor: C.surfaceSubtle,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: C.lineSubtle,
                paddingHorizontal: 12,
              }}
            >
              {recent.map((row, idx) => (
                <View
                  key={row.id}
                  style={{
                    gap: 3,
                    paddingVertical: 11,
                    borderBottomWidth: idx === recent.length - 1 ? 0 : 1,
                    borderBottomColor: "#222222",
                  }}
                >
                  <Row>
                    <T kind="small" style={{ color: C.muted }}>
                      {formatShortDate(row.date)}
                    </T>
                    <T style={[styles.numeric, { fontFamily: font.medium }]}>
                      {tracking === "reps"
                        ? formatRepsLabel(row.bestLoad, row.bestReps, weightUnit)
                        : tracking === "duration"
                          ? `${row.seconds} seconds`
                          : `${row.metres} metres`}
                    </T>
                  </Row>
                  <T kind="small" style={{ color: C.faint }}>
                    {row.sets} completed sets
                    {row.volume !== null && row.volume > 0
                      ? ` · ${(weightUnit === "lb" ? Math.round(kgToLb(row.volume)) : row.volume).toLocaleString()} ${weightUnit} × reps`
                      : ""}
                    {tracking === "reps" &&
                    row.bestE1rm !== null &&
                    row.bestReps > 1
                      ? ` · e1RM ${formatWeight(row.bestE1rm, weightUnit)}`
                      : ""}
                  </T>
                </View>
              ))}
            </View>
            <T kind="small" style={{ color: C.faint }}>
              Recorded through {formatShortDate(date)} · most recent five
              workouts
            </T>
          </Panel>
        </>
      )}
    </View>
  );
}
