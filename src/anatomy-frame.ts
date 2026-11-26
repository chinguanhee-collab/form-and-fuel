import { segmentTransform, type AnatomyRig } from "./anatomy-rig";
import type { Point } from "./exercise-poses";

export type FigureFrame = Record<string, { transform?: string; d?: string }>;
/** The same drawing geometry is used for declarative native frames and web refs. */
export function anatomyFrame(id: string, rig: AnatomyRig): FigureFrame {
  const frame: FigureFrame = {};
  function limb(a: Point, b: Point, c: Point, foot: Point, side: string) {
    const planted =
      id !== "pushUp" && !rig.unplanted && c[1] >= 252 && foot[1] >= 254;
    const origin: Point = [
      c[0] +
        (id === "gluteBridge"
          ? 6
          : id === "dumbbellFloorPress" || id === "barbellBench"
            ? 4
            : 0),
      268,
    ];
    frame[`${side}-thigh`] = { transform: segmentTransform(a, b, 70, 0.72) };
    frame[`${side}-calf`] = { transform: segmentTransform(b, c, 70, 0.75) };
    frame[`${side}-connector`] = {
      d: planted
        ? `M${c[0] - 3} ${c[1] - 1} L${c[0] + 4} ${c[1] - 1} L${origin[0] + 4} ${origin[1] + 4} L${origin[0] - 4} ${origin[1] + 4} Z`
        : "",
    };
    const footScale = planted
      ? Math.max(0.25, Math.min(1, (foot[0] - origin[0]) / 24))
      : Math.max(
          0.25,
          Math.min(1, Math.hypot(foot[0] - c[0], foot[1] - c[1]) / 24),
        );
    frame[`${side}-foot`] = {
      transform: planted
        ? `translate(${origin[0]} ${origin[1]}) scale(${footScale} 1)`
        : `translate(${c[0]} ${c[1]}) rotate(${(Math.atan2(foot[1] - c[1], foot[0] - c[0]) * 180) / Math.PI}) scale(${footScale} 1)`,
    };
  }
  limb(rig.hip, rig.knee, rig.ankle, rig.toe, "near");
  const far = rig.farLeg ?? rig;
  limb(far.hip, far.knee, far.ankle, far.toe, "far");
  for (const side of ["near", "far"] as const) {
    const arm = side === "far" && rig.farArm ? rig.farArm : rig;
    frame[`${side}-upperArm`] = {
      transform: segmentTransform(arm.shoulder, arm.elbow, 70, 0.85),
    };
    frame[`${side}-forearm`] = {
      transform: segmentTransform(arm.elbow, arm.wrist, 70, 0.85),
    };
    frame[`${side}-hand`] = {
      transform: segmentTransform(
        arm.wrist,
        id === "pushUp"
          ? [arm.wrist[0] + 14, arm.wrist[1]]
          : [
              arm.wrist[0] + (arm.wrist[0] - arm.elbow[0]) / 4,
              arm.wrist[1] + (arm.wrist[1] - arm.elbow[1]) / 4,
            ],
        14,
      ),
    };
    const weightPos =
      side === "near" && rig.weightPoint ? rig.weightPoint : arm.wrist;
    frame[`${side}-dumbbell`] = {
      transform:
        id === "barbellBench" || rig.barbell
          ? `translate(${weightPos[0]} ${weightPos[1]})`
          : `translate(${weightPos[0]} ${weightPos[1]}) rotate(${(Math.atan2(arm.wrist[1] - arm.elbow[1], arm.wrist[0] - arm.elbow[0]) * 180) / Math.PI - 90})`,
    };
  }
  frame.torso = { transform: segmentTransform(rig.shoulder, rig.hip, 80) };
  const dx = rig.shoulder[0] - rig.head[0],
    dy = rig.shoulder[1] - rig.head[1],
    length = Math.hypot(dx, dy);
  frame.head = {
    transform:
      length < 0.001
        ? `translate(${rig.head[0]} ${rig.head[1]})`
        : `matrix(${dy / length} ${-dx / length} ${dx / length} ${dy / length} ${rig.head[0]} ${rig.head[1]})`,
  };
  return frame;
}
