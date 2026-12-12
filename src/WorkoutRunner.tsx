import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Vibration,
  View,
  type Text,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { ChevronLeft } from "./icons";
import { useReducedMotion } from "./motion";
import { SparkleBurst } from "./SparkleBurst";
import { useStore } from "./store";
import {
  effectiveSetTracking,
  formatWeight,
  kgToLb,
  lbToKg,
  type LoggedSet,
  type RestAlertMode,
  type Session,
  type SetLoadMode,
  type SetTrackingMode,
  type WeightUnit,
  uid,
} from "./model";
import {
  canonicalExerciseId,
  createLoggedSet,
  exerciseById,
  findExercises,
  isBodyweightExercise,
  motionIds,
  trackingKind,
} from "./library";
import {
  initialSetAmount,
  normalizeDecimalInput,
  parseSetEntry,
  type SetPatch,
} from "./editor-core";
import { previousExercise, previousSetPatches } from "./progress-core";
import { orderedSets, runnerFor, type WorkoutEvent } from "./workout-flow";
import { recommendSwapExercises, type SwapOption } from "./workout-swap";
import { ExerciseThumb } from "./ExerciseThumb";
import { MotionSurface } from "./MotionSurface";
import { useWorkoutClock } from "./useWorkoutClock";
import { WorkoutRestCue } from "./WorkoutRestCue";
import { MotionSketch } from "./MotionSketch";
import { sessionPrCount } from "./training-insights";
import { WorkoutProToolbar, WorkoutShareCard } from "./FitnessUpgradeCards";
import { hapticSelection, hapticSuccess, hapticTap } from "./haptics";
import {
  Button,
  C,
  ErrorText,
  Field,
  Panel,
  Row,
  styles,
  T,
  useSheetFooter,
  useSheetRedFlash,
} from "./ui";
import { font } from "./typography";

