import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, ScrollView, View, type Text } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useStore } from "./store";
import {
  formatWeight,
  kgToLb,
  lbToKg,
  type LoggedSet,
  type Session,
  type WeightUnit,
  uid,
} from "./model";
import {
  createLoggedSet,
  exerciseById,
  findExercises,
  motionIds,
  trackingKind,
} from "./library";
import { initialSetAmount, parseSetEntry, type SetPatch } from "./editor-core";
import { previousExercise, previousSetPatches } from "./progress-core";
import { orderedSets, runnerFor, type WorkoutEvent } from "./workout-flow";
import { MotionSurface } from "./MotionSurface";
import { useWorkoutClock } from "./useWorkoutClock";
import { WorkoutRestCue } from "./WorkoutRestCue";
import { MotionSketch } from "./MotionSketch";
import { Button, C, ErrorText, Field, Panel, Row, styles, T } from "./ui";

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

function StageHeading({
  label,
  children,
  title = false,
  active = true,
  focusOnLabelChange = true,
}: {
  label: string;
  children: React.ReactNode;
  title?: boolean;
  active?: boolean;
  focusOnLabelChange?: boolean;
}) {
  const ref = useRef<React.ComponentRef<typeof Text> | null>(null);
  const focused = useRef(false);
  useEffect(() => {
    if (
      active &&
      Platform.OS === "web" &&
      (focusOnLabelChange || !focused.current)
    ) {
      (ref.current as unknown as HTMLElement | null)?.focus();
      focused.current = true;
    }
    if (!active) focused.current = false;
  }, [label, active, focusOnLabelChange]);
  return (
    <T
      ref={ref}
      accessibilityRole="header"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      {...(Platform.OS === "web" ? { tabIndex: -1 } : {})}
      kind={title ? "title" : "heading"}
      style={title ? { fontSize: 30, lineHeight: 37 } : undefined}
    >
      {children}
    </T>
  );
}

function ElapsedLine({
  session,
  pausedAt,
  pausedMs,
  running,
  done,
  total,
  summary = false,
}: {
  session: Session;
  pausedAt: number | null;
  pausedMs: number;
  running: boolean;
  done: number;
  total: number;
  summary?: boolean;
}) {
  const { now } = useWorkoutClock(running);
  const elapsed = Math.max(
    0,
    (session.completedAt ?? pausedAt ?? now) - session.startedAt - pausedMs,
  );
  return (
    <T kind={summary ? "body" : "small"} style={{ color: C.muted }}>
      {summary
        ? `${done} sets · ${clock(elapsed)}`
        : `${clock(elapsed)} elapsed · ${done}/${total} sets`}
    </T>
  );
}

