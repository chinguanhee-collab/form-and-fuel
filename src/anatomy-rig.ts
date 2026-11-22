import { bentJoint, exercisePose, Point } from "./exercise-poses";

export type TrainingRegion =
  | "biceps"
  | "brachialis"
  | "chest"
  | "triceps"
  | "deltoids"
  | "quads"
  | "glutes"
  | "hamstrings";

// Qualitative exercise targets, not an EMG reading or an activation score.
// References and illustration limits: ANATOMY-DEMONSTRATIONS.md.
export const trainingFocus: Record<
  string,
  { regions: readonly TrainingRegion[]; label: string }
> = {
  shoulderPress: {
    regions: ["deltoids", "triceps"],
    label: "Shoulders · triceps",
  },
  dbCurl: { regions: ["biceps", "brachialis"], label: "Biceps · brachialis" },
  bodySquat: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  pushUp: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Chest · triceps · front shoulders",
  },
  gluteBridge: {
    regions: ["glutes", "hamstrings"],
    label: "Glutes · hamstrings",
  },
  dumbbellFloorPress: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Chest · triceps · front shoulders",
  },
  barbellBench: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Chest · triceps · front shoulders",
  },
};

export type AnatomyRig = {
  head: Point;
  shoulder: Point;
  hip: Point;
  knee: Point;
  ankle: Point;
  toe: Point;
  elbow: Point;
  wrist: Point;
  farLeg?: { hip: Point; knee: Point; ankle: Point; toe: Point };
  weight: boolean;
};

export function between(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// The atlas pieces use a downward local y axis; x points toward the front.
// This maps them onto the existing constant-length exercise skeleton.
export function segmentTransform(
  a: Point,
  b: Point,
  nativeLength = 70,
  widthScale = 1,
) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return `translate(${a[0]} ${a[1]})`;
  return `matrix(${(widthScale * dy) / length} ${(-widthScale * dx) / length} ${dx / nativeLength} ${dy / nativeLength} ${a[0]} ${a[1]})`;
}

export function anatomyRig(id: string, phase: number): AnatomyRig | undefined {
  const pose = exercisePose(id, phase);
  if (!pose) return undefined;
  const body = pose.body[0],
    arm = pose.body.at(-1)!;
  let shoulder: Point, hip: Point, knee: Point, ankle: Point, toe: Point;
  let elbow: Point, wrist: Point;
  let farLeg: AnatomyRig["farLeg"];
  if (id === "dbCurl") {
    shoulder = arm[0];
    hip = body[1];
    knee = [153, 211];
    ankle = [157, 263];
    toe = [176, 263];
    elbow = arm[1];
    wrist = arm[2];
    farLeg = {
      hip: [135, 159],
      knee: [126, 210],
      ankle: [120, 263],
      toe: [140, 263],
    };
  } else if (id === "bodySquat") {
    hip = body[1];
    knee = body[2];
    ankle = body[3];
    toe = body[4];
    shoulder = between(body[0], hip, 0.14);
    wrist = arm[1];
    elbow = bentJoint(shoulder, wrist, 35, 35, 1);
  } else if (id === "pushUp") {
    ankle = body[1];
    hip = body[2];
    shoulder = body[3];
    knee = between(hip, ankle, 0.5);
    toe = body[0];
    elbow = arm[1];
    wrist = arm[2];
  } else {
    shoulder = body[1];
    hip = body[2];
    knee = body[3];
    ankle = body[4];
    toe = body.at(-1)!;
    elbow = arm[1];
    wrist = arm[2];
  }
  return {
    head: pose.head,
    shoulder,
    hip,
    knee,
    ankle,
    toe,
    elbow,
    wrist,
    farLeg,
    weight: !!pose.weight,
  };
}
