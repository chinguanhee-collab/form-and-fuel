export type Point = readonly [x: number, y: number];

export type LimbPoints = {
  hip: Point;
  knee: Point;
  ankle: Point;
  toe: Point;
};

export type ArmPoints = {
  shoulder: Point;
  elbow: Point;
  wrist: Point;
};

export type PoseProp =
  | "flatBench"
  | "inclineBench"
  | "seatedBench"
  | "preacherBench"
  | "pullupBar"
  | "assistedPullupMachine"
  | "highCable"
  | "midCable"
  | "lowCable"
  | "legExtensionMachine"
  | "seatedLegCurlMachine"
  | "lyingLegCurlMachine"
  | "legPressMachine"
  | "chestPressMachine"
  | "abCrunchMachine"
  | "captainChair"
  | "step"
  | "calfBlock"
  | "stabilityBall"
  | "mat"
  | "inclineBox"
  | "rack"
  | "seatedCalfMachine"
  | "cableRowBench";

export type PoseFraming =
  | "tall"
  | "bench"
  | "floor"
  | "plank"
  | "hanging"
  | "lying";

export type Pose = {
  head: Point;
  body: Point[][];
  joint: Point;
  weight?: Point;
  barbell?: boolean;
  unplanted?: boolean;
  farLeg?: LimbPoints;
  farArm?: ArmPoints;
  cableAnchor?: Point;
  prop?: PoseProp;
  framing?: PoseFraming;
};

export function reach([x, y]: Point, length: number, radians: number): Point {
  return [x + length * Math.cos(radians), y + length * Math.sin(radians)];
}

export function deg(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Intersect two circles to keep connected limb segments at a fixed length.
export function bentJoint(
  start: Point,
  end: Point,
  upper: number,
  lower: number,
  side: number,
): Point {
  const dx = end[0] - start[0],
    dy = end[1] - start[1];
  const distance = Math.hypot(dx, dy);
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const offset = side * Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  return [
    start[0] + (along * dx - offset * dy) / distance,
    start[1] + (along * dy + offset * dx) / distance,
  ];
}

// Canonical pose builder with fixed-length segments:
// body[0] = [neck, shoulder, hip, knee, ankle, toe]
// body[1] = [shoulder, elbow, wrist]
export function composePose(input: {
  head: Point;
  neck?: Point;
  shoulder: Point;
  hip: Point;
  knee: Point;
  ankle: Point;
  toe: Point;
  elbow: Point;
  wrist: Point;
  joint: Point;
  weight?: Point;
  barbell?: boolean;
  unplanted?: boolean;
  farLeg?: LimbPoints;
  farArm?: ArmPoints;
  cableAnchor?: Point;
  prop?: PoseProp;
  framing?: PoseFraming;
}): Pose {
  const neck: Point =
    input.neck ?? [
      input.shoulder[0] + (input.head[0] - input.shoulder[0]) * 0.4,
      input.shoulder[1] + (input.head[1] - input.shoulder[1]) * 0.4,
    ];
  return {
    head: input.head,
    body: [
      [neck, input.shoulder, input.hip, input.knee, input.ankle, input.toe],
      [input.shoulder, input.elbow, input.wrist],
    ],
    joint: input.joint,
    ...(input.weight ? { weight: input.weight } : {}),
    ...(input.barbell ? { barbell: true } : {}),
    ...(input.unplanted ? { unplanted: true } : {}),
    ...(input.farLeg ? { farLeg: input.farLeg } : {}),
    ...(input.farArm ? { farArm: input.farArm } : {}),
    ...(input.cableAnchor ? { cableAnchor: input.cableAnchor } : {}),
    ...(input.prop ? { prop: input.prop } : {}),
    ...(input.framing ? { framing: input.framing } : {}),
  };
}

// Standard standing leg geometry (hip at [x, 159], ankle at [x+6, 263])
export function standingLegs(hipX = 140, hipY = 159): {
  hip: Point;
  knee: Point;
  ankle: Point;
  toe: Point;
  farLeg: LimbPoints;
} {
  const hip: Point = [hipX, hipY];
  const knee = reach(hip, 54, deg(82));
  const ankle = reach(knee, 51, deg(88));
  const toe: Point = [ankle[0] + 20, ankle[1]];
  const fHip: Point = [hipX - 6, hipY];
  const fKnee = reach(fHip, 54, deg(97));
  const fAnkle = reach(fKnee, 51, deg(94));
  const fToe: Point = [fAnkle[0] + 20, fAnkle[1]];
  return {
    hip,
    knee,
    ankle,
    toe,
    farLeg: { hip: fHip, knee: fKnee, ankle: fAnkle, toe: fToe },
  };
}

// Standard seated leg geometry (hip at [x, 179], knee forward, ankle down)
export function seatedLegs(hipX = 125, hipY = 179): {
  hip: Point;
  knee: Point;
  ankle: Point;
  toe: Point;
} {
  const hip: Point = [hipX, hipY];
  const knee = reach(hip, 64, deg(4));
  const ankle = reach(knee, 76, deg(90));
  const toe: Point = [ankle[0] + 22, ankle[1]];
  return { hip, knee, ankle, toe };
}

// Standard flat bench supine leg geometry (hip at [178, 206])
export function benchSupineLegs(hipX = 178, hipY = 206): {
  hip: Point;
  knee: Point;
  ankle: Point;
  toe: Point;
} {
  const hip: Point = [hipX, hipY];
  const knee = reach(hip, 47, deg(8));
  const ankle = reach(knee, 50, deg(82));
  const toe: Point = [ankle[0] + 22, ankle[1] + 5];
  return { hip, knee, ankle, toe };
}
