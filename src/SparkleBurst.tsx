import React, { useEffect, useMemo, useState } from "react";
import { Animated, View } from "react-native";
import { useReducedMotion } from "./motion";
import { sparkleBurstVectors, type SparkleVector } from "./motion-tokens";

export { sparkleBurstVectors, type SparkleVector };

/** Lightweight radial sparkle burst overlay triggered whenever `trigger` increments. */
export function SparkleBurst({
  trigger,
  count = 10,
}: {
  trigger: number;
  count?: number;
}) {
  const reduced = useReducedMotion();
  const vectors = useMemo(() => sparkleBurstVectors(count), [count]);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    progress.stopAnimation();
    if (trigger <= 0 || reduced) {
      progress.setValue(0);
      return;
    }
    progress.setValue(0.01);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 520,
      useNativeDriver: true,
      isInteraction: false,
    });
    anim.start(({ finished }) => {
      if (finished) progress.setValue(0);
    });
    return () => anim.stop();
  }, [trigger, reduced, progress]);

  if (trigger <= 0 || reduced) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        inset: 0,
        alignItems: "center",
        justifyContent: "center",
        overflow: "visible",
        zIndex: 30,
      }}
    >
      {vectors.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            width: 6,
            height: 6,
            borderRadius: 999,
            backgroundColor: v.color,
            opacity: progress.interpolate({
              inputRange: [0, 0.08, 0.72, 1],
              outputRange: [0, 1, 0.9, 0],
            }),
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, v.dx],
                }),
              },
              {
                translateY: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, v.dy],
                }),
              },
              {
                scale: progress.interpolate({
                  inputRange: [0, 0.2, 1],
                  outputRange: [0.3, 1.15, 0.25],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}
