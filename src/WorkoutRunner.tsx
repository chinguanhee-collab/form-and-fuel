import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, Pressable, ScrollView, View, type Text } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { ChevronLeft } from "./icons";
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
import { recommendSwapExercises, type SwapOption } from "./workout-swap";
import { ExerciseThumb } from "./ExerciseThumb";
import { MotionSurface } from "./MotionSurface";
import { useWorkoutClock } from "./useWorkoutClock";
import { WorkoutRestCue } from "./WorkoutRestCue";
import { MotionSketch } from "./MotionSketch";
import { Button, C, ErrorText, Field, Panel, Row, styles, T } from "./ui";
import { font } from "./typography";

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
      style={title ? { fontSize: 22, lineHeight: 28 } : undefined}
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

function SwapOptionRow({
  option,
  last,
  onSelect,
}: {
  option: SwapOption;
  last: boolean;
  onSelect: () => void;
}) {
  const { exercise, reason, isRoutineAlt, inWorkout } = option;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Swap to ${exercise.name}`}
      onPress={onSelect}
      style={({ pressed }) => ({
        paddingVertical: 10,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "#222222",
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <Row style={{ gap: 12 }}>
        <ExerciseThumb id={exercise.id} size={48} />
        <View style={{ flex: 1, gap: 3 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            <T style={{ fontFamily: font.medium, fontSize: 14.5 }}>
              {exercise.name}
            </T>
            {isRoutineAlt && (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "rgba(242, 119, 126, 0.14)",
                  borderWidth: 1,
                  borderColor: "rgba(242, 119, 126, 0.36)",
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
                  Routine alt
                </T>
              </View>
            )}
            {!isRoutineAlt && reason.startsWith("Same muscle") && (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "rgba(141, 207, 165, 0.14)",
                  borderWidth: 1,
                  borderColor: "rgba(141, 207, 165, 0.34)",
                }}
              >
                <T
                  kind="small"
                  style={{
                    color: C.success,
                    fontSize: 11,
                    lineHeight: 14,
                    fontFamily: font.semibold,
                  }}
                >
                  {reason}
                </T>
              </View>
            )}
            {inWorkout && (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "#232323",
                }}
              >
                <T
                  kind="small"
                  style={{ color: C.muted, fontSize: 11, lineHeight: 14 }}
                >
                  In workout
                </T>
              </View>
            )}
          </View>
          <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
            {exercise.equipment}
          </T>
        </View>
        <View
          style={{
            paddingHorizontal: 11,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: C.raised,
          }}
        >
          <T kind="small" style={{ color: C.ink, fontFamily: font.semibold }}>
            Swap
          </T>
        </View>
      </Row>
    </Pressable>
  );
}

function SwapExercisePanel({
  fromExerciseId,
  session,
  onSwap,
  onClose,
}: {
  fromExerciseId: string;
  session: Session;
  onSwap: (toExerciseId: string) => void;
  onClose: () => void;
}) {
  const { state } = useStore();
  const [search, setSearch] = useState("");
  const [otherLimit, setOtherLimit] = useState(14);
  const currentName = exerciseById[fromExerciseId]?.name ?? fromExerciseId;
  const { recommended, others } = useMemo(
    () =>
      recommendSwapExercises({
        currentExerciseId: fromExerciseId,
        session,
        routines: state.routines,
        favourites: state.favourites,
        query: search,
      }),
    [fromExerciseId, session, state.routines, state.favourites, search],
  );
  const visibleOthers = others.slice(0, otherLimit);

  return (
    <Panel style={{ padding: 16, borderRadius: 22, gap: 14 }}>
      <Row>
        <Button
          compact
          variant="ghost"
          icon={<ChevronLeft size={16} color={C.muted} />}
          label="Back"
          accessibilityLabel="Back to active workout"
          onPress={onClose}
        />
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <T kind="heading" style={{ fontSize: 18 }}>
            Swap exercise
          </T>
          <T kind="small" style={{ color: C.muted }} numberOfLines={1}>
            Replacing {currentName}
          </T>
        </View>
      </Row>

      <Field
        label="Search replacement exercise"
        hideLabel
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setOtherLimit(14);
        }}
        placeholder="Search by name, muscle, or equipment…"
      />

      <View style={{ gap: 8 }}>
        <T
          kind="small"
          style={{
            color: C.muted,
            fontFamily: font.semibold,
            letterSpacing: 0.4,
          }}
        >
          RECOMMENDED REPLACEMENTS
        </T>
        {recommended.length ? (
          <View
            style={{
              backgroundColor: C.surfaceSubtle,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: C.lineSubtle,
              paddingHorizontal: 12,
            }}
          >
            {recommended.map((option, idx) => (
              <SwapOptionRow
                key={option.exercise.id}
                option={option}
                last={idx === recommended.length - 1}
                onSelect={() => onSwap(option.exercise.id)}
              />
            ))}
          </View>
        ) : (
          <T kind="small" style={{ color: C.faint }}>
            No recommended matches for “{search.trim()}”.
          </T>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <T
          kind="small"
          style={{
            color: C.muted,
            fontFamily: font.semibold,
            letterSpacing: 0.4,
          }}
        >
          ALL OTHER EXERCISES
        </T>
        {visibleOthers.length ? (
          <View
            style={{
              backgroundColor: C.surfaceSubtle,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: C.lineSubtle,
              paddingHorizontal: 12,
            }}
          >
            {visibleOthers.map((option, idx) => (
              <SwapOptionRow
                key={option.exercise.id}
                option={option}
                last={idx === visibleOthers.length - 1}
                onSelect={() => onSwap(option.exercise.id)}
              />
            ))}
          </View>
        ) : (
          <T kind="small" style={{ color: C.faint }}>
            No other exercises match “{search.trim()}”.
          </T>
        )}
        {others.length > otherLimit && (
          <Button
            compact
            variant="subtle"
            fullWidth
            label={`Show more exercises (${others.length - otherLimit} left)`}
            onPress={() => setOtherLimit((n) => n + 16)}
          />
        )}
      </View>
    </Panel>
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
  onSwapNext,
}: {
  session: Session;
  runner: ReturnType<typeof runnerFor>;
  current: LoggedSet | undefined;
  exerciseName: string;
  setIndex: number;
  setCount: number;
  event: (event: WorkoutEvent) => void;
  onSwapNext: () => void;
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
  const ringRadius = 66;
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
        <Row>
          <StageHeading
            label={ready ? "Rest complete" : "Rest"}
            focusOnLabelChange={false}
          >
            {ready ? "Rest complete" : "Rest"}
          </StageHeading>
          {Platform.OS === "web" &&
            (notifPermission === "default" || notifPermission === "granted") && (
              <Button
                compact
                variant="subtle"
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
        <View
          style={{
            alignItems: "center",
            justifyContent: "center",
            height: 156,
            position: "relative",
          }}
        >
          <Svg
            width={156}
            height={156}
            viewBox="0 0 156 156"
            style={{ position: "absolute" }}
          >
            <Circle
              cx={78}
              cy={78}
              r={ringRadius}
              stroke="#2a2a2a"
              strokeWidth={8}
              fill="none"
            />
            <Circle
              cx={78}
              cy={78}
              r={ringRadius}
              stroke={C.accent}
              strokeWidth={8}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${ringCircumference}`}
              strokeDashoffset={ringCircumference * progress}
              rotation={-90}
              origin="78, 78"
            />
          </Svg>
          <T
            kind="number"
            testID="workout-countdown"
            style={{ fontSize: 42, lineHeight: 50, textAlign: "center" }}
          >
            {clock(remaining)}
          </T>
        </View>
        {current && (
          <View
            style={{
              backgroundColor: C.surfaceSubtle,
              borderRadius: 16,
              padding: 12,
              borderWidth: 1,
              borderColor: C.lineSubtle,
            }}
          >
            <Row style={{ gap: 12 }}>
              <ExerciseThumb id={current.exerciseId} size={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <T kind="small" style={{ color: C.muted }}>
                  Up next · Set {setIndex}/{setCount}
                </T>
                <T
                  style={{
                    fontFamily: font.semibold,
                    fontSize: 16,
                    lineHeight: 22,
                  }}
                >
                  {exerciseName}
                </T>
              </View>
              <Button
                compact
                variant="subtle"
                label="Swap"
                accessibilityLabel="Swap next exercise"
                onPress={onSwapNext}
              />
            </Row>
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
              variant="subtle"
              label="+30s"
              accessibilityLabel="Add 30 seconds of rest"
              onPress={() =>
                event({ kind: "extendRest", now: Date.now(), seconds: 30 })
              }
            />
          </Row>
        )}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: C.surfaceSubtle,
            borderWidth: 1,
            borderColor: C.lineSubtle,
            borderRadius: 999,
            padding: 3,
            gap: 4,
          }}
        >
          {([60, 90, 120] as const).map((seconds) => {
            const selected = seconds === runner.restSeconds;
            return (
              <View key={seconds} style={{ flex: 1 }}>
                <Button
                  compact
                  fullWidth
                  variant={selected ? "subtle" : "ghost"}
                  selected={selected}
                  label={`${seconds}s`}
                  accessibilityLabel={`${seconds} seconds`}
                  onPress={() =>
                    event({ kind: "restDuration", now: Date.now(), seconds })
                  }
                />
              </View>
            );
          })}
        </View>
      </WorkoutRestCue>
    </MotionSurface>
  );
}

