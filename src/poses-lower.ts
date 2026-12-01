import {
  bentJoint,
  composePose,
  deg,
  lerp,
  Point,
  Pose,
  reach,
  seatedLegs,
} from "./pose-helpers";

// 22 Lower Body exercises: Quads, Glutes, Hamstrings, Calves.
export const lowerBodyPoses: Record<string, (phase: number) => Pose> = {
  squat(phase): Pose {
    const ankle: Point = [148, 262];
    const knee = reach(ankle, 64, lerp(deg(-88), deg(-44), phase));
    const hip = reach(knee, 64, lerp(deg(-94), deg(-172), phase));
    const shoulder = reach(hip, 74, lerp(deg(-90), deg(-66), phase));
    const head = reach(shoulder, 26, deg(-86));
    const elbow = reach(shoulder, 40, lerp(deg(68), deg(58), phase));
    const wrist = reach(elbow, 40, lerp(deg(-54), deg(-62), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      elbow,
      wrist,
      joint: knee,
      weight: wrist,
      framing: "tall",
    });
  },

  backSquat(phase): Pose {
    const ankle: Point = [148, 262];
    const knee = reach(ankle, 64, lerp(deg(-88), deg(-46), phase));
    const hip = reach(knee, 64, lerp(deg(-94), deg(-170), phase));
    const shoulder = reach(hip, 74, lerp(deg(-90), deg(-60), phase));
    const head = reach(shoulder, 26, deg(-82));
    const wrist: Point = [shoulder[0] - 8, shoulder[1] - 4];
    const elbow = reach(shoulder, 40, lerp(deg(106), deg(124), phase));
    const hand = reach(elbow, 40, lerp(deg(-86), deg(-72), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      elbow,
      wrist: hand,
      joint: knee,
      weight: wrist,
      barbell: true,
      prop: "rack",
      framing: "tall",
    });
  },

  splitSquat(phase): Pose {
    const ankle: Point = [174, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-74), phase));
    const hip = reach(knee, 60, lerp(deg(-112), deg(-176), phase));
    const shoulder = reach(hip, 72, lerp(deg(-88), deg(-80), phase));
    const head = reach(shoulder, 26, deg(-86));
    const fKnee = reach(hip, 60, lerp(deg(112), deg(94), phase));
    const fAnkle = reach(fKnee, 58, lerp(deg(118), deg(164), phase));
    const fToe = reach(fAnkle, 18, deg(102));
    const elbow = reach(shoulder, 43, deg(88));
    const wrist = reach(elbow, 43, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: knee,
      weight: wrist,
      framing: "tall",
    });
  },

  bodySplitSquat(phase): Pose {
    const ankle: Point = [174, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-74), phase));
    const hip = reach(knee, 60, lerp(deg(-112), deg(-176), phase));
    const shoulder = reach(hip, 72, lerp(deg(-88), deg(-80), phase));
    const head = reach(shoulder, 26, deg(-86));
    const fKnee = reach(hip, 60, lerp(deg(112), deg(94), phase));
    const fAnkle = reach(fKnee, 58, lerp(deg(118), deg(164), phase));
    const fToe = reach(fAnkle, 18, deg(102));
    const elbow = reach(shoulder, 42, lerp(deg(74), deg(40), phase));
    const wrist = reach(elbow, 42, lerp(deg(56), deg(12), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: knee,
      framing: "tall",
    });
  },

  bulgarianSplitSquat(phase): Pose {
    const ankle: Point = [182, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-74), phase));
    const hip = reach(knee, 60, lerp(deg(-110), deg(-176), phase));
    const shoulder = reach(hip, 72, lerp(deg(-86), deg(-76), phase));
    const head = reach(shoulder, 26, deg(-84));
    const fKnee = reach(hip, 60, lerp(deg(118), deg(102), phase));
    const fAnkle = reach(fKnee, 58, lerp(deg(148), deg(184), phase));
    const fToe = reach(fAnkle, 18, deg(168));
    const elbow = reach(shoulder, 43, deg(88));
    const wrist = reach(elbow, 43, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: knee,
      weight: wrist,
      prop: "step",
      framing: "tall",
    });
  },

  barbellDeadlift(phase): Pose {
    const ankle: Point = [148, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-64), phase));
    const hip = reach(knee, 60, lerp(deg(-94), deg(-148), phase));
    const shoulder = reach(hip, 74, lerp(deg(-88), deg(-34), phase));
    const head = reach(shoulder, 26, lerp(deg(-86), deg(-38), phase));
    const elbow = reach(shoulder, 44, deg(90));
    const wrist = reach(elbow, 44, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      elbow,
      wrist,
      joint: hip,
      weight: wrist,
      barbell: true,
      framing: "tall",
    });
  },

  reverseLunge(phase): Pose {
    const ankle: Point = [176, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-74), phase));
    const hip = reach(knee, 60, lerp(deg(-94), deg(-174), phase));
    const shoulder = reach(hip, 72, lerp(deg(-90), deg(-78), phase));
    const head = reach(shoulder, 26, deg(-86));
    const fKnee = reach(hip, 60, lerp(deg(92), deg(102), phase));
    const fAnkle = reach(fKnee, 58, lerp(deg(92), deg(168), phase));
    const fToe = reach(fAnkle, 18, lerp(deg(0), deg(100), phase));
    const elbow = reach(shoulder, 43, deg(88));
    const wrist = reach(elbow, 43, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: knee,
      weight: wrist,
      framing: "tall",
    });
  },

  lateralLunge(phase): Pose {
    const ankle: Point = [176, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-54), phase));
    const hip = reach(knee, 60, lerp(deg(-94), deg(-166), phase));
    const shoulder = reach(hip, 72, lerp(deg(-90), deg(-64), phase));
    const head = reach(shoulder, 26, deg(-82));
    const fKnee = reach(hip, 60, lerp(deg(98), deg(130), phase));
    const fAnkle = reach(fKnee, 58, lerp(deg(96), deg(124), phase));
    const fToe: Point = [fAnkle[0] + 18, fAnkle[1]];
    const elbow = reach(shoulder, 42, lerp(deg(76), deg(58), phase));
    const wrist = reach(elbow, 42, lerp(deg(24), deg(-28), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: knee,
      framing: "tall",
    });
  },

  stepUp(phase): Pose {
    const ankle: Point = [176, 224];
    const knee = reach(ankle, 56, lerp(deg(-36), deg(-86), phase));
    const hip = reach(knee, 58, lerp(deg(-162), deg(-92), phase));
    const shoulder = reach(hip, 70, lerp(deg(-72), deg(-88), phase));
    const head = reach(shoulder, 25, deg(-86));
    const fKnee = reach(hip, 58, lerp(deg(104), deg(86), phase));
    const fAnkle = reach(fKnee, 56, lerp(deg(108), deg(94), phase));
    const fToe: Point = [fAnkle[0] + 18, fAnkle[1]];
    const elbow = reach(shoulder, 42, lerp(deg(76), deg(88), phase));
    const wrist = reach(elbow, 42, lerp(deg(44), deg(84), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 20, ankle[1]],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: knee,
      unplanted: true,
      prop: "step",
      framing: "tall",
    });
  },

  legPress(phase): Pose {
    const hip: Point = [108, 214];
    const shoulder = reach(hip, 72, deg(-134));
    const head = reach(shoulder, 25, deg(-130));
    const knee = reach(hip, 60, lerp(deg(-18), deg(-70), phase));
    const ankle = reach(knee, 58, lerp(deg(-14), deg(46), phase));
    const toe = reach(ankle, 20, deg(-60));
    const elbow = reach(shoulder, 40, deg(68));
    const wrist = reach(elbow, 40, deg(32));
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
      prop: "legPressMachine",
      framing: "tall",
    });
  },

  legExtension(phase): Pose {
    const hip: Point = [118, 178];
    const shoulder = reach(hip, 74, deg(-96));
    const head = reach(shoulder, 27, deg(-92));
    const knee = reach(hip, 64, deg(4));
    const ankle = reach(knee, 64, lerp(deg(88), deg(4), phase));
    const toe = reach(ankle, 20, lerp(deg(0), deg(-78), phase));
    const elbow = reach(shoulder, 42, deg(86));
    const wrist = reach(elbow, 42, deg(44));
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
      prop: "legExtensionMachine",
      framing: "tall",
    });
  },

  rdl(phase): Pose {
    const ankle: Point = [140, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-80), phase));
    const hip = reach(knee, 60, lerp(deg(-92), deg(-116), phase));
    const shoulder = reach(hip, 74, lerp(deg(-90), deg(-14), phase));
    const head = reach(shoulder, 26, lerp(deg(-90), deg(-14), phase));
    const elbow = reach(shoulder, 44, deg(90));
    const wrist = reach(elbow, 44, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      elbow,
      wrist,
      joint: hip,
      weight: wrist,
      barbell: true,
      framing: "tall",
    });
  },

  singleLegRdl(phase): Pose {
    const ankle: Point = [148, 262];
    const knee = reach(ankle, 58, lerp(deg(-88), deg(-80), phase));
    const hip = reach(knee, 60, lerp(deg(-92), deg(-106), phase));
    const torsoAngle = lerp(deg(-90), deg(-8), phase);
    const shoulder = reach(hip, 74, torsoAngle);
    const head = reach(shoulder, 25, torsoAngle);
    const fKnee = reach(hip, 58, lerp(deg(92), deg(172), phase));
    const fAnkle = reach(fKnee, 56, lerp(deg(92), deg(172), phase));
    const fToe = reach(fAnkle, 18, lerp(deg(0), deg(86), phase));
    const elbow = reach(shoulder, 44, deg(90));
    const wrist = reach(elbow, 44, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: hip,
      weight: wrist,
      framing: "tall",
    });
  },

  trapBarDeadlift(phase): Pose {
    const ankle: Point = [146, 262];
    const knee = reach(ankle, 60, lerp(deg(-88), deg(-54), phase));
    const hip = reach(knee, 62, lerp(deg(-92), deg(-156), phase));
    const shoulder = reach(hip, 74, lerp(deg(-90), deg(-44), phase));
    const head = reach(shoulder, 26, lerp(deg(-88), deg(-44), phase));
    const elbow = reach(shoulder, 44, deg(90));
    const wrist = reach(elbow, 44, deg(90));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1]],
      elbow,
      wrist,
      joint: hip,
      weight: wrist,
      barbell: true,
      framing: "tall",
    });
  },

  legCurl(phase): Pose {
    const hip: Point = [118, 178];
    const shoulder = reach(hip, 74, deg(-94));
    const head = reach(shoulder, 27, deg(-90));
    const knee = reach(hip, 64, deg(4));
    const ankle = reach(knee, 64, lerp(deg(12), deg(102), phase));
    const toe = reach(ankle, 20, lerp(deg(-66), deg(16), phase));
    const elbow = reach(shoulder, 42, deg(80));
    const wrist = reach(elbow, 42, deg(28));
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
      prop: "seatedLegCurlMachine",
      framing: "tall",
    });
  },

  lyingLegCurl(phase): Pose {
    const hip: Point = [142, 204];
    const shoulder = reach(hip, 72, deg(-176));
    const head = reach(shoulder, 25, deg(-174));
    const knee = reach(hip, 58, deg(4));
    const ankle = reach(knee, 56, lerp(deg(6), deg(-98), phase));
    const toe = reach(ankle, 18, lerp(deg(84), deg(-16), phase));
    const elbow = reach(shoulder, 38, deg(124));
    const wrist = reach(elbow, 38, deg(164));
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
      prop: "lyingLegCurlMachine",
      framing: "bench",
    });
  },

  hipThrust(phase): Pose {
    const shoulder: Point = [100, 198];
    const ankle: Point = [226, 260];
    const extendedKnee = bentJoint(shoulder, ankle, 70 + 58, 56, -1);
    const topAngle = Math.atan2(
      extendedKnee[1] - shoulder[1],
      extendedKnee[0] - shoulder[0],
    );
    const startAngle = deg(44);
    const hip = reach(shoulder, 70, lerp(startAngle, topAngle, phase));
    const knee = bentJoint(hip, ankle, 58, 56, -1);
    const head = reach(shoulder, 25, lerp(deg(-148), deg(-172), phase));
    const elbow = reach(shoulder, 40, lerp(deg(64), deg(24), phase));
    const wrist = reach(elbow, 40, lerp(deg(34), deg(12), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1] + 5],
      elbow,
      wrist,
      joint: hip,
      weight: hip,
      barbell: true,
      prop: "flatBench",
      framing: "bench",
    });
  },

  hipAbduction(phase): Pose {
    const shoulder: Point = [86, 246];
    const head: Point = [60, 244];
    const hip = reach(shoulder, 74, deg(4));
    const knee = reach(hip, 56, lerp(deg(4), deg(-34), phase));
    const ankle = reach(knee, 54, lerp(deg(4), deg(-34), phase));
    const toe = reach(ankle, 16, lerp(deg(-80), deg(-116), phase));
    const fKnee = reach(hip, 56, deg(10));
    const fAnkle = reach(fKnee, 54, deg(14));
    const fToe = reach(fAnkle, 16, deg(-68));
    const elbow = reach(shoulder, 38, deg(148));
    const wrist = reach(elbow, 38, deg(-12));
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

  lateralBandWalk(phase): Pose {
    const stride = (phase - 0.5) * 2;
    const hip: Point = [144, 174];
    const shoulder = reach(hip, 72, deg(-76));
    const head = reach(shoulder, 26, deg(-82));
    const knee = reach(hip, 54, deg(68 - 18 * stride));
    const ankle = reach(knee, 52, deg(96 - 10 * stride));
    const toe: Point = [ankle[0] + 20, ankle[1]];
    const fKnee = reach(hip, 54, deg(86 + 18 * stride));
    const fAnkle = reach(fKnee, 52, deg(102 + 10 * stride));
    const fToe: Point = [fAnkle[0] + 20, fAnkle[1]];
    const elbow = reach(shoulder, 40, deg(66));
    const wrist = reach(elbow, 40, deg(20));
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
      framing: "tall",
    });
  },

  singleLegBridge(phase): Pose {
    const shoulder: Point = [84, 246];
    const ankle: Point = [232, 259];
    const extendedKnee = bentJoint(shoulder, ankle, 74 + 58, 56, -1);
    const topAngle = Math.atan2(
      extendedKnee[1] - shoulder[1],
      extendedKnee[0] - shoulder[0],
    );
    const torsoAngle = lerp(0.12, topAngle, phase);
    const hip = reach(shoulder, 74, torsoAngle);
    const knee = bentJoint(hip, ankle, 58, 56, -1);
    const fKnee = reach(hip, 58, lerp(deg(-24), topAngle, phase));
    const fAnkle = reach(fKnee, 56, lerp(deg(-24), topAngle, phase));
    const fToe = reach(fAnkle, 18, deg(-96));
    const elbow = reach(shoulder, 40, deg(24));
    const wrist = reach(elbow, 40, deg(4));
    return composePose({
      head: [58, 248],
      shoulder,
      hip,
      knee,
      ankle,
      toe: [ankle[0] + 22, ankle[1] + 7],
      farLeg: { hip, knee: fKnee, ankle: fAnkle, toe: fToe },
      elbow,
      wrist,
      joint: hip,
      prop: "mat",
      framing: "floor",
    });
  },

  standingCalf(phase): Pose {
    const lift = 18 * phase;
    const ankle: Point = [146, 248 - lift];
    const toe: Point = [166, 254];
    const knee = reach(ankle, 56, deg(-90));
    const hip = reach(knee, 58, deg(-90));
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, deg(-90));
    const elbow = reach(shoulder, 42, deg(74));
    const wrist = reach(elbow, 42, deg(10));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: ankle,
      unplanted: true,
      prop: "calfBlock",
      framing: "tall",
    });
  },

  seatedCalf(phase): Pose {
    const lift = 16 * phase;
    const { hip } = seatedLegs(118, 179);
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, deg(-90));
    const knee = reach(hip, 64, lerp(deg(6), deg(-8), phase));
    const ankle = reach(knee, 64, deg(90));
    const toe: Point = [ankle[0] + 22, ankle[1] + lift * 0.4 + 4];
    const elbow = reach(shoulder, 42, deg(76));
    const wrist = reach(elbow, 42, deg(18));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: ankle,
      unplanted: true,
      prop: "seatedCalfMachine",
      framing: "tall",
    });
  },

  singleLegCalf(phase): Pose {
    const lift = 18 * phase;
    const ankle: Point = [146, 248 - lift];
    const toe: Point = [166, 254];
    const knee = reach(ankle, 56, deg(-90));
    const hip = reach(knee, 58, deg(-90));
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, deg(-90));
    const fKnee = reach(hip, 58, deg(96));
    const fAnkle = reach(fKnee, 56, deg(154));
    const fToe = reach(fAnkle, 18, deg(82));
    const elbow = reach(shoulder, 42, deg(74));
    const wrist = reach(elbow, 42, deg(10));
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
      joint: ankle,
      unplanted: true,
      prop: "calfBlock",
      framing: "tall",
    });
  },

  seatedDbCalf(phase): Pose {
    const lift = 16 * phase;
    const { hip } = seatedLegs(118, 179);
    const shoulder = reach(hip, 74, deg(-90));
    const head = reach(shoulder, 27, deg(-90));
    const knee = reach(hip, 64, lerp(deg(6), deg(-8), phase));
    const ankle = reach(knee, 64, deg(90));
    const toe: Point = [ankle[0] + 22, ankle[1] + lift * 0.4 + 4];
    const elbow = reach(shoulder, 42, deg(72));
    const wrist = reach(elbow, 42, lerp(deg(24), deg(12), phase));
    return composePose({
      head,
      shoulder,
      hip,
      knee,
      ankle,
      toe,
      elbow,
      wrist,
      joint: ankle,
      weight: knee,
      unplanted: true,
      prop: "flatBench",
      framing: "tall",
    });
  },
};
