import React, { memo, useId, useImperativeHandle, useRef } from "react";
import { Platform } from "react-native";
import {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Use,
} from "react-native-svg";
import { AnatomyRig, trainingFocus, TrainingRegion } from "./anatomy-rig";
import { anatomyFrame } from "./anatomy-frame";

// Original articulated vector atlas. Muscle surfaces stay attached to their
// respective bones; only the small transform hierarchy changes during playback.
// Gradients shade the anatomical material, not interface backgrounds or controls.
const Atlas = memo(function Atlas({
  prefix,
  id,
}: {
  prefix: string;
  id: string;
}) {
  const fill = (region?: TrainingRegion) =>
    `url(#${prefix}-${region && trainingFocus[id].regions.includes(region) ? "target" : "tissue"})`;
  const edge = "#686760",
    tendon = "#deddd6",
    fibre = "#eee9e2";
  const muscle = (d: string, region?: TrainingRegion) => (
    <Path d={d} fill={fill(region)} stroke={edge} strokeWidth={0.55} />
  );
  return (
    <Defs>
      <LinearGradient
        id={`${prefix}-tissue`}
        x1="0%"
        y1="0%"
        x2="100%"
        y2="15%"
      >
        <Stop offset="0" stopColor="#6f716d" />
        <Stop offset="0.42" stopColor="#b9bab2" />
        <Stop offset="0.72" stopColor="#cbccc3" />
        <Stop offset="1" stopColor="#858880" />
      </LinearGradient>
      <LinearGradient
        id={`${prefix}-target`}
        x1="0%"
        y1="0%"
        x2="100%"
        y2="30%"
      >
        <Stop offset="0" stopColor="#9c302b" />
        <Stop offset="0.4" stopColor="#d94c3e" />
        <Stop offset="0.7" stopColor="#f07861" />
        <Stop offset="1" stopColor="#b43e35" />
      </LinearGradient>
      <LinearGradient id={`${prefix}-metal`} x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#737776" />
        <Stop offset="0.45" stopColor="#e1e3df" />
        <Stop offset="1" stopColor="#6b706f" />
      </LinearGradient>

      <G id={`${prefix}-torso`}>
        <Path
          d="M-9 -6 Q-19 -3 -19 15 Q-17 35 -11 52 L-10 68 Q-15 78 -8 85 L8 85 Q16 80 12 65 L11 50 Q19 33 20 18 Q23 2 9 -6 Z"
          fill={tendon}
          stroke={edge}
          strokeWidth={0.8}
        />
        {muscle(
          "M-6 -4 Q-18 2 -17 19 Q-16 36 -9 48 L-3 66 Q1 41 -1 24 Z",
          "back",
        )}
        {muscle("M2 2 Q15 -2 20 10 Q25 22 13 31 Q6 31 0 23 Z", "chest")}
        <Path
          d="M2 3 Q8 12 18 12 M2 7 Q8 16 19 16 M2 11 Q8 21 19 20 M2 16 Q7 25 17 25"
          fill="none"
          stroke={fibre}
          strokeWidth={0.6}
          opacity={0.55}
        />
        {muscle("M-3 31 Q-12 26 -15 17 Q-13 42 -5 61 L0 66 Z", "back")}
        <Path
          d="M-13 22 Q-8 33 -4 36 M-12 28 Q-8 40 -3 42 M-10 36 Q-5 46 -2 48"
          fill="none"
          stroke={fibre}
          strokeWidth={0.55}
          opacity={0.45}
        />
        {muscle("M7 34 Q15 34 15 41 L6 42 Q3 40 7 34 Z", "abs")}
        {muscle("M6 44 L14 44 L13 51 L5 51 Q3 47 6 44 Z", "abs")}
        {muscle("M5 54 L12 54 Q12 64 6 69 Q2 66 5 54 Z", "abs")}
        {muscle("M0 35 Q4 43 2 54 L3 70 L-5 66 Q-8 52 -8 42 Z", "obliques")}
        <Path
          d="M-6 42 L0 47 M-5 48 L0 53 M-4 55 L1 60 M-9 10 L-5 28 M-10 17 L-6 34"
          fill="none"
          stroke={fibre}
          strokeWidth={0.6}
          opacity={0.5}
        />
        {muscle(
          "M-10 66 Q-24 71 -22 82 Q-20 96 -6 96 Q5 93 8 81 L2 71 Z",
          "glutes",
        )}
        <Path
          d="M-13 70 Q-17 78 -7 94 M-8 72 Q-12 81 -2 92 M-3 74 Q-7 83 3 88 M-17 74 Q-21 82 -13 93"
          fill="none"
          stroke={fibre}
          strokeWidth={0.65}
          opacity={0.55}
        />
        <Path
          d="M-1 69 Q7 71 10 77 M-14 66 Q-9 63 -4 66"
          fill="none"
          stroke={tendon}
          strokeWidth={2}
        />
      </G>

      <G id={`${prefix}-head`}>
        <Path
          d="M-6 11 L-9 31 L5 35 L7 11 Z"
          fill={fill("neck")}
          stroke={edge}
          strokeWidth={0.7}
        />
        <Path
          d="M-2 12 L-5 28 M3 12 L0 29 M-7 17 L-8 28"
          stroke={tendon}
          strokeWidth={1.1}
        />
        <Path
          d="M-10 -8 Q-11 -18 1 -18 Q13 -17 13 -7 L12 -2 L16 3 Q17 5 12 6 L13 10 L10 13 Q8 19 1 17 L-7 11 L-10 3 Z"
          fill={fill()}
          stroke={edge}
          strokeWidth={0.85}
        />
        <Path
          d="M-7 -10 Q2 -17 10 -9 M-8 -5 Q1 -12 10 -6 M-7 0 Q0 -8 8 -3 M-4 6 Q3 2 11 8 M-3 9 Q3 6 10 11"
          fill="none"
          stroke={fibre}
          strokeWidth={0.55}
          opacity={0.7}
        />
        <Path
          d="M8 -2 L12 -2 M9 -4 L12 -3 M10 9 L13 9 M4 13 L8 15"
          stroke="#565851"
          strokeWidth={0.8}
        />
        <Ellipse
          cx={-2}
          cy={2}
          rx={3}
          ry={4}
          fill={tendon}
          stroke={edge}
          strokeWidth={0.6}
        />
        <Path
          d="M-3 0 Q1 -1 -1 4"
          fill="none"
          stroke={edge}
          strokeWidth={0.65}
        />
      </G>

      <G id={`${prefix}-upperArm`}>
        <Path
          d="M-6 -3 Q-12 1 -11 18 L-8 40 L-4 67 Q0 73 5 68 L9 38 Q13 18 8 4 Z"
          fill={tendon}
          stroke={edge}
          strokeWidth={0.7}
        />
        {muscle("M-1 12 Q-13 16 -11 34 Q-10 48 -3 59 L1 38 Z", "triceps")}
        {muscle("M3 14 Q11 17 11 31 Q10 44 4 56 L1 46 L1 22 Z", "biceps")}
        {muscle("M1 17 Q7 21 6 34 L1 50 L-2 38 Z", "biceps")}
        {muscle("M7 42 Q9 46 6 60 L1 65 L1 57 Z", "brachialis")}
        <Path
          d="M-7 21 Q-9 38 -2 54 M-4 21 Q-5 39 0 50 M5 20 Q9 34 3 49 M2 23 Q5 33 1 43 M7 48 L3 58"
          fill="none"
          stroke={fibre}
          strokeWidth={0.55}
          opacity={0.65}
        />
        <Path d="M-3 58 L-2 68 M2 58 L1 68" stroke={tendon} strokeWidth={1.4} />
        {muscle(
          "M-7 -5 Q5 -10 11 0 Q16 9 9 20 L1 29 Q-7 15 -10 5 Z",
          "deltoids",
        )}
        {muscle("M2 -6 Q10 -5 12 3 Q15 13 8 21 L1 29 L3 12 Z", "deltoids")}
        <Path
          d="M-5 -2 Q0 7 1 22 M-1 -3 Q5 5 5 20 M4 -2 Q12 7 8 16"
          fill="none"
          stroke={fibre}
          strokeWidth={0.6}
          opacity={0.6}
        />
      </G>

      <G id={`${prefix}-forearm`}>
        <Path
          d="M-4 -3 Q-10 1 -10 15 Q-8 37 -3 65 L4 68 Q5 41 9 16 Q10 3 4 -2 Z"
          fill={tendon}
          stroke={edge}
          strokeWidth={0.7}
        />
        {muscle("M-4 1 Q-12 10 -7 29 L-2 51 L0 28 Z", "forearms")}
        {muscle("M1 0 Q11 7 7 27 L3 49 L-1 27 Z", "forearms")}
        <Path
          d="M-6 8 L-1 43 M-3 6 L0 39 M4 7 L2 43 M-2 42 L0 66 M1 43 L2 66 M4 37 L3 64"
          stroke={fibre}
          strokeWidth={0.6}
          opacity={0.75}
        />
      </G>

      <G id={`${prefix}-thigh`}>
        <Path
          d="M-6 -3 Q-17 -2 -18 16 Q-19 36 -8 63 L-5 70 L6 70 Q15 47 16 24 Q18 7 7 -2 Z"
          fill={tendon}
          stroke={edge}
          strokeWidth={0.75}
        />
        {muscle(
          "M-6 0 Q-20 9 -15 29 Q-12 47 -6 62 L0 47 L1 17 Z",
          "hamstrings",
        )}
        {muscle("M3 -1 Q17 3 15 23 Q15 41 6 57 L0 47 L-1 20 Z", "quads")}
        {muscle("M3 4 Q12 12 9 29 L3 56 L-1 43 L-1 17 Z", "quads")}
        {muscle("M9 39 Q15 48 7 64 Q4 69 0 63 L1 54 Z", "quads")}
        <Path
          d="M-11 8 Q-17 30 -6 54 M-7 7 Q-10 30 -3 49 M5 9 Q10 27 4 48 M9 8 Q15 25 7 46 M6 50 L4 61 M1 13 L1 42"
          fill="none"
          stroke={fibre}
          strokeWidth={0.7}
          opacity={0.6}
        />
        <Path
          d="M0 0 Q-4 18 -2 39 L-5 61"
          fill="none"
          stroke={tendon}
          strokeWidth={1.4}
        />
        <Ellipse
          cx={3}
          cy={67}
          rx={4.5}
          ry={5}
          fill={tendon}
          stroke={edge}
          strokeWidth={0.55}
        />
      </G>

      <G id={`${prefix}-calf`}>
        <Path
          d="M-5 -2 L6 -1 Q13 7 10 25 L2 55 L2 70 L-5 70 L-6 51 Q-16 27 -12 13 Z"
          fill={tendon}
          stroke={edge}
          strokeWidth={0.7}
        />
        {muscle("M-5 1 Q-17 12 -12 29 L-5 48 L-1 34 L0 13 Z", "calves")}
        {muscle("M-1 2 Q-9 16 -4 31 L-2 44 L3 27 L5 9 Z", "calves")}
        {muscle("M7 4 Q12 16 5 35 L2 57 L-1 44 L3 20 Z", "calves")}
        <Path
          d="M-9 9 Q-14 24 -5 38 M-5 9 Q-9 24 -3 35 M7 10 L2 39 M-4 45 L-3 68 M0 45 L-1 69 M5 35 L1 65"
          fill="none"
          stroke={fibre}
          strokeWidth={0.65}
          opacity={0.7}
        />
      </G>

      <G id={`${prefix}-hand`}>
        <Path
          d="M-4 -2 L4 -2 L6 7 L5 15 Q3 18 2 15 L0 9 L0 17 Q-1 20 -3 17 L-4 8 L-6 12 Q-8 14 -8 11 L-6 4 Z"
          fill={fill()}
          stroke={edge}
          strokeWidth={0.7}
        />
        <Path
          d="M-2 0 L-1 8 M1 0 L2 7 M-3 8 L-1 15 M1 9 L3 15"
          fill="none"
          stroke={tendon}
          strokeWidth={0.6}
        />
      </G>

      <G id={`${prefix}-foot`}>
        <Path
          d="M-4 -4 L4 -3 Q7 0 13 1 L24 3 Q28 5 25 7 L-4 7 Q-8 5 -4 -4 Z"
          fill={fill()}
          stroke={edge}
          strokeWidth={0.7}
        />
        <Path
          d="M0 -2 Q6 4 16 4 M3 -2 Q10 3 19 5 M17 3 L18 7 M21 4 L22 7"
          fill="none"
          stroke={tendon}
          strokeWidth={0.6}
        />
      </G>

      <G id={`${prefix}-dumbbell`}>
        <Rect
          x={-19}
          y={-2}
          width={38}
          height={4}
          rx={1.5}
          fill={`url(#${prefix}-metal)`}
        />
        <Rect
          x={-17}
          y={-10}
          width={8}
          height={20}
          rx={2}
          fill="#343937"
          stroke="#666c68"
          strokeWidth={0.8}
        />
        <Rect
          x={9}
          y={-10}
          width={8}
          height={20}
          rx={2}
          fill="#343937"
          stroke="#666c68"
          strokeWidth={0.8}
        />
        <Path
          d="M-14 -9 L-14 9 M12 -9 L12 9"
          stroke="#7c817b"
          strokeWidth={1}
        />
      </G>

      <G id={`${prefix}-barbell`}>
        <Circle
          cx={0}
          cy={0}
          r={24}
          fill="#323634"
          stroke="#1b1d1c"
          strokeWidth={1.6}
        />
        <Circle
          cx={0}
          cy={0}
          r={19}
          fill="none"
          stroke="#535854"
          strokeWidth={1.1}
        />
        <Circle
          cx={0}
          cy={0}
          r={10.5}
          fill="#414542"
          stroke="#252826"
          strokeWidth={1}
        />
        <Circle
          cx={0}
          cy={0}
          r={4.2}
          fill={`url(#${prefix}-metal)`}
          stroke="#3e4240"
          strokeWidth={0.9}
        />
      </G>
    </Defs>
  );
});

