import React, { useEffect, useRef, useState } from "react";
import { Animated, View, type ViewProps } from "react-native";
import { useReducedMotion } from "./motion";
import { motionTiming } from "./motion-tokens";

export function useSurfaceTransition(
  _motionKey: string,
  _active = true,
  _duration: number = motionTiming.page,
  _distance = 4,
  _direction: -1 | 0 | 1 = 0,
) {
  return useRef<React.ComponentRef<typeof View> | null>(null);
}

export function exitSurface(
  _ref: React.RefObject<React.ComponentRef<typeof View> | null>,
  done: () => void,
  _reduced: boolean,
) {
  done();
  return () => {};
}

export function MotionSurface({
  motionKey,
  active = true,
  duration = motionTiming.page,
  distance = 8,
  direction = 0,
  style,
  ...props
}: ViewProps & {
  motionKey: string;
  active?: boolean;
  duration?: number;
  distance?: number;
  direction?: -1 | 0 | 1;
}) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(reduced || !active ? 1 : 0.72));
  const [progress] = useState(() => new Animated.Value(reduced || !active ? 1 : 0));

  useEffect(() => {
    opacity.stopAnimation();
    progress.stopAnimation();
    if (!active || reduced) {
      opacity.setValue(1);
      progress.setValue(1);
      return;
    }
    opacity.setValue(0.72);
    progress.setValue(0);
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: Math.min(180, duration),
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.spring(progress, {
        toValue: 1,
        tension: 175,
        friction: 16,
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [motionKey, active, reduced, duration, opacity, progress]);

  const translateTransform =
    direction !== 0
      ? {
          translateX: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [direction * 26, 0],
          }),
        }
      : {
          translateY: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [distance, 0],
          }),
        };

  return (
    <Animated.View
      {...props}
      style={[
        style,
        reduced
          ? undefined
          : {
              opacity,
              transform: [
                translateTransform,
                {
                  scale: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.965, 1],
                  }),
                },
              ],
            },
      ]}
    />
  );
}
