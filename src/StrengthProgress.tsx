import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useStoreSelector } from "./store";
import { formatWeight, kgToLb } from "./model";
import { exerciseById, trackingKind } from "./library";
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

export function StrengthProgress({ date }: { date: string }) {
  const sessions = useStoreSelector((s) => s.state.sessions);
  const weightUnit = useStoreSelector(
    (s) => s.state.preferences?.weightUnit ?? "kg",
  );
  const ids = useMemo(() => recordedExercises(sessions, date), [sessions, date]);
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
        ? history.reduce((prior, row) =>
            row.bestLoad > prior.bestLoad ||
            (row.bestLoad === prior.bestLoad && row.bestReps > prior.bestReps)
              ? row
              : prior,
          )
        : null,
    [history],
  );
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
            <T kind="heading">{exerciseById[id]?.name ?? id}</T>
            {best && tracking === "reps" && (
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
                    Best recorded load
                  </T>
                  <T
                    style={{
                      fontFamily: font.semibold,
                      fontSize: 18,
                      lineHeight: 24,
                    }}
                  >
                    {formatWeight(best.bestLoad, weightUnit)} × {best.bestReps}{" "}
                    reps
                  </T>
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
                        ? `${formatWeight(row.bestLoad, weightUnit)} × ${row.bestReps} reps`
                        : tracking === "duration"
                          ? `${row.seconds} seconds`
                          : `${row.metres} metres`}
                    </T>
                  </Row>
                  <T kind="small" style={{ color: C.faint }}>
                    {row.sets} completed sets
                    {row.volume !== null
                      ? ` · ${(weightUnit === "lb" ? Math.round(kgToLb(row.volume)) : row.volume).toLocaleString()} ${weightUnit} × reps`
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
