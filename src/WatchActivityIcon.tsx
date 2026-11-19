import React from "react";
import { View } from "react-native";
import {
  Activity,
  Bike,
  Flame,
  Goal,
  HeartPulse,
  Kayak,
  Mountain,
  Snowflake,
  Volleyball,
  Zap,
} from "lucide-react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import { watchExerciseTypeName, type WatchWorkout } from "./health-workouts";
import { metricPalette } from "./metric-palette";

type IconProps = { size?: number; color: string; strokeWidth?: number };

type Tone = {
  color: string;
  bg: string;
  border: string;
};

const TONES = {
  strength: {
    color: metricPalette.training,
    bg: "#2b1b1d",
    border: "#4a292d",
  },
  walk: {
    color: metricPalette.protein,
    bg: "#1a2820",
    border: "#2d4637",
  },
  run: {
    color: metricPalette.workoutBurn,
    bg: "#2a2018",
    border: "#493627",
  },
  cycle: {
    color: metricPalette.weight,
    bg: "#1a232e",
    border: "#2c3d52",
  },
  racket: {
    color: metricPalette.nutrition,
    bg: "#292317",
    border: "#473c26",
  },
  water: {
    color: metricPalette.heartRate,
    bg: "#172628",
    border: "#284245",
  },
  mind: {
    color: metricPalette.sleep,
    bg: "#231e2c",
    border: "#3d334d",
  },
} as const satisfies Record<string, Tone>;

function BarbellIcon({ size = 20, color, strokeWidth = 1.9 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Line x1={2.5} y1={12} x2={21.5} y2={12} />
        <Rect x={4.5} y={8} width={2.5} height={8} rx={1} fill={color} />
        <Rect x={17} y={8} width={2.5} height={8} rx={1} fill={color} />
        <Line x1={8.5} y1={9.5} x2={8.5} y2={14.5} />
        <Line x1={15.5} y1={9.5} x2={15.5} y2={14.5} />
      </G>
    </Svg>
  );
}

function WalkerIcon({ size = 20, color, strokeWidth = 1.9 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Circle cx={13} cy={4.5} r={2} fill={color} stroke="none" />
        <Path d="M12.5 8.5 11 13.5l-3 2.5-1.5 4" />
        <Path d="m11 13.5 3.5 2 1.5 4.5" />
        <Path d="m9 11 3.5-2.5 3 2 2-1" />
      </G>
    </Svg>
  );
}

function RunnerIcon({ size = 20, color, strokeWidth = 1.9 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Circle cx={16} cy={4.5} r={2} fill={color} stroke="none" />
        <Path d="m6 10.5 3.5-2.5 4.5 1 2.5 3.5h3.5" />
        <Path d="m13.5 9-3.5 5.5 4 2.5v4" />
        <Path d="m10 14.5-3.5 3.5H3" />
      </G>
    </Svg>
  );
}

function SwimmerIcon({ size = 20, color, strokeWidth = 1.9 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Circle cx={16.5} cy={7} r={2} fill={color} stroke="none" />
        <Path d="m5 12 4.5-3.5 4.5 2.5 3-1.5" />
        <Path d="M2.5 16.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0" />
        <Path d="M2.5 20c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0" />
      </G>
    </Svg>
  );
}

function ShuttlecockIcon({ size = 20, color, strokeWidth = 1.7 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M8 13 3.5 5.5 7 6.5 8 3l3 2.5L14 3l1 3.5 3.5-1L14 13z" />
        <Path d="M8.5 13h7l-1 4a3.2 3.2 0 0 1-5 0z" fill={color} />
      </G>
    </Svg>
  );
}

function RacketIcon({ size = 20, color, strokeWidth = 1.8 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      >
        <Ellipse cx={14} cy={8.5} rx={4.8} ry={6.5} transform="rotate(35 14 8.5)" />
        <Path d="m10 14.5-5.5 6" />
        <Circle cx={18.5} cy={17.5} r={2} fill={color} stroke="none" />
      </G>
    </Svg>
  );
}

function YogaIcon({ size = 20, color, strokeWidth = 1.9 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Circle cx={12} cy={5} r={2} fill={color} stroke="none" />
        <Path d="M12 9v5" />
        <Path d="M7 11.5c1.5-1.5 3-2 5-2s3.5.5 5 2" />
        <Path d="M5.5 18c2-1.5 4.2-2.5 6.5-2.5s4.5 1 6.5 2.5" />
        <Path d="M8.5 19.5h7" />
      </G>
    </Svg>
  );
}

const activities: readonly [RegExp, React.ComponentType<IconProps>, Tone][] = [
  [/\bbadminton\b/, ShuttlecockIcon, TONES.racket],
  [
    /\b(?:tennis|pickleball|squash|racquetball|padel|ping pong|table tennis)\b/,
    RacketIcon,
    TONES.racket,
  ],
  [
    /\b(?:strength|weights?|weightlifting|lifting|calisthenics|resistance|bodybuilding|gym|functional)\b/,
    BarbellIcon,
    TONES.strength,
  ],
  [/\b(?:walk|walking|steps)\b/, WalkerIcon, TONES.walk],
  [/\b(?:run|running|jog|jogging|treadmill|sprint)\b/, RunnerIcon, TONES.run],
  [/\b(?:hike|hiking|climb|climbing|trail)\b/, Mountain, TONES.walk],
  [/\b(?:bike|biking|bicycle|cycling|spinning)\b/, Bike, TONES.cycle],
  [/\b(?:swim|swimming|pool)\b/, SwimmerIcon, TONES.water],
  [/\b(?:row|rowing|kayaking|canoeing|paddle)\b/, Kayak, TONES.water],
  [
    /\b(?:yoga|pilates|stretch|stretching|mobility|recovery)\b/,
    YogaIcon,
    TONES.mind,
  ],
  [/\b(?:hiit|intervals?|circuit|crossfit|boot ?camp)\b/, Zap, TONES.strength],
  [/\b(?:boxing|kickboxing|martial|mma|cardio)\b/, Flame, TONES.strength],
  [/\b(?:football|soccer|hockey|rugby)\b/, Goal, TONES.run],
  [/\b(?:volleyball|basketball|handball)\b/, Volleyball, TONES.run],
  [/\b(?:skiing|snowboarding|skating)\b/, Snowflake, TONES.cycle],
];

function IconBadge({
  tone,
  children,
}: {
  tone: Tone;
  children: React.ReactNode;
}) {
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: tone.bg,
        borderWidth: 1,
        borderColor: tone.border,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {children}
    </View>
  );
}

export function WatchActivityIcon({ workout }: { workout: WatchWorkout }) {
  const name = (watchExerciseTypeName(workout.exerciseType) || workout.title)
    .toLowerCase()
    .replace(/[_-]/g, " ");
  const match = activities.find(([pattern]) => pattern.test(name));
  const Icon = match?.[1] ?? Activity;
  const tone = match?.[2] ?? TONES.strength;
  return (
    <IconBadge tone={tone}>
      <Icon size={19} color={tone.color} strokeWidth={1.9} />
    </IconBadge>
  );
}

export function WatchRestingHeartIcon() {
  return (
    <IconBadge tone={TONES.water}>
      <HeartPulse size={19} color={TONES.water.color} strokeWidth={1.9} />
    </IconBadge>
  );
}
