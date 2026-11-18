import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useStore } from "./store";
import { exerciseById, trackingKind } from "./library";
import { recordedExercises, strengthHistory } from "./strength-progress";
import { Button, C, Panel, Row, T } from "./ui";

export function StrengthProgress({ date }: { date: string }) {
  const { state } = useStore(),
    ids = recordedExercises(state.sessions, date);
  const [selection, setSelection] = useState("");
  const id = ids.includes(selection) ? selection : ids[0],
    history = id ? strengthHistory(state.sessions, id, date) : [],
    tracking = id ? trackingKind(id) : "reps";
  const recent = history.slice(-5).reverse(),
    best = history.length
      ? history.reduce((prior, row) =>
          row.bestLoad > prior.bestLoad ||
          (row.bestLoad === prior.bestLoad && row.bestReps > prior.bestReps)
            ? row
            : prior,
        )
      : null;
  return (
    <View style={{ gap: 14 }}>
      <T kind="heading">Exercise progress</T>
      {!ids.length ? (
        <T style={{ color: C.muted }}>
          Complete a workout to see exercise history.
        </T>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {ids.map((key) => (
              <Button
                key={key}
                compact
                label={exerciseById[key]?.name ?? key}
                selected={key === id}
                onPress={() => setSelection(key)}
              />
            ))}
          </ScrollView>
          <Panel style={{ padding: 16, gap: 14 }}>
            <T kind="heading">{exerciseById[id]?.name ?? id}</T>
            {best && tracking === "reps" && (
              <Row>
                <T style={{ color: C.muted }}>Best recorded load</T>
                <T>
                  {best.bestLoad} kg × {best.bestReps} reps
                </T>
              </Row>
            )}
            {recent.map((row) => (
              <View
                key={row.id}
                style={{
                  gap: 4,
                  borderTopWidth: 1,
                  borderTopColor: C.line,
                  paddingTop: 10,
                }}
              >
                <Row>
                  <T kind="small">{row.date}</T>
                  <T>
                    {tracking === "reps"
                      ? `${row.bestLoad} kg × ${row.bestReps} reps`
                      : tracking === "duration"
                        ? `${row.seconds} seconds`
                        : `${row.metres} metres`}
                  </T>
                </Row>
                <T kind="small" style={{ color: C.muted }}>
                  {row.sets} completed sets
                  {row.volume !== null
                    ? ` · ${row.volume.toLocaleString()} kg × reps`
                    : ""}
                </T>
              </View>
            ))}
            <T kind="small" style={{ color: C.muted }}>
              Recorded sets through {date} · most recent five workouts
            </T>
          </Panel>
        </>
      )}
    </View>
  );
}
