import React, { useLayoutEffect, useRef } from "react";
import { View, type ViewProps } from "react-native";
import { useReducedMotion } from "./motion";
import { motionEase, motionTiming } from "./motion-tokens";

type SurfaceRef = React.RefObject<React.ComponentRef<typeof View> | null>;
const running = new WeakMap<HTMLElement, Animation>();
export function useSurfaceTransition(
  motionKey: string,
  active = true,
  duration: number = motionTiming.page,
  distance = 4,
) {
  const ref = useRef<React.ComponentRef<typeof View> | null>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const node = ref.current as unknown as HTMLElement | null;
    if (!node) return;
    running.get(node)?.cancel();
    if (!active || reduced || document.hidden || !node.animate) return;
    const animation = node.animate(
      [
        { opacity: 0.88, transform: `translateY(${distance}px)` },
        { opacity: 1, transform: "translateY(0px)" },
      ],
      { duration, easing: motionEase },
    );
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
  }, [motionKey, active, reduced, duration, distance]);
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
      { opacity: 1, transform: "translateY(0px)" },
      { opacity: 0, transform: "translateY(4px)" },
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
  ...props
}: ViewProps & {
  motionKey: string;
  active?: boolean;
  duration?: number;
  distance?: number;
}) {
  const ref = useSurfaceTransition(motionKey, active, duration, distance);
  return <View ref={ref} {...props} />;
}
