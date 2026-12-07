import type { LoggedSet, Session } from "./model";
import { createLoggedSet } from "./library";

export type WorkoutRunner = {
  exerciseOrder: string[];
  currentSetId: string | null;
  phase: "exercise" | "rest" | "complete";
  restSeconds: 60 | 90 | 120;
  pausedAt: number | null;
  pausedMs: number;
  remainingRestMs: number | null;
  lastCompletedSetId?: string | null;
};
type Entry = Partial<
  Pick<
    LoggedSet,
    | "weightKg"
    | "reps"
    | "loadMode"
    | "trackingMode"
    | "durationSeconds"
    | "distanceMetres"
  >
>;
export type WorkoutEvent =
  | { kind: "init"; now: number }
  | { kind: "complete"; now: number; setId: string; entry: Entry }
  | { kind: "editLast"; now: number; setId: string; entry: Entry }
  | { kind: "undoLast"; now: number; setId: string }
  | { kind: "startNext"; now: number; setId: string }
  | { kind: "selectExercise"; now: number; exerciseId: string }
  | {
      kind: "swapExercise";
      now: number;
      fromExerciseId: string;
      toExerciseId: string;
      prefill?: Entry;
    }
  | { kind: "pause" | "resume" | "skipRest"; now: number }
  | { kind: "extendRest"; now: number; seconds: number }
  | { kind: "restDuration"; now: number; seconds: 60 | 90 | 120 };

