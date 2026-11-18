import React, { useRef } from "react";
import { View, type ViewProps } from "react-native";
export function useSurfaceTransition(
  motionKey: string,
  active = true,
  duration = 160,
  distance = 4,
) {
  return useRef<React.ComponentRef<typeof View> | null>(null);
}
export function exitSurface(
  ref: React.RefObject<React.ComponentRef<typeof View> | null>,
  done: () => void,
  reduced: boolean,
) {
  done();
  return () => {};
}
export function MotionSurface({
  motionKey,
  active,
  duration,
  distance,
  ...props
}: ViewProps & {
  motionKey: string;
  active?: boolean;
  duration?: number;
  distance?: number;
}) {
  return <View {...props} />;
}
