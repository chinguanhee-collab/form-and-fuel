import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "./motion";
import type { RestAlertMode } from "./model";

function fireRestAudioAndHaptics(
  mode: RestAlertMode = "sound",
  hapticsEnabled = true,
) {
  if (mode === "silent") return;
  try {
    if (hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([120, 80, 180]);
    }
    if (mode !== "sound") return;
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

function showRestNotification(alertKey: string, nextExerciseName?: string) {
  try {
    if (
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    )
      return;
    new Notification("Rest complete", {
      body: nextExerciseName
        ? `Up next: ${nextExerciseName}`
        : "Time for your next set.",
      tag: alertKey,
    });
  } catch {
    /* Ignore notification errors in restricted contexts. */
  }
}

export function WorkoutRestCue({
  ready,
  visible,
  alertKey,
  restUntil,
  nextExerciseName,
  silent = false,
  restAlerts = "sound",
  hapticsEnabled = true,
  children,
}: {
  ready: boolean;
  visible: boolean;
  alertKey: string;
  restUntil?: number | null;
  nextExerciseName?: string;
  silent?: boolean;
  restAlerts?: RestAlertMode;
  hapticsEnabled?: boolean;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const overlay = useRef<React.ComponentRef<typeof View> | null>(null);
  const started = useRef<string | null>(null);
  const cued = useRef<string | null>(null);
  const muted = silent || restAlerts === "silent";
  useEffect(() => {
    if (muted || !ready || !visible || cued.current === alertKey) return;
    cued.current = alertKey;
    fireRestAudioAndHaptics(restAlerts, hapticsEnabled);
  }, [muted, ready, visible, alertKey, restAlerts, hapticsEnabled]);
  useEffect(() => {
    if (muted || restUntil == null || cued.current === alertKey) return;
    const trigger = () => {
      if (cued.current === alertKey || Date.now() < restUntil) return;
      cued.current = alertKey;
      fireRestAudioAndHaptics(restAlerts, hapticsEnabled);
      if (typeof document !== "undefined" && document.hidden) {
        showRestNotification(alertKey, nextExerciseName);
      }
    };
    const delay = Math.max(0, restUntil - Date.now());
    const timer = window.setTimeout(trigger, delay);
    const onVisibility = () => {
      if (!document.hidden) trigger();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [muted, restUntil, alertKey, nextExerciseName, restAlerts, hapticsEnabled]);
  useEffect(() => {
    const element = overlay.current as unknown as HTMLElement | null;
    if (!element) return;
    element.style.opacity = ready && !silent ? "1" : "0";
    if (silent || !ready || !visible || reduced || started.current === alertKey)
      return;
    if (typeof element.animate !== "function") return;
    element.style.opacity = "0";
    let animation: Animation | undefined;
    // Deferring the start avoids consuming the cue during StrictMode's effect replay.
    const frame = requestAnimationFrame(() => {
      started.current = alertKey;
      element.style.opacity = "1";
      animation = element.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 800 / 5100 },
          { opacity: 0, offset: 1600 / 5100 },
          { opacity: 1, offset: 2400 / 5100 },
          { opacity: 0, offset: 3200 / 5100 },
          { opacity: 1, offset: 4000 / 5100 },
          { opacity: 0, offset: 4800 / 5100 },
          { opacity: 1, offset: 1 },
        ].map((keyframe) => ({ ...keyframe, easing: "ease-in-out" })),
        { duration: 5100, easing: "linear" },
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      animation?.cancel();
    };
  }, [silent, ready, visible, reduced, alertKey]);
  return (
    <View
      testID="workout-rest-surface"
      style={[
        styles.surface,
        ready && !silent
          ? {
              backgroundColor: "rgba(32, 10, 14, 0.24)",
              paddingHorizontal: 14,
              paddingVertical: 14,
            }
          : null,
      ]}
    >
      <View
        ref={overlay}
        testID="workout-rest-overlay"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: "rgba(239, 68, 68, 0.28)",
            opacity: ready && !silent ? 1 : 0,
          },
        ]}
      />
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  surface: {
    paddingVertical: 8,
    paddingHorizontal: 0,
    borderRadius: 24,
    gap: 20,
    backgroundColor: "transparent",
    borderWidth: 0,
    overflow: "hidden",
    position: "relative",
  },
});
