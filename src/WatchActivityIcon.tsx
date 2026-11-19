import React from "react";
import { View } from "react-native";
import {
  Activity,
  Bike,
  Dumbbell,
  Footprints,
  Goal,
  HeartPulse,
  Kayak,
  Mountain,
  PersonStanding,
  Snowflake,
  Volleyball,
  Waves,
  Zap,
} from "lucide-react-native";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import { watchExerciseTypeName, type WatchWorkout } from "./health-workouts";
import { metricPalette } from "./metric-palette";
import { C } from "./ui";

function Shuttlecock() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <G fill="none" stroke={C.ink} strokeWidth={1.7} strokeLinejoin="round">
        <Path d="M8 13 3 5l4 1 1-4 3 3 3-3 1 4 4-1-5 10z" />
        <Path d="m7 6 4 8m0-9 1 9m3-8-2 8m-5-1-1 3a3.6 3.6 0 0 0 7 2l1-3" />
      </G>
    </Svg>
  );
}

function Racket() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <G fill="none" stroke={C.ink} strokeWidth={1.8} strokeLinecap="round">
        <Ellipse cx={14} cy={9} rx={5} ry={7} transform="rotate(35 14 9)" />
        <Path d="m10 15-6 7" />
      </G>
    </Svg>
  );
}

function Runner() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={C.ink}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Circle cx={16} cy={4} r={2} />
        <Path d="m5 10 4-3 5 1 3 4h4m-7-4-4 7 5 3v4m-5-7-3 4H2" />
      </G>
    </Svg>
  );
}

const activities = [
  [/\bbadminton\b/, Shuttlecock],
  [/\b(?:tennis|pickleball|squash|racquetball|padel|ping pong)\b/, Racket],
  [
    /\b(?:strength|weights?|weightlifting|lifting|calisthenics|resistance|bodybuilding)\b/,
    Dumbbell,
  ],
  [/\b(?:walk|walking|steps)\b/, Footprints],
  [/\b(?:run|running|jog|jogging|treadmill)\b/, Runner],
  [/\b(?:hike|hiking|climb|climbing)\b/, Mountain],
  [/\b(?:bike|biking|bicycle|cycling|spinning)\b/, Bike],
  [/\b(?:swim|swimming)\b/, Waves],
  [/\b(?:row|rowing|kayaking|canoeing)\b/, Kayak],
  [/\b(?:yoga|pilates|stretch|stretching)\b/, PersonStanding],
  [/\b(?:hiit|intervals?|circuit)\b/, Zap],
  [/\b(?:football|soccer|hockey)\b/, Goal],
  [/\b(?:volleyball|basketball)\b/, Volleyball],
  [/\b(?:skiing|snowboarding|skating)\b/, Snowflake],
] as const;

export function WatchActivityIcon({ workout }: { workout: WatchWorkout }) {
  const name = (watchExerciseTypeName(workout.exerciseType) || workout.title)
    .toLowerCase()
    .replace(/[_-]/g, " ");
  const Icon =
    activities.find(([pattern]) => pattern.test(name))?.[1] ?? Activity;
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: C.raised,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon size={20} color={C.ink} strokeWidth={1.8} />
    </View>
  );
}

export function WatchRestingHeartIcon() {
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: C.raised,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <HeartPulse size={20} color={metricPalette.heartRate} strokeWidth={1.8} />
    </View>
  );
}
