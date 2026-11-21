import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Vibration, View } from "react-native";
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
  const reduced = useReducedMotion(),
    [opacity] = useState(() => new Animated.Value(0));
  const started = useRef<string | null>(null);
  const cued = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !visible || cued.current === alertKey) return;
    cued.current = alertKey;
    try {
      Vibration.vibrate([0, 120, 80, 180]);
    } catch {
      /* Ignore vibration errors on unsupported devices. */
    }
  }, [ready, visible, alertKey]);
  useEffect(() => {
    opacity.stopAnimation();
    opacity.setValue(ready ? 1 : 0);
    if (!ready || !visible || reduced || started.current === alertKey) return;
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
  }, [ready, visible, reduced, alertKey, opacity]);
  return (
    <View testID="workout-rest-surface" style={styles.surface}>
      <Animated.View
        testID="workout-rest-overlay"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "#382025", opacity },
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
