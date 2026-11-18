import { useSyncExternalStore } from "react";
import { motionEase, motionTiming } from "./motion-tokens";

if (typeof document !== "undefined") {
  for (const [key, milliseconds] of Object.entries(motionTiming))
    document.documentElement.style.setProperty(
      `--motion-${key}`,
      `${milliseconds}ms`,
    );
  document.documentElement.style.setProperty("--motion-ease", motionEase);
}

let media: MediaQueryList | undefined;
const query = () =>
  (media ??= window.matchMedia("(prefers-reduced-motion: reduce)"));
function subscribe(notify: () => void) {
  const match = query();
  match.addEventListener("change", notify);
  return () => match.removeEventListener("change", notify);
}
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => query().matches,
    () => true,
  );
}
