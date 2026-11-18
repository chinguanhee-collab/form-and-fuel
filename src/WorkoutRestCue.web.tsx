import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "./motion";

export function WorkoutRestCue({
  ready,
  visible,
  alertKey,
  children,
}: {
  ready: boolean;
  visible: boolean;
  alertKey: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const overlay = useRef<React.ComponentRef<typeof View> | null>(null);
  const started = useRef<string | null>(null);
  useEffect(() => {
    const element = overlay.current as unknown as HTMLElement | null;
    if (!element) return;
    element.style.opacity = ready ? "1" : "0";
    if (!ready || !visible || reduced || started.current === alertKey) return;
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
  }, [ready, visible, reduced, alertKey]);
  return (
    <View testID="workout-rest-surface" style={styles.surface}>
      <View
        ref={overlay}
        testID="workout-rest-overlay"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "#382025", opacity: ready ? 1 : 0 },
        ]}
      />
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  surface: {
    padding: 24,
    borderRadius: 24,
    gap: 22,
    backgroundColor: "#1b1b1b",
    overflow: "hidden",
    position: "relative",
  },
});
