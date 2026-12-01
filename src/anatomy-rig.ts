import {
  bentJoint,
  exercisePose,
  Point,
  PoseFraming,
  PoseProp,
} from "./exercise-poses";
import type { ArmPoints, LimbPoints } from "./pose-helpers";

export type TrainingRegion =
  | "biceps"
  | "brachialis"
  | "chest"
  | "triceps"
  | "deltoids"
  | "quads"
  | "glutes"
  | "hamstrings"
  | "back"
  | "abs"
  | "obliques"
  | "forearms"
  | "calves"
  | "neck";

// Qualitative exercise targets, not an EMG reading or an activation score.
// References and illustration limits: ANATOMY-DEMONSTRATIONS.md.
export const trainingFocus: Record<
  string,
  { regions: readonly TrainingRegion[]; label: string }
> = {
  // === 7 ORIGINAL ANIMATED EXERCISES ===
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

  // === CHEST ===
  flatPress: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Chest · triceps · front shoulders",
  },
  inclinePress: {
    regions: ["chest", "deltoids", "triceps"],
    label: "Upper chest · front shoulders · triceps",
  },
  kneePushup: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Chest · triceps · front shoulders",
  },
  inclinePushup: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Chest · triceps · front shoulders",
  },
  machineChestPress: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Chest · triceps · front shoulders",
  },
  cableChestFly: {
    regions: ["chest", "deltoids"],
    label: "Chest · front shoulders",
  },
  closePushup: {
    regions: ["triceps", "chest", "deltoids"],
    label: "Triceps · chest · front shoulders",
  },
  parallelBarDip: {
    regions: ["chest", "triceps", "deltoids"],
    label: "Lower chest · triceps · front shoulders",
  },
  inclineDbFly: {
    regions: ["chest", "deltoids"],
    label: "Upper chest · front shoulders",
  },

  // === SHOULDERS ===
  lateralRaise: { regions: ["deltoids"], label: "Side shoulders (deltoids)" },
  reverseFly: {
    regions: ["deltoids", "back"],
    label: "Rear shoulders · upper back",
  },
  bandPullApart: {
    regions: ["deltoids", "back"],
    label: "Rear shoulders · upper back",
  },
  standingDbPress: {
    regions: ["deltoids", "triceps"],
    label: "Shoulders · triceps",
  },
  cableLateralRaise: {
    regions: ["deltoids"],
    label: "Side shoulders (deltoids)",
  },
  cableFacePull: {
    regions: ["deltoids", "back"],
    label: "Rear shoulders · upper back",
  },
  proneWRaise: {
    regions: ["back", "deltoids"],
    label: "Upper back · rear shoulders",
  },

  // === BACK ===
  pulldown: { regions: ["back", "biceps"], label: "Lats · upper back · biceps" },
  row: { regions: ["back", "deltoids", "biceps"], label: "Mid-back · rear shoulders" },
  shrug: { regions: ["back"], label: "Upper traps · upper back" },
  dbBentRow: { regions: ["back", "biceps"], label: "Lats · mid-back · biceps" },
  pullup: {
    regions: ["back", "biceps", "forearms"],
    label: "Lats · upper back · biceps",
  },
  assistedPullup: {
    regions: ["back", "biceps"],
    label: "Lats · upper back · biceps",
  },
  chinUp: {
    regions: ["back", "biceps", "forearms"],
    label: "Lats · biceps · forearms",
  },
  seatedCableRow: {
    regions: ["back", "biceps", "deltoids"],
    label: "Mid-back · lats · biceps",
  },
  oneArmDbRow: {
    regions: ["back", "biceps"],
    label: "Lats · mid-back · biceps",
  },
  standingBandRow: {
    regions: ["back", "biceps", "deltoids"],
    label: "Mid-back · rear shoulders · biceps",
  },

  // === BICEPS & FOREARMS ===
  inclineCurl: { regions: ["biceps", "brachialis"], label: "Biceps · brachialis" },
  preacherCurl: { regions: ["biceps", "brachialis"], label: "Biceps · brachialis" },
  cableCurl: {
    regions: ["biceps", "brachialis", "forearms"],
    label: "Biceps · forearms",
  },
  hammerCurl: {
    regions: ["biceps", "brachialis", "forearms"],
    label: "Brachialis · biceps · forearms",
  },
  ezBarCurl: {
    regions: ["biceps", "brachialis", "forearms"],
    label: "Biceps · forearms",
  },
  dbReverseCurl: {
    regions: ["forearms", "brachialis", "biceps"],
    label: "Forearms · brachialis · biceps",
  },
  wristCurl: { regions: ["forearms"], label: "Forearm flexors" },
  reverseWrist: { regions: ["forearms"], label: "Forearm extensors" },
  farmerCarry: {
    regions: ["forearms", "abs", "back"],
    label: "Forearms · core · upper back",
  },
  suitcaseCarry: {
    regions: ["obliques", "forearms", "back"],
    label: "Obliques · forearms · upper back",
  },

  // === TRICEPS ===
  overheadExtension: { regions: ["triceps"], label: "Triceps (long head)" },
  pushdown: { regions: ["triceps"], label: "Triceps" },
  dbOverheadTriceps: { regions: ["triceps"], label: "Triceps (long head)" },
  lyingDbTriceps: { regions: ["triceps"], label: "Triceps" },

  // === LOWER BODY ===
  squat: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  backSquat: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  splitSquat: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  bodySplitSquat: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  bulgarianSplitSquat: {
    regions: ["quads", "glutes"],
    label: "Quadriceps · glutes",
  },
  reverseLunge: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  lateralLunge: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  stepUp: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  legPress: { regions: ["quads", "glutes"], label: "Quadriceps · glutes" },
  legExtension: { regions: ["quads"], label: "Quadriceps" },
  rdl: {
    regions: ["hamstrings", "glutes", "back"],
    label: "Hamstrings · glutes · lower back",
  },
  singleLegRdl: {
    regions: ["hamstrings", "glutes", "back"],
    label: "Hamstrings · glutes · lower back",
  },
  trapBarDeadlift: {
    regions: ["quads", "glutes", "hamstrings", "back"],
    label: "Quads · glutes · hamstrings · back",
  },
  barbellDeadlift: {
    regions: ["hamstrings", "glutes", "back"],
    label: "Hamstrings · glutes · back",
  },
  legCurl: { regions: ["hamstrings"], label: "Hamstrings" },
  lyingLegCurl: { regions: ["hamstrings"], label: "Hamstrings" },
  hipThrust: { regions: ["glutes", "hamstrings"], label: "Glutes · hamstrings" },
  hipAbduction: { regions: ["glutes"], label: "Outer glutes (glute medius)" },
  lateralBandWalk: { regions: ["glutes"], label: "Outer glutes (glute medius)" },
  singleLegBridge: {
    regions: ["glutes", "hamstrings", "abs"],
    label: "Glutes · hamstrings · core",
  },
  standingCalf: { regions: ["calves"], label: "Calves (gastrocnemius · soleus)" },
  seatedCalf: { regions: ["calves"], label: "Calves (soleus)" },
  singleLegCalf: { regions: ["calves"], label: "Calves (single leg)" },
  seatedDbCalf: { regions: ["calves"], label: "Calves (soleus)" },

  // === CORE (ABS & OBLIQUES) ===
  crunch: { regions: ["abs"], label: "Abdominals" },
  deadBug: { regions: ["abs"], label: "Deep core · abdominals" },
  sidePlank: { regions: ["obliques", "abs"], label: "Obliques · deep core" },
  pallof: { regions: ["obliques", "abs"], label: "Obliques · anti-rotation core" },
  birdDog: { regions: ["abs", "back"], label: "Deep core · lower back" },
  frontPlank: { regions: ["abs", "obliques"], label: "Abdominals · deep core" },
  hollowHold: { regions: ["abs"], label: "Abdominals · deep core" },
  reverseCrunch: { regions: ["abs"], label: "Lower abdominals" },
  supineHeelSlide: { regions: ["abs"], label: "Deep core · abdominals" },
  tabletopMarch: { regions: ["abs"], label: "Deep core · abdominals" },
  deadBugHeelTap: { regions: ["abs"], label: "Deep core · abdominals" },
  bentKneeSidePlank: { regions: ["obliques", "abs"], label: "Obliques · deep core" },
  kneelingForearmPlank: { regions: ["abs"], label: "Abdominals · deep core" },
  bearHover: {
    regions: ["abs", "obliques", "deltoids"],
    label: "Deep core · obliques · shoulders",
  },
  plankShoulderTap: {
    regions: ["abs", "obliques", "deltoids"],
    label: "Core · obliques · shoulders",
  },
  sidePlankHipLift: { regions: ["obliques", "abs"], label: "Obliques · core" },
  kneelingCableChop: { regions: ["obliques", "abs"], label: "Obliques · core" },
  standingBandLift: { regions: ["obliques", "abs"], label: "Obliques · core" },
  stabilityBallRollout: { regions: ["abs"], label: "Abdominals · deep core" },
  standingPallofHold: {
    regions: ["obliques", "abs"],
    label: "Obliques · anti-rotation core",
  },
  lyingLegRaise: { regions: ["abs"], label: "Lower abdominals" },
  hangingLegRaise: {
    regions: ["abs", "forearms"],
    label: "Abdominals · grip",
  },
  hangingKneeRaise: {
    regions: ["abs", "forearms"],
    label: "Abdominals · grip",
  },
  captainChairKneeRaise: { regions: ["abs"], label: "Abdominals" },
  kneelingCableCrunch: { regions: ["abs"], label: "Abdominals" },
  machineAbCrunch: { regions: ["abs"], label: "Abdominals" },
  crucifix: { regions: ["abs", "obliques"], label: "Abdominals · obliques" },
  crunchReachThrough: { regions: ["abs"], label: "Upper & mid abdominals" },
  bicycleCrunch: {
    regions: ["obliques", "abs"],
    label: "Obliques · abdominals",
  },
  switchingMountainClimber: {
    regions: ["abs", "obliques", "deltoids"],
    label: "Core · obliques · shoulders",
  },
  reachUps: { regions: ["abs"], label: "Upper & mid abdominals" },
  plankKneeToElbow: {
    regions: ["obliques", "abs", "deltoids"],
    label: "Obliques · core · shoulders",
  },
  plankInAndOut: {
    regions: ["abs", "obliques", "deltoids"],
    label: "Core · obliques · shoulders",
  },
  russianTwist: {
    regions: ["obliques", "abs"],
    label: "Obliques · abdominals",
  },

  // === NECK ===
  chinNod: { regions: ["neck"], label: "Deep neck flexors" },
  neckFrontHold: { regions: ["neck"], label: "Front neck muscles" },
  neckSideHold: { regions: ["neck"], label: "Side neck muscles" },
  neckBackHold: { regions: ["neck"], label: "Back neck muscles" },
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
  farLeg?: LimbPoints;
  farArm?: ArmPoints;
  weight: boolean;
  weightPoint?: Point;
  barbell?: boolean;
  unplanted?: boolean;
  cableAnchor?: Point;
  prop?: PoseProp;
  framing?: PoseFraming;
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
  let farLeg: AnatomyRig["farLeg"] = pose.farLeg;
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
    farArm: pose.farArm,
    weight: !!pose.weight,
    weightPoint: pose.weight,
    barbell: pose.barbell,
    unplanted: pose.unplanted,
    cableAnchor: pose.cableAnchor,
    prop: pose.prop,
    framing: pose.framing,
  };
}
