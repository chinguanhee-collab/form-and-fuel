import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { ChevronRight, Dumbbell } from "./icons";
import { activeSession, kgToLb, Session, uid } from "./model";
import { exerciseById } from "./library";
import { useStore } from "./store";
import {
  sessionPrCount,
  sessionSummary,
  watchWorkoutsHistory,
} from "./training-insights";
import {
  formatDistance,
  formatPace,
  matchedStrengthSession,
  watchCategory,
} from "./watch-insights";
import type { WatchWorkout } from "./health-workouts";
import { WatchActivityIcon } from "./WatchActivityIcon";
import { WatchDetail } from "./WatchDetail";
import { Button, C, Empty, Panel, Row, Section, T } from "./ui";
import { countLabel, type ScreenProps } from "./screen-layout";
import { font } from "./typography";

function formatShortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function buildRepeatedSession(source: Session, date: string): Session {
  const completed = source.sets.filter((s) => s.complete);
  return {
    id: uid(),
    routineId: source.routineId,
    name: source.name,
    date,
    startedAt: Date.now(),
    completedAt: null,
    sets: (completed.length ? completed : source.sets).map((s) => ({
      ...s,
      id: uid(),
      complete: false,
    })),
  };
}

type HistoryEntry =
  | {
      kind: "lifting";
      id: string;
      sortTime: number;
      session: Session;
      matchedWatch: { date: string; workout: WatchWorkout } | null;
    }
  | {
      kind: "watch";
      id: string;
      sortTime: number;
      date: string;
      workout: WatchWorkout;
    };

