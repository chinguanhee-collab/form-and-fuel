import {
  bentJoint,
  benchSupineLegs,
  composePose,
  deg,
  lerp,
  Point,
  Pose,
  reach,
  seatedLegs,
  standingLegs,
} from "./pose-helpers";

// 38 Upper Body exercises: Chest (7), Shoulders (7), Back (10),
// Biceps (6), Triceps (4), Forearms (4).
export const upperBodyPoses: Record<string, (phase: number) => Pose> = {
  // === CHEST (7) ===
  flatPress(phase): Pose {
    const shoulder: Point = [110, 200];
    const { hip, knee, ankle, toe } = benchSupineLegs(178, 206);
    const elbow = reach(shoulder, 42, lerp(deg(-82), deg(25), phase));
    const wrist = reach(elbow, 44, lerp(deg(-88), deg(-86), phase));
    return composePose({
      head: [84, 203],
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      prop: "flatBench",
      framing: "bench",
    });
  },

  inclinePress(phase): Pose {
    const hip: Point = [148, 198];
    const shoulder = reach(hip, 74, deg(-132));
    const head = reach(shoulder, 26, deg(-126));
    const knee = reach(hip, 52, deg(14));
    const ankle = reach(knee, 54, deg(86));
    const toe: Point = [ankle[0] + 20, ankle[1] + 2];
    const elbow = reach(shoulder, 42, lerp(deg(-84), deg(24), phase));
    const wrist = reach(elbow, 44, deg(-88));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      prop: "inclineBench",
      framing: "tall",
    });
  },

  inclineDbFly(phase): Pose {
    const hip: Point = [148, 198];
    const shoulder = reach(hip, 74, deg(-132));
    const head = reach(shoulder, 26, deg(-126));
    const knee = reach(hip, 52, deg(14));
    const ankle = reach(knee, 54, deg(86));
    const toe: Point = [ankle[0] + 20, ankle[1] + 2];
    const elbow = reach(shoulder, 42, lerp(deg(-78), deg(16), phase));
    const wrist = reach(elbow, 42, lerp(deg(-72), deg(-6), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: shoulder,
      weight: wrist,
      prop: "inclineBench",
      framing: "tall",
    });
  },

  parallelBarDip(phase): Pose {
    const hand: Point = [150, 148];
    const shoulder: Point = [154 + 12 * phase, 78 + 38 * phase];
    const elbow = bentJoint(shoulder, hand, 42, 42, -1);
    const hip = reach(shoulder, 74, lerp(deg(98), deg(108), phase));
    const head = reach(shoulder, 26, lerp(deg(-82), deg(-70), phase));
    const knee = reach(hip, 54, deg(94));
    const ankle = reach(knee, 52, deg(152));
    const toe = reach(ankle, 16, deg(86));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: hand,
      joint: elbow,
      unplanted: true,
      prop: "captainChair",
      framing: "tall",
    });
  },

  kneePushup(phase): Pose {
    const knee: Point = [86, 260];
    const angle = lerp(deg(-26), deg(-6), phase);
    const hip = reach(knee, 56, angle);
    const shoulder = reach(hip, 72, angle);
    const head = reach(shoulder, 25, angle);
    const ankle = reach(knee, 48, deg(-156));
    const toe = reach(ankle, 16, deg(115));
    const hand: Point = [208, 265];
    const elbow = bentJoint(shoulder, hand, 46, 46, 1);
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: hand,
      joint: elbow,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  inclinePushup(phase): Pose {
    const ankle: Point = [62, 252];
    const toe: Point = [52, 266];
    const angle = lerp(deg(-42), deg(-28), phase);
    const knee = reach(ankle, 56, angle);
    const hip = reach(knee, 58, angle);
    const shoulder = reach(hip, 70, angle);
    const head = reach(shoulder, 25, angle);
    const hand: Point = [212, 198];
    const elbow = bentJoint(shoulder, hand, 46, 46, 1);
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: hand,
      joint: elbow,
      unplanted: true,
      prop: "inclineBox",
      framing: "tall",
    });
  },

  machineChestPress(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(120, 179);
    const shoulder = reach(hip, 74, deg(-94));
    const head = reach(shoulder, 28, deg(-92));
    const elbow = reach(shoulder, 43, lerp(deg(68), deg(5), phase));
    const wrist = reach(elbow, 43, lerp(deg(-4), deg(-2), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      prop: "chestPressMachine",
      framing: "tall",
    });
  },

  cableChestFly(phase): Pose {
    const hip: Point = [148, 158];
    const shoulder = reach(hip, 74, deg(-80));
    const head = reach(shoulder, 26, deg(-82));
    const knee = reach(hip, 54, deg(64));
    const ankle = reach(knee, 54, deg(86));
    const toe: Point = [ankle[0] + 20, ankle[1]];
    const fKnee = reach([142, 158], 54, deg(112));
    const fAnkle = reach(fKnee, 54, deg(112));
    const fToe: Point = [fAnkle[0] + 18, fAnkle[1]];
    const elbow = reach(shoulder, 44, lerp(deg(102), deg(12), phase));
    const wrist = reach(elbow, 44, lerp(deg(48), deg(-8), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip: [142, 158], knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [48, 110],
      prop: "midCable",
      framing: "tall",
    });
  },

  closePushup(phase): Pose {
    const ankle: Point = [66, 252];
    const toe: Point = [56, 266];
    const angle = lerp(deg(-40), deg(-25), phase);
    const knee = reach(ankle, 56, angle);
    const hip = reach(knee, 58, angle);
    const shoulder = reach(hip, 70, angle);
    const head = reach(shoulder, 25, angle);
    const hand: Point = [206, 200];
    const elbow = bentJoint(shoulder, hand, 46, 46, 1);
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: hand,
      joint: elbow,
      unplanted: true,
      prop: "inclineBox",
      framing: "tall",
    });
  },

  // === SHOULDERS (7) ===
  lateralRaise(phase): Pose {
    const legs = standingLegs(140, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 44, lerp(deg(84), deg(2), phase));
    const wrist = reach(elbow, 44, lerp(deg(76), deg(-4), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: shoulder,
      weight: wrist,
      framing: "tall",
    });
  },

  reverseFly(phase): Pose {
    const hip: Point = [126, 198];
    const shoulder = reach(hip, 74, deg(-48));
    const head = reach(shoulder, 25, deg(-46));
    const knee = reach(hip, 50, deg(116));
    const ankle = reach(knee, 52, deg(124));
    const toe: Point = [ankle[0] + 18, ankle[1] + 3];
    const elbow = reach(shoulder, 43, lerp(deg(86), deg(154), phase));
    const wrist = reach(elbow, 43, lerp(deg(80), deg(142), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: shoulder,
      weight: wrist,
      unplanted: true,
      prop: "inclineBench",
      framing: "tall",
    });
  },

  bandPullApart(phase): Pose {
    const legs = standingLegs(138, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 44, lerp(deg(4), deg(28), phase));
    const wrist = reach(elbow, 44, lerp(deg(-2), deg(-16), phase));
    const farElbow = reach(shoulder, 44, lerp(deg(4), deg(-22), phase));
    const farWrist = reach(farElbow, 44, lerp(deg(-2), deg(10), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      farArm: { shoulder, elbow: farElbow, wrist: farWrist },
      joint: shoulder,
      cableAnchor: farWrist,
      framing: "tall",
    });
  },

  standingDbPress(phase): Pose {
    const legs = standingLegs(140, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 27, deg(-90));
    const elbow = reach(shoulder, 40, lerp(deg(24), deg(-78), phase));
    const wrist = reach(elbow, 42, deg(-90));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      framing: "tall",
    });
  },

  cableLateralRaise(phase): Pose {
    const legs = standingLegs(148, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 44, lerp(deg(102), deg(6), phase));
    const wrist = reach(elbow, 44, lerp(deg(92), deg(-4), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: shoulder,
      cableAnchor: [54, 250],
      prop: "lowCable",
      framing: "tall",
    });
  },

  cableFacePull(phase): Pose {
    const legs = standingLegs(168, 159);
    const shoulder = reach(legs.hip, 76, deg(-95));
    const head = reach(shoulder, 28, deg(-92));
    const elbow = reach(shoulder, 43, lerp(deg(-174), deg(-118), phase));
    const wrist = reach(elbow, 43, lerp(deg(-178), deg(-34), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [52, 92],
      prop: "highCable",
      framing: "tall",
    });
  },

  proneWRaise(phase): Pose {
    const ankle: Point = [36, 260];
    const toe: Point = [24, 264];
    const knee = reach(ankle, 52, deg(-3));
    const hip = reach(knee, 54, deg(-3));
    const torsoAngle = lerp(deg(-4), deg(-15), phase);
    const shoulder = reach(hip, 70, torsoAngle);
    const head = reach(shoulder, 24, torsoAngle - deg(6));
    const elbow = reach(shoulder, 38, lerp(deg(34), deg(-146), phase));
    const wrist = reach(elbow, 38, lerp(deg(-8), deg(-54), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: shoulder,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  // === BACK (10) ===
  pulldown(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(128, 182);
    const shoulder = reach(hip, 74, lerp(deg(-90), deg(-102), phase));
    const head = reach(shoulder, 27, deg(-90));
    const elbow = reach(shoulder, 42, lerp(deg(-80), deg(62), phase));
    const wrist = reach(elbow, 43, lerp(deg(-86), deg(-72), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [148, 22],
      prop: "highCable",
      framing: "tall",
    });
  },

  row(phase): Pose {
    const hip: Point = [126, 198];
    const shoulder = reach(hip, 74, deg(-48));
    const head = reach(shoulder, 25, deg(-46));
    const knee = reach(hip, 50, deg(116));
    const ankle = reach(knee, 52, deg(124));
    const toe: Point = [ankle[0] + 18, ankle[1] + 3];
    const elbow = reach(shoulder, 43, lerp(deg(84), deg(164), phase));
    const wrist = reach(elbow, 43, lerp(deg(88), deg(96), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      unplanted: true,
      prop: "inclineBench",
      framing: "tall",
    });
  },

  shrug(phase): Pose {
    const legs = standingLegs(140, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head: Point = [shoulder[0], shoulder[1] - lerp(29, 22, phase)];
    const elbow = reach(shoulder, 44, lerp(deg(88), deg(76), phase));
    const wrist = reach(elbow, 44, lerp(deg(90), deg(102), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: shoulder,
      weight: wrist,
      framing: "tall",
    });
  },

  dbBentRow(phase): Pose {
    const ankle: Point = [128, 261];
    const knee = reach(ankle, 56, deg(-82));
    const hip = reach(knee, 58, deg(-116));
    const shoulder = reach(hip, 74, deg(-26));
    const head = reach(shoulder, 26, deg(-24));
    const elbow = reach(shoulder, 43, lerp(deg(88), deg(154), phase));
    const wrist = reach(elbow, 43, lerp(deg(90), deg(94), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      framing: "tall",
    });
  },

  pullup(phase): Pose {
    const barHand: Point = [150, 32];
    const shoulderY = lerp(112, 54, phase);
    const shoulder: Point = [148 - 6 * phase, shoulderY];
    const elbow = bentJoint(shoulder, barHand, 44, 44, 1);
    const head = reach(shoulder, 25, deg(-82));
    const hip = reach(shoulder, 72, deg(92));
    const knee = reach(hip, 52, deg(86));
    const ankle = reach(knee, 50, deg(112));
    const toe = reach(ankle, 16, deg(68));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: barHand,
      joint: elbow,
      unplanted: true,
      prop: "pullupBar",
      framing: "hanging",
    });
  },

  assistedPullup(phase): Pose {
    const barHand: Point = [154, 34];
    const shoulderY = lerp(114, 58, phase);
    const shoulder: Point = [150 - 5 * phase, shoulderY];
    const elbow = bentJoint(shoulder, barHand, 44, 44, 1);
    const head = reach(shoulder, 25, deg(-82));
    const hip = reach(shoulder, 72, deg(92));
    const knee = reach(hip, 52, deg(76));
    const ankle = reach(knee, 48, deg(164));
    const toe = reach(ankle, 16, deg(96));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: barHand,
      joint: elbow,
      unplanted: true,
      prop: "assistedPullupMachine",
      framing: "hanging",
    });
  },

  chinUp(phase): Pose {
    const barHand: Point = [150, 32];
    const shoulderY = lerp(112, 52, phase);
    const shoulder: Point = [145 - 5 * phase, shoulderY];
    const elbow = bentJoint(shoulder, barHand, 44, 44, -1);
    const head = reach(shoulder, 25, deg(-80));
    const hip = reach(shoulder, 72, deg(92));
    const knee = reach(hip, 52, deg(88));
    const ankle = reach(knee, 50, deg(110));
    const toe = reach(ankle, 16, deg(70));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: barHand,
      joint: elbow,
      unplanted: true,
      prop: "pullupBar",
      framing: "hanging",
    });
  },

  seatedCableRow(phase): Pose {
    const hip: Point = [110, 206];
    const shoulder = reach(hip, 74, lerp(deg(-78), deg(-94), phase));
    const head = reach(shoulder, 26, deg(-88));
    const knee = reach(hip, 60, deg(14));
    const ankle = reach(knee, 56, deg(38));
    const toe = reach(ankle, 18, deg(-52));
    const elbow = reach(shoulder, 44, lerp(deg(10), deg(108), phase));
    const wrist = reach(elbow, 44, lerp(deg(4), deg(10), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      unplanted: true,
      cableAnchor: [258, 168],
      prop: "cableRowBench",
      framing: "tall",
    });
  },

  oneArmDbRow(phase): Pose {
    const hip: Point = [112, 168];
    const shoulder = reach(hip, 74, deg(-8));
    const head = reach(shoulder, 25, deg(-8));
    const knee = reach(hip, 54, deg(80));
    const ankle = reach(knee, 48, deg(174));
    const toe = reach(ankle, 16, deg(110));
    const fKnee = reach([106, 170], 54, deg(104));
    const fAnkle = reach(fKnee, 52, deg(86));
    const fToe: Point = [fAnkle[0] + 18, fAnkle[1]];
    const elbow = reach(shoulder, 43, lerp(deg(90), deg(154), phase));
    const wrist = reach(elbow, 43, lerp(deg(90), deg(94), phase));
    const supportHand: Point = [190, 212];
    const farElbow = bentJoint(shoulder, supportHand, 43, 43, -1);
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip: [106, 170], knee: fKnee, ankle: fAnkle, toe: fToe },
      farArm: { shoulder, elbow: farElbow, wrist: supportHand },
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      prop: "flatBench",
      framing: "tall",
    });
  },

  standingBandRow(phase): Pose {
    const legs = standingLegs(126, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 43, lerp(deg(14), deg(110), phase));
    const wrist = reach(elbow, 43, lerp(deg(4), deg(8), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [256, 118],
      prop: "midCable",
      framing: "tall",
    });
  },

  // === BICEPS (6) ===
  inclineCurl(phase): Pose {
    const hip: Point = [148, 198];
    const shoulder = reach(hip, 74, deg(-130));
    const head = reach(shoulder, 26, deg(-124));
    const knee = reach(hip, 52, deg(14));
    const ankle = reach(knee, 54, deg(86));
    const toe: Point = [ankle[0] + 20, ankle[1] + 2];
    const elbow = reach(shoulder, 44, deg(96));
    const wrist = reach(elbow, 44, lerp(deg(84), deg(-46), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      prop: "inclineBench",
      framing: "tall",
    });
  },

  preacherCurl(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(110, 184);
    const shoulder = reach(hip, 72, deg(-76));
    const head = reach(shoulder, 26, deg(-76));
    const elbow = reach(shoulder, 45, deg(48));
    const wrist = reach(elbow, 45, lerp(deg(42), deg(-68), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      prop: "preacherBench",
      framing: "tall",
    });
  },

  cableCurl(phase): Pose {
    const legs = standingLegs(126, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 44, deg(84));
    const wrist = reach(elbow, 44, lerp(deg(68), deg(-54), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [248, 250],
      prop: "lowCable",
      framing: "tall",
    });
  },

  hammerCurl(phase): Pose {
    const legs = standingLegs(140, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 44, deg(86));
    const wrist = reach(elbow, 44, lerp(deg(76), deg(-48), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      framing: "tall",
    });
  },

  ezBarCurl(phase): Pose {
    const legs = standingLegs(140, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 44, deg(84));
    const wrist = reach(elbow, 44, lerp(deg(74), deg(-52), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      barbell: true,
      framing: "tall",
    });
  },

  dbReverseCurl(phase): Pose {
    const legs = standingLegs(140, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 44, deg(86));
    const wrist = reach(elbow, 44, lerp(deg(78), deg(-42), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      framing: "tall",
    });
  },

  // === TRICEPS (4) ===
  overheadExtension(phase): Pose {
    const hip: Point = [150, 158];
    const shoulder = reach(hip, 74, deg(-76));
    const head = reach(shoulder, 26, deg(-78));
    const knee = reach(hip, 54, deg(68));
    const ankle = reach(knee, 52, deg(86));
    const toe: Point = [ankle[0] + 20, ankle[1]];
    const fKnee = reach([142, 158], 54, deg(110));
    const fAnkle = reach(fKnee, 52, deg(112));
    const fToe: Point = [fAnkle[0] + 18, fAnkle[1]];
    const elbow = reach(shoulder, 42, deg(-62));
    const wrist = reach(elbow, 42, lerp(deg(-168), deg(-36), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip: [142, 158], knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [54, 150],
      prop: "midCable",
      framing: "tall",
    });
  },

  pushdown(phase): Pose {
    const legs = standingLegs(132, 159);
    const shoulder = reach(legs.hip, 76, deg(-86));
    const head = reach(shoulder, 28, deg(-88));
    const elbow = reach(shoulder, 44, deg(82));
    const wrist = reach(elbow, 44, lerp(deg(-36), deg(76), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [232, 34],
      prop: "highCable",
      framing: "tall",
    });
  },

  dbOverheadTriceps(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(126, 179);
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, deg(-90));
    const elbow = reach(shoulder, 42, deg(-84));
    const wrist = reach(elbow, 42, lerp(deg(148), deg(-86), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      prop: "seatedBench",
      framing: "tall",
    });
  },

  lyingDbTriceps(phase): Pose {
    const shoulder: Point = [110, 200];
    const { hip, knee, ankle, toe } = benchSupineLegs(178, 206);
    const elbow = reach(shoulder, 42, deg(-98));
    const wrist = reach(elbow, 44, lerp(deg(-92), deg(164), phase));
    return composePose({
      head: [84, 203],
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: elbow,
      weight: wrist,
      prop: "flatBench",
      framing: "bench",
    });
  },

  // === FOREARMS (4) ===
  wristCurl(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(112, 184);
    const shoulder = reach(hip, 72, deg(-76));
    const head = reach(shoulder, 26, deg(-76));
    const elbow = reach(shoulder, 44, deg(60));
    const wrist = reach(elbow, 44, lerp(deg(14), deg(-14), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: wrist,
      weight: wrist,
      prop: "flatBench",
      framing: "tall",
    });
  },

  reverseWrist(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(112, 184);
    const shoulder = reach(hip, 72, deg(-76));
    const head = reach(shoulder, 26, deg(-76));
    const elbow = reach(shoulder, 44, deg(60));
    const wrist = reach(elbow, 44, lerp(deg(18), deg(-16), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: wrist,
      weight: wrist,
      prop: "flatBench",
      framing: "tall",
    });
  },

  farmerCarry(phase): Pose {
    const stride = (phase - 0.5) * 2; // -1 to +1 walking stride
    const hip: Point = [142, 158];
    const shoulder = reach(hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const knee = reach(hip, 54, deg(90 - 20 * stride));
    const ankle = reach(knee, 52, deg(90 - 6 * stride));
    const toe: Point = [ankle[0] + 20, ankle[1]];
    const fHip: Point = [136, 158];
    const fKnee = reach(fHip, 54, deg(90 + 20 * stride));
    const fAnkle = reach(fKnee, 52, deg(90 + 6 * stride));
    const fToe: Point = [fAnkle[0] + 20, fAnkle[1]];
    const elbow = reach(shoulder, 44, deg(90 + 6 * stride));
    const wrist = reach(elbow, 44, deg(90));
    const fElbow = reach(shoulder, 44, deg(90 - 6 * stride));
    const fWrist = reach(fElbow, 44, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip: fHip, knee: fKnee, ankle: fAnkle, toe: fToe },
      farArm: { shoulder, elbow: fElbow, wrist: fWrist },
      elbow,
      wrist,
      joint: hip,
      weight: wrist,
      framing: "tall",
    });
  },

  suitcaseCarry(phase): Pose {
    const stride = (phase - 0.5) * 2;
    const hip: Point = [142, 158];
    const shoulder = reach(hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const knee = reach(hip, 54, deg(90 - 20 * stride));
    const ankle = reach(knee, 52, deg(90 - 6 * stride));
    const toe: Point = [ankle[0] + 20, ankle[1]];
    const fHip: Point = [136, 158];
    const fKnee = reach(fHip, 54, deg(90 + 20 * stride));
    const fAnkle = reach(fKnee, 52, deg(90 + 6 * stride));
    const fToe: Point = [fAnkle[0] + 20, fAnkle[1]];
    const elbow = reach(shoulder, 44, deg(90 + 4 * stride));
    const wrist = reach(elbow, 44, deg(90));
    const fElbow = reach(shoulder, 44, deg(74 - 12 * stride));
    const fWrist = reach(fElbow, 44, deg(66 - 10 * stride));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip: fHip, knee: fKnee, ankle: fAnkle, toe: fToe },
      farArm: { shoulder, elbow: fElbow, wrist: fWrist },
      elbow,
      wrist,
      joint: hip,
      weight: wrist,
      framing: "tall",
    });
  },
};
