import existing from "./data/existing-library.json";
import { gymAbsAdditions } from "./data/gym-abs-additions";
import { coreAdditions } from "./data/core-additions";
import { exerciseAdditions } from "./data/exercise-additions";
import { Exercise, LoggedSet, uid } from "./model";
import {
  canonicalExerciseId,
  exerciseAliases,
  trackingKind,
} from "./exerciseMetadata";
export {
  canonicalExerciseId,
  isFavouriteExercise,
  trackingKind,
} from "./exerciseMetadata";
export { motionIds } from "./exercise-poses";
type Entry = Omit<Exercise, "id" | "muscles">;
const extra: Record<string, Entry & { muscles: string[] }> = {
  dbCurl: {
    name: "Standing dumbbell curl",
    equipment: "Dumbbells",
    sets: "2–3 sets · 8–12 reps",
    muscles: ["biceps"],
    steps: [
      "Stand tall with dumbbells by your sides, palms forward.",
      "Keep your elbows near your ribs as you bend them. Avoid swinging the trunk.",
      "Lower slowly until your elbows are comfortably straight.",
    ],
    tip: "Choose a load you can lift without leaning back.",
  },
  bodySquat: {
    name: "Bodyweight squat",
    equipment: "Bodyweight",
    sets: "2–3 sets · 8–15 reps",
    muscles: ["quads", "glutes"],
    steps: [
      "Stand with feet in a comfortable stance and keep your whole foot grounded.",
      "Bend at the hips and knees together, letting knees follow the direction of the toes.",
      "Stand back up through a range you control.",
    ],
    tip: "Depth depends on your control and comfort; a stable chair can provide a reference.",
  },
  reverseLunge: {
    name: "Reverse lunge",
    equipment: "Bodyweight or dumbbells",
    sets: "2–3 sets · 8–12 reps per side",
    muscles: ["quads", "glutes"],
    steps: [
      "Stand tall beside a stable support if needed.",
      "Step one foot back and bend both knees through a comfortable range.",
      "Push through the front foot to stand, then repeat or change sides.",
    ],
    tip: "Use a shorter range and support if balance limits control.",
  },
  stepUp: {
    name: "Step-up",
    equipment: "Stable low step",
    sets: "2–3 sets · 8–12 reps per side",
    muscles: ["quads", "glutes"],
    steps: [
      "Use a stable step low enough to control the movement. Place the whole lead foot on it.",
      "Push through the lead foot to stand on the step without springing off the back foot.",
      "Step down slowly and repeat.",
    ],
    tip: "Start with a low platform and no external weight.",
  },
  gluteBridge: {
    name: "Floor glute bridge",
    equipment: "Bodyweight · mat",
    sets: "2–3 sets · 10–15 reps",
    muscles: ["glutes", "hamstrings"],
    steps: [
      "Lie on your back with knees bent and feet flat.",
      "Brace gently and lift the pelvis until the thighs and trunk align.",
      "Lower under control, keeping your ribs down.",
    ],
    tip: "Stop before your lower back begins to arch.",
  },
  legPress: {
    name: "Leg press",
    equipment: "Leg press machine",
    sets: "2–3 sets · 8–12 reps",
    muscles: ["quads", "glutes"],
    steps: [
      "Adjust the seat and safety stops according to the machine instructions.",
      "Lower through a range that keeps the pelvis and back supported.",
      "Press through the whole foot without snapping the knees straight.",
    ],
    tip: "Machine setup and range vary. Ask gym staff to demonstrate the equipment.",
  },
  kneePushup: {
    name: "Knee push-up",
    equipment: "Bodyweight · mat",
    sets: "2–3 sets · 6–12 reps",
    muscles: ["chest", "triceps"],
    steps: [
      "Place hands slightly wider than the shoulders and rest on the knees.",
      "Keep a straight line from head to knees as you lower your chest.",
      "Press back up without the lower back sagging.",
    ],
    tip: "A higher incline may be a more comfortable alternative.",
  },
  barbellBench: {
    name: "Barbell bench press",
    equipment: "Bench · barbell · safety arms",
    sets: "2–3 sets · 6–10 reps",
    muscles: ["chest", "triceps"],
    steps: [
      "Set safety arms and use a spotter where appropriate. Lie with feet supported and eyes beneath the bar.",
      "Unrack with a controlled grip, then lower toward the chest with wrists over the forearms.",
      "Press up without bouncing the bar off the chest.",
    ],
    tip: "Learn the setup and use a manageable load before progressing.",
  },
  backSquat: {
    name: "Barbell back squat",
    equipment: "Rack · barbell · safety arms",
    sets: "2–3 sets · 5–8 reps",
    muscles: ["quads", "glutes"],
    steps: [
      "Set rack height and safety arms. Position the bar securely on the upper back.",
      "Brace and bend the hips and knees through a controlled range, keeping the whole foot grounded.",
      "Stand by extending the hips and knees together, then rerack carefully.",
    ],
    tip: "Get individual setup guidance before loading this movement.",
  },
  dbBentRow: {
    name: "Bent-over dumbbell row",
    equipment: "Dumbbells",
    sets: "2–3 sets · 8–12 reps",
    muscles: ["back", "biceps"],
    steps: [
      "Hinge at the hips with soft knees, holding dumbbells below the shoulders.",
      "Pull the elbows toward the hips while keeping the trunk steady.",
      "Lower slowly and avoid rounding or swinging the back.",
    ],
    tip: "Use a supported row if maintaining the hinge is difficult.",
  },
  farmerCarry: {
    name: "Farmer carry",
    equipment: "Dumbbells · clear walking area",
    sets: "2–3 carries · 20–30 metres",
    muscles: ["forearms", "abs", "back"],
    steps: [
      "Lift a manageable dumbbell in each hand with a controlled setup.",
      "Walk slowly with shoulders level, a tall trunk and normal breathing.",
      "Stop and lower the weights carefully before grip or posture fails.",
    ],
    tip: "Keep the route clear and start with short carries.",
  },
  bandPullApart: {
    name: "Band pull-apart",
    equipment: "Light resistance band",
    sets: "2–3 sets · 10–15 reps",
    muscles: ["shoulders", "back"],
    steps: [
      "Hold a light band in front of the chest with a comfortable grip.",
      "Move the arms apart while keeping the ribs down and shoulders comfortable.",
      "Return slowly without allowing the band to snap back.",
    ],
    tip: "Use light tension and avoid forcing the shoulders behind the body.",
  },
  seatedDbPress: {
    name: "Seated dumbbell press",
    equipment: "Dumbbells · supported bench",
    sets: "2–3 sets · 8–12 reps",
    muscles: ["shoulders", "triceps"],
    steps: [
      "Sit against a supported bench with dumbbells near shoulder height.",
      "Press upward through a comfortable path without arching the lower back.",
      "Lower slowly toward the starting position.",
    ],
    tip: "Keep forearms approximately underneath the dumbbells.",
  },
  frontPlank: {
    name: "Forearm plank",
    equipment: "Bodyweight · mat",
    sets: "2–3 holds · 15–30 seconds",
    muscles: ["abs"],
    steps: [
      "Place forearms on the mat, elbows approximately below the shoulders.",
      "Lift the trunk with knees or toes supporting you and keep breathing.",
      "End the hold before your back sags or you lose control.",
    ],
    tip: "A shorter controlled hold is preferable to a longer strained one.",
  },
};
function withMoves(
  group: (typeof existing.muscles)[keyof typeof existing.muscles],
  additions: Record<number, string[]>,
) {
  return {
    ...group,
    parts: group.parts.map((part, i) => ({
      ...part,
      moves: [...new Set([...part.moves, ...(additions[i] ?? [])])],
    })),
  };
}
export const muscles = {
  ...existing.muscles,
  biceps: withMoves(existing.muscles.biceps, {
    0: ["dbCurl"],
    1: ["dbCurl"],
  }),
  chest: withMoves(existing.muscles.chest, {
    0: ["barbellBench"],
    1: ["barbellBench", "kneePushup"],
  }),
  shoulders: withMoves(existing.muscles.shoulders, {
    2: ["bandPullApart"],
  }),
  triceps: withMoves(existing.muscles.triceps, {
    1: ["barbellBench"],
  }),
  forearms: withMoves(existing.muscles.forearms, {
    0: ["farmerCarry"],
    2: ["farmerCarry"],
  }),
  abs: withMoves(existing.muscles.abs, {
    0: [
      ...Object.keys(gymAbsAdditions),
      "deadBugHeelTap",
      "tabletopMarch",
      "plankShoulderTap",
      "frontPlank",
    ],
    1: [
      "supineHeelSlide",
      "kneelingForearmPlank",
      "bearHover",
      "stabilityBallRollout",
      "frontPlank",
    ],
  }),
  obliques: withMoves(existing.muscles.obliques, {
    0: ["sidePlankHipLift", "kneelingCableChop", "standingBandLift"],
    1: ["bentKneeSidePlank", "standingPallofHold", "bearHover"],
  }),
  quads: withMoves(existing.muscles.quads, {
    0: ["reverseLunge", "stepUp"],
    1: ["backSquat", "bodySquat", "legPress"],
    2: ["legPress", "reverseLunge", "stepUp"],
    3: ["backSquat", "bodySquat", "legPress"],
  }),
  back: withMoves(existing.muscles.back, {
    0: ["dbBentRow"],
    1: ["bandPullApart", "farmerCarry"],
    2: ["dbBentRow", "bandPullApart"],
  }),
  glutes: withMoves(existing.muscles.glutes, {
    0: ["backSquat", "bodySquat", "legPress", "reverseLunge", "stepUp"],
    1: ["reverseLunge", "stepUp"],
  }),
};
// Keep the old ID readable in saved routines without listing the same lift twice.
const all: Record<string, Entry & { muscles?: string[] }> = {
  ...existing.exercises,
  ...extra,
  ...exerciseAdditions,
  ...coreAdditions,
  ...gymAbsAdditions,
};
export const exercises: Exercise[] = Object.entries(all)
  .filter(([id]) => !exerciseAliases[id])
  .map(([id, e]) => ({
    ...e,
    id,
    tracking: trackingKind(id),
    muscles:
      e.muscles ??
      Object.entries(muscles)
        .filter(([, m]) => m.parts.some((p) => p.moves.includes(id)))
        .map(([key]) => key),
  }));