export function orderedSets(session: Session) {
  return [
    ...new Set([
      ...(session.runner?.exerciseOrder ?? []),
      ...session.sets.map((set) => set.exerciseId),
    ]),
  ].flatMap((exerciseId) =>
    session.sets.filter((set) => set.exerciseId === exerciseId),
  );
}
export function runnerFor(session: Session): WorkoutRunner {
  const ordered = orderedSets(session);
  const pending = ordered.filter((set) => !set.complete);
  const saved = session.runner;
  const current =
    pending.find((set) => set.id === saved?.currentSetId) ?? pending[0];
  const cursor = current
    ? ordered.findIndex((set) => set.id === current.id)
    : ordered.length;
  const legacyLast =
    ordered
      .slice(0, cursor)
      .filter((set) => set.complete)
      .at(-1)?.id ?? null;
  const lastCompletedSetId =
    saved?.lastCompletedSetId === undefined
      ? legacyLast
      : ordered.some(
            (set) => set.id === saved.lastCompletedSetId && set.complete,
          )
        ? saved.lastCompletedSetId
        : null;
  return {
    exerciseOrder: [
      ...new Set([
        ...(saved?.exerciseOrder ?? []),
        ...session.sets.map((set) => set.exerciseId),
      ]),
    ],
    currentSetId: current?.id ?? null,
    phase: !current
      ? "complete"
      : saved?.phase === "rest"
        ? "rest"
        : !saved &&
            session.restUntil != null &&
            session.sets.some((set) => set.complete)
          ? "rest"
          : "exercise",
    restSeconds: saved?.restSeconds ?? 90,
    pausedAt: saved?.pausedAt ?? null,
    pausedMs: saved?.pausedMs ?? 0,
    remainingRestMs: saved?.remainingRestMs ?? null,
    lastCompletedSetId,
  };
}
export function reconcileRunner(session: Session): Session {
  if (!session.runner || session.completedAt !== null) return session;
  const runner = runnerFor(session);
  return {
    ...session,
    runner,
    ...(runner.phase === "complete" ? { restUntil: null } : {}),
  };
}
export function restRemaining(session: Session, now: number) {
  const runner = runnerFor(session);
  if (runner.phase !== "rest") return 0;
  return Math.max(
    0,
    runner.pausedAt !== null
      ? (runner.remainingRestMs ?? 0)
      : (session.restUntil ?? now) - now,
  );
}
export function workoutElapsed(session: Session, now: number) {
  const runner = runnerFor(session);
  return Math.max(
    0,
    (session.completedAt ?? runner.pausedAt ?? now) -
      session.startedAt -
      runner.pausedMs,
  );
}
export function transitionWorkout(
  session: Session,
  event: WorkoutEvent,
): Session {
  if (
    session.completedAt !== null ||
    !Number.isSafeInteger(event.now) ||
    event.now < session.startedAt
  )
    return session;
  const runner = runnerFor(session),
    now = event.now;
  if (event.kind === "init")
    return session.runner ? session : { ...session, runner };
  if (event.kind === "pause") {
    if (runner.pausedAt !== null || runner.phase === "complete") return session;
    return {
      ...session,
      restUntil: null,
      runner: {
        ...runner,
        pausedAt: now,
        remainingRestMs:
          runner.phase === "rest" ? restRemaining(session, now) : null,
      },
    };
  }
  if (event.kind === "resume") {
    if (runner.pausedAt === null || now < runner.pausedAt) return session;
    return {
      ...session,
      restUntil:
        runner.phase === "rest" ? now + (runner.remainingRestMs ?? 0) : null,
      runner: {
        ...runner,
        pausedAt: null,
        remainingRestMs: null,
        pausedMs: runner.pausedMs + now - runner.pausedAt,
      },
    };
  }
  if (runner.pausedAt !== null) return session;
  if (event.kind === "undoLast" || event.kind === "editLast") {
    if (
      (runner.phase !== "rest" && runner.phase !== "complete") ||
      runner.lastCompletedSetId !== event.setId
    )
      return session;
    const last = session.sets.find(
      (set) => set.id === event.setId && set.complete,
    );
    if (!last) return session;
    if (event.kind === "undoLast")
      return {
        ...session,
        restUntil: null,
        sets: session.sets.map((set) =>
          set.id === last.id ? { ...set, complete: false } : set,
        ),
        runner: {
          ...runner,
          currentSetId: last.id,
          phase: "exercise",
          remainingRestMs: null,
          lastCompletedSetId: null,
        },
      };
    const set = { ...last, ...event.entry, complete: true };
    const quantity =
      set.trackingMode === "reps"
        ? set.reps
        : set.trackingMode === "duration"
          ? (set.durationSeconds ?? 0)
          : set.trackingMode === "distance"
            ? (set.distanceMetres ?? 0)
            : (set.durationSeconds ?? set.distanceMetres ?? set.reps);
    if (
      !Number.isFinite(set.weightKg) ||
      set.weightKg < 0 ||
      set.weightKg > 1000 ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    )
      return session;
    return {
      ...session,
      runner,
      sets: session.sets.map((item) => (item.id === set.id ? set : item)),
    };
  }
  if (event.kind === "restDuration") {
    if (![60, 90, 120].includes(event.seconds)) return session;
    return {
      ...session,
      runner: { ...runner, restSeconds: event.seconds },
      ...(runner.phase === "rest"
        ? { restUntil: now + event.seconds * 1000 }
        : {}),
    };
  }
  if (event.kind === "skipRest") {
    return runner.phase === "rest" && restRemaining(session, now) > 0
      ? { ...session, runner, restUntil: now }
      : session;
  }
  if (event.kind === "extendRest") {
    if (
      runner.phase !== "rest" ||
      !Number.isFinite(event.seconds) ||
      event.seconds <= 0 ||
      event.seconds > 600
    )
      return session;
    return {
      ...session,
      runner,
      restUntil: Math.max(now, session.restUntil ?? now) + event.seconds * 1000,
    };
  }
  if (event.kind === "selectExercise") {
    const targetSet = orderedSets(session).find(
      (set) => set.exerciseId === event.exerciseId && !set.complete,
    );
    if (!targetSet) return session;
    return {
      ...session,
      restUntil: null,
      runner: {
        ...runner,
        currentSetId: targetSet.id,
        phase: "exercise",
        remainingRestMs: null,
      },
    };
  }
  if (event.kind === "swapExercise") {
    const toId = event.toExerciseId.trim();
    if (!toId || event.fromExerciseId === toId) return session;
    const pendingFrom = session.sets.filter(
      (set) => set.exerciseId === event.fromExerciseId && !set.complete,
    );
    if (!pendingFrom.length) return session;
    const hadCompletedFrom = session.sets.some(
      (set) => set.exerciseId === event.fromExerciseId && set.complete,
    );
    const sets = session.sets.map((set) => {
      if (set.exerciseId !== event.fromExerciseId || set.complete) return set;
      const base = createLoggedSet(toId, set.id);
      const prefill = event.prefill;
      if (!prefill) return base;
      const nextWeight =
        prefill.weightKg !== undefined ? prefill.weightKg : base.weightKg;
      const nextReps =
        prefill.reps !== undefined && (prefill.reps > 0 || base.reps === 0)
          ? prefill.reps
          : base.reps;
      const nextDuration =
        prefill.durationSeconds !== undefined &&
        prefill.durationSeconds > 0 &&
        (base.durationSeconds !== undefined || prefill.trackingMode === "duration")
          ? prefill.durationSeconds
          : base.durationSeconds;
      const nextDistance =
        prefill.distanceMetres !== undefined &&
        prefill.distanceMetres > 0 &&
        (base.distanceMetres !== undefined || prefill.trackingMode === "distance")
          ? prefill.distanceMetres
          : base.distanceMetres;
      const nextTracking =
        prefill.trackingMode === "duration" && (nextDuration ?? 0) > 0
          ? "duration"
          : prefill.trackingMode === "distance" && (nextDistance ?? 0) > 0
            ? "distance"
            : prefill.trackingMode === "reps" && nextReps > 0
              ? "reps"
              : base.trackingMode;
      return {
        ...base,
        weightKg: nextWeight,
        reps: nextReps,
        ...(prefill.loadMode !== undefined
          ? { loadMode: prefill.loadMode }
          : {}),
        ...(nextTracking !== undefined ? { trackingMode: nextTracking } : {}),
        ...(nextDuration !== undefined ? { durationSeconds: nextDuration } : {}),
        ...(nextDistance !== undefined ? { distanceMetres: nextDistance } : {}),
      };
    });
    const baseOrder = [...new Set(runner.exerciseOrder)];
    const replacedOrder = baseOrder.flatMap((id) =>
      id === event.fromExerciseId
        ? hadCompletedFrom
          ? [id, toId]
          : [toId]
        : [id],
    );
    const exerciseOrder = [
      ...new Set([...replacedOrder, ...sets.map((s) => s.exerciseId)]),
    ];
    const currentSwapped = pendingFrom.some(
      (set) => set.id === runner.currentSetId,
    );
    const nextCurrentId = currentSwapped
      ? pendingFrom[0].id
      : runner.currentSetId;
    return {
      ...session,
      sets,
      runner: {
        ...runner,
        exerciseOrder,
        currentSetId: nextCurrentId,
      },
    };
  }
  if (event.kind === "startNext") {
    if (
      runner.phase !== "rest" ||
      runner.currentSetId !== event.setId ||
      restRemaining(session, now) > 0
    )
      return session;
    return {
      ...session,
      restUntil: null,
      runner: { ...runner, phase: "exercise" },
    };
  }
  if (event.kind === "complete") {
    if (runner.phase !== "exercise" || runner.currentSetId !== event.setId)
      return session;
    const current = session.sets.find((set) => set.id === event.setId);
    if (!current || current.complete) return session;
    const set = { ...current, ...event.entry, complete: true };
    const quantity =
      set.trackingMode === "reps"
        ? set.reps
        : set.trackingMode === "duration"
          ? (set.durationSeconds ?? 0)
          : set.trackingMode === "distance"
            ? (set.distanceMetres ?? 0)
            : (set.durationSeconds ?? set.distanceMetres ?? set.reps);
    if (
      !Number.isFinite(set.weightKg) ||
      set.weightKg < 0 ||
      set.weightKg > 1000 ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    )
      return session;
    const updated = session.sets.map((item) => (item.id === set.id ? set : item));
    const next = orderedSets({ ...session, sets: updated }).find(
      (item) => !item.complete,
    );
    // Carry weight, mode & target forward into the next unedited set of the same exercise.
    const sets =
      next && next.exerciseId === set.exerciseId && next.weightKg === 0
        ? updated.map((item) =>
            item.id === next.id
              ? {
                  ...item,
                  weightKg: set.weightKg,
                  reps: set.reps,
                  ...(set.loadMode !== undefined
                    ? { loadMode: set.loadMode }
                    : {}),
                  ...(set.trackingMode !== undefined
                    ? { trackingMode: set.trackingMode }
                    : {}),
                  ...(set.durationSeconds !== undefined
                    ? { durationSeconds: set.durationSeconds }
                    : {}),
                  ...(set.distanceMetres !== undefined
                    ? { distanceMetres: set.distanceMetres }
                    : {}),
                }
              : item,
          )
        : updated;
    return {
      ...session,
      sets,
      restUntil: next ? now + runner.restSeconds * 1000 : null,
      runner: {
        ...runner,
        currentSetId: next?.id ?? null,
        lastCompletedSetId: set.id,
        phase: next ? "rest" : "complete",
      },
    };
  }
  return session;
}

export function finishRunner(session: Session, now: number): Session {
  const runner = runnerFor(session);
  return {
    ...session,
    completedAt: now,
    restUntil: null,
    runner: {
      ...runner,
      phase: "complete",
      currentSetId: null,
      pausedAt: null,
      remainingRestMs: null,
      pausedMs:
        runner.pausedMs +
        (runner.pausedAt !== null ? Math.max(0, now - runner.pausedAt) : 0),
    },
  };
}