function StepChip({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 40,
        borderRadius: 11,
        backgroundColor: C.raised,
        borderWidth: 1,
        borderColor: C.lineSubtle,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <T kind="small" style={{ color: C.ink, fontFamily: font.semibold }}>
        {label}
      </T>
    </Pressable>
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
    <View style={{ gap: 16, display: paused ? "none" : "flex" }}>
      <Row style={{ alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1.25, gap: 8 }}>
          <Field
            label={isLb ? "Weight (lb)" : "Weight (kg)"}
            value={weight}
            editable={!paused}
            keyboardType="decimal-pad"
            onChangeText={(v) => edit(v, amount)}
          />
          <View style={{ flexDirection: "row", gap: 5 }}>
            <StepChip
              label={`−${bigStep}`}
              accessibilityLabel={`Decrease weight by ${bigStep} ${weightUnit}`}
              onPress={() => edit(step(weight, -bigStep, 0), amount)}
            />
            <StepChip
              label="−"
              accessibilityLabel={`Decrease weight by ${smallStep} ${weightUnit}`}
              onPress={() => edit(step(weight, -smallStep, 0), amount)}
            />
            <StepChip
              label="+"
              accessibilityLabel={`Increase weight by ${smallStep} ${weightUnit}`}
              onPress={() => edit(step(weight, smallStep, 0), amount)}
            />
            <StepChip
              label={`+${bigStep}`}
              accessibilityLabel={`Increase weight by ${bigStep} ${weightUnit}`}
              onPress={() => edit(step(weight, bigStep, 0), amount)}
            />
          </View>
        </View>
        <View style={{ flex: 0.75, gap: 8 }}>
          <Field
            label={label}
            value={amount}
            editable={!paused}
            keyboardType={
              tracking === "distance" ? "decimal-pad" : "number-pad"
            }
            onChangeText={(v) => edit(weight, v)}
          />
          <View style={{ flexDirection: "row", gap: 5 }}>
            <StepChip
              label="−"
              accessibilityLabel={`Decrease ${label.toLowerCase()}`}
              onPress={() => edit(weight, step(amount, -increment, 1))}
            />
            <StepChip
              label="+"
              accessibilityLabel={`Increase ${label.toLowerCase()}`}
              onPress={() => edit(weight, step(amount, increment, 1))}
            />
          </View>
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
    <Panel style={{ padding: 16, borderRadius: 20, gap: 14 }}>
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
          variant="ghost"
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
        <Row style={{ gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button
              compact
              fullWidth
              variant="subtle"
              label="Edit last set"
              disabled={paused}
              onPress={() => {
                clearError();
                setEditing(true);
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              compact
              fullWidth
              variant="subtle"
              label="Undo last set"
              disabled={paused}
              onPress={() =>
                event({ kind: "undoLast", now: Date.now(), setId: set.id })
              }
            />
          </View>
        </Row>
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
    [swappingFor, setSwappingFor] = useState<string | null>(null),
    [swapNotice, setSwapNotice] = useState(""),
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
  const totalVolumeKg = useMemo(
    () =>
      sets.reduce(
        (sum, s) =>
          sum +
          (s.complete && trackingKind(s.exerciseId) === "reps"
            ? s.weightKg * s.reps
            : 0),
        0,
      ),
    [sets],
  );
  const displayVolume = Math.round(
    weightUnit === "lb" ? kgToLb(totalVolumeKg) : totalVolumeKg,
  );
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
  function performSwap(fromExerciseId: string, toExerciseId: string) {
    const prev = previousExercise(state, toExerciseId, session.id);
    const sample = prev?.sets[0];
    const prefill = sample
      ? {
          weightKg: sample.weightKg,
          reps: sample.reps,
          ...(sample.durationSeconds !== undefined
            ? { durationSeconds: sample.durationSeconds }
            : {}),
          ...(sample.distanceMetres !== undefined
            ? { distanceMetres: sample.distanceMetres }
            : {}),
        }
      : undefined;
    dispatch({
      type: "workoutFlow",
      id: session.id,
      event: {
        kind: "swapExercise",
        now: Date.now(),
        fromExerciseId,
        toExerciseId,
        prefill,
      },
    });
    setSwappingFor(null);
    setTechniqueFor(null);
    setPreviousFor(null);
    setVersion((v) => v + 1);
    setError("");
    setSwapNotice(`Swapped to ${exerciseById[toExerciseId]?.name ?? toExerciseId}`);
  }

  return (
    <View style={{ gap: 16 }}>
      <Row style={{ alignItems: "center" }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T kind="heading" style={{ fontSize: 19, lineHeight: 25 }}>
            {session.name}
          </T>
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
          <Row style={{ gap: 6 }}>
            <Button
              compact
              variant="subtle"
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
              variant="subtle"
              label="Pause workout"
              onPress={() =>
                event({ kind: paused ? "resume" : "pause", now: Date.now() })
              }
            />
          </Row>
        )}
      </Row>

      {groups.length > 1 &&
        !paused &&
        !swappingFor &&
        runner.phase !== "complete" && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {groups.map((exerciseId) => {
              const exSets = sets.filter((s) => s.exerciseId === exerciseId);
              const exDone = exSets.filter((s) => s.complete).length;
              const isCurrent = current?.exerciseId === exerciseId;
              const allDone = exDone === exSets.length;
              const exName = exerciseById[exerciseId]?.name ?? exerciseId;
              return (
                <Pressable
                  key={exerciseId}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isCurrent, disabled: allDone }}
                  accessibilityLabel={`Switch to ${exName}, ${exDone} of ${exSets.length} sets completed`}
                  disabled={allDone}
                  onPress={() => {
                    if (!isCurrent && !allDone) {
                      setSwapNotice("");
                      event({
                        kind: "selectExercise",
                        now: Date.now(),
                        exerciseId,
                      });
                    }
                  }}
                  style={({ pressed }) => ({
                    minHeight: 38,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    justifyContent: "center",
                    backgroundColor: isCurrent
                      ? C.ink
                      : allDone
                        ? "rgba(255,255,255,0.03)"
                        : C.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: isCurrent ? C.ink : C.lineSubtle,
                    opacity: allDone ? 0.45 : pressed ? 0.78 : 1,
                  })}
                >
                  <T
                    kind="small"
                    style={{
                      color: isCurrent ? C.bg : C.ink,
                      fontFamily: isCurrent ? font.semibold : font.medium,
                      fontSize: 12.5,
                    }}
                  >
                    {exName} · {exDone}/{exSets.length}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Workout sets"
        accessibilityValue={{ min: 0, max: sets.length || 1, now: done }}
        style={{
          height: 5,
          backgroundColor: "rgba(255,255,255,0.09)",
          borderRadius: 999,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${sets.length ? (done / sets.length) * 100 : 0}%`,
            height: 5,
            backgroundColor: C.accent,
            borderRadius: 999,
          }}
        />
      </View>

      {!!swapNotice && !swappingFor && (
        <Row
          style={{
            backgroundColor: "rgba(141, 207, 165, 0.12)",
            borderWidth: 1,
            borderColor: "rgba(141, 207, 165, 0.34)",
            borderRadius: 14,
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <T kind="small" style={{ color: C.success, flex: 1 }}>
            {swapNotice}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss swap notice"
            onPress={() => setSwapNotice("")}
          >
            <T kind="small" style={{ color: C.muted }}>
              ✕
            </T>
          </Pressable>
        </Row>
      )}

      {swappingFor && !paused && (
        <SwapExercisePanel
          fromExerciseId={swappingFor}
          session={session}
          onSwap={(toId) => performSwap(swappingFor, toId)}
          onClose={() => setSwappingFor(null)}
        />
      )}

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

      {runner.phase === "exercise" && current && !swappingFor && (
        <View style={{ gap: 16 }}>
          <MotionSurface
            motionKey={`${current.id}:${current.exerciseId}:${paused ? "paused" : "exercise"}`}
            active={!paused}
            style={{
              minHeight: 320,
              gap: 16,
              display: paused ? "none" : "flex",
            }}
          >
            <Panel style={{ padding: 16, borderRadius: 22, gap: 16 }}>
              <Row style={{ gap: 12, alignItems: "center" }}>
                <ExerciseThumb id={current.exerciseId} size={56} />
                <View style={{ flex: 1, gap: 2 }}>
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
                  {!!exercise?.equipment && (
                    <T kind="small" style={{ color: C.faint, fontSize: 12 }}>
                      {exercise.equipment}
                    </T>
                  )}
                </View>
              </Row>

              <ActiveSet
                key={`${current.id}:${current.exerciseId}:${version}:${weightUnit}`}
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
                onComplete={(entry) => {
                  setSwapNotice("");
                  event({
                    kind: "complete",
                    now: Date.now(),
                    setId: current.id,
                    entry,
                  });
                }}
              />

              {!paused && (
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 8,
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: "#222222",
                  }}
                >
                  <Button
                    compact
                    variant="subtle"
                    label="Swap exercise"
                    onPress={() => {
                      setSwapNotice("");
                      setSwappingFor(current.exerciseId);
                    }}
                  />
                  {exercise && (
                    <Button
                      compact
                      variant="subtle"
                      selected={technique}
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
                      variant="subtle"
                      selected={previousOpen}
                      label={
                        previousOpen
                          ? "Hide previous values"
                          : "Previous values"
                      }
                      onPress={() =>
                        setPreviousFor((value) =>
                          value === current.id ? null : current.id,
                        )
                      }
                    />
                  )}
                </View>
              )}
            </Panel>
          </MotionSurface>

          {!paused && previousOpen && previous && (
            <Panel style={{ padding: 16, borderRadius: 20, gap: 12 }}>
              <T kind="small" style={{ color: C.muted }}>
                Last workout · {previous.session.date}
              </T>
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
                variant="subtle"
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
          {!paused && technique && exercise && (
            <Panel style={{ padding: 16, borderRadius: 20, gap: 12 }}>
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
        </View>
      )}

      {runner.phase === "rest" && !paused && !swappingFor && (
        <RestStage
          session={session}
          runner={runner}
          current={current}
          exerciseName={exercise?.name ?? current?.exerciseId ?? ""}
          setIndex={setIndex}
          setCount={exerciseSets.length}
          event={event}
          onSwapNext={() => {
            if (!current) return;
            setSwapNotice("");
            setSwappingFor(current.exerciseId);
          }}
        />
      )}

      {runner.phase === "complete" && !swappingFor && (
        <MotionSurface
          motionKey={`${session.id}:complete`}
          style={{ minHeight: 340 }}
        >
          <Panel style={{ padding: 18, borderRadius: 22, gap: 14 }}>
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
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: C.surfaceSubtle,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: C.lineSubtle,
                      padding: 12,
                      alignItems: "center",
                      gap: 2,
                    }}
                  >
                    <T kind="small" style={{ color: C.faint, fontSize: 11 }}>
                      Sets
                    </T>
                    <T style={{ fontFamily: font.semibold, fontSize: 18 }}>
                      {done}
                    </T>
                  </View>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: C.surfaceSubtle,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: C.lineSubtle,
                      padding: 12,
                      alignItems: "center",
                      gap: 2,
                    }}
                  >
                    <T kind="small" style={{ color: C.faint, fontSize: 11 }}>
                      Exercises
                    </T>
                    <T style={{ fontFamily: font.semibold, fontSize: 18 }}>
                      {groups.length}
                    </T>
                  </View>
                  <View
                    style={{
                      flex: 1.3,
                      backgroundColor: C.surfaceSubtle,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: C.lineSubtle,
                      padding: 12,
                      alignItems: "center",
                      gap: 2,
                    }}
                  >
                    <T kind="small" style={{ color: C.faint, fontSize: 11 }}>
                      Volume
                    </T>
                    <T style={{ fontFamily: font.semibold, fontSize: 17 }}>
                      {displayVolume.toLocaleString()} {weightUnit}
                    </T>
                  </View>
                </View>
                <Button
                  primary
                  fullWidth
                  label="Finish workout"
                  onPress={finish}
                />
                <Button
                  fullWidth
                  variant="subtle"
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
                      variant="subtle"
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
                <View
                  style={{
                    backgroundColor: C.surfaceSubtle,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: C.lineSubtle,
                    paddingHorizontal: 12,
                  }}
                >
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
                  ).map((ex, idx, arr) => (
                    <Pressable
                      key={ex.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${ex.name}`}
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
                      style={({ pressed }) => ({
                        paddingVertical: 10,
                        borderBottomWidth: idx === arr.length - 1 ? 0 : 1,
                        borderBottomColor: "#222222",
                        opacity: pressed ? 0.78 : 1,
                      })}
                    >
                      <Row style={{ gap: 12 }}>
                        <ExerciseThumb id={ex.id} size={44} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <T style={{ fontFamily: font.medium }}>{ex.name}</T>
                          <T kind="small" style={{ color: C.muted }}>
                            {ex.equipment}
                          </T>
                        </View>
                        <T
                          kind="small"
                          style={{ color: C.ink, fontFamily: font.semibold }}
                        >
                          + Add
                        </T>
                      </Row>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </Panel>
        </MotionSurface>
      )}

      {lastCompleted && !swappingFor && (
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

      {!swappingFor && (
        <Button
          compact
          variant="subtle"
          label={options ? "Hide workout options" : "Workout options"}
          onPress={() => setOptions((v) => !v)}
        />
      )}

      {options && !swappingFor && (
        <Panel style={{ padding: 16, borderRadius: 22, gap: 14 }}>
          <T kind="heading">Workout options</T>
          {!paused &&
            groups.map((key) => {
              const exName = exerciseById[key]?.name ?? key;
              const pendingSets = sets.filter(
                (set) => set.exerciseId === key && !set.complete,
              );
              return (
                <View
                  key={key}
                  style={{
                    gap: 10,
                    backgroundColor: C.surfaceSubtle,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: C.lineSubtle,
                    padding: 12,
                  }}
                >
                  <Row style={{ gap: 10 }}>
                    <ExerciseThumb id={key} size={40} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T style={{ fontFamily: font.medium }}>{exName}</T>
                      <T kind="small" style={{ color: C.muted }}>
                        {
                          sets.filter(
                            (set) => set.exerciseId === key && set.complete,
                          ).length
                        }
                        /{sets.filter((set) => set.exerciseId === key).length}{" "}
                        complete
                      </T>
                    </View>
                    <Button
                      compact
                      variant="subtle"
                      label="Add set"
                      accessibilityLabel={`Add set to ${exName}`}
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
                  </Row>
                  {pendingSets.length > 0 && (
                    <View style={{ gap: 6 }}>
                      <View style={styles.wrap}>
                        <Button
                          compact
                          variant="subtle"
                          label="Swap"
                          accessibilityLabel={`Swap ${exName}`}
                          onPress={() => {
                            setOptions(false);
                            setSwappingFor(key);
                          }}
                        />
                        {pendingSets.map((set, i) =>
                          remove === set.id ? (
                            <Row key={set.id} style={{ width: "100%", gap: 8 }}>
                              <T kind="small" style={{ flex: 1 }}>
                                Remove pending set {i + 1}?
                              </T>
                              <Button
                                compact
                                variant="ghost"
                                label="Keep set"
                                onPress={() => setRemove(null)}
                              />
                              <Button
                                compact
                                variant="danger"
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
                              key={set.id}
                              compact
                              variant="ghost"
                              label={`Remove set ${i + 1}`}
                              accessibilityLabel={`Remove pending set ${i + 1} of ${exName}`}
                              onPress={() => setRemove(set.id)}
                            />
                          ),
                        )}
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          {!paused && (
            <View style={{ gap: 10 }}>
              <Row style={{ flexWrap: "wrap", gap: 8 }}>
                <T kind="small" style={{ color: C.muted, flex: 1 }}>
                  Sets to add
                </T>
                {([1, 3, 4] as const).map((count) => (
                  <Button
                    key={count}
                    compact
                    variant="subtle"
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
              {!!query.trim() && (
                <View
                  style={{
                    backgroundColor: C.surfaceSubtle,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: C.lineSubtle,
                    paddingHorizontal: 12,
                  }}
                >
                  {findExercises(query)
                    .filter((e) => !groups.includes(e.id))
                    .slice(0, 6)
                    .map((e, idx, arr) => (
                      <Pressable
                        key={e.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${e.name}`}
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
                        style={({ pressed }) => ({
                          paddingVertical: 10,
                          borderBottomWidth: idx === arr.length - 1 ? 0 : 1,
                          borderBottomColor: "#222222",
                          opacity: pressed ? 0.78 : 1,
                        })}
                      >
                        <Row style={{ gap: 10 }}>
                          <ExerciseThumb id={e.id} size={40} />
                          <View style={{ flex: 1, gap: 2 }}>
                            <T style={{ fontFamily: font.medium }}>{e.name}</T>
                            <T kind="small" style={{ color: C.muted }}>
                              {e.equipment}
                            </T>
                          </View>
                          <T kind="small" style={{ fontFamily: font.semibold }}>
                            + Add
                          </T>
                        </Row>
                      </Pressable>
                    ))}
                </View>
              )}
            </View>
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
                    variant="subtle"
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
          <View style={styles.divider} />
          <View style={{ gap: 8 }}>
            {done > 0 &&
              runner.phase !== "complete" &&
              (confirmFinish ? (
                <View style={{ gap: 8 }}>
                  <T>Finish with {sets.length - done} sets remaining?</T>
                  <Row style={{ gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Button
                        fullWidth
                        variant="ghost"
                        label="Keep working out"
                        onPress={() => setConfirmFinishFor(null)}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button
                        primary
                        fullWidth
                        label="Confirm finish workout"
                        onPress={finish}
                      />
                    </View>
                  </Row>
                </View>
              ) : (
                <Button
                  fullWidth
                  variant="subtle"
                  label="Finish early"
                  onPress={() => setConfirmFinishFor(current?.id ?? "complete")}
                />
              ))}
            <Button
              fullWidth
              variant="subtle"
              label="Save & close"
              onPress={onClose}
            />
            {discard ? (
              <View style={{ gap: 8 }}>
                <T>Discard this unfinished workout?</T>
                <Row style={{ gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      fullWidth
                      variant="ghost"
                      label="Keep workout"
                      onPress={() => setDiscard(false)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      fullWidth
                      variant="danger"
                      label="Confirm discard"
                      onPress={() => {
                        dispatch({ type: "removeSession", id: session.id });
                        onFinished();
                      }}
                    />
                  </View>
                </Row>
              </View>
            ) : (
              <Button
                fullWidth
                variant="danger"
                label="Discard session"
                onPress={() => setDiscard(true)}
              />
            )}
          </View>
        </Panel>
      )}
    </View>
  );
}
