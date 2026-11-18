import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

// Share one platform listener across buttons, sheets and progress tracks.
let reduced = true;
const listeners = new Set<() => void>();
let subscription: ReturnType<typeof AccessibilityInfo.addEventListener> | null =
  null;
function update(value: boolean) {
  if (reduced === value) return;
  reduced = value;
  listeners.forEach((notify) => notify());
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  if (!subscription) {
    subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      update,
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => update(true));
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      subscription?.remove();
      subscription = null;
    }
  };
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => reduced,
    () => true,
  );
}
