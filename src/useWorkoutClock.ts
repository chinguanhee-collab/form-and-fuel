import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import { createWorkoutClock } from "./workout-clock-core";

export function useWorkoutClock(
  running: boolean,
  deadline: number | null = null,
) {
  const [clock] = useState(createWorkoutClock);
  useEffect(() => {
    clock.configure(running, deadline);
    const visibility = () =>
      clock.setVisible(
        Platform.OS === "web"
          ? !document.hidden
          : AppState.currentState !== "background" &&
              AppState.currentState !== "inactive",
      );
    visibility();
    const subscription = AppState.addEventListener("change", visibility);
    if (Platform.OS === "web")
      document.addEventListener("visibilitychange", visibility);
    return () => {
      subscription.remove();
      if (Platform.OS === "web")
        document.removeEventListener("visibilitychange", visibility);
    };
  }, [clock, running, deadline]);
  return useSyncExternalStore(
    clock.subscribe,
    clock.getSnapshot,
    clock.getSnapshot,
  );
}
