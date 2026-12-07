import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Vibration, View } from "react-native";
import { useReducedMotion } from "./motion";

export function WorkoutRestCue({
  ready,
  visible,
  alertKey,
  restUntil,
  silent = false,
  children,
}: {
  ready: boolean;
  visible: boolean;
  alertKey: string;
  restUntil?: number | null;
  nextExerciseName?: string;
  silent?: boolean;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion(),
    [opacity] = useState(() => new Animated.Value(0));
  const started = useRef<string | null>(null);
  const cued = useRef<string | null>(null);
  useEffect(() => {
    if (silent || !ready || !visible || cued.current === alertKey) return;
    cued.current = alertKey;
    try {
      Vibration.vibrate([0, 120, 80, 180]);
    } catch {
      /* Ignore vibration errors on unsupported devices. */
    }
  }, [silent, ready, visible, alertKey]);
  useEffect(() => {
    if (silent || restUntil == null || cued.current === alertKey) return;
    const delay = Math.max(0, restUntil - Date.now());
    const timer = setTimeout(() => {
      if (cued.current === alertKey) return;
      cued.current = alertKey;
      try {
        Vibration.vibrate([0, 120, 80, 180]);
      } catch {
        /* Ignore vibration errors on unsupported devices. */
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [silent, restUntil, alertKey]);
  useEffect(() => {
    opacity.stopAnimation();
    opacity.setValue(ready && !silent ? 1 : 0);
    if (silent || !ready || !visible || reduced || started.current === alertKey)
      return;
    opacity.setValue(0);
    let animation: Animated.CompositeAnimation | undefined;
    const frame = requestAnimationFrame(() => {
      started.current = alertKey;
      opacity.setValue(0);
      animation = Animated.sequence([
        ...Array.from({ length: 3 }, () =>
          Animated.sequence([
            Animated.timing(opacity, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
              isInteraction: false,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 800,
              useNativeDriver: true,
              isInteraction: false,
            }),
          ]),
        ),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]);
      animation.start();
    });
    return () => {
      cancelAnimationFrame(frame);
      animation?.stop();
    };
  }, [silent, ready, visible, reduced, alertKey, opacity]);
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
      <Animated.View
        testID="workout-rest-overlay"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "rgba(239, 68, 68, 0.28)", opacity },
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