export const exerciseById: Record<string, Exercise> = Object.fromEntries(
  exercises.map((e) => [e.id, e]),
);
for (const [id, canonicalId] of Object.entries(exerciseAliases)) {
  exerciseById[id] = { ...exerciseById[canonicalId], id, aliasOf: canonicalId };
}

export function findExercises(query: string): Exercise[] {
  const words = (text: string) =>
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
  const terms = words(
    query
      .toLowerCase()
      .replace(/\b(raises|crunches)\b/g, (word) =>
        word === "raises" ? "raise" : "crunch",
      ),
  );
  if (!terms.length) return exercises;
  return exercises.filter((exercise) => {
    const names = exercise.muscles.map(
      (id) => muscles[id as keyof typeof muscles]?.name ?? id,
    );
    const tokens = words(
      [
        exercise.name,
        exercise.equipment,
        ...exercise.muscles,
        ...names,
        ...(exercise.muscles.some((m) => m === "abs" || m === "obliques")
          ? ["core"]
          : []),
      ].join(" "),
    );
    return terms.every((term) => tokens.some((token) => token.includes(term)));
  });
}

/** True when an exercise is performed with bodyweight by default (optionally weighted with +kg). */
export function isBodyweightExercise(exerciseId: string): boolean {
  const ex = exerciseById[canonicalExerciseId(exerciseId)];
  if (!ex) return false;
  const eq = ex.equipment.toLowerCase();
  return (
    eq.includes("bodyweight") ||
    eq.includes("pull-up bar") ||
    eq.includes("vertical knee-raise") ||
    eq.includes("stability ball") ||
    eq.includes("stable low step")
  );
}

/** Shared defaults keep timed holds and carries out of the repetitions field. */
export function createLoggedSet(exerciseId: string, id = uid()): LoggedSet {
  const kind = trackingKind(exerciseId);
  return {
    id,
    exerciseId,
    reps: kind === "reps" ? 8 : 0,
    weightKg: 0,
    complete: false,
    ...(kind === "duration"
      ? { durationSeconds: exerciseId.startsWith("neck") ? 5 : 20 }
      : {}),
    ...(kind === "distance" ? { distanceMetres: 20 } : {}),
  };
}
export const anatomy = existing.anatomy;