export function TrainingHistory({
  date,
  open,
  mode,
  onSeeAll,
}: {
  date: string;
  open: ScreenProps["open"];
  mode: "compact" | "full";
  onSeeAll?: () => void;
}) {
  const { state, dispatch } = useStore();
  const active = activeSession(state);
  const weightUnit = state.preferences?.weightUnit ?? "kg";
  const [filter, setFilter] = useState<"all" | "lifting" | "watch">("all");
  const [limit, setLimit] = useState(10);
  const [selectedWatch, setSelectedWatch] = useState<{
    date: string;
    workout: WatchWorkout;
  } | null>(null);

  const completedSessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.completedAt != null)
        .slice()
        .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)),
    [state.sessions],
  );

  const watchItems = useMemo(() => watchWorkoutsHistory(state), [state]);

  const { entries, hasWatchCardio } = useMemo(() => {
    const matchedWatchBySession = new Map<
      string,
      { date: string; workout: WatchWorkout }
    >();
    const standaloneWatch: { date: string; workout: WatchWorkout }[] = [];

    for (const item of watchItems) {
      const matched = matchedStrengthSession(state, item.workout);
      if (matched && !matchedWatchBySession.has(matched.id)) {
        matchedWatchBySession.set(matched.id, item);
      } else {
        standaloneWatch.push(item);
      }
    }

    const liftingEntries: HistoryEntry[] = completedSessions.map((session) => ({
      kind: "lifting",
      id: `session:${session.id}`,
      sortTime: session.completedAt ?? session.startedAt,
      session,
      matchedWatch: matchedWatchBySession.get(session.id) ?? null,
    }));

    const watchEntries: HistoryEntry[] = standaloneWatch.map((item) => ({
      kind: "watch",
      id: `watch:${item.workout.id}`,
      sortTime: Date.parse(item.workout.startTime) || 0,
      date: item.date,
      workout: item.workout,
    }));

    const combined =
      mode === "compact"
        ? [...liftingEntries, ...watchEntries].sort(
            (a, b) => b.sortTime - a.sortTime,
          )
        : filter === "lifting"
          ? liftingEntries
          : filter === "watch"
            ? watchEntries
            : [...liftingEntries, ...watchEntries].sort(
                (a, b) => b.sortTime - a.sortTime,
              );

    return {
      entries: combined,
      hasWatchCardio: standaloneWatch.length > 0,
    };
  }, [completedSessions, watchItems, state, mode, filter]);

  const visibleEntries =
    mode === "compact" ? entries.slice(0, 5) : entries.slice(0, limit);

  function repeatSession(source: Session) {
    if (active) {
      open({ kind: "session", date: active.date, id: active.id });
      return;
    }
    const repeated = buildRepeatedSession(source, date);
    dispatch({ type: "session", session: repeated });
    open({ kind: "session", date, id: repeated.id });
  }

  return (
    <>
      {selectedWatch && (
        <WatchDetail
          date={selectedWatch.date}
          workout={selectedWatch.workout}
          onOpenSession={(sessionId, sessionDate) => {
            setSelectedWatch(null);
            open({ kind: "session", date: sessionDate, id: sessionId });
          }}
          onOpenServices={() => {
            setSelectedWatch(null);
            open({ kind: "services", date });
          }}
          onClose={() => setSelectedWatch(null)}
        />
      )}

      <Section
        title={
          mode === "compact"
            ? completedSessions.length
              ? "Recent sessions"
              : "Workout history"
            : "All workouts"
        }
        action={
          mode === "compact" && onSeeAll && (completedSessions.length > 5 || hasWatchCardio) ? (
            <Button compact label="See all" onPress={onSeeAll} />
          ) : undefined
        }
      >
        {mode === "full" && hasWatchCardio && (
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {(
              [
                ["all", "All"],
                ["lifting", "Lifting"],
                ["watch", "Cardio / Watch"],
              ] as const
            ).map(([key, label]) => {
              const selected = filter === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setFilter(key)}
                  style={{
                    minHeight: 40,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    justifyContent: "center",
                    backgroundColor: selected ? C.ink : "#171717",
                    borderWidth: 1,
                    borderColor: selected ? C.ink : "#303030",
                  }}
                >
                  <T
                    kind="small"
                    style={{
                      color: selected ? C.bg : C.ink,
                      fontFamily: selected ? font.semibold : font.medium,
                    }}
                  >
                    {label}
                  </T>
                </Pressable>
              );
            })}
          </View>
        )}

        {visibleEntries.length ? (
          <Panel
            style={{
              padding: 0,
              paddingHorizontal: 16,
              paddingVertical: 4,
              borderRadius: 22,
              gap: 0,
            }}
          >
            {visibleEntries.map((entry, idx) => {
              const isLast = idx === visibleEntries.length - 1;
              if (entry.kind === "watch") {
                const { workout, date: wDate } = entry;
                const cat = watchCategory(workout);
                const dist =
                  workout.distanceMeters && workout.distanceMeters > 0
                    ? formatDistance(workout.distanceMeters, cat === "swim")
                    : null;
                const pace =
                  workout.distanceMeters && workout.distanceMeters > 0
                    ? formatPace(
                        workout.durationMinutes,
                        workout.distanceMeters,
                        cat === "swim",
                      )
                    : null;
                const avgHr =
                  workout.heartRate?.average ?? workout.averageHeartRate ?? null;
                const meta = [
                  formatShortDate(wDate),
                  workout.durationMinutes > 0
                    ? `${workout.durationMinutes} min`
                    : null,
                  dist,
                  pace,
                  workout.caloriesKcal != null
                    ? `${Math.round(workout.caloriesKcal)} kcal`
                    : null,
                  avgHr != null ? `♥ ${avgHr} bpm` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Pressable
                    key={entry.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open watch workout ${workout.title}`}
                    onPress={() => setSelectedWatch({ date: wDate, workout })}
                    style={({ pressed }) => ({
                      paddingVertical: 14,
                      borderBottomWidth: isLast ? 0 : 1,
                      borderBottomColor: "#262626",
                      opacity: pressed ? 0.78 : 1,
                    })}
                  >
                    <Row style={{ gap: 12 }}>
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 12,
                          backgroundColor: "#242424",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <WatchActivityIcon workout={workout} />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Row
                          style={{
                            justifyContent: "flex-start",
                            gap: 6,
                            flexWrap: "wrap",
                          }}
                        >
                          <T style={{ fontFamily: font.medium }}>
                            {workout.title}
                          </T>
                          <View
                            style={{
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                              borderRadius: 999,
                              backgroundColor: "rgba(239, 164, 116, 0.14)",
                              borderWidth: 1,
                              borderColor: "rgba(239, 164, 116, 0.35)",
                            }}
                          >
                            <T
                              kind="small"
                              style={{
                                color: "#efa474",
                                fontSize: 11,
                                lineHeight: 14,
                                fontFamily: font.semibold,
                              }}
                            >
                              Watch
                            </T>
                          </View>
                        </Row>
                        <T kind="small" style={{ color: C.muted }}>
                          {meta}
                        </T>
                      </View>
                      <ChevronRight size={16} color={C.muted} />
                    </Row>
                  </Pressable>
                );
              }

              const { session: s, matchedWatch } = entry;
              const sum = sessionSummary(s);
              const prs = sessionPrCount(completedSessions, s);
              const displayVol =
                sum.volumeKg > 0
                  ? Math.round(
                      weightUnit === "lb" ? kgToLb(sum.volumeKg) : sum.volumeKg,
                    )
                  : 0;
              const exNames = sum.exerciseIds
                .slice(0, 3)
                .map((id) => exerciseById[id]?.name ?? id)
                .join(", ");
              const extraEx =
                sum.exerciseIds.length > 3
                  ? ` +${sum.exerciseIds.length - 3}`
                  : "";
              const watchHr =
                matchedWatch?.workout.heartRate?.average ??
                matchedWatch?.workout.averageHeartRate ??
                null;
              const watchCal =
                matchedWatch?.workout.caloriesKcal != null
                  ? Math.round(matchedWatch.workout.caloriesKcal)
                  : null;
              const statsLine = [
                formatShortDate(s.date),
                sum.durationMinutes ? `${sum.durationMinutes}m` : null,
                countLabel(sum.completedSets, "set"),
                displayVol > 0
                  ? `${displayVol.toLocaleString()} ${weightUnit}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <View
                  key={entry.id}
                  style={{
                    borderBottomWidth: isLast ? 0 : 1,
                    borderBottomColor: "#262626",
                  }}
                >
                  <Row style={{ gap: 8, paddingVertical: 14 }}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        open({ kind: "session", date: s.date, id: s.id })
                      }
                      style={({ pressed }) => ({
                        flex: 1,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        opacity: pressed ? 0.78 : 1,
                      })}
                    >
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 12,
                          backgroundColor: "#242424",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Dumbbell size={17} color={C.accent} />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Row
                          style={{
                            justifyContent: "flex-start",
                            gap: 6,
                            flexWrap: "wrap",
                          }}
                        >
                          <T style={{ fontFamily: font.medium }}>{s.name}</T>
                          {prs > 0 && (
                            <View
                              style={{
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                                borderRadius: 999,
                                backgroundColor: "rgba(230, 188, 114, 0.16)",
                                borderWidth: 1,
                                borderColor: "rgba(230, 188, 114, 0.42)",
                              }}
                            >
                              <T
                                kind="small"
                                style={{
                                  color: "#e6bc72",
                                  fontSize: 11,
                                  lineHeight: 14,
                                  fontFamily: font.semibold,
                                }}
                              >
                                {prs === 1 ? "PR" : `${prs} PRs`}
                              </T>
                            </View>
                          )}
                          {matchedWatch && (watchHr != null || watchCal != null) && (
                            <View
                              style={{
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                                borderRadius: 999,
                                backgroundColor: "rgba(242, 119, 126, 0.14)",
                                borderWidth: 1,
                                borderColor: "rgba(242, 119, 126, 0.35)",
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
                                {[
                                  watchHr != null ? `♥ ${watchHr}` : null,
                                  watchCal != null ? `${watchCal} kcal` : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </T>
                            </View>
                          )}
                        </Row>
                        <T kind="small" style={{ color: C.muted }}>
                          {statsLine}
                        </T>
                        {!!exNames && (
                          <T
                            kind="small"
                            numberOfLines={1}
                            style={{ color: C.faint, fontSize: 12 }}
                          >
                            {exNames}
                            {extraEx}
                          </T>
                        )}
                      </View>
                      {mode === "compact" && (
                        <ChevronRight size={16} color={C.muted} />
                      )}
                    </Pressable>
                    {mode === "full" && !active && (
                      <Button
                        compact
                        label="Repeat"
                        accessibilityLabel={`Repeat ${s.name}`}
                        onPress={() => repeatSession(s)}
                      />
                    )}
                  </Row>
                </View>
              );
            })}
          </Panel>
        ) : (
          <Panel style={{ padding: 18, borderRadius: 20 }}>
            <Empty
              message={
                filter === "watch"
                  ? "No synced watch cardio workouts yet."
                  : "Finish your first workout to see your logged sets, PRs, and weekly history."
              }
            />
          </Panel>
        )}

        {mode === "full" && entries.length > limit && (
          <Button
            label={`Show more workouts (${entries.length - limit} left)`}
            onPress={() => setLimit((v) => v + 10)}
          />
        )}
      </Section>
    </>
  );
}
