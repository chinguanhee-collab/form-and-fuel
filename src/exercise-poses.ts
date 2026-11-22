export type Point = readonly [x: number, y: number];
type Pose = {
  head: Point;
  body: Point[][];
  joint: Point;
  weight?: Point;
};

function reach([x, y]: Point, length: number, radians: number): Point {
  return [x + length * Math.cos(radians), y + length * Math.sin(radians)];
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

export const exercisePoses = {
  shoulderPress(phase): Pose {
    const shoulder: Point = [128, 105];
    const elbow = reach(shoulder, 42, 0.15 - 1.55 * phase);
    const wrist = reach(elbow, 44, -Math.PI / 2);
    return {
      head: [126, 73],
      body: [
        [[128, 88], shoulder, [125, 179], [195, 181], [195, 259], [218, 259]],
        [shoulder, elbow, wrist],
      ],
      joint: elbow,
      weight: wrist,
    };
  },
  dbCurl(phase): Pose {
    const elbow: Point = [143, 137];
    const hand = reach(elbow, 54, ((70 - 125 * phase) * Math.PI) / 180);
    return {
      head: [140, 40],
      body: [
        [
          [140, 60],
          [140, 159],
        ],
        [
          [105, 263],
          [120, 263],
          [140, 159],
          [157, 263],
          [176, 263],
        ],
        [[141, 80], elbow, hand],
      ],
      joint: elbow,
      weight: hand,
    };
  },
  bodySquat(phase): Pose {
    const ankle: Point = [148, 263];
    const knee: Point = [
      ankle[0] + 55 * phase,
      ankle[1] - Math.sqrt(75 ** 2 - (55 * phase) ** 2),
    ];
    const hip: Point = [
      knee[0] - 70 * phase,
      knee[1] - Math.sqrt(75 ** 2 - (70 * phase) ** 2),
    ];
    const neck = reach(hip, 77, -Math.PI / 2 + 0.32 * phase);
    return {
      head: reach(neck, 19, -Math.PI / 2),
      body: [
        [neck, hip, knee, ankle, [170, 263]],
        [
          [neck[0] - 1, neck[1] + 16],
          [neck[0] + 60, neck[1] + 27],
        ],
      ],
      joint: knee,
    };
  },
  pushUp(phase): Pose {
    const ankle: Point = [52, 248],
      hand: Point = [194, 266];
    const angle = -0.48 + 0.36 * phase;
    const hip = reach(ankle, 97, angle);
    const shoulder = reach(ankle, 162, angle);
    const elbow = bentJoint(shoulder, hand, 49, 49, 1);
    return {
      head: reach(shoulder, 26, angle),
      body: [
        [[40, 266], ankle, hip, shoulder, reach(shoulder, 12, angle)],
        [shoulder, elbow, hand, [207, 266]],
      ],
      joint: elbow,
    };
  },
  gluteBridge(phase): Pose {
    const shoulder: Point = [83, 247],
      ankle: Point = [237, 259];
    // Finish at neutral hip extension: shoulder, hip and knee form one line.
    // Solve the top position from the planted ankle instead of lifting the
    // pelvis beyond that line as an arbitrary angle would do.
    const extendedKnee = bentJoint(shoulder, ankle, 78 + 60, 58, -1);
    const topAngle = Math.atan2(
      extendedKnee[1] - shoulder[1],
      extendedKnee[0] - shoulder[0],
    );
    const hip = reach(shoulder, 78, 0.12 + (topAngle - 0.12) * phase);
    const knee = bentJoint(hip, ankle, 60, 58, -1);
    return {
      head: [57, 249],
      body: [
        [[72, 249], shoulder, hip, knee, ankle, [244, 267], [260, 267]],
        [shoulder, [111, 263], [148, 263]],
      ],
      joint: hip,
    };
  },
  dumbbellFloorPress(phase): Pose {
    const shoulder: Point = [111, 241];
    const elbow = reach(shoulder, 42, -Math.PI / 2 + 2.03 * phase);
    const hand = reach(elbow, 44, -Math.PI / 2);
    return {
      head: [85, 247],
      body: [
        [
          [99, 245],
          shoulder,
          [179, 250],
          [218, 197],
          [244, 259],
          [249, 267],
          [269, 267],
        ],
        [shoulder, elbow, hand],
      ],
      joint: elbow,
      weight: hand,
    };
  },
  barbellBench(phase): Pose {
    const shoulder: Point = [110, 200];
    // Slight J-curve from shoulder lockout down toward mid-lower chest.
    const hand: Point = [110 + 18 * phase, 115 + 58 * phase];
    const elbow = bentJoint(shoulder, hand, 42, 44, 1);
    return {
      head: [84, 203],
      body: [
        [
          [98, 202],
          shoulder,
          [178, 206],
          [224, 211],
          [232, 260],
          [236, 268],
          [256, 268],
        ],
        [shoulder, elbow, hand],
      ],
      joint: elbow,
      weight: hand,
    };
  },
} satisfies Record<string, (phase: number) => Pose>;

export const motionIds = Object.keys(exercisePoses);

export function exercisePose(id: string, phase: number): Pose | undefined {
  if (!Object.hasOwn(exercisePoses, id)) return undefined;
  return exercisePoses[id as keyof typeof exercisePoses](phase);
}
