type Snapshot = { now: number; visible: boolean };
type Environment = {
  now: () => number;
  setTimer: (callback: () => void, delay: number) => unknown;
  clearTimer: (timer: unknown) => void;
};

/** A display clock, never the source of workout timing or persisted state. */
export function createWorkoutClock(
  environment: Environment = {
    now: Date.now,
    setTimer: (callback, delay) => setTimeout(callback, delay),
    clearTimer: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
  },
) {
  let snapshot: Snapshot = { now: environment.now(), visible: true };
  let running = false,
    deadline: number | null = null,
    timer: unknown = null;
  const listeners = new Set<() => void>();
  function stop() {
    if (timer !== null) environment.clearTimer(timer);
    timer = null;
  }
  function publish(now = snapshot.now, visible = snapshot.visible) {
    if (snapshot.now === now && snapshot.visible === visible) return;
    snapshot = { now, visible };
    listeners.forEach((listener) => listener());
  }
  function schedule() {
    stop();
    if (!running || !snapshot.visible || !listeners.size) return;
    const remaining = deadline === null ? null : deadline - snapshot.now;
    if (remaining !== null && remaining <= 0) return;
    // Align a rest update with its displayed second, including exact expiry.
    const delay =
      remaining === null ? 1000 : Math.min(1000, remaining % 1000 || 1000);
    timer = environment.setTimer(() => {
      timer = null;
      publish(environment.now());
      schedule();
    }, delay);
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      schedule();
      return () => {
        listeners.delete(listener);
        if (!listeners.size) stop();
      };
    },
    configure(nextRunning: boolean, nextDeadline: number | null = null) {
      running = nextRunning;
      deadline = nextDeadline;
      publish(environment.now());
      schedule();
    },
    setVisible(visible: boolean) {
      publish(running ? environment.now() : snapshot.now, visible);
      schedule();
    },
  };
}