function FloatingPill({
  label,
  accessibilityLabel,
  onPress,
  primary = false,
  selected = false,
  disabled = false,
  grow = false,
  compact = false,
  circle = false,
  testID,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  primary?: boolean;
  selected?: boolean;
  disabled?: boolean;
  grow?: boolean;
  compact?: boolean;
  circle?: boolean;
  testID?: string;
}) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => () => scale.stopAnimation(), [scale]);
  function press(toValue: number) {
    if (Platform.OS === "web" || reduced || disabled) return;
    scale.stopAnimation();
    if (toValue < 1) {
      Animated.timing(scale, {
        toValue,
        duration: 85,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    } else {
      Animated.spring(scale, {
        toValue: 1,
        tension: 250,
        friction: 14,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    }
  }
  return (
    <Animated.View
      style={{
        flex: grow ? 1 : undefined,
        transform: reduced ? undefined : [{ scale }],
      }}
    >
      <Pressable
        {...(Platform.OS === "web"
          ? { dataSet: { motionControl: "button" } }
          : {})}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => press(0.94)}
        onPressOut={() => press(1)}
        style={({ pressed }) => ({
          minHeight: primary ? 50 : circle ? 46 : compact ? 36 : 42,
          minWidth: circle ? 46 : undefined,
          paddingHorizontal: circle ? 10 : primary ? 20 : compact ? 13 : 16,
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: primary
            ? C.ink
            : selected
              ? "#30303a"
              : "rgba(24, 24, 29, 0.92)",
          borderWidth: 1,
          borderColor: primary
            ? "rgba(255,255,255,0.9)"
            : selected
              ? "rgba(255,255,255,0.34)"
              : "rgba(255,255,255,0.14)",
          opacity: disabled ? 0.42 : pressed ? 0.78 : 1,
          ...(Platform.OS === "web"
            ? ({
                backdropFilter: "blur(14px)",
                boxShadow: primary
                  ? "0 12px 28px rgba(0, 0, 0, 0.6)"
                  : "0 8px 18px rgba(0, 0, 0, 0.42)",
              } as any)
            : {
                shadowColor: "#000000",
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.4,
                shadowRadius: 12,
                elevation: 6,
              }),
        })}
      >
        <T
          kind="small"
          numberOfLines={1}
          style={{
            color: primary ? C.bg : C.ink,
            fontFamily: primary ? font.semibold : font.medium,
            fontSize: primary ? 15 : compact ? 12.5 : 13.5,
          }}
        >
          {label}
        </T>
      </Pressable>
    </Animated.View>
  );
}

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
  onSwapNext,
  onReadyChange,
  silent = false,
  restAlerts = "sound",
  hapticsEnabled = true,
  restTotalMs,
}: {
  session: Session;
  runner: ReturnType<typeof runnerFor>;
  current: LoggedSet | undefined;
  exerciseName: string;
  setIndex: number;
  setCount: number;
  onSwapNext: () => void;
  onReadyChange: (ready: boolean) => void;
  silent?: boolean;
  restAlerts?: RestAlertMode;
  hapticsEnabled?: boolean;
  restTotalMs?: number;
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
  useSheetRedFlash(ready && !silent);
  useEffect(() => {
    onReadyChange(ready);
    return () => onReadyChange(false);
  }, [ready, onReadyChange]);
  const totalMs = Math.max(
    1000,
    restTotalMs ?? runner.restSeconds * 1000,
    remaining,
  );
  const progress = Math.min(1, Math.max(0, (totalMs - remaining) / totalMs));
  const ringSize = 224;
  const ringRadius = 98;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const currentTracking = current
    ? effectiveSetTracking(current, trackingKind(current.exerciseId))
    : "reps";
  const nextTargetHint = current
    ? currentTracking === "duration"
      ? `${current.durationSeconds ?? 45}s`
      : currentTracking === "distance"
        ? `${current.distanceMetres ?? 20}m`
        : `${current.reps} reps`
    : "";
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
        silent={silent}
        restAlerts={restAlerts}
        hapticsEnabled={hapticsEnabled}
      >
        <Row style={{ alignItems: "center" }}>
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: ready
                ? "rgba(255, 255, 255, 0.96)"
                : "rgba(255, 255, 255, 0.08)",
            }}
          >
            <T
              kind="small"
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={{
                color: ready ? "#b91c1c" : C.ink,
                fontFamily: font.semibold,
                letterSpacing: 0.5,
                fontSize: 11.5,
              }}
            >
              {ready ? "TIME’S UP · NEXT SET" : "RESTING"}
            </T>
          </View>
          {Platform.OS === "web" &&
            !ready &&
            (notifPermission === "default" || notifPermission === "granted") && (
              <FloatingPill
                compact
                selected={notifPermission === "granted"}
                label={
                  notifPermission === "granted"
                    ? "Alerts: On"
                    : "Rest alerts"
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
            height: ringSize,
            position: "relative",
          }}
        >
          <Svg
            width={ringSize}
            height={ringSize}
            viewBox={`0 0 ${ringSize} ${ringSize}`}
            style={{
              position: "absolute",
              ...(Platform.OS === "web" && !ready
                ? ({
                    filter: "drop-shadow(0 0 14px rgba(239, 93, 108, 0.28))",
                  } as any)
                : {}),
            }}
          >
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={ringRadius}
              stroke={
                ready ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.09)"
              }
              strokeWidth={7}
              fill="none"
            />
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={ringRadius}
              stroke={ready ? "#ffffff" : C.accent}
              strokeWidth={7}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${ringCircumference}`}
              strokeDashoffset={ringCircumference * progress}
              rotation={-90}
              origin={`${ringSize / 2}, ${ringSize / 2}`}
            />
          </Svg>
          <View style={{ alignItems: "center", gap: 4 }}>
            <T
              kind="number"
              testID="workout-countdown"
              style={{
                fontSize: 58,
                lineHeight: 64,
                textAlign: "center",
                letterSpacing: -1,
              }}
            >
              {clock(remaining)}
            </T>
            <T kind="small" style={{ color: ready ? "#ffffff" : C.muted, fontSize: 12.5 }}>
              {ready
                ? "Ready when you are"
                : `of ${clock(totalMs)} rest`}
            </T>
          </View>
        </View>
        {current && (
          <View
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.05)",
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 9,
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.1)",
            }}
          >
            <Row style={{ gap: 11, alignItems: "center" }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  overflow: "hidden",
                }}
              >
                <ExerciseThumb id={current.exerciseId} size={40} />
              </View>
              <View style={{ flex: 1, gap: 1, minWidth: 0 }}>
                <T kind="small" style={{ color: C.muted, fontSize: 11.5 }}>
                  Up next · Set {setIndex}/{setCount}
                </T>
                <T
                  numberOfLines={1}
                  style={{
                    fontFamily: font.semibold,
                    fontSize: 14.5,
                    lineHeight: 20,
                  }}
                >
                  {exerciseName}
                  {nextTargetHint ? ` · ${nextTargetHint}` : ""}
                </T>
              </View>
              <FloatingPill
                compact
                label="⇄ Swap"
                accessibilityLabel="Swap next exercise"
                onPress={onSwapNext}
              />
            </Row>
          </View>
        )}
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
        minHeight: 38,
        borderRadius: 999,
        backgroundColor: "rgba(32, 32, 38, 0.92)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.12)",
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <T
        kind="small"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        style={{ color: C.ink, fontFamily: font.semibold }}
      >
        {label}
      </T>
    </Pressable>
  );
}

function fireWorkTimerCue(hapticsEnabled = true, restAlerts: RestAlertMode = "sound") {
  if (restAlerts === "silent") return;
  try {
    if (Platform.OS !== "web") {
      if (hapticsEnabled) {
        void hapticSuccess(true);
        Vibration.vibrate([0, 140, 80, 220]);
      }
      return;
    }
    if (hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([120, 80, 180]);
    }
    if (restAlerts !== "sound") return;
    const AudioCtx =
      typeof window !== "undefined"
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        : undefined;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
      osc.onended = () => {
        void ctx.close();
      };
    }
  } catch {
    /* Audio/haptics may be blocked before user gesture. */
  }
}

function ActiveSet({
  set,
  paused,
  weightUnit,
  hapticsEnabled,
  restAlerts,
  onEntry,
  onComplete,
  onInvalid,
  completeRef,
}: {
  set: LoggedSet;
  paused: boolean;
  weightUnit: WeightUnit;
  hapticsEnabled: boolean;
  restAlerts: RestAlertMode;
  onEntry: (patch: SetPatch) => void;
  onComplete: (patch: SetPatch) => void;
  onInvalid: (message: string | null) => void;
  completeRef: React.MutableRefObject<(() => void) | null>;
}) {
  const defaultTracking = trackingKind(set.exerciseId);
  const allowModeSwitch = defaultTracking !== "distance";
  const [tracking, setTracking] = useState<SetTrackingMode>(() =>
    effectiveSetTracking(set, defaultTracking),
  );
  const isBwExercise = isBodyweightExercise(set.exerciseId);
  const isLb = weightUnit === "lb";
  const [loadMode, setLoadMode] = useState<SetLoadMode>(() =>
    isBwExercise
      ? (set.loadMode ?? (set.weightKg > 0 ? "weighted" : "bodyweight"))
      : "weighted",
  );
  const [weight, setWeight] = useState(
      String(isLb ? kgToLb(set.weightKg) : set.weightKg),
    ),
    [amount, setAmount] = useState(() =>
      initialSetAmount(set, effectiveSetTracking(set, defaultTracking)),
    ),
    [error, setError] = useState("");

  const parsedTargetSeconds = (() => {
    const n = Number(amount);
    if (Number.isFinite(n) && n > 0) return Math.min(3600, Math.round(n));
    return set.durationSeconds ?? 45;
  })();
  const [timerEndsAt, setTimerEndsAt] = useState<number | null>(null);
  const [timerRemainingMs, setTimerRemainingMs] = useState<number>(
    () => (set.durationSeconds ?? 45) * 1000,
  );
  const [timerStarted, setTimerStarted] = useState(false);

  const timerActive =
    tracking === "duration" && timerEndsAt !== null && !paused;
  const { now: workNow } = useWorkoutClock(timerActive, timerEndsAt);
  const liveRemainingMs = timerActive
    ? Math.max(0, timerEndsAt - workNow)
    : timerRemainingMs;
  const workTimerDone =
    tracking === "duration" && timerStarted && liveRemainingMs === 0;
  const workTimerRunning = timerActive && liveRemainingMs > 0;
  const workTotalMs = Math.max(1000, parsedTargetSeconds * 1000);
  const workProgress = Math.min(
    1,
    Math.max(0, (workTotalMs - liveRemainingMs) / workTotalMs),
  );

  useSheetRedFlash(workTimerDone && !paused);

  const cuedWorkTimer = useRef(false);
  const lastCountdownSecRef = useRef<number | null>(null);
  useEffect(() => {
    if (!timerActive || liveRemainingMs <= 0) {
      lastCountdownSecRef.current = null;
      return;
    }
    const sec = Math.ceil(liveRemainingMs / 1000);
    if (sec <= 3 && sec >= 1 && lastCountdownSecRef.current !== sec) {
      lastCountdownSecRef.current = sec;
      if (Platform.OS !== "web" && hapticsEnabled) {
        void hapticSelection(true);
      }
    } else if (sec > 3) {
      lastCountdownSecRef.current = null;
    }
  }, [timerActive, liveRemainingMs, hapticsEnabled]);
  useEffect(() => {
    if (workTimerDone && !cuedWorkTimer.current) {
      cuedWorkTimer.current = true;
      fireWorkTimerCue(hapticsEnabled, restAlerts);
    } else if (!workTimerDone) {
      cuedWorkTimer.current = false;
    }
  }, [workTimerDone, hapticsEnabled, restAlerts]);

  const prevWeightUnitRef = useRef(weightUnit);
  useEffect(() => {
    if (prevWeightUnitRef.current === weightUnit) return;
    prevWeightUnitRef.current = weightUnit;
    setWeight((prev) => {
      const normalized = normalizeDecimalInput(prev).trim();
      if (!normalized) return prev;
      const n = Number(normalized);
      if (!Number.isFinite(n)) return prev;
      return String(weightUnit === "lb" ? kgToLb(n) : lbToKg(n));
    });
  }, [weightUnit]);

  const wasPausedRef = useRef(paused);
  useEffect(() => {
    if (paused && !wasPausedRef.current && timerEndsAt !== null) {
      setTimerRemainingMs(Math.max(0, timerEndsAt - Date.now()));
      setTimerEndsAt(null);
    }
    wasPausedRef.current = paused;
  }, [paused, timerEndsAt]);

  const usingBodyweight = isBwExercise && loadMode === "bodyweight";
  function toKgText(displayWeight: string) {
    if (usingBodyweight) return "0";
    const normalized = normalizeDecimalInput(displayWeight);
    if (!isLb) return normalized;
    const trimmed = normalized.trim();
    if (!trimmed) return "";
    const n = Number(trimmed);
    return Number.isFinite(n) ? String(lbToKg(n)) : normalized;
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

  function edit(
    nextWeight: string,
    nextAmount: string,
    nextMode: SetLoadMode = loadMode,
    nextTracking: SetTrackingMode = tracking,
  ) {
    setWeight(nextWeight);
    setAmount(nextAmount);
    if (nextTracking === "duration" && timerEndsAt === null) {
      const secs = Number(nextAmount);
      if (Number.isFinite(secs) && secs > 0) {
        setTimerRemainingMs(Math.min(3600, Math.round(secs)) * 1000);
        setTimerStarted(false);
      }
    }
    const effectiveWeight =
      isBwExercise && nextMode === "bodyweight" ? "0" : nextWeight;
    try {
      const kgText =
        isBwExercise && nextMode === "bodyweight"
          ? "0"
          : isLb
            ? (() => {
                const t = effectiveWeight.trim();
                const n = Number(t);
                return t && Number.isFinite(n) ? String(lbToKg(n)) : t;
              })()
            : effectiveWeight;
      onEntry({
        ...parseSetEntry(kgText, nextAmount, nextTracking),
        ...(isBwExercise ? { loadMode: nextMode } : {}),
        ...(allowModeSwitch ? { trackingMode: nextTracking } : {}),
      });
      setError("");
    } catch {
      /* Keep the editable draft; completion/exit validates it. */
    }
  }
  function switchLoadMode(nextMode: SetLoadMode) {
    if (nextMode === loadMode) return;
    setLoadMode(nextMode);
    const nextW =
      nextMode === "bodyweight"
        ? "0"
        : Number(weight) > 0
          ? weight
          : isLb
            ? "10"
            : "5";
    edit(nextW, amount, nextMode, tracking);
  }
  function switchTrackingMode(nextTracking: "reps" | "duration") {
    if (nextTracking === tracking) return;
    setTracking(nextTracking);
    setTimerEndsAt(null);
    setTimerStarted(false);
    const nextAmount =
      nextTracking === "duration"
        ? String(
            set.durationSeconds && set.durationSeconds > 0
              ? set.durationSeconds
              : 45,
          )
        : String(set.reps > 0 ? set.reps : 10);
    if (nextTracking === "duration") {
      setTimerRemainingMs(Number(nextAmount) * 1000);
    }
    edit(weight, nextAmount, loadMode, nextTracking);
  }
  function toggleWorkTimer() {
    if (workTimerRunning) {
      setTimerRemainingMs(liveRemainingMs);
      setTimerEndsAt(null);
      return;
    }
    const startMs =
      liveRemainingMs > 0 ? liveRemainingMs : parsedTargetSeconds * 1000;
    setTimerRemainingMs(startMs);
    setTimerEndsAt(Date.now() + startMs);
    setTimerStarted(true);
  }
  function resetWorkTimer(seconds = parsedTargetSeconds) {
    setTimerEndsAt(null);
    setTimerRemainingMs(Math.max(1, seconds) * 1000);
    setTimerStarted(false);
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
  useEffect(() => {
    completeRef.current = () => {
      try {
        setTimerEndsAt(null);
        onComplete({
          ...parseSetEntry(toKgText(weight), amount, tracking),
          ...(isBwExercise ? { loadMode } : {}),
          ...(allowModeSwitch ? { trackingMode: tracking } : {}),
        });
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
    };
    return () => {
      completeRef.current = null;
    };
  });

  const bigStep = isLb ? 5 : 2.5;
  const smallStep = isLb ? 1 : 0.5;
  const label =
    tracking === "reps"
      ? "Reps"
      : tracking === "duration"
        ? "Seconds"
        : "Metres";
  const increment = tracking === "reps" ? 1 : tracking === "duration" ? 5 : 10;
  const bigRepStep = tracking === "reps" ? 2 : increment * 2;
  const weightFieldLabel = isBwExercise
    ? isLb
      ? "Added weight (+lb)"
      : "Added weight (+kg)"
    : isLb
      ? "Weight (lb)"
      : "Weight (kg)";

  const workRingSize = 208;
  const workRingRadius = 90;
  const workRingCircumference = 2 * Math.PI * workRingRadius;
  const displayWeightNum = (() => {
    const n = Number(weight);
    return Number.isFinite(n) ? n : 0;
  })();

  return (
    <View style={{ gap: 14, display: paused ? "none" : "flex" }}>
      {tracking === "duration" ? (
        <View style={{ gap: 14, alignItems: "center" }}>
          <Row style={{ width: "100%", alignItems: "center", gap: 8 }}>
            <View
              style={{
                paddingHorizontal: 11,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: workTimerDone
                  ? "#ffffff"
                  : "rgba(255,255,255,0.08)",
              }}
            >
              <T
                kind="small"
                style={{
                  color: workTimerDone ? "#b91c1c" : C.ink,
                  fontFamily: font.semibold,
                  fontSize: 11,
                  letterSpacing: 0.45,
                }}
              >
                {workTimerDone
                  ? "TIME’S UP · COMPLETE SET"
                  : workTimerRunning
                    ? "TIMING SET"
                    : "BY TIME · READY"}
              </T>
            </View>
            {allowModeSwitch && (
              <View
                accessibilityRole="tablist"
                style={{
                  flexDirection: "row",
                  backgroundColor: "#0c0c10",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.1)",
                  borderRadius: 999,
                  padding: 3,
                  gap: 2,
                }}
              >
                {(
                  [
                    { id: "reps", text: "Reps" },
                    { id: "duration", text: "Time" },
                  ] as const
                ).map(({ id, text }) => {
                  const active = tracking === id;
                  return (
                    <Pressable
                      key={id}
                      testID={`tracking-mode-${id}`}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      onPress={() => switchTrackingMode(id)}
                      style={({ pressed }) => ({
                        minHeight: 30,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: active ? "#2b2b36" : "transparent",
                        opacity: pressed ? 0.78 : 1,
                      })}
                    >
                      <T
                        kind="small"
                        style={{
                          color: active ? C.ink : C.muted,
                          fontFamily: active ? font.semibold : font.medium,
                          fontSize: 12,
                        }}
                      >
                        {text}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </Row>

          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              height: workRingSize,
              width: workRingSize,
              position: "relative",
            }}
          >
            <Svg
              width={workRingSize}
              height={workRingSize}
              viewBox={`0 0 ${workRingSize} ${workRingSize}`}
              style={{
                position: "absolute",
                ...(Platform.OS === "web" && !workTimerDone
                  ? ({
                      filter: "drop-shadow(0 0 14px rgba(239, 93, 108, 0.25))",
                    } as any)
                  : {}),
              }}
            >
              <Circle
                cx={workRingSize / 2}
                cy={workRingSize / 2}
                r={workRingRadius}
                stroke={
                  workTimerDone
                    ? "rgba(255,255,255,0.34)"
                    : "rgba(255,255,255,0.09)"
                }
                strokeWidth={7}
                fill="none"
              />
              <Circle
                cx={workRingSize / 2}
                cy={workRingSize / 2}
                r={workRingRadius}
                stroke={workTimerDone ? "#ffffff" : C.accent}
                strokeWidth={7}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${workRingCircumference}`}
                strokeDashoffset={workRingCircumference * workProgress}
                rotation={-90}
                origin={`${workRingSize / 2}, ${workRingSize / 2}`}
              />
            </Svg>
            <View style={{ alignItems: "center", gap: 6 }}>
              <T
                kind="number"
                testID="work-timer-countdown"
                style={{
                  fontSize: 54,
                  lineHeight: 60,
                  textAlign: "center",
                  color: C.ink,
                  letterSpacing: -1,
                }}
              >
                {clock(liveRemainingMs)}
              </T>
              <T
                kind="small"
                style={{
                  color: workTimerDone ? "#ffffff" : C.muted,
                  fontSize: 12,
                }}
              >
                {workTimerDone
                  ? "Tap Complete set below"
                  : `of ${clock(parsedTargetSeconds * 1000)} work`}
              </T>
              <View style={{ flexDirection: "row", gap: 4, marginTop: 2 }}>
                {[30, 45, 60].map((secs) => {
                  const selected = parsedTargetSeconds === secs;
                  return (
                    <Pressable
                      key={secs}
                      testID={`work-timer-preset-${secs}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        resetWorkTimer(secs);
                        edit(weight, String(secs), loadMode, "duration");
                      }}
                      style={({ pressed }) => ({
                        paddingHorizontal: 9,
                        minHeight: 26,
                        borderRadius: 999,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: selected
                          ? "#2b2b36"
                          : "rgba(24,24,30,0.8)",
                        borderWidth: 1,
                        borderColor: selected
                          ? "rgba(255,255,255,0.34)"
                          : "rgba(255,255,255,0.1)",
                        opacity: pressed ? 0.72 : 1,
                      })}
                    >
                      <T
                        kind="small"
                        style={{
                          color: selected ? C.ink : C.muted,
                          fontFamily: font.semibold,
                          fontSize: 11.5,
                        }}
                      >
                        {secs}s
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <Row style={{ width: "100%", gap: 7 }}>
            <FloatingPill
              grow
              primary={!workTimerDone}
              testID="work-timer-toggle"
              label={
                workTimerRunning
                  ? "⏸ Pause"
                  : workTimerDone
                    ? "↺ Restart"
                    : timerStarted
                      ? "▶ Resume"
                      : "▶ Start timer"
              }
              onPress={toggleWorkTimer}
            />
            <FloatingPill
              compact
              label="−5s"
              accessibilityLabel="Decrease work timer by 5 seconds"
              onPress={() => {
                const nextSec = Math.max(5, parsedTargetSeconds - 5);
                resetWorkTimer(nextSec);
                edit(weight, String(nextSec), loadMode, "duration");
              }}
            />
            <FloatingPill
              compact
              label="+5s"
              accessibilityLabel="Increase work timer by 5 seconds"
              onPress={() => {
                const nextSec = Math.min(3600, parsedTargetSeconds + 5);
                resetWorkTimer(nextSec);
                edit(weight, String(nextSec), loadMode, "duration");
              }}
            />
            <FloatingPill
              compact
              testID="work-timer-reset"
              label="↺"
              accessibilityLabel="Reset timer"
              onPress={() => resetWorkTimer()}
            />
          </Row>

          <Row
            style={{
              width: "100%",
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.04)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.09)",
              gap: 8,
            }}
          >
            {isBwExercise ? (
              <>
                <View
                  accessibilityRole="tablist"
                  style={{
                    flexDirection: "row",
                    backgroundColor: "rgba(12,12,16,0.9)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.1)",
                    borderRadius: 999,
                    padding: 3,
                    gap: 2,
                  }}
                >
                  {(
                    [
                      { id: "bodyweight", text: "Bodyweight" },
                      { id: "weighted", text: "+Weight" },
                    ] as const
                  ).map(({ id, text }) => {
                    const active = loadMode === id;
                    return (
                      <Pressable
                        key={id}
                        testID={`load-mode-${id}`}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        onPress={() => switchLoadMode(id)}
                        style={({ pressed }) => ({
                          minHeight: 30,
                          paddingHorizontal: 11,
                          borderRadius: 999,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: active ? "#272731" : "transparent",
                          opacity: pressed ? 0.78 : 1,
                        })}
                      >
                        <T
                          kind="small"
                          style={{
                            color: active
                              ? id === "bodyweight"
                                ? C.success
                                : C.ink
                              : C.muted,
                            fontFamily: active ? font.semibold : font.medium,
                            fontSize: 12,
                          }}
                        >
                          {text}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
                {usingBodyweight ? (
                  <T kind="small" style={{ color: C.muted, fontSize: 12, paddingRight: 6 }}>
                    No added load
                  </T>
                ) : (
                  <Row style={{ gap: 8, alignItems: "center" }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease added weight by ${bigStep} ${weightUnit}`}
                      onPress={() =>
                        edit(step(weight, -bigStep, 0), amount, "weighted", "duration")
                      }
                      style={({ pressed }) => ({
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: "rgba(30,30,38,0.95)",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.14)",
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <T style={{ fontFamily: font.semibold, fontSize: 15 }}>−</T>
                    </Pressable>
                    <T kind="small" style={{ fontFamily: font.semibold, fontSize: 13 }}>
                      +{displayWeightNum} {weightUnit}
                    </T>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Increase added weight by ${bigStep} ${weightUnit}`}
                      onPress={() =>
                        edit(step(weight, bigStep, 0), amount, "weighted", "duration")
                      }
                      style={({ pressed }) => ({
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: "rgba(30,30,38,0.95)",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.14)",
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <T style={{ fontFamily: font.semibold, fontSize: 15 }}>+</T>
                    </Pressable>
                  </Row>
                )}
              </>
            ) : (
              <>
                <T kind="small" style={{ color: C.muted, fontSize: 12, paddingLeft: 6 }}>
                  Weight
                </T>
                <Row style={{ gap: 8, alignItems: "center" }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Decrease weight by ${bigStep} ${weightUnit}`}
                    onPress={() =>
                      edit(step(weight, -bigStep, 0), amount, loadMode, "duration")
                    }
                    style={({ pressed }) => ({
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: "rgba(30,30,38,0.95)",
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.14)",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <T style={{ fontFamily: font.semibold, fontSize: 15 }}>−</T>
                  </Pressable>
                  <T kind="small" style={{ fontFamily: font.semibold, fontSize: 13 }}>
                    {displayWeightNum} {weightUnit}
                  </T>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Increase weight by ${bigStep} ${weightUnit}`}
                    onPress={() =>
                      edit(step(weight, bigStep, 0), amount, loadMode, "duration")
                    }
                    style={({ pressed }) => ({
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: "rgba(30,30,38,0.95)",
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.14)",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <T style={{ fontFamily: font.semibold, fontSize: 15 }}>+</T>
                  </Pressable>
                </Row>
              </>
            )}
          </Row>
        </View>
      ) : (
        <>
          {allowModeSwitch && (
            <View
              accessibilityRole="tablist"
              style={{
                flexDirection: "row",
                backgroundColor: "#0c0c0f",
                borderWidth: 1,
                borderColor: "#2b2b33",
                borderRadius: 999,
                padding: 3,
                gap: 4,
              }}
            >
              {(
                [
                  { id: "reps", text: "By reps" },
                  { id: "duration", text: "By time" },
                ] as const
              ).map(({ id, text }) => {
                const active = tracking === id;
                return (
                  <Pressable
                    key={id}
                    testID={`tracking-mode-${id}`}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => switchTrackingMode(id)}
                    style={({ pressed }) => ({
                      flex: 1,
                      minHeight: 36,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active ? C.ink : "transparent",
                      opacity: pressed ? 0.78 : 1,
                    })}
                  >
                    <T
                      kind="small"
                      style={{
                        color: active ? C.bg : C.muted,
                        fontFamily: active ? font.semibold : font.medium,
                        fontSize: 12.5,
                      }}
                    >
                      {text}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          )}
          {isBwExercise && (
            <View
              accessibilityRole="tablist"
              style={{
                flexDirection: "row",
                backgroundColor: "#0c0c0f",
                borderWidth: 1,
                borderColor: "#2b2b33",
                borderRadius: 999,
                padding: 3,
                gap: 4,
              }}
            >
              {(
                [
                  { id: "bodyweight", text: "Bodyweight" },
                  {
                    id: "weighted",
                    text: isLb ? "Weighted (+lb)" : "Weighted (+kg)",
                  },
                ] as const
              ).map(({ id, text }) => {
                const active = loadMode === id;
                return (
                  <Pressable
                    key={id}
                    testID={`load-mode-${id}`}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => switchLoadMode(id)}
                    style={({ pressed }) => ({
                      flex: 1,
                      minHeight: 36,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active ? "#272731" : "transparent",
                      opacity: pressed ? 0.78 : 1,
                    })}
                  >
                    <T
                      kind="small"
                      style={{
                        color: active ? C.ink : C.muted,
                        fontFamily: active ? font.semibold : font.medium,
                        fontSize: 12.5,
                      }}
                    >
                      {text}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          )}

          {usingBodyweight ? (
            <View style={{ gap: 10 }}>
              <Row
                style={{
                  backgroundColor: "rgba(141, 207, 165, 0.09)",
                  borderWidth: 1,
                  borderColor: "rgba(141, 207, 165, 0.25)",
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                }}
              >
                <T
                  kind="small"
                  style={{ color: C.success, fontFamily: font.semibold }}
                >
                  ✓ Using bodyweight
                </T>
                <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
                  No extra load
                </T>
              </Row>
              <Field
                label={label}
                value={amount}
                editable={!paused}
                keyboardType={
                  tracking === "distance" ? "decimal-pad" : "number-pad"
                }
                onChangeText={(v) => edit("0", v)}
              />
              <View style={{ flexDirection: "row", gap: 6 }}>
                <StepChip
                  label={`−${bigRepStep}`}
                  accessibilityLabel={`Decrease ${label.toLowerCase()} by ${bigRepStep}`}
                  onPress={() => edit("0", step(amount, -bigRepStep, 1))}
                />
                <StepChip
                  label={`−${increment}`}
                  accessibilityLabel={`Decrease ${label.toLowerCase()}`}
                  onPress={() => edit("0", step(amount, -increment, 1))}
                />
                <StepChip
                  label={`+${increment}`}
                  accessibilityLabel={`Increase ${label.toLowerCase()}`}
                  onPress={() => edit("0", step(amount, increment, 1))}
                />
                <StepChip
                  label={`+${bigRepStep}`}
                  accessibilityLabel={`Increase ${label.toLowerCase()} by ${bigRepStep}`}
                  onPress={() => edit("0", step(amount, bigRepStep, 1))}
                />
              </View>
            </View>
          ) : (
            <Row style={{ alignItems: "flex-start", gap: 10 }}>
              <View style={{ flex: 1.25, gap: 8 }}>
                <Field
                  label={weightFieldLabel}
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
          )}
        </>
      )}
      <ErrorText message={error} />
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
  const tracking = effectiveSetTracking(set, trackingKind(set.exerciseId));
  const isLb = weightUnit === "lb";
  const [weight, setWeight] = useState(
    String(isLb ? kgToLb(set.weightKg) : set.weightKg),
  );
  const [amount, setAmount] = useState(initialSetAmount(set, tracking));
  const [error, setError] = useState("");
  const isBwExercise = isBodyweightExercise(set.exerciseId);
  function toKgText(displayWeight: string) {
    const normalized = normalizeDecimalInput(displayWeight);
    if (!isLb) return normalized;
    const trimmed = normalized.trim();
    if (!trimmed) return "";
    const n = Number(trimmed);
    return Number.isFinite(n) ? String(lbToKg(n)) : normalized;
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
              const parsed = parseSetEntry(toKgText(weight), amount, tracking);
              onSave({
                ...parsed,
                ...(isBwExercise
                  ? {
                      loadMode:
                        (parsed.weightKg ?? 0) > 0 ? "weighted" : "bodyweight",
                    }
                  : {}),
              });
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
  editing,
  weightUnit,
  event,
  onClose,
  onInvalid,
  clearError,
}: {
  set: LoggedSet;
  paused: boolean;
  editing: boolean;
  weightUnit: WeightUnit;
  event: (event: WorkoutEvent) => void;
  onClose: () => void;
  onInvalid: (message: string | null) => void;
  clearError: () => void;
}) {
  if (!editing || paused) return null;
  return (
    <LastSetEditor
      key={`${set.id}:${weightUnit}`}
      set={set}
      paused={paused}
      weightUnit={weightUnit}
      onInvalid={onInvalid}
      onCancel={() => {
        onClose();
        clearError();
      }}
      onSave={(entry) => {
        event({ kind: "editLast", now: Date.now(), setId: set.id, entry });
        onClose();
      }}
    />
  );
}

export function WorkoutRunner({
  session,
  onClose,
  onFinished,
  onInvalid,
  guardMessage,
  onRegisterBackStep,
}: {
  session: Session;
  onClose: () => void;
  onFinished: () => void;
  onInvalid: (message: string | null) => void;
  guardMessage: () => string | null;
  onRegisterBackStep?: (key: symbol, handler: () => boolean) => () => void;
}) {
  const { state, dispatch } = useStore();
  const weightUnit: WeightUnit = state.preferences?.weightUnit ?? "kg";
  const hapticsEnabled = state.preferences?.hapticsEnabled !== false;
  const restAlerts: RestAlertMode = state.preferences?.restAlerts ?? "sound";
  const [options, setOptions] = useState(false),
    [swappingFor, setSwappingFor] = useState<string | null>(null),
    [swapNotice, setSwapNotice] = useState(""),
    [techniqueFor, setTechniqueFor] = useState<string | null>(null),
    [previousFor, setPreviousFor] = useState<string | null>(null),
    [editingLastSetId, setEditingLastSetId] = useState<string | null>(null),
    [restReady, setRestReady] = useState(false);
  const [skippedRestKey, setSkippedRestKey] = useState<string | null>(null);
  const [restExtra, setRestExtra] = useState<{
    key: string;
    seconds: number;
  } | null>(null);
  const completeRef = useRef<(() => void) | null>(null);
  const [version, setVersion] = useState(0),
    [burstTick, setBurstTick] = useState(0),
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
          (s.complete &&
          s.setType !== "warmup" &&
          effectiveSetTracking(s, trackingKind(s.exerciseId)) === "reps"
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
  const backStepStateRef = useRef({
    swappingFor,
    editingLastSetId,
    options,
    confirmFinishFor,
    discard,
    remove,
  });
  useEffect(() => {
    backStepStateRef.current = {
      swappingFor,
      editingLastSetId,
      options,
      confirmFinishFor,
      discard,
      remove,
    };
  }, [
    swappingFor,
    editingLastSetId,
    options,
    confirmFinishFor,
    discard,
    remove,
  ]);
  useEffect(() => {
    if (!onRegisterBackStep) return;
    return onRegisterBackStep(Symbol(), () => {
      const s = backStepStateRef.current;
      if (s.discard) {
        setDiscard(false);
        return true;
      }
      if (s.confirmFinishFor !== null) {
        setConfirmFinishFor(null);
        return true;
      }
      if (s.remove !== null) {
        setRemove(null);
        return true;
      }
      if (s.swappingFor !== null) {
        setSwappingFor(null);
        return true;
      }
      if (s.editingLastSetId !== null) {
        setEditingLastSetId(null);
        return true;
      }
      if (s.options) {
        setOptions(false);
        return true;
      }
      return false;
    });
  }, [onRegisterBackStep]);
  const event = useCallback(
    (ev: WorkoutEvent) => {
      if (ev.kind === "startNext" || ev.kind === "undoLast") {
        const invalid = guardMessage();
        if (invalid) {
          setError(invalid);
          return;
        }
      }
      dispatch({
        type: "workoutFlow",
        id: session.id,
        event: { ...ev, now: Math.max(ev.now, session.startedAt) },
      });
      setError("");
    },
    [dispatch, session.id, session.startedAt, guardMessage],
  );
  useEffect(() => {
    if (!session.runner)
      dispatch({
        type: "workoutFlow",
        id: session.id,
        event: {
          kind: "init",
          now: Math.max(Date.now(), session.startedAt),
        },
      });
  }, [session.id, session.runner, session.startedAt, dispatch]);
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
      completedAt: Math.max(Date.now(), session.startedAt),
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
  const restTargetKey = `${session.id}:${current?.id ?? "__rest__"}`;
  const extraRestSeconds =
    restExtra?.key === restTargetKey ? restExtra.seconds : 0;
  const restSilent = skippedRestKey === restTargetKey;
  function performSwap(fromExerciseId: string, toExerciseId: string) {
    const prev = previousExercise(state, toExerciseId, session.id);
    const sample = prev?.sets[0];
    const prefill = sample
      ? {
          weightKg: sample.weightKg,
          reps: sample.reps,
          ...(sample.loadMode !== undefined
            ? { loadMode: sample.loadMode }
            : {}),
          ...(sample.trackingMode !== undefined
            ? { trackingMode: sample.trackingMode }
            : {}),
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
        now: Math.max(Date.now(), session.startedAt),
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

  const editingLast = !!lastCompleted && editingLastSetId === lastCompleted.id;
  const canEditLast =
    !!lastCompleted &&
    !paused &&
    (runner.phase === "rest" || runner.phase === "complete");

  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  const floatingDock = useMemo(() => {
    if (swappingFor) return null;
    if (paused) {
      return (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: "center", gap: 8 }}>
            <FloatingPill
              compact
              selected={options}
              label={options ? "Hide options" : "⋯ Options"}
              accessibilityLabel={
                options ? "Hide workout options" : "Workout options"
              }
              onPress={() => setOptions((v) => !v)}
            />
          </Row>
          <Row style={{ gap: 10 }}>
            <FloatingPill
              primary
              grow
              label="Resume workout"
              onPress={() => event({ kind: "resume", now: Date.now() })}
            />
          </Row>
        </View>
      );
    }
    if (runner.phase === "exercise" && current) {
      return (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: "center", flexWrap: "wrap", gap: 7 }}>
            <FloatingPill
              compact
              label="⇄ Swap"
              accessibilityLabel="Swap exercise"
              onPress={() => {
                setSwapNotice("");
                setSwappingFor(current.exerciseId);
              }}
            />
            {exercise && (
              <FloatingPill
                compact
                selected={technique}
                label={technique ? "Hide form" : "▶ Form"}
                accessibilityLabel={
                  technique ? "Hide technique" : "View technique"
                }
                onPress={() =>
                  setTechniqueFor((value) =>
                    value === current.id ? null : current.id,
                  )
                }
              />
            )}
            {previous && (
              <FloatingPill
                compact
                selected={previousOpen}
                label={previousOpen ? "Hide prev" : "↺ Prev"}
                accessibilityLabel={
                  previousOpen ? "Hide previous values" : "Previous values"
                }
                onPress={() =>
                  setPreviousFor((value) =>
                    value === current.id ? null : current.id,
                  )
                }
              />
            )}
            <FloatingPill
              compact
              selected={options}
              label={options ? "✕ Options" : "⋯"}
              accessibilityLabel={
                options ? "Hide workout options" : "Workout options"
              }
              onPress={() => setOptions((v) => !v)}
            />
          </Row>
          <Row style={{ gap: 10 }}>
            <FloatingPill
              primary
              grow
              testID="floating-complete-set"
              label="✓ Complete set"
              accessibilityLabel="Complete set"
              onPress={() => completeRef.current?.()}
            />
          </Row>
        </View>
      );
    }
    if (runner.phase === "rest") {
      return (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: "center", flexWrap: "wrap", gap: 7 }}>
            {restReady ? (
              <FloatingPill
                compact
                label="+30s more rest"
                accessibilityLabel="Add 30 seconds of rest"
                onPress={() => {
                  setSkippedRestKey(null);
                  setRestExtra((prev) => ({
                    key: restTargetKey,
                    seconds: (prev?.key === restTargetKey ? prev.seconds : 0) + 30,
                  }));
                  event({ kind: "extendRest", now: Date.now(), seconds: 30 });
                }}
              />
            ) : (
              <View
                style={{
                  flexDirection: "row",
                  backgroundColor: "rgba(22, 22, 27, 0.92)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.14)",
                  borderRadius: 999,
                  padding: 3,
                  gap: 2,
                }}
              >
                {([60, 90, 120] as const).map((seconds) => {
                  const selected = seconds === runner.restSeconds;
                  return (
                    <Pressable
                      key={seconds}
                      accessibilityRole="button"
                      accessibilityLabel={`${seconds} seconds`}
                      accessibilityState={{ selected }}
                      onPress={() =>
                        event({
                          kind: "restDuration",
                          now: Date.now(),
                          seconds,
                        })
                      }
                      style={({ pressed }) => ({
                        minHeight: 30,
                        paddingHorizontal: 11,
                        borderRadius: 999,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: selected ? "#32323c" : "transparent",
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <T
                        kind="small"
                        style={{
                          color: selected ? C.ink : C.muted,
                          fontFamily: selected ? font.semibold : font.medium,
                          fontSize: 12,
                        }}
                      >
                        {seconds}s
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {canEditLast && lastCompleted && (
              <FloatingPill
                compact
                selected={editingLast}
                label="✎ Edit"
                accessibilityLabel="Edit last set"
                onPress={() => {
                  setError("");
                  setEditingLastSetId((cur) =>
                    cur === lastCompleted.id ? null : lastCompleted.id,
                  );
                }}
              />
            )}
            {!restReady && canEditLast && lastCompleted && (
              <FloatingPill
                compact
                label="↶ Undo"
                accessibilityLabel="Undo last set"
                onPress={() => {
                  setEditingLastSetId(null);
                  setSkippedRestKey(null);
                  setRestExtra(null);
                  event({
                    kind: "undoLast",
                    now: Date.now(),
                    setId: lastCompleted.id,
                  });
                }}
              />
            )}
            <FloatingPill
              compact
              selected={options}
              label={options ? "✕ Options" : "⋯"}
              accessibilityLabel={
                options ? "Hide workout options" : "Workout options"
              }
              onPress={() => setOptions((v) => !v)}
            />
          </Row>
          {restReady ? (
            <Row style={{ gap: 10 }}>
              <FloatingPill
                primary
                grow
                testID="floating-start-next"
                label="▶ Start next"
                accessibilityLabel="Start next"
                onPress={() => {
                  if (!current) return;
                  setSkippedRestKey(null);
                  setRestExtra(null);
                  event({
                    kind: "startNext",
                    now: Date.now(),
                    setId: current.id,
                  });
                }}
              />
            </Row>
          ) : (
            <Row style={{ gap: 10 }}>
              <FloatingPill
                grow
                label="Skip rest"
                onPress={() => {
                  void hapticTap(hapticsEnabled);
                  setSkippedRestKey(restTargetKey);
                  event({ kind: "skipRest", now: Date.now() });
                }}
              />
              <FloatingPill
                circle
                label="+30s"
                accessibilityLabel="Add 30 seconds of rest"
                onPress={() => {
                  void hapticTap(hapticsEnabled);
                  setSkippedRestKey(null);
                  setRestExtra((prev) => ({
                    key: restTargetKey,
                    seconds: (prev?.key === restTargetKey ? prev.seconds : 0) + 30,
                  }));
                  event({ kind: "extendRest", now: Date.now(), seconds: 30 });
                }}
              />
            </Row>
          )}
        </View>
      );
    }
    if (runner.phase === "complete" && done > 0) {
      return (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: "center", flexWrap: "wrap", gap: 7 }}>
            <FloatingPill
              compact
              label="+ Add exercise"
              accessibilityLabel="Add another exercise"
              onPress={() => setOptions(true)}
            />
            {canEditLast && lastCompleted && (
              <>
                <FloatingPill
                  compact
                  selected={editingLast}
                  label="✎ Edit"
                  accessibilityLabel="Edit last set"
                  onPress={() => {
                    setError("");
                    setEditingLastSetId((cur) =>
                      cur === lastCompleted.id ? null : lastCompleted.id,
                    );
                  }}
                />
                <FloatingPill
                  compact
                  label="↶ Undo"
                  accessibilityLabel="Undo last set"
                  onPress={() => {
                    setEditingLastSetId(null);
                    setSkippedRestKey(null);
                    setRestExtra(null);
                    event({
                      kind: "undoLast",
                      now: Date.now(),
                      setId: lastCompleted.id,
                    });
                  }}
                />
              </>
            )}
            <FloatingPill
              compact
              selected={options}
              label={options ? "✕ Options" : "⋯"}
              accessibilityLabel={
                options ? "Hide workout options" : "Workout options"
              }
              onPress={() => setOptions((v) => !v)}
            />
          </Row>
          <Row style={{ gap: 10 }}>
            <FloatingPill
              primary
              grow
              label="✓ Finish workout"
              accessibilityLabel="Finish workout"
              onPress={() => finishRef.current()}
            />
          </Row>
        </View>
      );
    }
    return (
      <Row style={{ justifyContent: "center", gap: 8 }}>
        <FloatingPill
          compact
          selected={options}
          label={options ? "Hide workout options" : "Workout options"}
          onPress={() => setOptions((v) => !v)}
        />
      </Row>
    );
  }, [
    swappingFor,
    paused,
    options,
    runner.phase,
    runner.restSeconds,
    current,
    exercise,
    technique,
    previous,
    previousOpen,
    restReady,
    canEditLast,
    lastCompleted,
    editingLast,
    done,
    event,
    restTargetKey,
    hapticsEnabled,
  ]);
  useSheetFooter(floatingDock);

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
          <Row style={{ gap: 7 }}>
            <FloatingPill
              compact
              label={weightUnit.toUpperCase()}
              accessibilityLabel={`Switch weight unit to ${weightUnit === "kg" ? "lb" : "kg"}`}
              onPress={() =>
                dispatch({
                  type: "preferences",
                  preferences: {
                    ...state.preferences,
                    autoplayDemos: state.preferences?.autoplayDemos !== false,
                    weightUnit: weightUnit === "kg" ? "lb" : "kg",
                  },
                })
              }
            />
            <FloatingPill
              compact
              label="⏸ Pause"
              accessibilityLabel="Pause workout"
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

      <View style={{ position: "relative" }}>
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
        <SparkleBurst trigger={burstTick} count={12} />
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
          style={{ minHeight: 220 }}
        >
          <Panel>
            <StageHeading label="Workout paused">Workout paused</StageHeading>
            {runner.phase === "rest" && (
              <T style={{ color: C.muted }}>
                {clock(runner.remainingRestMs ?? 0)} rest remaining
              </T>
            )}
            <T kind="small" style={{ color: C.muted }}>
              Tap Resume workout below when you’re ready to jump back in.
            </T>
          </Panel>
        </MotionSurface>
      )}

      {runner.phase === "exercise" && current && !swappingFor && (
        <View style={{ gap: 16 }}>
          <MotionSurface
            motionKey={`${current.id}:${current.exerciseId}:${paused ? "paused" : "exercise"}`}
            active={!paused}
            style={{
              minHeight: 280,
              gap: 16,
              display: paused ? "none" : "flex",
            }}
          >
            <Panel
              style={
                effectiveSetTracking(current, trackingKind(current.exerciseId)) ===
                "duration"
                  ? {
                      padding: 6,
                      paddingHorizontal: 4,
                      backgroundColor: "transparent",
                      borderWidth: 0,
                      gap: 14,
                    }
                  : { padding: 16, borderRadius: 22, gap: 16 }
              }
            >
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

              {!paused &&
                previous &&
                previous.sets.length > 0 &&
                (() => {
                  const prevSet =
                    previous.sets[setIndex - 1] ??
                    previous.sets[previous.sets.length - 1];
                  const prevMode = effectiveSetTracking(
                    prevSet,
                    trackingKind(current.exerciseId),
                  );
                  const hint =
                    prevMode === "duration"
                      ? `Last time: ${prevSet.durationSeconds ?? 45}s — aim for ${(prevSet.durationSeconds ?? 45) + 5}s`
                      : prevMode === "distance"
                        ? `Last time: ${prevSet.distanceMetres ?? 20}m — push +5m`
                        : prevSet.weightKg > 0
                          ? `Last time: ${formatWeight(prevSet.weightKg, weightUnit)} × ${prevSet.reps} — try ${formatWeight(prevSet.weightKg + (weightUnit === "lb" ? lbToKg(5) : 2.5), weightUnit)} or ${prevSet.reps + 1} reps`
                          : `Last time: BW × ${prevSet.reps} — aim for ${prevSet.reps + 1} reps`;
                  return (
                    <View
                      style={{
                        backgroundColor: "rgba(255, 255, 255, 0.04)",
                        borderWidth: 1,
                        borderColor: C.lineSubtle,
                        borderRadius: 12,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                      }}
                    >
                      <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
                        {hint}
                      </T>
                    </View>
                  );
                })()}

              {!paused && (
                <WorkoutProToolbar
                  set={current}
                  note={
                    state.exerciseNotes?.[
                      canonicalExerciseId(current.exerciseId)
                    ]
                  }
                  weightUnit={weightUnit}
                  onPatchSet={(patch) => {
                    dispatch({
                      type: "sessionSet",
                      sessionId: session.id,
                      setId: current.id,
                      patch,
                    });
                    if (patch.weightKg !== undefined) {
                      setVersion((v) => v + 1);
                    }
                  }}
                  onSaveNote={(nextNote) =>
                    dispatch({
                      type: "exerciseNote",
                      exerciseId: current.exerciseId,
                      note: nextNote,
                    })
                  }
                />
              )}

              <ActiveSet
                key={`${current.id}:${current.exerciseId}:${version}`}
                set={current}
                paused={paused}
                weightUnit={weightUnit}
                hapticsEnabled={hapticsEnabled}
                restAlerts={restAlerts}
                onInvalid={onInvalid}
                completeRef={completeRef}
                onEntry={(patch) =>
                  dispatch({
                    type: "sessionSet",
                    sessionId: session.id,
                    setId: current.id,
                    patch,
                  })
                }
                onComplete={(entry) => {
                  void hapticSuccess(hapticsEnabled);
                  setBurstTick((t) => t + 1);
                  setSwapNotice("");
                  setSkippedRestKey(null);
                  setRestExtra(null);
                  event({
                    kind: "complete",
                    now: Date.now(),
                    setId: current.id,
                    entry,
                  });
                }}
              />
            </Panel>
          </MotionSurface>

          {!paused && previousOpen && previous && (
            <Panel style={{ padding: 16, borderRadius: 20, gap: 12 }}>
              <T kind="small" style={{ color: C.muted }}>
                Last workout · {previous.session.date}
              </T>
              <T kind="small">
                {previous.sets
                  .map((set) => {
                    const mode = effectiveSetTracking(
                      set,
                      trackingKind(current.exerciseId),
                    );
                    return `${formatWeight(set.weightKg, weightUnit)} × ${mode === "duration" ? `${set.durationSeconds ?? 0}s` : mode === "distance" ? `${set.distanceMetres ?? 0}m` : set.reps}`;
                  })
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
              {motionIds.includes(canonicalExerciseId(exercise.id)) && (
                <MotionSketch id={canonicalExerciseId(exercise.id)} />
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
          silent={restSilent}
          restAlerts={restAlerts}
          hapticsEnabled={hapticsEnabled}
          restTotalMs={(runner.restSeconds + extraRestSeconds) * 1000}
          onReadyChange={setRestReady}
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
                <WorkoutShareCard
                  session={session}
                  prCount={sessionPrCount(state.sessions, {
                    ...session,
                    completedAt: session.completedAt ?? session.startedAt + 1,
                  })}
                  weightUnit={weightUnit}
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
          editing={editingLast}
          weightUnit={weightUnit}
          event={event}
          onClose={() => setEditingLastSetId(null)}
          onInvalid={onInvalid}
          clearError={() => setError("")}
        />
      )}

      <ErrorText message={error} />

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
