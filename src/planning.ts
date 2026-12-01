import type { Macros, Routine } from "./model";

export const goals = [
  "Gain strength",
  "Build muscle",
  "Maintain weight",
  "Lose fat",
] as const;
export type Goal = (typeof goals)[number];

export function profileGoal(goal: string): Goal {
  return goals.find((option) => option === goal) ?? "Maintain weight";
}

export const activityLevels = {
  "Mostly seated": 1.2,
  "Lightly active": 1.375,
  "Moderately active": 1.55,
  "Very active": 1.725,
} as const;

const nutritionByGoal = {
  "Gain strength": { energy: 1, protein: 1.8 },
  "Build muscle": { energy: 1.05, protein: 1.8 },
  "Maintain weight": { energy: 1, protein: 1.6 },
  "Lose fat": { energy: 0.85, protein: 2 },
} satisfies Record<Goal, { energy: number; protein: number }>;

export function estimateTargets({
  age,
  height,
  weight,
  sex,
  activity,
  goal,
}: {
  age: number;
  height: number;
  weight: number;
  sex: "Male" | "Female";
  activity: keyof typeof activityLevels;
  goal: Goal;
}): Macros {
  if (!Number.isInteger(age) || age < 18 || age > 120) {
    throw Error("Enter an adult age from 18 to 120.");
  }
  if (!Number.isFinite(height) || height <= 0 || height > 250) {
    throw Error("Enter a valid height in centimetres.");
  }
  if (!Number.isFinite(weight) || weight <= 0 || weight > 500) {
    throw Error("Enter a valid weight in kilograms.");
  }
  const resting =
    10 * weight + 6.25 * height - 5 * age + (sex === "Male" ? 5 : -161);
  const factors = nutritionByGoal[goal];
  const calories = Math.round(
    resting * activityLevels[activity] * factors.energy,
  );
  const protein = Math.round(weight * factors.protein);
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.round((calories - 4 * protein - 9 * fat) / 4);
  if (calories < 1000 || calories > 10000 || carbs < 0) {
    throw Error(
      "Check your profile values. This calculator couldn't produce usable targets.",
    );
  }
  return { calories, protein, carbs, fat };
}

export const equipmentOptions = [
  "Bodyweight",
  "Dumbbells",
  "Full gym",
] as const;
export const focusOptions = ["Balanced", "Upper body", "Lower body"] as const;
export const experienceOptions = ["Beginner", "Experienced"] as const;
export const weekdayLabels = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

type Equipment = (typeof equipmentOptions)[number];
type Focus = (typeof focusOptions)[number];
type Experience = (typeof experienceOptions)[number];
type SessionPlan = Omit<Routine, "id"> & { estimatedMinutes: number };

// The dumbbell options require dumbbells and floor space. Gym options may
// also use racks, cables, machines, and benches.
const movements = {
  Bodyweight: {
    legs: ["bodySquat", "bodySplitSquat"],
    push: ["kneePushup"],
    back: ["proneWRaise"],
    hinge: ["gluteBridge"],
    upper: ["pushUp"],
    lower: ["standingCalf", "hipAbduction"],
  },
  Dumbbells: {
    legs: ["squat", "reverseLunge"],
    push: ["dumbbellFloorPress"],
    back: ["dbBentRow"],
    hinge: ["rdl"],
    upper: ["lateralRaise", "dbCurl"],
    lower: ["singleLegCalf", "gluteBridge"],
  },
  "Full gym": {
    legs: ["legPress", "squat"],
    push: ["flatPress", "inclinePress"],
    back: ["pulldown", "seatedCableRow"],
    hinge: ["rdl", "hipThrust"],
    upper: ["lateralRaise", "cableCurl"],
    lower: ["legCurl", "seatedCalf"],
  },
} satisfies Record<Equipment, Record<string, string[]>>;

export function estimateRoutineMinutes(
  routine: Pick<Routine, "exerciseIds" | "setsPerExercise" | "setsByExercise">,
): number {
  const totalSets = routine.exerciseIds.reduce((sum, id) => {
    const raw = routine.setsByExercise?.[id] ?? routine.setsPerExercise ?? 3;
    return sum + Math.min(10, Math.max(1, Math.round(raw)));
  }, 0);
  return Math.ceil(5 + routine.exerciseIds.length + totalSets * 2);
}

export function suggestRoutines({
  goal,
  equipment,
  experience,
  focus,
  weekdays,
  minutes,
}: {
  goal: Goal;
  equipment: Equipment;
  experience: Experience;
  focus: Focus;
  weekdays: number[];
  minutes: 20 | 30 | 45 | 60;
}): SessionPlan[] {
  const days = [...new Set(weekdays)].sort(
    (a, b) => ((a + 6) % 7) - ((b + 6) % 7),
  );
  if (
    days.length < 1 ||
    days.length > 4 ||
    days.some((day) => !weekdayLabels[day])
  ) {
    throw Error("Choose one to four training days.");
  }
  const strength = goal === "Gain strength";
  const experienced = experience === "Experienced";
  const setsPerExercise =
    experienced && minutes >= 30 && (strength || goal === "Build muscle")
      ? 3
      : 2;
  const minutesPerExercise =
    1 + setsPerExercise * (strength && setsPerExercise === 3 ? 2.5 : 2);
  const exerciseLimit = Math.floor((minutes - 5) / minutesPerExercise);
  const pool = movements[equipment];

  return days.map((day, index) => {
    const pick = (options: readonly string[]) =>
      options[index % options.length];
    const split = days.length === 4;
    const upperDay = index % 2 === 0;
    const barbell =
      experienced &&
      strength &&
      equipment === "Full gym" &&
      (split ? index < 2 : upperDay);
    const legs = barbell ? "backSquat" : pick(pool.legs);
    const push = barbell
      ? "barbellBench"
      : equipment === "Bodyweight" && experienced
        ? "pushUp"
        : pick(pool.push);
    const back = pick(pool.back);
    const hinge = pick(pool.hinge);
    const core = pick(["deadBug", "frontPlank"]);
    const upper = [push, back, pick(pool.upper)];
    const lower = [legs, hinge, pick(pool.lower)];
    const name = split
      ? `${upperDay ? "Upper" : "Lower"} body ${index < 2 ? "A" : "B"}`
      : `Full body ${String.fromCharCode(65 + index)}`;
    const order = split
      ? [
          ...(upperDay ? upper : lower),
          core,
          ...(upperDay && focus === "Upper body" ? pool.upper : []),
          ...(!upperDay && focus === "Lower body" ? pool.lower : []),
        ]
      : focus === "Upper body"
        ? [push, back, legs, upper[2], hinge, core, lower[2]]
        : focus === "Lower body"
          ? [legs, hinge, push, back, lower[2], core, upper[2]]
          : [legs, push, back, hinge, core, upper[2], lower[2]];
    const exerciseIds = [...new Set(order)].slice(0, exerciseLimit);
    return {
      name,
      weekdays: [day],
      exerciseIds,
      setsPerExercise,
      estimatedMinutes: Math.ceil(5 + exerciseIds.length * minutesPerExercise),
    };
  });
}