function RestStage({
  session,
  runner,
  current,
  exerciseName,
  setIndex,
  setCount,
  event,
}: {
  session: Session;
  runner: ReturnType<typeof runnerFor>;
  current: LoggedSet | undefined;
  exerciseName: string;
  setIndex: number;
  setCount: number;
  event: (event: WorkoutEvent) => void;
}) {
  const { now, visible } = useWorkoutClock(
    session.restUntil != null,
    session.restUntil ?? null,
  );
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    Platform.OS === "web" && typeof Notification !== "undefined"
      ? Notification.permission
      : "unsupported",
  );
  const remaining = Math.max(0, (session.restUntil ?? now) - now),
    ready = remaining === 0;
  const totalMs = Math.max(1000, runner.restSeconds * 1000);
  const progress = Math.min(1, Math.max(0, (totalMs - remaining) / totalMs));
  const ringRadius = 70;
  const ringCircumference = 2 * Math.PI * ringRadius;
  return (
    <MotionSurface
      motionKey={`${session.id}:${session.restUntil}:${ready ? "ready" : "rest"}`}
      active={visible}
      style={{ minHeight: 360 }}
    >
      <WorkoutRestCue
        ready={ready}
        visible={visible}
        alertKey={`${session.id}:${session.restUntil}`}
        restUntil={session.restUntil ?? null}
        nextExerciseName={exerciseName}
      >
        <StageHeading
          label={ready ? "Rest complete" : "Rest"}
          focusOnLabelChange={false}
        >
          {ready ? "Rest complete" : "Rest"}
        </StageHeading>
        <View
          style={{
            alignItems: "center",
            justifyContent: "center",
            height: 168,
            position: "relative",
          }}
        >
          <Svg
            width={168}
            height={168}
            viewBox="0 0 168 168"
            style={{ position: "absolute" }}
          >
            <Circle
              cx={84}
              cy={84}
              r={ringRadius}
              stroke="#2a2a2a"
              strokeWidth={8}
              fill="none"
            />
            <Circle
              cx={84}
              cy={84}
              r={ringRadius}
              stroke={C.accent}
              strokeWidth={8}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${ringCircumference}`}
              strokeDashoffset={ringCircumference * progress}
              rotation={-90}
              origin="84, 84"
            />
          </Svg>
          <T
            kind="number"
            testID="workout-countdown"
            style={{ fontSize: 46, lineHeight: 54, textAlign: "center" }}
          >
            {clock(remaining)}
          </T>
        </View>
        {current && (
          <View
            style={{
              gap: 4,
              backgroundColor: "#141414",
              borderRadius: 16,
              padding: 14,
              borderWidth: 1,
              borderColor: "#262626",
            }}
          >
            <T kind="small" style={{ color: C.muted }}>
              Up next · Set {setIndex}/{setCount}
            </T>
            <T kind="heading">{exerciseName}</T>
          </View>
        )}
        {ready ? (
          <Button
            primary
            fullWidth
            label="Start next"
            onPress={() =>
              current &&
              event({ kind: "startNext", now: Date.now(), setId: current.id })
            }
          />
        ) : (
          <Row style={{ gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button
                fullWidth
                label="Skip rest"
                onPress={() => event({ kind: "skipRest", now: Date.now() })}
              />
            </View>
            <Button
              compact
              label="+30s"
              accessibilityLabel="Add 30 seconds of rest"
              onPress={() =>
                event({ kind: "extendRest", now: Date.now(), seconds: 30 })
              }
            />
          </Row>
        )}
        <Row style={{ justifyContent: "center", flexWrap: "wrap" }}>
          {([60, 90, 120] as const).map((seconds) => (
            <Button
              key={seconds}
              compact
              selected={seconds === runner.restSeconds}
              label={`${seconds}s`}
              accessibilityLabel={`${seconds} seconds`}
              onPress={() =>
                event({ kind: "restDuration", now: Date.now(), seconds })
              }
            />
          ))}
          {Platform.OS === "web" &&
            (notifPermission === "default" || notifPermission === "granted") && (
              <Button
                compact
                selected={notifPermission === "granted"}
                label={
                  notifPermission === "granted"
                    ? "Alerts: On"
                    : "Enable rest alerts"
                }
                onPress={() => {
                  if (typeof Notification === "undefined") return;
                  void Notification.requestPermission().then((perm) =>
                    setNotifPermission(perm),
                  );
                }}
              />
            )}
        </Row>
      </WorkoutRestCue>
    </MotionSurface>
  );
}

function ActiveSet({
  set,
  paused,
  weightUnit,
  onEntry,
  onComplete,
  onInvalid,
}: {
  set: LoggedSet;
  paused: boolean;
  weightUnit: WeightUnit;
  onEntry: (patch: SetPatch) => void;
  onComplete: (patch: SetPatch) => void;
  onInvalid: (message: string | null) => void;
}) {
  const tracking = trackingKind(set.exerciseId);
  const isLb = weightUnit === "lb";
  const [weight, setWeight] = useState(
      String(isLb ? kgToLb(set.weightKg) : set.weightKg),
    ),
    [amount, setAmount] = useState(initialSetAmount(set, tracking)),
    [error, setError] = useState("");
  function toKgText(displayWeight: string) {
    if (!isLb) return displayWeight;
    const trimmed = displayWeight.trim();
    if (!trimmed) return "";
    const n = Number(trimmed);
    return Number.isFinite(n) ? String(lbToKg(n)) : displayWeight;
  }
  let invalid: string | null = null;
  try {
    parseSetEntry(toKgText(weight), amount, tracking);
  } catch (e) {
    invalid = (e as Error).message;
  }
  useEffect(() => {
    onInvalid(invalid);
    return () => onInvalid(null);
  }, [invalid, onInvalid]);
  function edit(nextWeight: string, nextAmount: string) {
    setWeight(nextWeight);
    setAmount(nextAmount);
    try {
      onEntry(parseSetEntry(toKgText(nextWeight), nextAmount, tracking));
      setError("");
    } catch {
      /* Keep the editable draft; completion/exit validates it. */
    }
  }
  function step(value: string, delta: number, minimum: number) {
    const n = Number(value);
    return String(
      Math.max(
        minimum,
        Math.round(((Number.isFinite(n) ? n : minimum) + delta) * 100) / 100,
      ),
    );
  }
  const bigStep = isLb ? 5 : 2.5;
  const smallStep = isLb ? 1 : 0.5;
  const label =
    tracking === "reps"
      ? "Reps"
      : tracking === "duration"
        ? "Seconds"
        : "Metres";
  const increment = tracking === "reps" ? 1 : tracking === "duration" ? 5 : 10;
  return (
    <View style={{ gap: 20, display: paused ? "none" : "flex" }}>
      <Row style={{ alignItems: "flex-start" }}>
        <View style={{ flex: 1, gap: 10 }}>
          <Field
            label={isLb ? "Weight (lb)" : "Weight (kg)"}
            value={weight}
            editable={!paused}
            keyboardType="decimal-pad"
            onChangeText={(v) => edit(v, amount)}
          />
          <Row style={{ justifyContent: "flex-start", flexWrap: "wrap", gap: 6 }}>
            <Button
              compact
              label={`−${bigStep}`}
              accessibilityLabel={`Decrease weight by ${bigStep} ${weightUnit}`}
              onPress={() => edit(step(weight, -bigStep, 0), amount)}
            />
            <Button
              compact
              label="−"
              accessibilityLabel={`Decrease weight by ${smallStep} ${weightUnit}`}
              onPress={() => edit(step(weight, -smallStep, 0), amount)}
            />
            <Button
              compact
              label="+"
              accessibilityLabel={`Increase weight by ${smallStep} ${weightUnit}`}
              onPress={() => edit(step(weight, smallStep, 0), amount)}
            />
            <Button
              compact
              label={`+${bigStep}`}
              accessibilityLabel={`Increase weight by ${bigStep} ${weightUnit}`}
              onPress={() => edit(step(weight, bigStep, 0), amount)}
            />
          </Row>
        </View>
        <View style={{ flex: 1, gap: 10 }}>
          <Field
            label={label}
            value={amount}
            editable={!paused}
            keyboardType={
              tracking === "distance" ? "decimal-pad" : "number-pad"
            }
            onChangeText={(v) => edit(weight, v)}
          />
          <Row style={{ justifyContent: "flex-start" }}>
            <Button
              compact
              label="−"
              accessibilityLabel={`Decrease ${label.toLowerCase()}`}
              onPress={() => edit(weight, step(amount, -increment, 1))}
            />
            <Button
              compact
              label="+"
              accessibilityLabel={`Increase ${label.toLowerCase()}`}
              onPress={() => edit(weight, step(amount, increment, 1))}
            />
          </Row>
        </View>
      </Row>
      <ErrorText message={error} />
      <Button
        primary
        fullWidth
        label="Complete set"
        disabled={paused}
        onPress={() => {
          try {
            onComplete(parseSetEntry(toKgText(weight), amount, tracking));
            setError("");
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      />
    </View>
  );
}

function LastSetEditor({
  set,
  paused,
  weightUnit,
  onSave,
  onCancel,
  onInvalid,
}: {
  set: LoggedSet;
  paused: boolean;
  weightUnit: WeightUnit;
  onSave: (entry: SetPatch) => void;
  onCancel: () => void;
  onInvalid: (message: string | null) => void;
}) {
  const tracking = trackingKind(set.exerciseId);
  const isLb = weightUnit === "lb";
  const [weight, setWeight] = useState(
    String(isLb ? kgToLb(set.weightKg) : set.weightKg),
  );
  const [amount, setAmount] = useState(initialSetAmount(set, tracking));
  const [error, setError] = useState("");
  function toKgText(displayWeight: string) {
    if (!isLb) return displayWeight;
    const trimmed = displayWeight.trim();
    if (!trimmed) return "";
    const n = Number(trimmed);
    return Number.isFinite(n) ? String(lbToKg(n)) : displayWeight;
  }
  useEffect(() => {
    onInvalid("Save or cancel the last-set edit before continuing.");
    return () => onInvalid(null);
  }, [onInvalid]);
  const label =
    tracking === "reps"
      ? "reps"
      : tracking === "duration"
        ? "seconds"
        : "metres";
  return (
    <Panel style={{ padding: 16, gap: 14 }}>
      <T kind="heading">Edit last set</T>
      <T kind="small" style={{ color: C.muted }}>
        {exerciseById[set.exerciseId]?.name ?? set.exerciseId}
      </T>
      <Row style={{ alignItems: "flex-start" }}>
        <Field
          label={isLb ? "Last set weight (lb)" : "Last set weight (kg)"}
          value={weight}
          editable={!paused}
          keyboardType="decimal-pad"
          onChangeText={setWeight}
        />
        <Field
          label={`Last set ${label}`}
          value={amount}
          editable={!paused}
          keyboardType={tracking === "distance" ? "decimal-pad" : "number-pad"}
          onChangeText={setAmount}
        />
      </Row>
      <ErrorText message={error} />
      <View style={styles.wrap}>
        <Button
          primary
          label="Save last set changes"
          disabled={paused}
          onPress={() => {
            try {
              onSave(parseSetEntry(toKgText(weight), amount, tracking));
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        />
        <Button
          label="Cancel last set edit"
          disabled={paused}
          onPress={onCancel}
        />
      </View>
    </Panel>
  );
}

function LastSetActions({
  set,
  paused,
  allowed,
  weightUnit,
  event,
  onInvalid,
  clearError,
}: {
  set: LoggedSet;
  paused: boolean;
  allowed: boolean;
  weightUnit: WeightUnit;
  event: (event: WorkoutEvent) => void;
  onInvalid: (message: string | null) => void;
  clearError: () => void;
}) {
  const [editing, setEditing] = useState(false);
  if (!allowed && !editing) return null;
  return (
    <View style={{ gap: 12, display: paused ? "none" : "flex" }}>
      {editing ? (
        <LastSetEditor
          key={`${set.id}:${weightUnit}`}
          set={set}
          paused={paused}
          weightUnit={weightUnit}
          onInvalid={onInvalid}
          onCancel={() => {
            setEditing(false);
            clearError();
          }}
          onSave={(entry) => {
            event({ kind: "editLast", now: Date.now(), setId: set.id, entry });
            setEditing(false);
          }}
        />
      ) : (
        <View style={styles.wrap}>
          <Button
            compact
            label="Edit last set"
            disabled={paused}
            onPress={() => {
              clearError();
              setEditing(true);
            }}
          />
          <Button
            compact
            label="Undo last set"
            disabled={paused}
            onPress={() =>
              event({ kind: "undoLast", now: Date.now(), setId: set.id })
            }
          />
        </View>
      )}
    </View>
  );
}

export function WorkoutRunner({
  session,
  onClose,
  onFinished,
  onInvalid,
  guardMessage,
}: {
  session: Session;
  onClose: () => void;
  onFinished: () => void;
  onInvalid: (message: string | null) => void;
  guardMessage: () => string | null;
}) {
  const { state, dispatch } = useStore();
  const weightUnit: WeightUnit = state.preferences?.weightUnit ?? "kg";
  const [options, setOptions] = useState(false),
    [techniqueFor, setTechniqueFor] = useState<string | null>(null),
    [previousFor, setPreviousFor] = useState<string | null>(null);
  const [version, setVersion] = useState(0),
    [query, setQuery] = useState(""),
    [quickSetCount, setQuickSetCount] = useState<1 | 3 | 4>(3);
  const [error, setError] = useState(""),
    [confirmFinishFor, setConfirmFinishFor] = useState<string | null>(null),
    [discard, setDiscard] = useState(false);
  const [remove, setRemove] = useState<string | null>(null);
  const runner = useMemo(() => runnerFor(session), [session]),
    paused = runner.pausedAt !== null,
    sets = useMemo(() => orderedSets(session), [session]);
  const current = sets.find((set) => set.id === runner.currentSetId);
  const lastCompleted = sets.find(
    (set) => set.id === runner.lastCompletedSetId && set.complete,
  );
  const technique = techniqueFor === current?.id,
    previousOpen = previousFor === current?.id;
  const confirmFinish = confirmFinishFor === (current?.id ?? "complete");
  const exercise = current ? exerciseById[current.exerciseId] : null;
  const groups = useMemo(
    () => [...new Set(sets.map((set) => set.exerciseId))],
    [sets],
  );
  const exerciseSets = useMemo(
    () =>
      current
        ? sets.filter((set) => set.exerciseId === current.exerciseId)
        : [],
    [sets, current],
  );
  const setIndex = exerciseSets.findIndex((set) => set.id === current?.id) + 1;
  const done = useMemo(() => sets.filter((set) => set.complete).length, [sets]);
  const previous = useMemo(
    () =>
      current ? previousExercise(state, current.exerciseId, session.id) : null,
    [state, current, session.id],
  );
  const event = useCallback(
    (event: WorkoutEvent) => {
      if (event.kind === "startNext" || event.kind === "undoLast") {
        const invalid = guardMessage();
        if (invalid) {
          setError(invalid);
          return;
        }
      }
      dispatch({ type: "workoutFlow", id: session.id, event });
      setError("");
    },
    [dispatch, session.id, guardMessage],
  );
  useEffect(() => {
    if (!session.runner)
      dispatch({
        type: "workoutFlow",
        id: session.id,
        event: { kind: "init", now: Date.now() },
      });
  }, [session.id, session.runner, dispatch]);
  function finish() {
    const invalid = guardMessage();
    if (invalid) {
      setError(invalid);
      return;
    }
    if (!done) {
      setError("Complete at least one set before finishing.");
      return;
    }
    dispatch({
      type: "finishSession",
      id: session.id,
      completedAt: Date.now(),
    });
    onFinished();
  }
  function canChangePlan() {
    const invalid = guardMessage();
    if (invalid) {
      setError(invalid);
      return false;
    }
    return true;
  }
  return (
    <View style={{ gap: 22 }}>
      <Row style={{ alignItems: "flex-start" }}>
        <View style={{ flex: 1, gap: 4 }}>
          <T kind="heading">{session.name}</T>
          <ElapsedLine
            session={session}
            pausedAt={runner.pausedAt}
            pausedMs={runner.pausedMs}
            running={!paused && runner.phase !== "complete"}
            done={done}
            total={sets.length}
          />
        </View>
        {runner.phase !== "complete" && !paused && (
          <Row style={{ gap: 8 }}>
            <Button
              compact
              label={weightUnit.toUpperCase()}
              accessibilityLabel={`Switch weight unit to ${weightUnit === "kg" ? "lb" : "kg"}`}
              onPress={() =>
                dispatch({
                  type: "preferences",
                  preferences: {
                    autoplayDemos: state.preferences?.autoplayDemos !== false,
                    weightUnit: weightUnit === "kg" ? "lb" : "kg",
                  },
                })
              }
            />
            <Button
              compact
              label="Pause workout"
              onPress={() =>
                event({ kind: paused ? "resume" : "pause", now: Date.now() })
              }
            />
          </Row>
        )}
      </Row>
      {groups.length > 1 && !paused && runner.phase !== "complete" && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {groups.map((exerciseId) => {
            const exSets = sets.filter((s) => s.exerciseId === exerciseId);
            const exDone = exSets.filter((s) => s.complete).length;
            const isCurrent = current?.exerciseId === exerciseId;
            const allDone = exDone === exSets.length;
            const exName = exerciseById[exerciseId]?.name ?? exerciseId;
            return (
              <Button
                key={exerciseId}
                compact
                selected={isCurrent}
                disabled={allDone}
                label={`${exName} · ${exDone}/${exSets.length}`}
                accessibilityLabel={`Switch to ${exName}, ${exDone} of ${exSets.length} sets completed`}
                onPress={() => {
                  if (!isCurrent && !allDone) {
                    event({
                      kind: "selectExercise",
                      now: Date.now(),
                      exerciseId,
                    });
                  }
                }}
              />
            );
          })}
        </ScrollView>
      )}
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Workout sets"
        accessibilityValue={{ min: 0, max: sets.length || 1, now: done }}
        style={{
          height: 4,
          backgroundColor: C.line,
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${sets.length ? (done / sets.length) * 100 : 0}%`,
            height: 4,
            backgroundColor: C.accent,
          }}
        />
      </View>
      {paused && (
        <MotionSurface
          motionKey={`${session.id}:paused`}
          style={{ minHeight: 360 }}
        >
          <Panel>
            <StageHeading label="Workout paused">Workout paused</StageHeading>
            {runner.phase === "rest" && (
              <T style={{ color: C.muted }}>
                {clock(runner.remainingRestMs ?? 0)} rest remaining
              </T>
            )}
            <Button
              primary
              fullWidth
              label="Resume workout"
              onPress={() => event({ kind: "resume", now: Date.now() })}
            />
          </Panel>
        </MotionSurface>
      )}
      {runner.phase === "exercise" && current && (
        <View style={{ gap: 22 }}>
          <MotionSurface
            motionKey={`${current.id}:${paused ? "paused" : "exercise"}`}
            active={!paused}
            style={{
              minHeight: 360,
              gap: 22,
              display: paused ? "none" : "flex",
            }}
          >
            <View style={{ display: paused ? "none" : "flex", gap: 8 }}>
              <T kind="small" style={{ color: C.muted }}>
                Exercise {groups.indexOf(current.exerciseId) + 1}/
                {groups.length} · Set {setIndex}/{exerciseSets.length}
              </T>
              <StageHeading
                title
                active={!paused}
                label={`${exercise?.name ?? current.exerciseId}, exercise ${groups.indexOf(current.exerciseId) + 1} of ${groups.length}, set ${setIndex} of ${exerciseSets.length}`}
              >
                {exercise?.name ?? current.exerciseId}
              </StageHeading>
              {previous && (
                <Row
                  style={{
                    backgroundColor: "#141414",
                    borderWidth: 1,
                    borderColor: "#2a2a2a",
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    marginTop: 4,
                  }}
                >
                  <T kind="small" style={{ color: C.muted, flex: 1 }}>
                    Last:{" "}
                    {previous.sets
                      .map(
                        (s) =>
                          `${formatWeight(s.weightKg, weightUnit)} × ${trackingKind(current.exerciseId) === "duration" ? `${s.durationSeconds ?? 0}s` : trackingKind(current.exerciseId) === "distance" ? `${s.distanceMetres ?? 0}m` : s.reps}`,
                      )
                      .join(" · ")}
                  </T>
                  <Button
                    compact
                    label="Fill"
                    accessibilityLabel="Fill from last workout"
                    onPress={() => {
                      previousSetPatches(
                        session.sets,
                        previous.slots,
                        current.exerciseId,
                      ).forEach(({ id, patch }) =>
                        dispatch({
                          type: "sessionSet",
                          sessionId: session.id,
                          setId: id,
                          patch,
                        }),
                      );
                      setVersion((v) => v + 1);
                    }}
                  />
                </Row>
              )}
            </View>
            <ActiveSet
              key={`${current.id}:${version}:${weightUnit}`}
              set={current}
              paused={paused}
              weightUnit={weightUnit}
              onInvalid={onInvalid}
              onEntry={(patch) =>
                dispatch({
                  type: "sessionSet",
                  sessionId: session.id,
                  setId: current.id,
                  patch,
                })
              }
              onComplete={(entry) =>
                event({
                  kind: "complete",
                  now: Date.now(),
                  setId: current.id,
                  entry,
                })
              }
            />
          </MotionSurface>
          {!paused && (
            <>
              <View style={styles.wrap}>
                {exercise && (
                  <Button
                    compact
                    label={technique ? "Hide technique" : "View technique"}
                    onPress={() =>
                      setTechniqueFor((value) =>
                        value === current.id ? null : current.id,
                      )
                    }
                  />
                )}
                {previous && (
                  <Button
                    compact
                    label={
                      previousOpen ? "Hide previous values" : "Previous values"
                    }
                    onPress={() =>
                      setPreviousFor((value) =>
                        value === current.id ? null : current.id,
                      )
                    }
                  />
                )}
              </View>
              {previousOpen && previous && (
                <Panel style={{ padding: 16, gap: 12 }}>
                  <T kind="small">Last workout · {previous.session.date}</T>
                  <T kind="small">
                    {previous.sets
                      .map(
                        (set) =>
                          `${formatWeight(set.weightKg, weightUnit)} × ${trackingKind(current.exerciseId) === "duration" ? `${set.durationSeconds ?? 0}s` : trackingKind(current.exerciseId) === "distance" ? `${set.distanceMetres ?? 0}m` : set.reps}`,
                      )
                      .join(" · ")}
                  </T>
                  <Button
                    compact
                    label="Use previous values"
                    onPress={() => {
                      previousSetPatches(
                        session.sets,
                        previous.slots,
                        current.exerciseId,
                      ).forEach(({ id, patch }) =>
                        dispatch({
                          type: "sessionSet",
                          sessionId: session.id,
                          setId: id,
                          patch,
                        }),
                      );
                      setVersion((v) => v + 1);
                    }}
                  />
                </Panel>
              )}
              {technique && exercise && (
                <Panel>
                  {motionIds.includes(exercise.id) && (
                    <MotionSketch id={exercise.id} />
                  )}
                  {exercise.steps.map((step, i) => (
                    <T key={i} kind="small">
                      {i + 1}. {step}
                    </T>
                  ))}
                  <T kind="small" style={{ color: C.muted }}>
                    {exercise.tip}
                  </T>
                </Panel>
              )}
            </>
          )}
        </View>
      )}
      {runner.phase === "rest" && !paused && (
        <RestStage
          session={session}
          runner={runner}
          current={current}
          exerciseName={exercise?.name ?? current?.exerciseId ?? ""}
          setIndex={setIndex}
          setCount={exerciseSets.length}
          event={event}
        />
      )}
      {runner.phase === "complete" && (
        <MotionSurface
          motionKey={`${session.id}:complete`}
          style={{ minHeight: 360 }}
        >
          <Panel>
            <StageHeading
              label={done ? "All sets complete" : "Pick your first exercise"}
            >
              {done ? "All sets complete" : "Pick your first exercise"}
            </StageHeading>
            {done > 0 ? (
              <>
                <ElapsedLine
                  session={session}
                  pausedAt={runner.pausedAt}
                  pausedMs={runner.pausedMs}
                  running={false}
                  done={done}
                  total={sets.length}
                  summary
                />
                <Button
                  primary
                  fullWidth
                  label="Finish workout"
                  onPress={finish}
                />
                <Button
                  fullWidth
                  label="Add another exercise"
                  onPress={() => setOptions(true)}
                />
              </>
            ) : (
              <View style={{ gap: 14 }}>
                <Row style={{ flexWrap: "wrap", gap: 8 }}>
                  <T kind="small" style={{ color: C.muted, flex: 1 }}>
                    Sets per exercise
                  </T>
                  {([1, 3, 4] as const).map((count) => (
                    <Button
                      key={count}
                      compact
                      selected={quickSetCount === count}
                      label={`${count} ${count === 1 ? "set" : "sets"}`}
                      onPress={() => setQuickSetCount(count)}
                    />
                  ))}
                </Row>
                <Field
                  label="Find an exercise"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search bench, squat, pull-up…"
                />
                <View style={styles.wrap}>
                  {(query.trim()
                    ? findExercises(query).slice(0, 6)
                    : [
                        ...state.favourites.filter((id) => !!exerciseById[id]),
                        "barbellBench",
                        "backSquat",
                        "pullup",
                        "row",
                        "shoulderPress",
                        "pushUp",
                      ]
                        .filter((id, i, arr) => arr.indexOf(id) === i)
                        .slice(0, 6)
                        .map((id) => exerciseById[id])
                        .filter(Boolean)
                  ).map((ex) => (
                    <Button
                      key={ex.id}
                      compact
                      label={`+ ${ex.name}`}
                      onPress={() => {
                        for (let i = 0; i < quickSetCount; i++) {
                          dispatch({
                            type: "addSessionSet",
                            sessionId: session.id,
                            set: createLoggedSet(ex.id),
                          });
                        }
                        setQuery("");
                      }}
                    />
                  ))}
                </View>
              </View>
            )}
          </Panel>
        </MotionSurface>
      )}
      {lastCompleted && (
        <LastSetActions
          key={lastCompleted.id}
          set={lastCompleted}
          paused={paused}
          allowed={runner.phase === "rest" || runner.phase === "complete"}
          weightUnit={weightUnit}
          event={event}
          onInvalid={onInvalid}
          clearError={() => setError("")}
        />
      )}
      <ErrorText message={error} />
      <Button
        compact
        label={options ? "Hide workout options" : "Workout options"}
        onPress={() => setOptions((v) => !v)}
      />
      {options && (
        <Panel style={{ padding: 16 }}>
          <T kind="heading">Workout options</T>
          {!paused &&
            groups.map((key) => (
              <View key={key} style={{ gap: 10 }}>
                <T>{exerciseById[key]?.name ?? key}</T>
                <T kind="small" style={{ color: C.muted }}>
                  {
                    sets.filter((set) => set.exerciseId === key && set.complete)
                      .length
                  }
                  /{sets.filter((set) => set.exerciseId === key).length}{" "}
                  complete
                </T>
                <View style={styles.wrap}>
                  <Button
                    compact
                    label="Add set"
                    accessibilityLabel={`Add set to ${exerciseById[key]?.name ?? key}`}
                    onPress={() => {
                      if (!canChangePlan()) return;
                      const last = sets
                        .filter((set) => set.exerciseId === key)
                        .at(-1)!;
                      dispatch({
                        type: "addSessionSet",
                        sessionId: session.id,
                        set: { ...last, id: uid(), complete: false },
                      });
                    }}
                  />
                </View>
                {sets
                  .filter((set) => set.exerciseId === key && !set.complete)
                  .map((set, i) => (
                    <View key={set.id}>
                      {remove === set.id ? (
                        <Row>
                          <T kind="small">Remove set?</T>
                          <Button
                            compact
                            label="Keep set"
                            onPress={() => setRemove(null)}
                          />
                          <Button
                            compact
                            label="Confirm remove set"
                            onPress={() => {
                              if (!canChangePlan()) return;
                              dispatch({
                                type: "removeSessionSet",
                                sessionId: session.id,
                                setId: set.id,
                              });
                              setRemove(null);
                            }}
                          />
                        </Row>
                      ) : (
                        <Button
                          compact
                          label={`Remove pending set ${i + 1}`}
                          accessibilityLabel={`Remove pending set ${i + 1} of ${exerciseById[key]?.name ?? key}`}
                          onPress={() => setRemove(set.id)}
                        />
                      )}
                    </View>
                  ))}
              </View>
            ))}
          {!paused && (
            <>
              <Row style={{ flexWrap: "wrap", gap: 8 }}>
                <T kind="small" style={{ color: C.muted, flex: 1 }}>
                  Sets to add
                </T>
                {([1, 3, 4] as const).map((count) => (
                  <Button
                    key={count}
                    compact
                    selected={quickSetCount === count}
                    label={`${count} ${count === 1 ? "set" : "sets"}`}
                    onPress={() => setQuickSetCount(count)}
                  />
                ))}
              </Row>
              <Field
                label="Add an exercise"
                value={query}
                onChangeText={setQuery}
                placeholder="Search name, equipment or muscle"
              />
              {query.trim() &&
                findExercises(query)
                  .filter((e) => !groups.includes(e.id))
                  .slice(0, 6)
                  .map((e) => (
                    <Button
                      key={e.id}
                      compact
                      label={`Add ${e.name}`}
                      onPress={() => {
                        if (!canChangePlan()) return;
                        for (let i = 0; i < quickSetCount; i++) {
                          dispatch({
                            type: "addSessionSet",
                            sessionId: session.id,
                            set: createLoggedSet(e.id),
                          });
                        }
                        setQuery("");
                      }}
                    />
                  ))}
            </>
          )}
          {runner.phase === "exercise" && (
            <View style={{ gap: 8 }}>
              <T kind="small" style={{ color: C.muted }}>
                Rest duration
              </T>
              <View style={styles.wrap}>
                {([60, 90, 120] as const).map((seconds) => (
                  <Button
                    key={seconds}
                    compact
                    disabled={paused}
                    selected={runner.restSeconds === seconds}
                    label={`${seconds}s`}
                    accessibilityLabel={`${seconds} seconds`}
                    onPress={() =>
                      event({ kind: "restDuration", now: Date.now(), seconds })
                    }
                  />
                ))}
              </View>
            </View>
          )}
          {done > 0 &&
            runner.phase !== "complete" &&
            (confirmFinish ? (
              <>
                <T>Finish with {sets.length - done} sets remaining?</T>
                <Button
                  label="Keep working out"
                  onPress={() => setConfirmFinishFor(null)}
                />
                <Button label="Confirm finish workout" onPress={finish} />
              </>
            ) : (
              <Button
                label="Finish early"
                onPress={() => setConfirmFinishFor(current?.id ?? "complete")}
              />
            ))}
          <Button label="Save & close" onPress={onClose} />
          {discard ? (
            <>
              <T>Discard this unfinished workout?</T>
              <Button label="Keep workout" onPress={() => setDiscard(false)} />
              <Button
                label="Confirm discard"
                onPress={() => {
                  dispatch({ type: "removeSession", id: session.id });
                  onFinished();
                }}
              />
            </>
          ) : (
            <Button label="Discard session" onPress={() => setDiscard(true)} />
          )}
        </Panel>
      )}
    </View>
  );
}
