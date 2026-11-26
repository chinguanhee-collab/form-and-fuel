import React from "react";
import { Circle, G, Line, Rect } from "react-native-svg";
import type { PoseProp } from "./exercise-poses";

const FRAME = "#6b706b";
const FRAME_EDGE = "#454944";
const PAD = "#2d302d";
const PAD_EDGE = "#1d1f1d";
const MAT = "#9ea39b";

export function MotionProp({ prop }: { prop?: PoseProp }) {
  if (!prop) return null;
  switch (prop) {
    case "flatBench":
      return (
        <G>
          <Rect x={74} y={226} width={8} height={48} rx={1.5} fill={FRAME} stroke={FRAME_EDGE} strokeWidth={0.8} />
          <Rect x={190} y={226} width={8} height={48} rx={1.5} fill={FRAME} stroke={FRAME_EDGE} strokeWidth={0.8} />
          <Rect x={62} y={216} width={144} height={11} rx={4} fill={PAD} stroke={PAD_EDGE} strokeWidth={0.9} />
        </G>
      );
    case "inclineBench":
      return (
        <G>
          <Line x1={96} y1={134} x2={150} y2={206} stroke={PAD} strokeWidth={11} strokeLinecap="round" />
          <Rect x={138} y={205} width={52} height={10} rx={3} fill={PAD} stroke={PAD_EDGE} strokeWidth={0.8} />
          <Line x1={116} y1={164} x2={98} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={174} y1={215} x2={182} y2={274} stroke={FRAME} strokeWidth={6} />
        </G>
      );
    case "seatedBench":
      return (
        <G>
          <Line x1={103} y1={88} x2={103} y2={180} stroke={FRAME} strokeWidth={8} />
          <Line x1={100} y1={183} x2={178} y2={183} stroke={FRAME} strokeWidth={8} />
          <Line x1={108} y1={183} x2={108} y2={272} stroke={FRAME} strokeWidth={5} />
          <Line x1={170} y1={183} x2={170} y2={272} stroke={FRAME} strokeWidth={5} />
        </G>
      );
    case "preacherBench":
      return (
        <G>
          <Rect x={92} y={190} width={50} height={9} rx={3} fill={PAD} />
          <Line x1={116} y1={199} x2={116} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={154} y1={136} x2={190} y2={174} stroke={PAD} strokeWidth={10} strokeLinecap="round" />
          <Line x1={172} y1={162} x2={172} y2={274} stroke={FRAME} strokeWidth={6} />
        </G>
      );
    case "pullupBar":
      return (
        <G>
          <Line x1={68} y1={24} x2={232} y2={24} stroke={FRAME_EDGE} strokeWidth={6} strokeLinecap="round" />
          <Line x1={74} y1={24} x2={74} y2={274} stroke={FRAME} strokeWidth={4} opacity={0.45} />
          <Line x1={226} y1={24} x2={226} y2={274} stroke={FRAME} strokeWidth={4} opacity={0.45} />
        </G>
      );
    case "assistedPullupMachine":
      return (
        <G>
          <Line x1={74} y1={26} x2={224} y2={26} stroke={FRAME_EDGE} strokeWidth={6} strokeLinecap="round" />
          <Line x1={82} y1={26} x2={82} y2={274} stroke={FRAME} strokeWidth={5} opacity={0.55} />
          <Rect x={120} y={208} width={68} height={9} rx={3} fill={PAD} opacity={0.75} />
        </G>
      );
    case "highCable":
      return (
        <G>
          <Rect x={42} y={16} width={10} height={258} rx={2} fill={FRAME} opacity={0.55} />
          <Circle cx={52} cy={38} r={7} fill={PAD} stroke={FRAME_EDGE} strokeWidth={1.2} />
          <Rect x={244} y={16} width={10} height={258} rx={2} fill={FRAME} opacity={0.45} />
          <Circle cx={244} cy={38} r={7} fill={PAD} stroke={FRAME_EDGE} strokeWidth={1.2} />
        </G>
      );
    case "midCable":
      return (
        <G>
          <Rect x={42} y={24} width={9} height={250} rx={2} fill={FRAME} opacity={0.45} />
          <Circle cx={52} cy={120} r={6} fill={PAD} />
          <Rect x={248} y={24} width={9} height={250} rx={2} fill={FRAME} opacity={0.45} />
          <Circle cx={248} cy={120} r={6} fill={PAD} />
        </G>
      );
    case "lowCable":
      return (
        <G>
          <Rect x={42} y={32} width={9} height={242} rx={2} fill={FRAME} opacity={0.45} />
          <Circle cx={52} cy={250} r={6} fill={PAD} />
          <Rect x={248} y={32} width={9} height={242} rx={2} fill={FRAME} opacity={0.45} />
          <Circle cx={248} cy={250} r={6} fill={PAD} />
        </G>
      );
    case "cableRowBench":
      return (
        <G>
          <Rect x={82} y={214} width={96} height={10} rx={3} fill={PAD} />
          <Line x1={96} y1={224} x2={96} y2={274} stroke={FRAME} strokeWidth={5} />
          <Line x1={164} y1={224} x2={164} y2={274} stroke={FRAME} strokeWidth={5} />
          <Line x1={224} y1={232} x2={244} y2={266} stroke={FRAME_EDGE} strokeWidth={7} strokeLinecap="round" />
          <Rect x={254} y={40} width={10} height={234} rx={2} fill={FRAME} opacity={0.55} />
          <Circle cx={254} cy={168} r={6} fill={PAD} />
        </G>
      );
    case "legExtensionMachine":
    case "seatedLegCurlMachine":
      return (
        <G>
          <Line x1={96} y1={96} x2={96} y2={182} stroke={PAD} strokeWidth={10} strokeLinecap="round" />
          <Rect x={96} y={182} width={82} height={10} rx={3} fill={PAD} />
          <Line x1={108} y1={192} x2={108} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={168} y1={192} x2={168} y2={274} stroke={FRAME} strokeWidth={6} />
        </G>
      );
    case "lyingLegCurlMachine":
      return (
        <G>
          <Rect x={66} y={212} width={154} height={11} rx={4} fill={PAD} />
          <Line x1={82} y1={223} x2={82} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={202} y1={223} x2={202} y2={274} stroke={FRAME} strokeWidth={6} />
        </G>
      );
    case "legPressMachine":
      return (
        <G>
          <Line x1={58} y1={154} x2={112} y2={220} stroke={PAD} strokeWidth={11} strokeLinecap="round" />
          <Line x1={94} y1={208} x2={94} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={194} y1={90} x2={252} y2={148} stroke={FRAME_EDGE} strokeWidth={9} strokeLinecap="round" />
          <Line x1={146} y1={274} x2={256} y2={164} stroke={FRAME} strokeWidth={5} opacity={0.55} />
        </G>
      );
    case "chestPressMachine":
      return (
        <G>
          <Line x1={98} y1={94} x2={98} y2={184} stroke={PAD} strokeWidth={10} strokeLinecap="round" />
          <Rect x={98} y={184} width={78} height={10} rx={3} fill={PAD} />
          <Line x1={108} y1={194} x2={108} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={166} y1={194} x2={166} y2={274} stroke={FRAME} strokeWidth={6} />
          <Rect x={70} y={48} width={10} height={226} rx={2} fill={FRAME} opacity={0.5} />
        </G>
      );
    case "abCrunchMachine":
      return (
        <G>
          <Line x1={98} y1={96} x2={98} y2={184} stroke={PAD} strokeWidth={10} strokeLinecap="round" />
          <Rect x={98} y={184} width={78} height={10} rx={3} fill={PAD} />
          <Line x1={108} y1={194} x2={108} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={166} y1={194} x2={166} y2={274} stroke={FRAME} strokeWidth={6} />
        </G>
      );
    case "captainChair":
      return (
        <G>
          <Rect x={98} y={92} width={10} height={86} rx={3} fill={PAD} />
          <Rect x={108} y={146} width={66} height={9} rx={3} fill={PAD} />
          <Line x1={102} y1={92} x2={102} y2={274} stroke={FRAME} strokeWidth={6} />
          <Line x1={170} y1={155} x2={170} y2={274} stroke={FRAME} strokeWidth={5} />
        </G>
      );
    case "step":
      return (
        <G>
          <Rect x={156} y={230} width={68} height={44} rx={4} fill={PAD} stroke={PAD_EDGE} strokeWidth={1} />
          <Line x1={160} y1={234} x2={220} y2={234} stroke="#4a4f4a" strokeWidth={1.2} />
        </G>
      );
    case "calfBlock":
      return (
        <G>
          <Rect x={144} y={258} width={44} height={16} rx={3} fill={PAD} stroke={PAD_EDGE} strokeWidth={0.9} />
        </G>
      );
    case "seatedCalfMachine":
      return (
        <G>
          <Rect x={96} y={184} width={68} height={10} rx={3} fill={PAD} />
          <Line x1={112} y1={194} x2={112} y2={274} stroke={FRAME} strokeWidth={6} />
          <Rect x={176} y={258} width={42} height={16} rx={3} fill={PAD} />
          <Line x1={180} y1={170} x2={238} y2={170} stroke={FRAME_EDGE} strokeWidth={5} />
        </G>
      );
    case "stabilityBall":
      return (
        <Circle cx={216} cy={234} r={39} fill="#8d9590" stroke={FRAME_EDGE} strokeWidth={1.4} opacity={0.75} />
      );
    case "inclineBox":
      return (
        <G>
          <Rect x={194} y={202} width={62} height={72} rx={4} fill={PAD} stroke={PAD_EDGE} strokeWidth={1} />
          <Line x1={198} y1={206} x2={252} y2={206} stroke="#4a4f4a" strokeWidth={1.2} />
        </G>
      );
    case "rack":
      return (
        <G>
          <Rect x={96} y={40} width={7} height={234} rx={1.5} fill={FRAME} opacity={0.55} />
          <Rect x={198} y={40} width={7} height={234} rx={1.5} fill={FRAME} opacity={0.4} />
          <Line x1={96} y1={196} x2={205} y2={196} stroke={FRAME_EDGE} strokeWidth={4} opacity={0.45} />
        </G>
      );
    case "mat":
      return (
        <Rect x={34} y={268} width={232} height={6} rx={3} fill={MAT} opacity={0.75} />
      );
    default:
      return null;
  }
}
