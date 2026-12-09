import React, { useLayoutEffect, useRef } from "react";
import { View, type ViewProps } from "react-native";
import { useReducedMotion } from "./motion";
import { motionEase, motionSpringEase, motionTiming } from "./motion-tokens";

type SurfaceRef = React.RefObject<React.ComponentRef<typeof View> | null>;
const running = new WeakMap<HTMLElement, Animation>();

export function useSurfaceTransition(
  motionKey: string,
  active = true,
  duration: number = motionTiming.page,
  distance = 4,
  direction: -1 | 0 | 1 = 0,
) {
  const ref = useRef<React.ComponentRef<typeof View> | null>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    if (!node) return;
    running.get(node)?.cancel();
    if (!active || reduced || document.hidden || !node.animate) return;
    const keyframes: Keyframe[] =
      direction !== 0
        ? [
            {
              opacity: 0.72,
              transform: `translateX(${direction * 28}px) scale(0.965)`,
            },
            {
              opacity: 1,
              offset: 0.55,
              transform: `translateX(${-direction * 3}px) scale(1.008)`,
            },
            {
              opacity: 1,
              transform: "translateX(0px) scale(1)",
            },
          ]
        : [
            {
              opacity: 0.84,
              transform: `translateY(${distance}px) scale(0.98)`,
            },
            {
              opacity: 1,
              offset: 0.55,
              transform: "translateY(-2px) scale(1.005)",
            },
            {
              opacity: 1,
              transform: "translateY(0px) scale(1)",
            },
          ];
    const animation = node.animate(keyframes, {
      duration,
      easing: motionSpringEase,
    });
    running.set(node, animation);
    const hidden = () => {
      if (document.hidden) animation.cancel();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      animation.cancel();
      if (running.get(node) === animation) running.delete(node);
    };
  }, [motionKey, active, reduced, duration, distance, direction]);
  return ref;
}

export function exitSurface(
  ref: SurfaceRef,
  done: () => void,
  reduced: boolean,
) {
  const node = ref.current as unknown as HTMLElement | null;
  if (!node || reduced || !node.animate) {
    done();
    return () => {};
  }
  running.get(node)?.cancel();
  const animation = node.animate(
    [
      { opacity: 1, transform: "translateY(0px) scale(1)" },
      { opacity: 0, transform: "translateY(8px) scale(0.97)" },
    ],
    { duration: motionTiming.dialogOut, easing: motionEase, fill: "forwards" },
  );
  running.set(node, animation);
  let live = true;
  const hidden = () => {
    if (document.hidden) animation.finish();
  };
  document.addEventListener("visibilitychange", hidden);
  void animation.finished
    .then(() => {
      document.removeEventListener("visibilitychange", hidden);
      if (live) done();
    })
    .catch(() => {});
  return () => {
    live = false;
    document.removeEventListener("visibilitychange", hidden);
    animation.cancel();
    if (running.get(node) === animation) running.delete(node);
  };
}

export function MotionSurface({
  motionKey,
  active = true,
  duration = motionTiming.page,
  distance = 4,
  direction = 0,
  ...props
}: ViewProps & {
  motionKey: string;
  active?: boolean;
  duration?: number;
  distance?: number;
  direction?: -1 | 0 | 1;
}) {
  const ref = useSurfaceTransition(
    motionKey,
    active,
    duration,
    distance,
    direction,
  );
  return <View ref={ref} {...props} />;
}
