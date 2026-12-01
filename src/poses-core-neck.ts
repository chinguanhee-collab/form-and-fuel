import {
  bentJoint,
  composePose,
  deg,
  lerp,
  Point,
  Pose,
  reach,
  seatedLegs,
  standingLegs,
} from "./pose-helpers";

// 30 Core & Neck exercises: Abs & Obliques (26) + Neck (4).
export const coreAndNeckPoses: Record<string, (phase: number) => Pose> = {
  // === ABS & OBLIQUES (26) ===
  crunch(phase): Pose {
    const hip: Point = [156, 254];
    const torsoAngle = lerp(deg(-176), deg(-140), phase);
    const shoulder = reach(hip, 72, torsoAngle);
    const head = reach(shoulder, 25, torsoAngle + deg(16) * phase);
    const ankle: Point = [238, 260];
    const knee = bentJoint(hip, ankle, 58, 56, -1);
    const elbow = reach(shoulder, 38, lerp(deg(-118), deg(-84), phase));
    const wrist = reach(elbow, 38, lerp(deg(148), deg(176), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 20, ankle[1] + 6],
      elbow,
      wrist,
      joint: hip,
      prop: "mat",
      framing: "floor",
    });
  },

  deadBug(phase): Pose {
    const shoulder: Point = [94, 248];
    const hip = reach(shoulder, 74, deg(4));
    const head: Point = [68, 250];
    const knee = reach(hip, 56, lerp(deg(-90), deg(-14), phase));
    const ankle = reach(knee, 54, lerp(deg(0), deg(-10), phase));
    const toe = reach(ankle, 16, deg(-84));
    const fKnee = reach(hip, 56, deg(-90));
    const fAnkle = reach(fKnee, 54, deg(0));
    const fToe = reach(fAnkle, 16, deg(-84));
    const elbow = reach(shoulder, 40, lerp(deg(-90), deg(-156), phase));
    const wrist = reach(elbow, 40, lerp(deg(-90), deg(-158), phase));
    const fElbow = reach(shoulder, 40, deg(-90));
    const fWrist = reach(fElbow, 40, deg(-90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      farArm: { shoulder, elbow: fElbow, wrist: fWrist },
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  sidePlank(phase): Pose {
    const ankle: Point = [60, 260];
    const toe: Point = [52, 244];
    const angle = lerp(deg(-17), deg(-14), phase);
    const knee = reach(ankle, 56, angle);
    const hip = reach(knee, 56, angle);
    const shoulder = reach(hip, 70, angle);
    const head = reach(shoulder, 25, angle);
    const elbow = reach(shoulder, 40, deg(86));
    const wrist = reach(elbow, 38, deg(10));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  pallof(phase): Pose {
    const legs = standingLegs(132, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 42, lerp(deg(76), deg(10), phase));
    const wrist = reach(elbow, 42, lerp(deg(-8), deg(-2), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [248, 120],
      prop: "midCable",
      framing: "tall",
    });
  },

  birdDog(phase): Pose {
    const knee: Point = [104, 258];
    const hip = reach(knee, 56, deg(-88));
    const shoulder = reach(hip, 72, deg(0));
    const head = reach(shoulder, 25, deg(-4));
    const ankle = reach(knee, 52, deg(174));
    const toe = reach(ankle, 16, deg(96));
    const fKnee = reach(hip, 56, lerp(deg(92), deg(176), phase));
    const fAnkle = reach(fKnee, 52, lerp(deg(174), deg(176), phase));
    const fToe = reach(fAnkle, 16, lerp(deg(96), deg(90), phase));
    const elbow = reach(shoulder, 42, lerp(deg(90), deg(-6), phase));
    const wrist = reach(elbow, 42, lerp(deg(90), deg(-4), phase));
    const fElbow = reach(shoulder, 42, deg(90));
    const fWrist = reach(fElbow, 42, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      farArm: { shoulder, elbow: fElbow, wrist: fWrist },
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  frontPlank(phase): Pose {
    const ankle: Point = [60, 250];
    const toe: Point = [50, 266];
    const angle = lerp(deg(-14), deg(-11), phase);
    const knee = reach(ankle, 56, angle);
    const hip = reach(knee, 58, angle);
    const shoulder = reach(hip, 70, angle);
    const head = reach(shoulder, 25, angle);
    const elbow = reach(shoulder, 42, deg(88));
    const wrist = reach(elbow, 40, deg(0));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  hollowHold(phase): Pose {
    const hip: Point = [152, 252];
    const shoulder = reach(hip, 72, lerp(deg(-166), deg(-158), phase));
    const head = reach(shoulder, 25, deg(-154));
    const knee = reach(hip, 56, lerp(deg(-14), deg(-20), phase));
    const ankle = reach(knee, 54, lerp(deg(-14), deg(-20), phase));
    const toe = reach(ankle, 16, deg(-46));
    const elbow = reach(shoulder, 40, deg(-158));
    const wrist = reach(elbow, 40, deg(-162));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  reverseCrunch(phase): Pose {
    const shoulder: Point = [94, 248];
    const hip = reach(shoulder, 72, lerp(deg(4), deg(-14), phase));
    const head: Point = [68, 250];
    const knee = reach(hip, 54, lerp(deg(-52), deg(-132), phase));
    const ankle = reach(knee, 52, lerp(deg(34), deg(24), phase));
    const toe = reach(ankle, 16, deg(-60));
    const elbow = reach(shoulder, 40, deg(22));
    const wrist = reach(elbow, 40, deg(6));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  supineHeelSlide(phase): Pose {
    const shoulder: Point = [86, 248];
    const hip = reach(shoulder, 74, deg(4));
    const head: Point = [60, 250];
    const ankle: Point = [lerp(222, 266, phase), 260];
    const knee = bentJoint(hip, ankle, 58, 56, -1);
    const fAnkle: Point = [222, 260];
    const fKnee = bentJoint(hip, fAnkle, 58, 56, -1);
    const elbow = reach(shoulder, 40, deg(22));
    const wrist = reach(elbow, 40, deg(4));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 18, ankle[1] + 5],
      farLeg: {
        hip,
        knee: fKnee,
        ankle: fAnkle,
        toe: [fAnkle[0] + 18, fAnkle[1] + 5],
      },
      elbow,
      wrist,
      joint: knee,
      prop: "mat",
      framing: "floor",
    });
  },

  tabletopMarch(phase): Pose {
    const shoulder: Point = [92, 248];
    const hip = reach(shoulder, 74, deg(4));
    const head: Point = [66, 250];
    const knee = reach(hip, 56, lerp(deg(-90), deg(-34), phase));
    const ankle = reach(knee, 54, lerp(deg(0), deg(48), phase));
    const toe = reach(ankle, 16, deg(-48));
    const fKnee = reach(hip, 56, deg(-90));
    const fAnkle = reach(fKnee, 54, deg(0));
    const fToe = reach(fAnkle, 16, deg(-84));
    const elbow = reach(shoulder, 40, deg(22));
    const wrist = reach(elbow, 40, deg(4));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  deadBugHeelTap(phase): Pose {
    const shoulder: Point = [94, 248];
    const hip = reach(shoulder, 74, deg(4));
    const head: Point = [68, 250];
    const knee = reach(hip, 56, lerp(deg(-90), deg(-30), phase));
    const ankle = reach(knee, 54, lerp(deg(0), deg(50), phase));
    const toe = reach(ankle, 16, deg(-54));
    const fKnee = reach(hip, 56, deg(-90));
    const fAnkle = reach(fKnee, 54, deg(0));
    const fToe = reach(fAnkle, 16, deg(-84));
    const elbow = reach(shoulder, 40, deg(-90));
    const wrist = reach(elbow, 40, deg(-90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  bentKneeSidePlank(phase): Pose {
    const knee: Point = [96, 260];
    const angle = lerp(deg(-18), deg(-15), phase);
    const hip = reach(knee, 56, angle);
    const shoulder = reach(hip, 70, angle);
    const head = reach(shoulder, 25, angle);
    const ankle = reach(knee, 50, deg(164));
    const toe = reach(ankle, 16, deg(96));
    const elbow = reach(shoulder, 40, deg(86));
    const wrist = reach(elbow, 38, deg(10));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  kneelingForearmPlank(phase): Pose {
    const knee: Point = [92, 260];
    const angle = lerp(deg(-16), deg(-13), phase);
    const hip = reach(knee, 56, angle);
    const shoulder = reach(hip, 70, angle);
    const head = reach(shoulder, 25, angle);
    const ankle = reach(knee, 50, deg(-156));
    const toe = reach(ankle, 16, deg(110));
    const elbow = reach(shoulder, 40, deg(88));
    const wrist = reach(elbow, 40, deg(0));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  bearHover(phase): Pose {
    const kneeY = lerp(246, 240, phase);
    const knee: Point = [104, kneeY];
    const hip = reach(knee, 56, deg(-88));
    const shoulder = reach(hip, 72, deg(0));
    const head = reach(shoulder, 25, deg(-4));
    const ankle = reach(knee, 52, deg(164));
    const toe: Point = [ankle[0] - 8, 266];
    const elbow = reach(shoulder, 40, deg(88));
    const wrist = reach(elbow, 40, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: knee,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  plankShoulderTap(phase): Pose {
    const ankle: Point = [56, 248];
    const toe: Point = [46, 266];
    const angle = deg(-26);
    const knee = reach(ankle, 56, angle);
    const hip = reach(knee, 56, angle);
    const shoulder = reach(hip, 70, angle);
    const head = reach(shoulder, 25, angle);
    const fHand: Point = [shoulder[0] + 4, 264];
    const fElbow = bentJoint(shoulder, fHand, 45, 45, 1);
    const elbow = reach(shoulder, 45, lerp(deg(84), deg(124), phase));
    const wrist = reach(elbow, 45, lerp(deg(88), deg(-34), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farArm: { shoulder, elbow: fElbow, wrist: fHand },
      elbow,
      wrist,
      joint: shoulder,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  sidePlankHipLift(phase): Pose {
    const ankle: Point = [62, 260];
    const toe: Point = [52, 244];
    const knee = reach(ankle, 56, lerp(deg(-4), deg(-20), phase));
    const hip = reach(knee, 56, lerp(deg(-4), deg(-20), phase));
    const shoulder = reach(hip, 70, lerp(deg(-26), deg(-14), phase));
    const head = reach(shoulder, 25, deg(-16));
    const elbow = reach(shoulder, 40, deg(86));
    const wrist = reach(elbow, 38, deg(10));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  kneelingCableChop(phase): Pose {
    const knee: Point = [126, 256];
    const hip = reach(knee, 56, deg(-88));
    const shoulder = reach(hip, 72, lerp(deg(-98), deg(-78), phase));
    const head = reach(shoulder, 26, deg(-88));
    const ankle = reach(knee, 52, deg(174));
    const toe = reach(ankle, 16, deg(96));
    const fKnee = reach(hip, 56, deg(6));
    const fAnkle = reach(fKnee, 52, deg(90));
    const fToe: Point = [fAnkle[0] + 20, fAnkle[1]];
    const elbow = reach(shoulder, 42, lerp(deg(-140), deg(46), phase));
    const wrist = reach(elbow, 42, lerp(deg(-144), deg(38), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: shoulder,
      unplanted: true,
      cableAnchor: [48, 42],
      prop: "highCable",
      framing: "tall",
    });
  },

  standingBandLift(phase): Pose {
    const legs = standingLegs(148, 159);
    const shoulder = reach(legs.hip, 76, lerp(deg(-84), deg(-94), phase));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 42, lerp(deg(126), deg(-44), phase));
    const wrist = reach(elbow, 42, lerp(deg(120), deg(-48), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: shoulder,
      cableAnchor: [52, 248],
      prop: "lowCable",
      framing: "tall",
    });
  },

  stabilityBallRollout(phase): Pose {
    const knee: Point = [76, 258];
    const ankle = reach(knee, 48, deg(174));
    const toe = reach(ankle, 16, deg(96));
    const hip = reach(knee, 58, lerp(deg(-82), deg(-34), phase));
    const shoulder = reach(hip, 70, lerp(deg(-76), deg(-28), phase));
    const head = reach(shoulder, 25, lerp(deg(-66), deg(-26), phase));
    const elbow = reach(shoulder, 42, lerp(deg(68), deg(-8), phase));
    const wrist = reach(elbow, 42, lerp(deg(24), deg(-6), phase));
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
      prop: "stabilityBall",
      framing: "plank",
    });
  },

  standingPallofHold(phase): Pose {
    const legs = standingLegs(132, 159);
    const shoulder = reach(legs.hip, 76, deg(-90));
    const head = reach(shoulder, 28, deg(-90));
    const elbow = reach(shoulder, 42, lerp(deg(16), deg(10), phase));
    const wrist = reach(elbow, 42, lerp(deg(2), deg(-2), phase));
    return composePose({
      head,
      shoulder,
      ...legs,
      elbow,
      wrist,
      joint: elbow,
      cableAnchor: [248, 120],
      prop: "midCable",
      framing: "tall",
    });
  },

  lyingLegRaise(phase): Pose {
    const shoulder: Point = [86, 248];
    const hip = reach(shoulder, 74, deg(4));
    const head: Point = [60, 250];
    const legAngle = lerp(deg(-8), deg(-86), phase);
    const knee = reach(hip, 58, legAngle);
    const ankle = reach(knee, 56, legAngle);
    const toe = reach(ankle, 16, legAngle - deg(76));
    const elbow = reach(shoulder, 40, deg(22));
    const wrist = reach(elbow, 40, deg(4));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  hangingLegRaise(phase): Pose {
    const barHand: Point = [146, 30];
    const shoulder: Point = [144, 110];
    const elbow = bentJoint(shoulder, barHand, 42, 42, 1);
    const head = reach(shoulder, 25, deg(-80));
    const hip = reach(shoulder, 70, lerp(deg(90), deg(82), phase));
    const legAngle = lerp(deg(92), deg(4), phase);
    const knee = reach(hip, 54, legAngle);
    const ankle = reach(knee, 52, legAngle);
    const toe = reach(ankle, 16, legAngle - deg(62));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: barHand,
      joint: hip,
      unplanted: true,
      prop: "pullupBar",
      framing: "hanging",
    });
  },

  hangingKneeRaise(phase): Pose {
    const barHand: Point = [146, 30];
    const shoulder: Point = [144, 110];
    const elbow = bentJoint(shoulder, barHand, 42, 42, 1);
    const head = reach(shoulder, 25, deg(-80));
    const hip = reach(shoulder, 70, lerp(deg(90), deg(80), phase));
    const knee = reach(hip, 54, lerp(deg(92), deg(-14), phase));
    const ankle = reach(knee, 52, lerp(deg(92), deg(86), phase));
    const toe = reach(ankle, 16, deg(20));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist: barHand,
      joint: hip,
      unplanted: true,
      prop: "pullupBar",
      framing: "hanging",
    });
  },

  captainChairKneeRaise(phase): Pose {
    const shoulder: Point = [126, 108];
    const head = reach(shoulder, 26, deg(-86));
    const elbow = reach(shoulder, 42, deg(74));
    const wrist = reach(elbow, 42, deg(-4));
    const hip = reach(shoulder, 70, lerp(deg(90), deg(80), phase));
    const knee = reach(hip, 54, lerp(deg(92), deg(-14), phase));
    const ankle = reach(knee, 52, lerp(deg(92), deg(86), phase));
    const toe = reach(ankle, 16, deg(20));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "captainChair",
      framing: "tall",
    });
  },

  kneelingCableCrunch(phase): Pose {
    const knee: Point = [144, 258];
    const ankle = reach(knee, 52, deg(174));
    const toe = reach(ankle, 16, deg(96));
    const hip = reach(knee, 56, deg(-96));
    const torsoAngle = lerp(deg(-78), deg(-14), phase);
    const shoulder = reach(hip, 72, torsoAngle);
    const head = reach(shoulder, 25, torsoAngle + deg(14) * phase);
    const elbow = reach(shoulder, 40, torsoAngle + deg(56));
    const wrist = reach(elbow, 40, torsoAngle - deg(62));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      cableAnchor: [248, 38],
      prop: "highCable",
      framing: "tall",
    });
  },

  machineAbCrunch(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(120, 179);
    const torsoAngle = lerp(deg(-94), deg(-54), phase);
    const shoulder = reach(hip, 74, torsoAngle);
    const head = reach(shoulder, 26, torsoAngle + deg(8) * phase);
    const elbow = reach(shoulder, 40, torsoAngle + deg(48));
    const wrist = reach(elbow, 40, torsoAngle - deg(54));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      prop: "abCrunchMachine",
      framing: "tall",
    });
  },

  crucifix(phase): Pose {
    const hip: Point = [148, 254];
    const torsoAngle = lerp(deg(-176), deg(-146), phase);
    const shoulder = reach(hip, 72, torsoAngle);
    const head = reach(shoulder, 25, torsoAngle + deg(10) * phase);
    const legAngle = lerp(deg(-4), deg(-26), phase);
    const knee = reach(hip, 56, legAngle);
    const ankle = reach(knee, 54, legAngle + deg(6));
    const toe = reach(ankle, 16, legAngle - deg(78));
    const elbow = reach(shoulder, 38, lerp(deg(-168), deg(-118), phase));
    const wrist = reach(elbow, 38, lerp(deg(-168), deg(-112), phase));
    const fElbow = reach(shoulder, 38, lerp(deg(-12), deg(-62), phase));
    const fWrist = reach(fElbow, 38, lerp(deg(-12), deg(-68), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farArm: { shoulder, elbow: fElbow, wrist: fWrist },
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  crunchReachThrough(phase): Pose {
    const hip: Point = [156, 254];
    const torsoAngle = lerp(deg(-176), deg(-134), phase);
    const shoulder = reach(hip, 72, torsoAngle);
    const head = reach(shoulder, 25, torsoAngle + deg(14) * phase);
    const ankle: Point = [238, 260];
    const knee = bentJoint(hip, ankle, 58, 56, -1);
    const armAngle = lerp(deg(-32), deg(-10), phase);
    const elbow = reach(shoulder, 40, armAngle);
    const wrist = reach(elbow, 40, armAngle + deg(4));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 20, ankle[1] + 6],
      elbow,
      wrist,
      joint: hip,
      prop: "mat",
      framing: "floor",
    });
  },

  bicycleCrunch(phase): Pose {
    const hip: Point = [148, 252];
    const torsoAngle = lerp(deg(-156), deg(-136), phase);
    const shoulder = reach(hip, 72, torsoAngle);
    const head = reach(shoulder, 25, torsoAngle + deg(14));
    const knee = reach(hip, 56, lerp(deg(-10), deg(-102), phase));
    const ankle = reach(knee, 54, lerp(deg(-6), deg(12), phase));
    const toe = reach(ankle, 16, deg(-84));
    const fKnee = reach(hip, 56, lerp(deg(-102), deg(-10), phase));
    const fAnkle = reach(fKnee, 54, lerp(deg(12), deg(-6), phase));
    const fToe = reach(fAnkle, 16, deg(-84));
    const elbow = reach(shoulder, 38, lerp(deg(-94), deg(-44), phase));
    const wrist = reach(elbow, 38, lerp(deg(164), deg(-164), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  switchingMountainClimber(phase): Pose {
    const hand: Point = [208, 262];
    const shoulder: Point = [202, 184];
    const elbow = bentJoint(shoulder, hand, 42, 42, 1);
    const hip = reach(shoulder, 74, deg(164));
    const head = reach(shoulder, 25, deg(-8));
    const knee = reach(hip, 56, lerp(deg(152), deg(48), phase));
    const ankle = reach(knee, 54, lerp(deg(162), deg(154), phase));
    const toe = reach(ankle, 16, deg(96));
    const fKnee = reach(hip, 56, lerp(deg(48), deg(152), phase));
    const fAnkle = reach(fKnee, 54, lerp(deg(154), deg(162), phase));
    const fToe = reach(fAnkle, 16, deg(96));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist: hand,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  reachUps(phase): Pose {
    const hip: Point = [156, 254];
    const torsoAngle = lerp(deg(-176), deg(-138), phase);
    const shoulder = reach(hip, 72, torsoAngle);
    const head = reach(shoulder, 25, torsoAngle + deg(14) * phase);
    const knee = reach(hip, 56, deg(-86));
    const ankle = reach(knee, 54, deg(-88));
    const toe = reach(ankle, 16, deg(0));
    const armAngle = lerp(deg(-84), deg(-64), phase);
    const elbow = reach(shoulder, 40, armAngle);
    const wrist = reach(elbow, 40, armAngle);
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  plankKneeToElbow(phase): Pose {
    const hand: Point = [208, 262];
    const shoulder: Point = [202, 184];
    const elbow = bentJoint(shoulder, hand, 42, 42, 1);
    const hip = reach(shoulder, 74, deg(166));
    const head = reach(shoulder, 25, deg(-10));
    const knee = reach(hip, 56, lerp(deg(154), deg(24), phase));
    const ankle = reach(knee, 54, lerp(deg(162), deg(144), phase));
    const toe = reach(ankle, 16, deg(96));
    const fKnee = reach(hip, 56, deg(154));
    const fAnkle = reach(fKnee, 54, deg(162));
    const fToe = reach(fAnkle, 16, deg(96));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist: hand,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  plankInAndOut(phase): Pose {
    const hand: Point = [208, 262];
    const shoulder: Point = [202, 184];
    const elbow = bentJoint(shoulder, hand, 42, 42, 1);
    const hip = reach(shoulder, 74, lerp(deg(164), deg(186), phase));
    const head = reach(shoulder, 25, deg(-8));
    const kneeAngle = lerp(deg(154), deg(54), phase);
    const ankleAngle = lerp(deg(162), deg(154), phase);
    const knee = reach(hip, 56, kneeAngle);
    const ankle = reach(knee, 54, ankleAngle);
    const toe = reach(ankle, 16, deg(92));
    const fKnee = reach(hip, 56, kneeAngle + deg(6));
    const fAnkle = reach(fKnee, 54, ankleAngle + deg(4));
    const fToe = reach(fAnkle, 16, deg(92));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist: hand,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "plank",
    });
  },

  russianTwist(phase): Pose {
    const hip: Point = [148, 248];
    const torsoAngle = deg(-130);
    const shoulder = reach(hip, 72, torsoAngle);
    const head = reach(shoulder, 25, deg(-106));
    const knee = reach(hip, 56, deg(-38));
    const ankle = reach(knee, 54, deg(40));
    const toe = reach(ankle, 16, deg(-42));
    const elbow = reach(shoulder, 38, lerp(deg(54), deg(102), phase));
    const wrist = reach(elbow, 38, lerp(deg(12), deg(38), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: hip,
      unplanted: true,
      prop: "mat",
      framing: "floor",
    });
  },

  // === NECK (4) ===
  chinNod(phase): Pose {
    const shoulder: Point = [94, 246];
    const hip = reach(shoulder, 74, deg(4));
    const ankle: Point = [238, 260];
    const knee = bentJoint(hip, ankle, 58, 56, -1);
    const head = reach(shoulder, 26, lerp(deg(-176), deg(-158), phase));
    const elbow = reach(shoulder, 40, deg(22));
    const wrist = reach(elbow, 40, deg(4));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 20, ankle[1] + 6],
      elbow,
      wrist,
      joint: head,
      prop: "mat",
      framing: "floor",
    });
  },

  neckFrontHold(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(124, 179);
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, lerp(deg(-90), deg(-82), phase));
    const elbow = reach(shoulder, 42, lerp(deg(24), deg(18), phase));
    const wrist = reach(elbow, 42, lerp(deg(-118), deg(-116), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: head,
      prop: "seatedBench",
      framing: "tall",
    });
  },

  neckSideHold(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(124, 179);
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, lerp(deg(-90), deg(-86), phase));
    const elbow = reach(shoulder, 42, lerp(deg(-10), deg(-16), phase));
    const wrist = reach(elbow, 42, lerp(deg(-132), deg(-130), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: head,
      prop: "seatedBench",
      framing: "tall",
    });
  },

  neckBackHold(phase): Pose {
    const { hip, knee, ankle, toe } = seatedLegs(124, 179);
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, lerp(deg(-90), deg(-98), phase));
    const elbow = reach(shoulder, 42, lerp(deg(-128), deg(-134), phase));
    const wrist = reach(elbow, 42, lerp(deg(-34), deg(-30), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: head,
      prop: "seatedBench",
      framing: "tall",
    });
  },
};