export type AnatomicalFigureHandle = { draw: (rig: AnatomyRig) => void };
export const AnatomicalFigure = memo(function AnatomicalFigure({
  id,
  rig,
  ref,
}: {
  id: string;
  rig: AnatomyRig;
  ref?: React.Ref<AnatomicalFigureHandle>;
}) {
  const prefix = `atlas${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const nodes = useRef<Record<string, SVGElement>>({});
  const frame = anatomyFrame(id, rig);
  const capture = (key: string) => (node: unknown) => {
    if (Platform.OS !== "web") return;
    const element = (
      node as { elementRef?: { current: SVGElement | null } } | null
    )?.elementRef?.current;
    if (element) nodes.current[key] = element;
    else delete nodes.current[key];
  };
  useImperativeHandle(
    ref,
    () => ({
      draw(next) {
        if (Platform.OS !== "web") return;
        for (const [key, attributes] of Object.entries(
          anatomyFrame(id, next),
        )) {
          const node = nodes.current[key];
          if (node)
            for (const [name, value] of Object.entries(attributes))
              node.setAttribute(name, value);
        }
        const cable = nodes.current.cable;
        if (cable && next.cableAnchor) {
          cable.setAttribute("x1", String(next.cableAnchor[0]));
          cable.setAttribute("y1", String(next.cableAnchor[1]));
          cable.setAttribute("x2", String(next.wrist[0]));
          cable.setAttribute("y2", String(next.wrist[1]));
        }
      },
    }),
    [id],
  );
  const atlasPart = (part: string, key: string, testID?: string) => (
    <Use
      ref={capture(key)}
      href={`#${prefix}-${part}`}
      transform={frame[key].transform}
      testID={testID}
    />
  );
  const limb = (far = false) => {
    const side = far ? "far" : "near";
    return (
      <G opacity={far ? 0.52 : 1}>
        {atlasPart("thigh", `${side}-thigh`)}
        {atlasPart("calf", `${side}-calf`)}
        {id !== "pushUp" && (
          <Path
            ref={capture(`${side}-connector`)}
            d={frame[`${side}-connector`].d}
            fill={`url(#${prefix}-tissue)`}
            stroke="#686760"
            strokeWidth={0.7}
          />
        )}
        {atlasPart("foot", `${side}-foot`)}
      </G>
    );
  };
  const arm = (far = false) => (
    <G
      opacity={far ? 0.44 : 1}
      transform={far ? "translate(-6 -2)" : undefined}
    >
      {atlasPart("upperArm", `${far ? "far" : "near"}-upperArm`)}
      {atlasPart(
        "forearm",
        `${far ? "far" : "near"}-forearm`,
        far ? undefined : "anatomy-moving-forearm",
      )}
      {atlasPart("hand", `${far ? "far" : "near"}-hand`)}
      {rig.weight &&
        (id === "barbellBench" || rig.barbell
          ? !far && atlasPart("barbell", "near-dumbbell")
          : (!rig.farArm || !far) &&
            atlasPart("dumbbell", `${far ? "far" : "near"}-dumbbell`))}
    </G>
  );
  return (
    <G>
      <Atlas prefix={prefix} id={id} />
      {rig.cableAnchor && (
        <Line
          ref={capture("cable")}
          x1={rig.cableAnchor[0]}
          y1={rig.cableAnchor[1]}
          x2={rig.wrist[0]}
          y2={rig.wrist[1]}
          stroke="#4b504c"
          strokeWidth={1.8}
          strokeDasharray="4 2"
        />
      )}
      {rig.farLeg ? (
        limb(true)
      ) : (
        <G transform="translate(-8 -2)">{limb(true)}</G>
      )}
      {arm(true)}
      {atlasPart("torso", "torso", "anatomy-moving-torso")}
      {atlasPart("head", "head")}
      {limb()}
      {arm()}
    </G>
  );
});
