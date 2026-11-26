import React, { useMemo, useRef, useState } from "react";
import { useReducedMotion } from "./motion";
import { font } from "./typography";
import { dailyTraining } from "./daily-training";
import { StrengthProgress } from "./StrengthProgress";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Plus,
} from "./icons";
import { useStore } from "./store";
import {
  activeSession,
  localDate,
  recoveryFor,
  Routine,
  Session,
  sleepLabel,
  targetsFor,
  totalsFor,
  uid,
  weekday,
  weekDates,
} from "./model";
import {
  anatomy,
  canonicalExerciseId,
  createLoggedSet,
  exerciseById,
  findExercises,
  muscles,
  motionIds,
} from "./library";
import {
  Button,
  C,
  Empty,
  Field,
  IconButton,
  Panel,
  ProgressBar,
  Row,
  Section,
  Sheet,
  styles,
  T,
} from "./ui";
import { HealthSourceNote, WatchSummary } from "./HealthConnect";
import { MuscleMap } from "./MuscleMap";
import { DailyOverview, ProgressTrends, QuickMeals } from "./AppImprovements";
import {
  cleanRoutineChoices,
  resolveRoutineExercises,
} from "./routine-alternatives";
import { TrainingOverview, TrainingActivity } from "./TrainingOverview";
import {
  CompactDatePill,
  countLabel,
  Heading,
  useWide,
  type ScreenProps,
} from "./screen-layout";
function routineSession(
  routine: Routine,
  date: string,
  exerciseIds: string[],
): Session {
  return {
    id: uid(),
    routineId: routine.id,
    name: routine.name,
    date,
    startedAt: Date.now(),
    completedAt: null,
    sets: exerciseIds.flatMap((exerciseId) =>
      Array.from({ length: routine.setsPerExercise ?? 3 }, () =>
        createLoggedSet(exerciseId, uid()),
      ),
    ),
  };
}
function formatDisplayDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function quickWorkoutSession(date: string): Session {
  return {
    id: uid(),
    routineId: "",
    name: "Quick workout",
    date,
    startedAt: Date.now(),
    completedAt: null,
    sets: [],
  };
}
export function Today({ date, setDate, open, go }: ScreenProps) {
  const { state, dispatch } = useStore();
  const { active, pending, completed, status } = dailyTraining(state, date);
  const { start, chooser } = useWorkoutStart(date, open);
  function startQuickWorkout() {
    if (active) {
      open({ kind: "session", date: active.date, id: active.id });
      return;
    }
    const session = quickWorkoutSession(date);
    dispatch({ type: "session", session });
    open({ kind: "session", date, id: session.id });
  }
  const latestCompleted = completed.reduce<(typeof completed)[number] | null>(
    (latest, session) =>
      !latest || (session.completedAt ?? 0) > (latest.completedAt ?? 0)
        ? session
        : latest,
    null,
  );
  const week = weekDates(date),
    weekSessions = state.sessions.filter(
      (session) => session.completedAt !== null && week.includes(session.date),
    );
  const trainingAction = () => {
    if (active) {
      open({ kind: "session", date: active.date, id: active.id });
      return;
    }
    if (pending.length === 1) return start(pending[0].id);
    go("Training");
  };
  return (
    <>
      <Heading
        title={date === localDate() ? "Today" : "Your day"}
        sub={<CompactDatePill date={date} setDate={setDate} />}
        action={
          <Button
            primary
            label={
              active
                ? "Resume workout"
                : status === "scheduled" && pending.length === 1
                  ? "Start workout"
                  : status === "scheduled" || status === "rest"
                    ? "Choose workout"
                    : status === "empty"
                      ? "Try a starter routine"
                      : "View workout"
            }
            onPress={() =>
              status === "empty"
                ? open({ kind: "suggestRoutine", date })
                : status === "complete" && latestCompleted
                  ? open({ kind: "session", date, id: latestCompleted.id })
                  : trainingAction()
            }
          />
        }
      />
      {chooser}
      <DailyOverview date={date} open={open} go={go} />
      <View style={{ gap: 20 }}>
        <Panel>
          <Section
            title={
              active
                ? "Workout in progress"
                : status === "complete"
                  ? "Training complete"
                  : "Your training"
            }
            action={
              <IconButton label="Open training" onPress={() => go("Training")}>
                <ArrowUpRight size={20} color={C.muted} />
              </IconButton>
            }
          >
            {active ? (
              <>
                <T kind="heading">{active.name}</T>
                <T style={{ color: C.muted }}>
                  {active.sets.filter((set) => set.complete).length}/
                  {active.sets.length} sets complete · {active.date}
                </T>
              </>
            ) : pending.length ? (
              <>
                {pending.map((routine) => (
                  <View key={routine.id} style={{ gap: 6 }}>
                    <T kind="heading">{routine.name}</T>
                    <T kind="small" style={{ color: C.muted }}>
                      {countLabel(routine.exerciseIds.length, "exercise")} ·
                      Scheduled
                    </T>
                    {pending.length > 1 && (
                      <Button
                        primary
                        label="Start workout"
                        accessibilityLabel={`Start ${routine.name}`}
                        onPress={() => start(routine.id)}
                      />
                    )}
                  </View>
                ))}
              </>
            ) : completed.length ? (
              <>
                {completed.map((session) => (
                  <Button
                    key={session.id}
                    compact
                    label={session.name}
                    onPress={() =>
                      open({ kind: "session", date, id: session.id })
                    }
                  />
                ))}
                <T kind="small" style={{ color: C.muted }}>
                  {countLabel(
                    completed.reduce(
                      (sum, session) =>
                        sum + session.sets.filter((set) => set.complete).length,
                      0,
                    ),
                    "set",
                  )}{" "}
                  logged.
                </T>
              </>
            ) : (
              <T style={{ color: C.muted }}>
                {state.routines.length
                  ? "Rest day · choose any saved workout."
                  : "Build a routine that fits your week."}
              </T>
            )}
            {status === "empty" && (
              <View style={styles.wrap}>
                <Button
                  compact
                  label="Quick workout"
                  onPress={startQuickWorkout}
                />
                <Button
                  compact
                  label="Build my own"
                  onPress={() => open({ kind: "routine", date })}
                />
              </View>
            )}
            {status === "rest" && (
              <Button
                compact
                label="Quick workout"
                onPress={startQuickWorkout}
              />
            )}
          </Section>
        </Panel>
        <WatchSummary date={date} />
      </View>
      <Section
        title="Your week"
        action={
          <Button compact label="Calendar" onPress={() => go("Progress")} />
        }
      >
        <T kind="small" style={{ color: C.muted }}>
          {weekSessions.length} completed{" "}
          {weekSessions.length === 1 ? "session" : "sessions"} this week
        </T>
        <View style={{ flexDirection: "row", gap: 0 }}>
          {week.map((d) => {
            const selected = d === date,
              hasWorkout = state.routines.some((r) =>
                r.weekdays.includes(weekday(d)),
              ),
              done = state.sessions.some((s) => s.date === d && s.completedAt);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                {...(Platform.OS === "web" ? { "aria-pressed": selected } : {})}
                accessibilityLabel={`${d}, ${done ? "workout completed" : hasWorkout ? "workout scheduled" : "no workout scheduled"}`}
                key={d}
                onPress={() => setDate(d)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: selected ? C.raised : "transparent",
                  paddingVertical: 14,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: d === localDate() ? "#777777" : "transparent",
                }}
              >
                <T kind="small" style={{ color: C.muted }}>
                  {new Date(d + "T12:00:00")
                    .toLocaleDateString("en", { weekday: "short" })
                    .slice(0, 2)}
                </T>
                <T
                  style={{
                    fontFamily: selected ? font.semibold : font.regular,
                  }}
                >
                  {Number(d.slice(-2))}
                </T>
                <View
                  style={{
                    height: 4,
                    width: 4,
                    borderRadius: 2,
                    backgroundColor: done
                      ? C.accent
                      : hasWorkout
                        ? C.muted
                        : "transparent",
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </Section>
    </>
  );
}
function useWorkoutStart(date: string, open: ScreenProps["open"]) {
  const { state, dispatch } = useStore();
  const active = activeSession(state);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  function start(id: string, confirmed = false) {
    if (active) {
      open({ kind: "session", date: active.date, id: active.id });
      return;
    }
    const r = state.routines.find((r) => r.id === id)!;
    const usedChoices = cleanRoutineChoices(
      r,
      confirmed ? choices : r.lastChoices,
    );
    const selected = resolveRoutineExercises(r, usedChoices);
    if (!selected) {
      setChoices(usedChoices);
      setChoosing(id);
      return;
    }
    dispatch({ type: "routine", routine: { ...r, lastChoices: usedChoices } });
    setChoosing(null);
    const s = routineSession(r, date, selected);
    dispatch({ type: "session", session: s });
    open({ kind: "session", date, id: s.id });
  }
  const choosingRoutine = state.routines.find((r) => r.id === choosing);
  const chosenExercises = choosingRoutine
    ? resolveRoutineExercises(choosingRoutine, choices)
    : null;
  const chooser = choosingRoutine && (
    <Sheet
      title="Choose your exercises"
      bottomSheet
      onClose={() => setChoosing(null)}
    >
      {choosingRoutine.exerciseIds
        .filter(
          (primary) => (choosingRoutine.alternatives?.[primary] ?? []).length,
        )
        .map((primary) => (
          <View key={primary} style={{ gap: 10 }}>
            <T kind="heading">{exerciseById[primary]?.name ?? primary}</T>
            <View style={styles.wrap}>
              {[
                primary,
                ...(choosingRoutine.alternatives?.[primary] ?? []),
              ].map((option) => (
                <Button
                  key={option}
                  compact
                  label={exerciseById[option]?.name ?? option}
                  selected={(choices[primary] ?? primary) === option}
                  onPress={() =>
                    setChoices((previous) => ({
                      ...previous,
                      [primary]: option,
                    }))
                  }
                />
              ))}
            </View>
          </View>
        ))}
      {!chosenExercises && (
        <T>Choose different exercises to avoid duplicates.</T>
      )}
      <Button
        primary
        label="Begin workout"
        disabled={!chosenExercises}
        onPress={() => start(choosingRoutine.id, true)}
      />
    </Sheet>
  );
  return {
    start,
    chooser,
    changeExercises(id: string) {
      const r = state.routines.find((r) => r.id === id);
      if (!r) return;
      setChoices(cleanRoutineChoices(r, r.lastChoices));
      setChoosing(id);
    },
  };
}
export function Training({ date, setDate, open, go }: ScreenProps) {
  const { state, dispatch } = useStore(),
    wide = useWindowDimensions().width >= 1000,
    active = activeSession(state);
  const { start, chooser, changeExercises } = useWorkoutStart(date, open);
  function startQuickWorkout() {
    if (active) {
      open({ kind: "session", date: active.date, id: active.id });
      return;
    }
    const session = quickWorkoutSession(date);
    dispatch({ type: "session", session });
    open({ kind: "session", date, id: session.id });
  }
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const hasHistory = state.sessions.some(
    (session) => session.completedAt != null,
  );
  return (
    <>
      <Heading
        title="Training"
        sub={<CompactDatePill date={date} setDate={setDate} />}
        action={
          <Button
            primary
            label="Suggest a routine"
            onPress={() => open({ kind: "suggestRoutine", date })}
          />
        }
      />
      {chooser}

      {hasHistory && (
        <TrainingOverview
          wide={wide}
          sessions={state.sessions}
          date={date}
          weight={state.profile.weightKg}
          onProfile={() => open({ kind: "profile", date })}
          onProgress={() => go("Progress")}
        />
      )}
      {active && (
        <Panel>
          <T kind="heading">Continue {active.name}</T>
          <T style={{ color: C.muted }}>
            {active.sets.filter((set) => set.complete).length}/
            {active.sets.length} sets complete
          </T>
          <Button
            primary
            label="Resume workout"
            onPress={() =>
              open({ kind: "session", date: active.date, id: active.id })
            }
          />
        </Panel>
      )}
      <Section
        title="My workouts"
        action={
          <Row style={{ gap: 8 }}>
            {!active && (
              <Button
                compact
                label="Quick workout"
                onPress={startQuickWorkout}
              />
            )}
            <Button
              compact
              label="Build a routine"
              onPress={() => open({ kind: "routine", date })}
            />
          </Row>
        }
      >
        {!state.routines.length ? (
          <Panel>
            <Empty message="No saved routines." />
          </Panel>
        ) : (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 16,
            }}
          >
            {state.routines.map((r) => (
              <Panel key={r.id} style={{ flexBasis: wide ? "48%" : "100%" }}>
                <Row>
                  <T kind="heading" style={{ flex: 1 }}>
                    {r.name}
                  </T>
                  <Button
                    compact
                    label="Edit"
                    onPress={() => open({ kind: "routine", date, id: r.id })}
                  />
                </Row>
                <T kind="small" style={{ color: C.muted }}>
                  {r.weekdays.length
                    ? r.weekdays
                        .slice()
                        .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
                        .map(
                          (d) =>
                            ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
                              d
                            ],
                        )
                        .join(" · ")
                    : "Unscheduled"}{" "}
                  · {countLabel(r.exerciseIds.length, "exercise")}
                </T>
                <Button
                  label={
                    active
                      ? "Resume active workout"
                      : Object.values(r.alternatives ?? {}).some(
                            (options) => options.length,
                          )
                        ? "Start usual workout"
                        : "Start workout"
                  }
                  onPress={() => start(r.id)}
                />
                {!active &&
                  Object.values(r.alternatives ?? {}).some(
                    (options) => options.length,
                  ) && (
                    <Button
                      compact
                      label="Change exercises"
                      onPress={() => changeExercises(r.id)}
                    />
                  )}
                <T kind="small" style={{ color: C.muted }}>
                  Approx.{" "}
                  {5 + r.exerciseIds.length * (r.setsPerExercise ?? 3) * 2} min
                  ·{" "}
                  {[
                    ...new Set(
                      (
                        resolveRoutineExercises(
                          r,
                          cleanRoutineChoices(r, r.lastChoices),
                        ) ?? r.exerciseIds
                      ).flatMap((id) => exerciseById[id]?.muscles ?? []),
                    ),
                  ]
                    .slice(0, 4)
                    .map((id) => (muscles as any)[id]?.name ?? id)
                    .join(" / ")}
                </T>
                {(
                  resolveRoutineExercises(
                    r,
                    cleanRoutineChoices(r, r.lastChoices),
                  ) ?? r.exerciseIds
                )
                  .slice(0, expanded[r.id] ? undefined : 2)
                  .map((id, i) => (
                    <Pressable
                      key={id}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${exerciseById[id]?.name ?? id}`}
                      style={({ pressed }) => ({
                        minHeight: 44,
                        justifyContent: "center",
                        opacity: pressed ? 0.75 : 1,
                      })}
                      onPress={() => open({ kind: "exercise", date, id })}
                    >
                      <Row>
                        <T kind="small" style={{ color: C.faint, width: 20 }}>
                          {String(i + 1).padStart(2, "0")}
                        </T>
                        <T style={{ flex: 1 }}>{exerciseById[id]?.name}</T>
                        <ChevronRight size={16} color={C.muted} />
                      </Row>
                    </Pressable>
                  ))}
                {r.exerciseIds.length > 2 && (
                  <Button
                    compact
                    label={
                      expanded[r.id]
                        ? "Show fewer exercises"
                        : `Show ${r.exerciseIds.length - 2} more exercises`
                    }
                    onPress={() =>
                      setExpanded((previous) => ({
                        ...previous,
                        [r.id]: !previous[r.id],
                      }))
                    }
                  />
                )}
              </Panel>
            ))}
          </View>
        )}
      </Section>
      {hasHistory && !wide && (
        <TrainingActivity
          sessions={state.sessions}
          date={date}
          onProgress={() => go("Progress")}
        />
      )}
      <Section title={hasHistory ? "Recent sessions" : "Workout history"}>
        {state.sessions.filter((s) => s.completedAt).length ? (
          state.sessions
            .filter((s) => s.completedAt)
            .slice()
            .sort((a, b) => b.completedAt! - a.completedAt!)
            .slice(0, 5)
            .map((s) => (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                onPress={() =>
                  open({ kind: "session", date: s.date, id: s.id })
                }
                style={{
                  paddingVertical: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                }}
              >
                <Row>
                  <View style={{ flex: 1 }}>
                    <T>{s.name}</T>
                    <T kind="small" style={{ color: C.muted }}>
                      {formatDisplayDate(s.date)}
                    </T>
                  </View>
                  <T kind="small">
                    {countLabel(
                      s.sets.filter((x) => x.complete).length,
                      "completed set",
                    )}
                  </T>
                  <ChevronRight size={16} color={C.muted} />
                </Row>
              </Pressable>
            ))
        ) : (
          <Empty message="Finish your first workout to see your logged sets and weekly training history." />
        )}
      </Section>
    </>
  );
}
const EQUIPMENT_FILTERS = [
  "All gear",
  "Bodyweight",
  "Dumbbells",
  "Barbell",
  "Cable",
  "Machine",
  "Band",
] as const;
type EquipmentFilter = (typeof EQUIPMENT_FILTERS)[number];

function matchesEquipment(equipment: string, filter: EquipmentFilter): boolean {
  if (filter === "All gear") return true;
  const low = equipment.toLowerCase();
  if (filter === "Bodyweight")
    return (
      low.includes("bodyweight") ||
      low.includes("pull-up") ||
      low.includes("stability ball") ||
      low.includes("vertical knee-raise") ||
      low.includes("low step")
    );
  if (filter === "Dumbbells")
    return low.includes("dumbbell") || low.includes("kettlebell");
  if (filter === "Barbell")
    return (
      low.includes("barbell") ||
      low.includes("ez ") ||
      low.includes("trap bar")
    );
  if (filter === "Cable") return low.includes("cable");
  if (filter === "Machine")
    return (
      (low.includes("machine") && !low.includes("cable")) ||
      low.includes("station")
    );
  if (filter === "Band") return low.includes("band");
  return true;
}

export function Muscle({ date, open, focusSection }: ScreenProps) {
  const resultsHeading = useRef<React.ComponentRef<typeof View>>(null);
  const { state } = useStore(),
    [side, setSide] = useState<"front" | "back">("front"),
    [selected, setSelected] = useState("biceps"),
    [part, setPart] = useState(0),
    [selectedOnly, setSelectedOnly] = useState(false),
    [query, setQuery] = useState(""),
    [favourites, setFavourites] = useState(false),
    [demonstrations, setDemonstrations] = useState(false),
    [equipmentFilter, setEquipmentFilter] =
      useState<EquipmentFilter>("All gear"),
    [picker, setPicker] = useState(false),
    [muscleQuery, setMuscleQuery] = useState(""),
    [muscleDetails, setMuscleDetails] = useState(false),
    [visible, setVisible] = useState(12),
    wide = useWide();
  const m = (muscles as any)[selected],
    p = m.parts[part];
  const list = useMemo(
    () =>
      findExercises(query).filter(
        (e) =>
          (!selectedOnly ||
            e.muscles.includes(selected) ||
            m.parts.some((part: { moves: string[] }) =>
              part.moves.some((id) => canonicalExerciseId(id) === e.id),
            )) &&
          (!demonstrations || motionIds.includes(e.id)) &&
          (!favourites ||
            state.favourites.some((id) => canonicalExerciseId(id) === e.id)) &&
          matchesEquipment(e.equipment, equipmentFilter),
      ),
    [
      query,
      selectedOnly,
      selected,
      m,
      demonstrations,
      favourites,
      state.favourites,
      equipmentFilter,
    ],
  );
  function choose(id: string) {
    if (!anatomy[side].regions.some((r) => r.muscle === id)) {
      const other = side === "front" ? "back" : "front";
      if (anatomy[other].regions.some((r) => r.muscle === id)) setSide(other);
    }
    setSelected(id);
    setPart(0);
  }
  function showSide(next: "front" | "back") {
    setSide(next);
    if (!anatomy[next].regions.some((r) => r.muscle === selected)) {
      setSelected(next === "front" ? "chest" : "back");
      setPart(0);
    }
  }
  return (
    <>
      <Heading title="Muscle explorer" />
      {!query.trim() && (
        <View
          style={{
            flexDirection: wide ? "row" : "column",
            gap: 20,
            alignItems: "flex-start",
          }}
        >
          <Panel
            style={{
              flex: wide ? 1 : undefined,
              width: "100%",
              backgroundColor: "#141414",
              gap: 20,
            }}
          >
            <Row style={{ flexWrap: "wrap" }}>
              <T kind="heading" style={{ flexGrow: 1 }}>
                Target muscle
              </T>
              <View
                style={{
                  flexDirection: "row",
                  gap: 4,
                  padding: 4,
                  borderRadius: 999,
                  backgroundColor: C.raised,
                }}
              >
                {(["front", "back"] as const).map((s) => (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityLabel={s === "front" ? "Front" : "Back"}
                    accessibilityState={{ selected: side === s }}
                    {...(Platform.OS === "web"
                      ? { "aria-pressed": side === s }
                      : {})}
                    style={({ pressed }) => ({
                      paddingHorizontal: 16,
                      minHeight: 44,
                      borderRadius: 999,
                      justifyContent: "center",
                      backgroundColor: side === s ? "#4b4b4b" : "transparent",
                      opacity: pressed ? 0.7 : 1,
                    })}
                    onPress={() => showSide(s)}
                  >
                    <T kind="small" style={{ fontFamily: font.semibold }}>
                      {s === "front" ? "Front" : "Back"}
                    </T>
                  </Pressable>
                ))}
              </View>
            </Row>
            <Button
              compact
              label="Choose a muscle"
              onPress={() => {
                setMuscleQuery("");
                setPicker(true);
              }}
            />
            <View
              style={{
                width: "100%",
                maxWidth: wide ? undefined : 320,
                alignSelf: "center",
              }}
            >
              <MuscleMap side={side} selected={selected} onSelect={choose} />
            </View>
            {!wide && (
              <Row style={{ flexWrap: "wrap", gap: 8 }}>
                <Button
                  compact
                  label={`View exercises for ${m.name}`}
                  onPress={() => {
                    if (resultsHeading.current)
                      focusSection?.(resultsHeading.current);
                  }}
                />
              </Row>
            )}
          </Panel>
          <View style={{ flex: wide ? 1 : undefined, width: "100%", gap: 20 }}>
            <View
              ref={resultsHeading}
              collapsable={false}
              accessible
              accessibilityRole="header"
              accessibilityLabel={m.name}
              tabIndex={-1}
            >
              <T kind="title">{m.name}</T>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {m.parts.map((p: any, i: number) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityState={{ selected: i === part }}
                  {...(Platform.OS === "web"
                    ? { "aria-pressed": i === part }
                    : {})}
                  style={[styles.chip, part === i && styles.chipActive]}
                  onPress={() => setPart(i)}
                >
                  <T kind="small">{p.name}</T>
                </Pressable>
              ))}
            </ScrollView>
            <MuscleExerciseStrip
              key={selected + ":" + part}
              ids={[...new Set<string>(p.moves)]}
              onOpen={(id) => open({ kind: "exercise", date, id })}
            />
            <Button
              compact
              label={muscleDetails ? "Hide muscle details" : "Muscle details"}
              selected={muscleDetails}
              onPress={() => setMuscleDetails((value) => !value)}
            />
            {muscleDetails && (
              <View style={{ gap: 10 }}>
                <T kind="small" style={{ color: C.muted }}>
                  {m.latin}
                </T>
                <T>{p.description}</T>
                <T kind="small" style={{ color: C.muted }}>
                  {m.growth}
                </T>
              </View>
            )}
          </View>
        </View>
      )}
      <View style={styles.divider} />
      <Section
        title="Exercise library"
        action={
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: "#1d1d1d",
              borderWidth: 1,
              borderColor: "#2d2d2d",
            }}
          >
            <T kind="small" style={{ color: C.muted }}>
              {list.length} {list.length === 1 ? "exercise" : "exercises"}
            </T>
          </View>
        }
      >
        <Field
          label="Search exercises"
          hideLabel
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setVisible(12);
          }}
          placeholder="Search exercises, muscle or equipment"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          <Button
            compact
            label="All"
            selected={
              !selectedOnly &&
              !favourites &&
              !demonstrations &&
              equipmentFilter === "All gear"
            }
            onPress={() => {
              setSelectedOnly(false);
              setFavourites(false);
              setDemonstrations(false);
              setEquipmentFilter("All gear");
              setVisible(12);
            }}
          />
          <Button
            compact
            label={`For ${m.name}`}
            selected={selectedOnly}
            onPress={() => {
              setSelectedOnly((v) => !v);
              setVisible(12);
            }}
          />
          <Button
            compact
            label="Favourites"
            selected={favourites}
            onPress={() => {
              setFavourites((v) => !v);
              setVisible(12);
            }}
          />
          <Button
            compact
            label="Animated"
            selected={demonstrations}
            onPress={() => {
              setDemonstrations((v) => !v);
              setVisible(12);
            }}
          />
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {EQUIPMENT_FILTERS.map((gear) => {
            const active = equipmentFilter === gear;
            return (
              <Pressable
                key={gear}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                {...(Platform.OS === "web" ? { "aria-pressed": active } : {})}
                onPress={() => {
                  setEquipmentFilter(gear);
                  setVisible(12);
                }}
                style={({ pressed }) => ({
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  minHeight: 44,
                  justifyContent: "center",
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: active ? "#555" : "#2c2c2c",
                  backgroundColor: active ? "#2f2f2f" : "#141414",
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <T
                  kind="small"
                  style={{ color: active ? C.ink : C.muted }}
                >
                  {gear}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        {list.length ? (
          <Panel
            style={{
              padding: 0,
              paddingHorizontal: 14,
              paddingVertical: 4,
              gap: 0,
            }}
          >
            {list.slice(0, visible).map((e, i, shown) => (
              <ExerciseRow
                key={e.id}
                id={e.id}
                last={i === shown.length - 1}
                onPress={() => open({ kind: "exercise", date, id: e.id })}
              />
            ))}
          </Panel>
        ) : (
          <Empty message="No matches. Try another search or filter." />
        )}
        {list.length > visible && (
          <Button
            label={`Show more · ${list.length - visible} remaining`}
            onPress={() => setVisible((count) => count + 12)}
          />
        )}
      </Section>
      {picker && (
        <Sheet title="Choose a muscle" onClose={() => setPicker(false)}>
          <Field
            label="Search muscles"
            value={muscleQuery}
            onChangeText={setMuscleQuery}
          />
          {!Object.values(muscles).some((m) =>
            m.name.toLowerCase().includes(muscleQuery.trim().toLowerCase()),
          ) && <Empty message="No matching muscles." />}
          <View style={[styles.wrap, { gap: 8 }]}>
            {Object.entries(muscles)
              .filter(([, m]) =>
                m.name.toLowerCase().includes(muscleQuery.trim().toLowerCase()),
              )
              .map(([id, muscle]) => (
                <Button
                  key={id}
                  label={muscle.name}
                  selected={id === selected}
                  onPress={() => {
                    choose(id);
                    setPicker(false);
                  }}
                />
              ))}
          </View>
        </Sheet>
      )}
    </>
  );
}
const exercisePictures: Partial<Record<string, number>> = {
  pushUp: require("../assets/exercises/pushup-poster.jpg"),
  inclinePress: require("../assets/exercises/chest/inclinePress.jpg"),
  flatPress: require("../assets/exercises/chest/flatPress.jpg"),
  barbellBench: require("../assets/exercises/chest/barbellBench-top.jpg"),
  dumbbellFloorPress: require("../assets/exercises/chest/dumbbellFloorPress.jpg"),
  inclinePushup: require("../assets/exercises/chest/inclinePushup.jpg"),
  machineChestPress: require("../assets/exercises/chest/machineChestPress.jpg"),
  cableChestFly: require("../assets/exercises/chest/cableChestFly.jpg"),
  cableCurl: require("../assets/exercises/upper-body/cableCurl.jpg"),
  chinUp: require("../assets/exercises/upper-body/chinUp.jpg"),
  closePushup: require("../assets/exercises/upper-body/closePushup.jpg"),
  dbOverheadTriceps: require("../assets/exercises/upper-body/dbOverheadTriceps.jpg"),
  dbReverseCurl: require("../assets/exercises/upper-body/dbReverseCurl.jpg"),
  ezBarCurl: require("../assets/exercises/upper-body/ezBarCurl.jpg"),
  hammerCurl: require("../assets/exercises/upper-body/hammerCurl.jpg"),
  inclineCurl: require("../assets/exercises/upper-body/inclineCurl.jpg"),
  lyingDbTriceps: require("../assets/exercises/upper-body/lyingDbTriceps.jpg"),
  overheadExtension: require("../assets/exercises/upper-body/overheadExtension.jpg"),
  preacherCurl: require("../assets/exercises/upper-body/preacherCurl.jpg"),
  pushdown: require("../assets/exercises/upper-body/pushdown.jpg"),
  reverseWrist: require("../assets/exercises/upper-body/reverseWrist.jpg"),
  shrug: require("../assets/exercises/upper-body/shrug.jpg"),
  suitcaseCarry: require("../assets/exercises/upper-body/suitcaseCarry.jpg"),
  wristCurl: require("../assets/exercises/upper-body/wristCurl.jpg"),
  assistedPullup: require("../assets/exercises/upper-body/assistedPullup.jpg"),
  birdDog: require("../assets/exercises/upper-body/birdDog.jpg"),
  cableFacePull: require("../assets/exercises/upper-body/cableFacePull.jpg"),
  cableLateralRaise: require("../assets/exercises/upper-body/cableLateralRaise.jpg"),
  lateralRaise: require("../assets/exercises/upper-body/lateralRaise.jpg"),
  oneArmDbRow: require("../assets/exercises/upper-body/oneArmDbRow.jpg"),
  proneWRaise: require("../assets/exercises/upper-body/proneWRaise.jpg"),
  pulldown: require("../assets/exercises/upper-body/pulldown.jpg"),
  pullup: require("../assets/exercises/upper-body/pullup.jpg"),
  rdl: require("../assets/exercises/upper-body/rdl.jpg"),
  reverseFly: require("../assets/exercises/upper-body/reverseFly.jpg"),
  row: require("../assets/exercises/upper-body/row.jpg"),
  seatedCableRow: require("../assets/exercises/upper-body/seatedCableRow.jpg"),
  shoulderPress: require("../assets/exercises/upper-body/shoulderPress.jpg"),
  standingBandRow: require("../assets/exercises/upper-body/standingBandRow.jpg"),
  standingDbPress: require("../assets/exercises/upper-body/standingDbPress.jpg"),
  trapBarDeadlift: require("../assets/exercises/upper-body/trapBarDeadlift.jpg"),
  bearHover: require("../assets/exercises/core/bearHover.jpg"),
  bentKneeSidePlank: require("../assets/exercises/core/bentKneeSidePlank.jpg"),
  bodySplitSquat: require("../assets/exercises/lower-body/bodySplitSquat.jpg"),
  captainChairKneeRaise: require("../assets/exercises/core/captainChairKneeRaise.jpg"),
  chinNod: require("../assets/exercises/neck/chinNod.jpg"),
  crunch: require("../assets/exercises/core/crunch.jpg"),
  deadBug: require("../assets/exercises/core/deadBug.jpg"),
  deadBugHeelTap: require("../assets/exercises/core/deadBugHeelTap.jpg"),
  gluteBridge: require("../assets/exercises/lower-body/gluteBridge.jpg"),
  hangingKneeRaise: require("../assets/exercises/core/hangingKneeRaise.jpg"),
  hangingLegRaise: require("../assets/exercises/core/hangingLegRaise.jpg"),
  hipAbduction: require("../assets/exercises/lower-body/hipAbduction.jpg"),
  hipThrust: require("../assets/exercises/lower-body/hipThrust.jpg"),
  hollowHold: require("../assets/exercises/core/hollowHold.jpg"),
  kneelingCableChop: require("../assets/exercises/core/kneelingCableChop.jpg"),
  kneelingCableCrunch: require("../assets/exercises/core/kneelingCableCrunch.jpg"),
  kneelingForearmPlank: require("../assets/exercises/core/kneelingForearmPlank.jpg"),
  lateralBandWalk: require("../assets/exercises/lower-body/lateralBandWalk.jpg"),
  lateralLunge: require("../assets/exercises/lower-body/lateralLunge.jpg"),
  legCurl: require("../assets/exercises/lower-body/legCurl.jpg"),
  legExtension: require("../assets/exercises/lower-body/legExtension.jpg"),
  lyingLegCurl: require("../assets/exercises/lower-body/lyingLegCurl.jpg"),
  lyingLegRaise: require("../assets/exercises/core/lyingLegRaise.jpg"),
  machineAbCrunch: require("../assets/exercises/core/machineAbCrunch.jpg"),
  neckBackHold: require("../assets/exercises/neck/neckBackHold.jpg"),
  neckFrontHold: require("../assets/exercises/neck/neckFrontHold.jpg"),
  neckSideHold: require("../assets/exercises/neck/neckSideHold.jpg"),
  pallof: require("../assets/exercises/core/pallof.jpg"),
  plankShoulderTap: require("../assets/exercises/core/plankShoulderTap.jpg"),
  reverseCrunch: require("../assets/exercises/core/reverseCrunch.jpg"),
  seatedCalf: require("../assets/exercises/lower-body/seatedCalf.jpg"),
  seatedDbCalf: require("../assets/exercises/lower-body/seatedDbCalf.jpg"),
  sidePlank: require("../assets/exercises/core/sidePlank.jpg"),
  sidePlankHipLift: require("../assets/exercises/core/sidePlankHipLift.jpg"),
  singleLegBridge: require("../assets/exercises/lower-body/singleLegBridge.jpg"),
  singleLegCalf: require("../assets/exercises/lower-body/singleLegCalf.jpg"),
  singleLegRdl: require("../assets/exercises/lower-body/singleLegRdl.jpg"),
  splitSquat: require("../assets/exercises/lower-body/splitSquat.jpg"),
  squat: require("../assets/exercises/lower-body/squat.jpg"),
  stabilityBallRollout: require("../assets/exercises/core/stabilityBallRollout.jpg"),
  standingBandLift: require("../assets/exercises/core/standingBandLift.jpg"),
  standingCalf: require("../assets/exercises/lower-body/standingCalf.jpg"),
  standingPallofHold: require("../assets/exercises/core/standingPallofHold.jpg"),
  supineHeelSlide: require("../assets/exercises/core/supineHeelSlide.jpg"),
  tabletopMarch: require("../assets/exercises/core/tabletopMarch.jpg"),
};
function MuscleExerciseStrip({
  ids,
  onOpen,
}: {
  ids: string[];
  onOpen: (id: string) => void;
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const reduced = useReducedMotion();
  const [offset, setOffset] = useState(0);
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const limit = Math.max(0, content - viewport);
  const cardWidth = Math.min(220, Math.max(160, viewport * 0.76));
  const step = cardWidth + 12;
  function move(direction: number) {
    scroll.current?.scrollTo({
      x: Math.max(0, Math.min(limit, offset + direction * step)),
      animated: !reduced,
    });
  }
  return (
    <Section
      title="Exercises for this muscle"
      action={
        limit > 1 && viewport > 0 ? (
          <Row>
            <IconButton
              label="Previous exercise card"
              disabled={offset < 1}
              onPress={() => move(-1)}
            >
              <ChevronLeft size={18} color={C.ink} />
            </IconButton>
            <IconButton
              label="Next exercise card"
              disabled={offset >= limit - 1}
              onPress={() => move(1)}
            >
              <ChevronRight size={18} color={C.ink} />
            </IconButton>
          </Row>
        ) : undefined
      }
    >
      <ScrollView
        horizontal
        ref={scroll}
        nestedScrollEnabled
        showsHorizontalScrollIndicator
        onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContent(width)}
        scrollEventThrottle={32}
        onScroll={(e) => setOffset(e.nativeEvent.contentOffset.x)}
        contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
      >
        {ids.map((id) => {
          const exercise = exerciseById[id];
          if (!exercise) return null;
          const picture = exercisePictures[id];
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={`Learn ${exercise.name}`}
              onPress={() => onOpen(id)}
              style={({ pressed }) => ({
                width: cardWidth,
                borderWidth: 1,
                borderColor: C.line,
                borderRadius: 12,
                overflow: "hidden",
                backgroundColor: pressed ? C.raised : C.surface,
              })}
            >
              {!!picture && (
                <Image
                  accessible={false}
                  source={picture}
                  resizeMode="contain"
                  style={{
                    width: "100%",
                    height: 160,
                    backgroundColor: "#d6d6d2",
                  }}
                />
              )}
              <View style={{ gap: 4, padding: 12 }}>
                <T>{exercise.name}</T>
                <T kind="small" style={{ color: C.muted }}>
                  {exercise.equipment}
                </T>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Section>
  );
}
function ExerciseRow({
  id,
  last = false,
  onPress,
}: {
  id: string;
  last?: boolean;
  onPress: () => void;
}) {
  const e = exerciseById[id];
  if (!e) return null;
  const picture = exercisePictures[id];
  const animated = motionIds.includes(id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Learn ${e.name}`}
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: 12,
        paddingHorizontal: 0,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "#262626",
        backgroundColor: pressed ? C.raised : "transparent",
        borderRadius: 8,
      })}
    >
      <Row style={{ gap: 12 }}>
        {picture ? (
          <Image
            accessible={false}
            source={picture}
            resizeMode="contain"
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              backgroundColor: "#d7d7d2",
              borderWidth: 1,
              borderColor: "#2d2d2d",
            }}
          />
        ) : (
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              backgroundColor: "#1f1f1f",
              borderWidth: 1,
              borderColor: "#2d2d2d",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Dumbbell size={18} color={C.muted} />
          </View>
        )}
        <View style={{ gap: 4, flex: 1 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            <T>{e.name}</T>
            {animated && (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "rgba(224, 90, 77, 0.16)",
                  borderWidth: 1,
                  borderColor: "rgba(224, 90, 77, 0.35)",
                }}
              >
                <T
                  kind="small"
                  style={{
                    color: "#ff8e83",
                    fontSize: 11,
                    lineHeight: 14,
                    fontFamily: font.semibold,
                  }}
                >
                  Animated
                </T>
              </View>
            )}
          </View>
          <T kind="small" style={{ color: C.muted }}>
            {e.equipment}
          </T>
        </View>
        <ChevronRight size={18} color={C.muted} />
      </Row>
    </Pressable>
  );
}
export function Nutrition({ date, setDate, open }: ScreenProps) {
  const { state, dispatch } = useStore(),
    wide = useWide(),
    target = targetsFor(state, date),
    total = totalsFor(state, date),
    meals = state.meals.filter((meal) => meal.date === date);
  const [showDishes, setShowDishes] = useState(false);
  const [confirmDishId, setConfirmDishId] = useState<string | null>(null);
  return (
    <>
      <Heading
        title="Nutrition"
        sub={<CompactDatePill date={date} setDate={setDate} />}
        action={
          <Button
            primary
            label="Log a meal"
            icon={<Plus size={16} color={C.bg} />}
            onPress={() => open({ kind: "meal", date })}
          />
        }
      />
      <Panel style={{ padding: 20, gap: 16 }}>
        <Row style={{ alignItems: "flex-end" }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T kind="small" style={{ color: C.muted }}>
              {target
                ? total.calories > target.calories
                  ? "Calories over goal"
                  : "Calories remaining"
                : "Calories logged"}
            </T>
            <T kind="number">
              {(target
                ? Math.abs(target.calories - total.calories)
                : total.calories
              ).toLocaleString()}
              <T kind="small" style={{ color: C.muted }}>
                {" "}
                kcal
              </T>
            </T>
          </View>
          <View style={{ alignItems: "flex-end", gap: 6 }}>
            {target && (
              <View style={{ alignItems: "flex-end" }}>
                <T kind="small" style={{ color: C.ink }}>
                  {total.calories.toLocaleString()} eaten
                </T>
                <T kind="small" style={{ color: C.muted }}>
                  {target.calories.toLocaleString()} target
                </T>
              </View>
            )}
            <Button
              compact
              label="Targets"
              onPress={() => open({ kind: "targets", date })}
            />
          </View>
        </Row>
        <View style={{ flexDirection: wide ? "row" : "column", gap: 16 }}>
          {(["protein", "carbs", "fat"] as const).map((key) => {
            const label = { protein: "Protein", carbs: "Carbs", fat: "Fat" }[
              key
            ];
            return (
              <View key={key} style={{ flex: wide ? 1 : undefined }}>
                {target ? (
                  <ProgressBar
                    label={label}
                    value={total[key]}
                    target={target[key]}
                    unit="g"
                  />
                ) : (
                  <Row>
                    <T>{label}</T>
                    <T>{total[key]} g</T>
                  </Row>
                )}
              </View>
            );
          })}
        </View>
        {!target && (
          <Button
            compact
            label="Calculate targets"
            onPress={() => open({ kind: "calculateTargets", date })}
          />
        )}
      </Panel>
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          gap: 20,
          alignItems: "flex-start",
        }}
      >
        <View style={{ flex: wide ? 1.2 : undefined, width: "100%", gap: 24 }}>
          <QuickMeals date={date} />
          <Section title="Meal journal">
            {meals.length ? (
              meals.map((m) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${m.name}`}
                  onPress={() => open({ kind: "meal", date, id: m.id })}
                >
                  <Panel style={{ padding: 16, gap: 6 }}>
                    <Row>
                      <View style={{ flex: 1, gap: 4 }}>
                        <T>{m.name}</T>
                        <T kind="small" style={{ color: C.muted }}>
                          P {m.protein} g · C {m.carbs} g · F {m.fat} g
                        </T>
                      </View>
                      <T style={styles.numeric}>{m.calories} kcal</T>
                      <ChevronRight size={16} color={C.muted} />
                    </Row>
                  </Panel>
                </Pressable>
              ))
            ) : (
              <Empty message="No meals logged." />
            )}
          </Section>
        </View>
        <View style={{ flex: wide ? 1 : undefined, width: "100%", gap: 24 }}>
          <Section
            title="My dishes"
            action={
              <Button
                compact
                label={showDishes ? "Hide" : "Manage"}
                onPress={() => setShowDishes((v) => !v)}
              />
            }
          >
            {showDishes &&
              (state.dishes.length ? (
                state.dishes.map((d) => (
                  <View key={d.id} style={{ gap: 8 }}>
                    <Row>
                      <View style={{ flex: 1 }}>
                        <T>{d.name}</T>
                        <T kind="small" style={{ color: C.muted }}>
                          {d.calories} kcal · P {d.protein}g · C {d.carbs}g · F{" "}
                          {d.fat}g
                        </T>
                      </View>
                      <Button
                        label="Edit"
                        accessibilityLabel={`Edit ${d.name}`}
                        compact
                        onPress={() => open({ kind: "dish", date, id: d.id })}
                      />
                      <Button
                        label="Remove"
                        accessibilityLabel={`Remove ${d.name}`}
                        compact
                        onPress={() =>
                          setConfirmDishId((cur) => (cur === d.id ? null : d.id))
                        }
                      />
                    </Row>
                    {confirmDishId === d.id && (
                      <Row style={{ justifyContent: "flex-end", gap: 8 }}>
                        <T kind="small" style={{ color: C.muted, flex: 1 }}>
                          Remove “{d.name}” from saved dishes?
                        </T>
                        <Button
                          compact
                          label="Cancel"
                          onPress={() => setConfirmDishId(null)}
                        />
                        <Button
                          compact
                          label="Confirm remove"
                          onPress={() => {
                            dispatch({ type: "removeDish", id: d.id });
                            setConfirmDishId(null);
                          }}
                        />
                      </Row>
                    )}
                  </View>
                ))
              ) : (
                <Empty message="No saved dishes yet. Save a dish while logging a meal to reuse it." />
              ))}
          </Section>
        </View>
      </View>
    </>
  );
}
export function Progress({ date, setDate, open, go }: ScreenProps) {
  const { state } = useStore(),
    total = totalsFor(state, date),
    target = targetsFor(state, date),
    recovery = recoveryFor(state, date),
    sessions = state.sessions.filter((s) => s.date === date && s.completedAt),
    [calendar, setCalendar] = useState({ date, month: date.slice(0, 7) }),
    wide = useWide();
  const month = calendar.date === date ? calendar.month : date.slice(0, 7);
  const first = new Date(`${month}-01T12:00:00`);
  const last = new Date(first);
  last.setMonth(last.getMonth() + 1, 0);
  const days = last.getDate(),
    offset = (first.getDay() + 6) % 7;
  const recordDates = useMemo(() => {
    const set = new Set<string>();
    for (const m of state.meals) set.add(m.date);
    for (const s of state.sessions) if (s.completedAt) set.add(s.date);
    for (const key of Object.keys(state.recovery)) set.add(key);
    for (const [key, day] of Object.entries(state.googleHealth?.days ?? {})) {
      if (
        Object.values(day).some((value) =>
          Array.isArray(value) ? value.length > 0 : value != null,
        )
      )
        set.add(key);
    }
    for (const [key, day] of Object.entries(state.healthConnect?.days ?? {})) {
      if (Object.values(day).some((value) => value != null)) set.add(key);
    }
    return set;
  }, [
    state.meals,
    state.sessions,
    state.recovery,
    state.googleHealth,
    state.healthConnect,
  ]);
  const plannedWeekdays = useMemo(() => {
    const set = new Set<number>();
    for (const r of state.routines) for (const d of r.weekdays) set.add(d);
    return set;
  }, [state.routines]);
  function moveMonth(delta: number) {
    const d = new Date(first);
    d.setMonth(d.getMonth() + delta);
    setCalendar({ date, month: localDate(d).slice(0, 7) });
  }
  return (
    <>
      <Heading
        title="Progress"
        action={
          date !== localDate() ? (
            <Button
              compact
              label="Today"
              onPress={() => {
                const today = localDate();
                setDate(today);
                setCalendar({ date: today, month: today.slice(0, 7) });
              }}
            />
          ) : undefined
        }
      />
      <ProgressTrends date={date} setDate={setDate} open={open} />
      <StrengthProgress date={date} />
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          gap: 20,
          alignItems: "flex-start",
        }}
      >
        <Panel
          style={{
            flex: wide ? 1 : undefined,
            width: "100%",
            padding: 4,
            paddingVertical: 20,
          }}
        >
          <Row style={{ marginHorizontal: 16, flexWrap: "wrap" }}>
            <T kind="heading" style={{ flexGrow: 1, flexShrink: 1 }}>
              {first.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </T>
            <Row>
              <IconButton
                label="Previous month"
                disabled={month === "0001-01"}
                onPress={() => moveMonth(-1)}
              >
                <ChevronLeft size={20} color={C.ink} />
              </IconButton>
              <IconButton
                label="Next month"
                disabled={month === "9999-12"}
                onPress={() => moveMonth(1)}
              >
                <ChevronRight size={20} color={C.ink} />
              </IconButton>
            </Row>
          </Row>
          <View style={{ flexDirection: "row" }}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <T
                key={i}
                kind="small"
                style={{
                  width: "14.2857%",
                  textAlign: "center",
                  color: C.muted,
                }}
              >
                {d}
              </T>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {Array.from({ length: offset + days }, (_, i) => {
              if (i < offset)
                return (
                  <View key={i} style={{ width: "14.2857%", height: 52 }} />
                );
              const day = String(i - offset + 1).padStart(2, "0"),
                key = `${month}-${day}`,
                hasRecords = recordDates.has(key),
                planned = plannedWeekdays.has(weekday(key));
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${key}${hasRecords ? ", records logged" : ""}${planned ? ", training scheduled" : ""}`}
                  accessibilityState={{ selected: date === key }}
                  {...(Platform.OS === "web"
                    ? { "aria-pressed": date === key }
                    : {})}
                  onPress={() => setDate(key)}
                  style={({ pressed }) => ({
                    width: "14.2857%",
                    minHeight: 52,
                    padding: 2,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <View
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 5,
                      borderRadius: 8,
                      backgroundColor: date === key ? "#333333" : "transparent",
                      borderWidth: 1,
                      borderColor:
                        key === localDate() ? "#777777" : "transparent",
                    }}
                  >
                    <T>{Number(day)}</T>
                    <View
                      style={{
                        width: 4,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: hasRecords
                          ? C.accent
                          : planned
                            ? C.muted
                            : "transparent",
                      }}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <T kind="small" style={{ color: C.muted, marginHorizontal: 16 }}>
            Pink dot: records logged · grey dot: routine scheduled
          </T>
        </Panel>
        <View style={{ flex: wide ? 1 : undefined, width: "100%", gap: 24 }}>
          <Section
            title={formatDisplayDate(date)}
            action={
              <Button
                compact
                label="Edit recovery"
                onPress={() => open({ kind: "recovery", date })}
              />
            }
          >
            <Panel>
              <Row>
                <T>Calories</T>
                <T style={styles.numeric}>
                  {total.calories.toLocaleString()} / {target?.calories ?? "—"}{" "}
                  kcal
                </T>
              </Row>
              <Row>
                <T>Protein</T>
                <T style={styles.numeric}>
                  {total.protein.toFixed(1)} / {target?.protein ?? "—"} g
                </T>
              </Row>
              <Row>
                <T>Carbs</T>
                <T style={styles.numeric}>
                  {total.carbs.toFixed(1)} / {target?.carbs ?? "—"} g
                </T>
              </Row>
              <Row>
                <T>Fat</T>
                <T style={styles.numeric}>
                  {total.fat.toFixed(1)} / {target?.fat ?? "—"} g
                </T>
              </Row>
              <View style={styles.divider} />
              <Row>
                <T>Sleep</T>
                <T style={styles.numeric}>
                  {sleepLabel(recovery?.sleepMinutes)}
                </T>
              </Row>
              <Row>
                <T style={{ flex: 1 }}>Workout burn</T>
                <T style={styles.numeric}>
                  {recovery?.workoutCalories ?? "—"} kcal
                </T>
              </Row>
              <Row>
                <T style={{ flex: 1 }}>Total daily burn</T>
                <T style={styles.numeric}>
                  {recovery?.totalCalories ?? "—"} kcal
                </T>
              </Row>
              {recovery.activeCalories != null && (
                <Row>
                  <T style={{ flex: 1 }}>Active calories</T>
                  <T style={styles.numeric}>{recovery.activeCalories} kcal</T>
                </Row>
              )}
              <HealthSourceNote date={date} />
              <T kind="small" style={{ color: C.muted }}>
                {target
                  ? `Protein: ${total.protein >= target.protein ? "target met" : `${Math.round((target.protein - total.protein) * 10) / 10} g remaining`} · sleep: ${recovery?.sleepMinutes == null ? "not recorded" : recovery.sleepMinutes >= target.sleepMinutes ? "target met" : `${sleepLabel(target.sleepMinutes - recovery.sleepMinutes)} remaining`}`
                  : "Set targets to compare this day."}
              </T>
              <Button
                label="View and edit meals"
                onPress={() => go("Nutrition")}
              />
            </Panel>
          </Section>
          <Section title="Completed workouts">
            {sessions.length ? (
              sessions.map((s) => (
                <Button
                  key={s.id}
                  label={s.name}
                  onPress={() => open({ kind: "session", date, id: s.id })}
                />
              ))
            ) : (
              <Empty message="No completed workouts." />
            )}
          </Section>
          <Button
            label="Edit this day’s targets"
            onPress={() => open({ kind: "targets", date })}
          />
        </View>
      </View>
    </>
  );
}
