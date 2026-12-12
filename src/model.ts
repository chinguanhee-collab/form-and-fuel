import { canonicalExerciseId, isFavouriteExercise } from "./exerciseMetadata";
import { healthMetrics, type HealthHistory } from "./health-types";
import { activityLevels, goals, type Goal } from "./planning";
import {
  finishRunner,
  reconcileRunner,
  transitionWorkout,
  type WorkoutEvent,
  type WorkoutRunner,
} from "./workout-flow";
export type Tab = "Today" | "Training" | "Muscle" | "Nutrition" | "Progress";
export type Macros = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};
export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
export type Meal = Macros & {
  id: string;
  date: string;
  name: string;
  slot?: MealSlot;
  sodiumMg?: number;
  fiberG?: number;
};
export type Profile = {
  name: string;
  birthDate: string;
  heightCm: number | null;
  weightKg: number | null;
  goal: string;
  maxHeartRate?: number | null;
};
export type TargetPreferences = {
  sex: "male" | "female";
  activity: keyof typeof activityLevels;
  goal: Goal;
};
export type Targets = Macros & {
  sleepMinutes: number;
  workoutBurnTarget?: number | null;
  totalBurnTarget?: number | null;
};
export type RoutineWorkoutMode = "sets" | "time";
export type SetTrackingMode = "reps" | "duration" | "distance";
export type Routine = {
  id: string;
  name: string;
  exerciseIds: string[];
  weekdays: number[];
  setsPerExercise?: number;
  setsByExercise?: Record<string, number>;
  workoutMode?: RoutineWorkoutMode;
  defaultDurationSeconds?: number;
  trackingByExercise?: Record<string, "reps" | "duration">;
  durationByExercise?: Record<string, number>;
  alternatives?: Record<string, string[]>;
  lastChoices?: Record<string, string>;
};
export function setsForRoutineExercise(
  routine: Pick<Routine, "setsPerExercise" | "setsByExercise">,
  exerciseId: string,
): number {
  const raw = routine.setsByExercise?.[exerciseId] ?? routine.setsPerExercise ?? 3;
  if (!Number.isFinite(raw)) return 3;
  return Math.min(10, Math.max(1, Math.round(raw)));
}
export function totalRoutineSets(
  routine: Pick<Routine, "exerciseIds" | "setsPerExercise" | "setsByExercise">,
): number {
  return routine.exerciseIds.reduce(
    (sum, id) => sum + setsForRoutineExercise(routine, id),
    0,
  );
}
export function trackingForRoutineExercise(
  routine: Pick<Routine, "workoutMode" | "trackingByExercise">,
  exerciseId: string,
  defaultKind: SetTrackingMode = "reps",
): SetTrackingMode {
  const explicit = routine.trackingByExercise?.[exerciseId];
  if (explicit === "reps" || explicit === "duration") return explicit;
  if (routine.workoutMode === "time") return "duration";
  return defaultKind;
}
export function durationForRoutineExercise(
  routine: Pick<Routine, "defaultDurationSeconds" | "durationByExercise">,
  exerciseId: string,
  fallbackSeconds = 45,
): number {
  const raw =
    routine.durationByExercise?.[exerciseId] ??
    routine.defaultDurationSeconds ??
    fallbackSeconds;
  if (!Number.isFinite(raw)) return fallbackSeconds;
  return Math.min(3600, Math.max(5, Math.round(raw)));
}
export type SetLoadMode = "bodyweight" | "weighted";
export type SetType = "warmup" | "working" | "drop" | "failure";
export type LoggedSet = {
  id: string;
  exerciseId: string;
  reps: number;
  weightKg: number;
  complete: boolean;
  loadMode?: SetLoadMode;
  trackingMode?: SetTrackingMode;
  durationSeconds?: number;
  distanceMetres?: number;
  setType?: SetType;
  rir?: number;
};
export function effectiveSetTracking(
  set: Pick<LoggedSet, "trackingMode">,
  defaultKind: SetTrackingMode,
): SetTrackingMode {
  return set.trackingMode ?? defaultKind;
}
export type Session = {
  id: string;
  routineId: string;
  name: string;
  date: string;
  startedAt: number;
  completedAt: number | null;
  sets: LoggedSet[];
  restUntil?: number | null;
  runner?: WorkoutRunner;
};
export type Recovery = {
  sleepMinutes: number | null;
  workoutCalories: number | null;
  totalCalories: number | null;
};
export type WeightUnit = "kg" | "lb";
export type RestAlertMode = "sound" | "vibrate" | "silent";
export type AppPreferences = {
  autoplayDemos: boolean;
  weightUnit?: WeightUnit;
  hapticsEnabled?: boolean;
  restAlerts?: RestAlertMode;
  biometricLock?: boolean;
};
const KG_TO_LB = 2.20462262;
export function kgToLb(kg: number): number {
  return Math.round(kg * KG_TO_LB * 10) / 10;
}
export function lbToKg(lb: number): number {
  return Math.round((lb / KG_TO_LB) * 100) / 100;
}
export function formatWeight(kg: number, unit: WeightUnit = "kg"): string {
  return unit === "lb" ? `${kgToLb(kg)} lb` : `${kg} kg`;
}
export type DailyHabit = {
  waterMl?: number;
  creatine?: boolean;
};
export type BodyMeasurement = {
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
};
export type AppState = {
  schema: 1;
  sample: boolean;
  profile: Profile;
  targets: Record<string, Targets>;
  meals: Meal[];
  dishes: Omit<Meal, "date">[];
  routines: Routine[];
  sessions: Session[];
  recovery: Record<string, Recovery>;
  favourites: string[];
  healthConnect?: HealthHistory;
  googleHealth?: HealthHistory;
  weightHistory?: Record<string, number>;
  targetPreferences?: TargetPreferences;
  preferences?: AppPreferences;
  habits?: Record<string, DailyHabit>;
  bodyMeasurements?: Record<string, BodyMeasurement>;
  exerciseNotes?: Record<string, string>;
};
export type Exercise = {
  id: string;
  name: string;
  equipment: string;
  sets: string;
  steps: string[];
  tip: string;
  muscles: string[];
  tracking?: "reps" | "duration" | "distance";
  aliasOf?: string;
};
export const STORAGE_KEY = "form-fuel-mobile-preview-v1";
export function localDate(now = new Date()): string {
  if (!Number.isFinite(now.getTime()))
    throw Error("Enter a valid calendar date.");
  return `${String(now.getFullYear()).padStart(4, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function validDate(value: string): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 1 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = calendarDate(value);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}
// Construct at local noon: date-only records must not shift through UTC or DST.
function calendarDate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(0);
  date.setHours(12, 0, 0, 0);
  // setFullYear also handles years 1–99, unlike the Date(y, m, d) constructor.
  date.setFullYear(y, m - 1, d);
  return date;
}
export function shiftDate(value: string, days: number): string {
  if (!validDate(value) || !Number.isInteger(days))
    throw Error("Enter a valid calendar date and whole-day offset.");
  const date = calendarDate(value);
  date.setDate(date.getDate() + days);
  const result = localDate(date);
  if (!validDate(result)) throw Error("The calendar date is out of range.");
  return result;
}
export function weekday(value: string) {
  if (!validDate(value)) throw Error("Enter a valid calendar date.");
  return calendarDate(value).getDay();
}
export function weekDates(value: string): string[] {
  const start = shiftDate(value, -((weekday(value) + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => shiftDate(start, i));
}
export function ageAt(birthDate: string, day = localDate()): number | null {
  if (!validDate(birthDate) || !validDate(day) || birthDate > day) return null;
  const [y, m, d] = birthDate.split("-").map(Number),
    [yy, mm, dd] = day.split("-").map(Number);
  return yy - y - (mm < m || (mm === m && dd < d) ? 1 : 0);
}
export function emptyState(): AppState {
  return {
    schema: 1,
    sample: false,
    profile: {
      name: "",
      birthDate: "",
      heightCm: null,
      weightKg: null,
      goal: "Gain strength",
    },
    targets: {},
    meals: [],
    dishes: [],
    routines: [],
    sessions: [],
    recovery: {},
    favourites: [],
  };
}
export function uid() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
}
export function targetsFor(state: AppState, date: string): Targets | null {
  if (!validDate(date)) return null;
  const key = Object.keys(state.targets)
    .filter((k) => validDate(k) && k <= date)
    .sort()
    .at(-1);
  return key ? state.targets[key] : null;
}

export function recoveryFor(
  state: AppState,
  date: string,
): Recovery & { activeCalories: number | null } {
  const manual = state.recovery[date];
  const health = state.healthConnect?.days[date];
  const direct = state.googleHealth?.days[date];
  const workouts = direct?.workouts;
  const completeCalories =
    workouts?.length && workouts.every((w) => w.caloriesKcal != null);
  const sorted = [...(workouts ?? [])].sort(
    (a, b) => Date.parse(a.startTime) - Date.parse(b.startTime),
  );
  const overlaps = sorted.some(
    (w, i) =>
      i > 0 && Date.parse(w.startTime) < Date.parse(sorted[i - 1].endTime),
  );
  const workoutCalories =
    completeCalories && !overlaps
      ? Math.round(workouts.reduce((sum, w) => sum + w.caloriesKcal!, 0))
      : null;
  return {
    sleepMinutes:
      manual?.sleepMinutes ??
      direct?.sleep?.value ??
      health?.sleep?.value ??
      null,
    workoutCalories: manual?.workoutCalories ?? workoutCalories,
    totalCalories:
      manual?.totalCalories ??
      direct?.totalCalories?.value ??
      health?.totalCalories?.value ??
      null,
    activeCalories:
      direct?.activeCalories?.value ?? health?.activeCalories?.value ?? null,
  };
}
export function totalsFor(state: AppState, date: string): Macros {
  const totals = state.meals
    .filter((m) => m.date === date)
    .reduce(
      (a, m) => ({
        calories: a.calories + m.calories,
        protein: a.protein + m.protein,
        carbs: a.carbs + m.carbs,
        fat: a.fat + m.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
  // Keep decimal food entries stable without rounding every intermediate sum.
  return Object.fromEntries(
    Object.entries(totals).map(([key, value]) => [
      key,
      Math.round((value + Number.EPSILON) * 100) / 100,
    ]),
  ) as Macros;
}
export function activeSession(state: AppState) {
  return state.sessions.find((s) => s.completedAt === null);
}
export function sleepLabel(minutes: number | null | undefined) {
  return minutes == null ||
    !Number.isFinite(minutes) ||
    minutes < 0 ||
    minutes > 1440
    ? "Not logged"
    : `${Math.floor(Math.round(minutes) / 60)} h ${Math.round(minutes) % 60} m`;
}
export function sampleState(day = localDate()): AppState {
  const s = emptyState();
  s.sample = true;
  s.profile = {
    name: "Sample athlete",
    birthDate: "2002-05-15",
    heightCm: 175,
    weightKg: 70,
    goal: "Gain strength",
  };
  s.targets[shiftDate(day, -14)] = {
    calories: 2600,
    protein: 140,
    carbs: 330,
    fat: 80,
    sleepMinutes: 480,
  };
  s.routines = [
    {
      id: "sample-a",
      name: "Full body A",
      exerciseIds: ["squat", "flatPress", "row", "rdl"],
      weekdays: [1, 4],
    },
    {
      id: "sample-b",
      name: "Full body B",
      exerciseIds: ["splitSquat", "shoulderPress", "pulldown", "deadBug"],
      weekdays: [2, 6],
    },
  ];
  s.meals = [
    {
      id: "sample-breakfast",
      date: day,
      name: "Oats, yogurt & banana",
      calories: 520,
      protein: 32,
      carbs: 76,
      fat: 12,
    },
    {
      id: "sample-lunch",
      date: day,
      name: "Chicken rice bowl",
      calories: 680,
      protein: 44,
      carbs: 83,
      fat: 19,
    },
  ];
  s.recovery[day] = {
    sleepMinutes: 445,
    workoutCalories: null,
    totalCalories: null,
  };
  s.sessions = [
    {
      id: "sample-session",
      routineId: "sample-a",
      name: "Full body A",
      date: shiftDate(day, -2),
      startedAt: calendarDate(shiftDate(day, -2)).getTime(),
      completedAt: calendarDate(shiftDate(day, -2)).getTime() + 45 * 60000,
      sets: [
        {
          id: "sample-set",
          exerciseId: "squat",
          reps: 8,
          weightKg: 30,
          complete: true,
        },
      ],
    },
  ];
  return s;
}
export type Action =
  | { type: "replace"; state: AppState }
  | { type: "profile"; profile: Profile; date?: string }
  | { type: "weighIn"; date: string; weightKg: number }
  | { type: "targetPreferences"; preferences: TargetPreferences }
  | { type: "preferences"; preferences: AppPreferences }
  | { type: "targets"; date: string; targets: Targets }
  | { type: "meal"; meal: Meal }
  | { type: "removeMeal"; id: string }
  | { type: "dish"; dish: Omit<Meal, "date"> }
  | { type: "removeDish"; id: string }
  | { type: "routine"; routine: Routine }
  | { type: "addRoutines"; routines: Routine[] }
  | { type: "removeRoutine"; id: string }
  | { type: "session"; session: Session }
  | { type: "workoutFlow"; id: string; event: WorkoutEvent }
  | {
      type: "sessionSet";
      sessionId: string;
      setId: string;
      patch: Partial<
        Pick<
          LoggedSet,
          | "reps"
          | "weightKg"
          | "complete"
          | "loadMode"
          | "trackingMode"
          | "durationSeconds"
          | "distanceMetres"
          | "setType"
          | "rir"
        >
      >;
    }
  | { type: "addSessionSet"; sessionId: string; set: LoggedSet }
  | { type: "removeSessionSet"; sessionId: string; setId: string }
  | {
      type: "patchSession";
      id: string;
      patch: Partial<
        Pick<Session, "name" | "date" | "completedAt" | "restUntil">
      >;
    }
  | { type: "finishSession"; id: string; completedAt: number }
  | { type: "removeSession"; id: string }
  | { type: "recovery"; date: string; recovery: Recovery }
  | { type: "healthSync"; history: HealthHistory }
  | { type: "googleHealthSync"; history: HealthHistory }
  | { type: "clearGoogleHealthData" }
  | { type: "clearHealthData" }
  | { type: "reorderRoutines"; ids: string[] }
  | { type: "favourite"; id: string }
  | { type: "habit"; date: string; patch: DailyHabit }
  | { type: "bodyMeasurement"; date: string; entry: BodyMeasurement }
  | { type: "exerciseNote"; exerciseId: string; note: string };
function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((x) => x.id === item.id)
    ? items.map((x) => (x.id === item.id ? item : x))
    : [...items, item];
}
export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "replace":
      return validState(action.state) ? action.state : state;
    case "targetPreferences":
      return validTargetPreferences(action.preferences)
        ? { ...state, targetPreferences: action.preferences }
        : state;
    case "preferences":
      return validPreferences(action.preferences)
        ? { ...state, preferences: action.preferences }
        : state;
    case "weighIn": {
      if (
        !validDate(action.date) ||
        action.date > localDate() ||
        !Number.isFinite(action.weightKg) ||
        action.weightKg <= 0 ||
        action.weightKg > 500
      )
        return state;
      const latest =
        Object.keys(state.weightHistory ?? {})
          .sort()
          .at(-1) ?? (state.profile.weightKg !== null ? localDate() : "");
      return {
        ...state,
        weightHistory: {
          ...state.weightHistory,
          [action.date]: action.weightKg,
        },
        profile:
          action.date >= latest
            ? { ...state.profile, weightKg: action.weightKg }
            : state.profile,
      };
    }
    case "profile":
      return validProfile(action.profile) &&
        (!action.profile.birthDate ||
          (ageAt(action.profile.birthDate) !== null &&
            ageAt(action.profile.birthDate)! <= 120)) &&
        (action.profile.weightKg === null ||
          (action.profile.weightKg > 0 && action.profile.weightKg <= 500)) &&
        (action.profile.heightCm === null ||
          (action.profile.heightCm > 0 && action.profile.heightCm <= 250))
        ? {
            ...state,
            profile: action.profile,
            ...(action.profile.weightKg !== null &&
            (action.profile.weightKg !== state.profile.weightKg ||
              action.date !== undefined) &&
            (action.date === undefined || validDate(action.date))
              ? {
                  weightHistory: {
                    ...state.weightHistory,
                    [action.date ?? localDate()]: action.profile.weightKg,
                  },
                }
              : {}),
          }
        : state;
    case "targets":
      return validDate(action.date) &&
        validTargets(action.targets) &&
        action.targets.calories > 0
        ? {
            ...state,
            targets: { ...state.targets, [action.date]: action.targets },
          }
        : state;
    case "meal":
      return validMeal(action.meal)
        ? { ...state, meals: upsert(state.meals, action.meal) }
        : state;
    case "removeMeal":
      return { ...state, meals: state.meals.filter((m) => m.id !== action.id) };
    case "dish":
      return validDish(action.dish)
        ? { ...state, dishes: upsert(state.dishes, action.dish) }
        : state;
    case "removeDish":
      return {
        ...state,
        dishes: state.dishes.filter((d) => d.id !== action.id),
      };
    case "routine":
      return validRoutine(action.routine)
        ? { ...state, routines: upsert(state.routines, action.routine) }
        : state;
    case "addRoutines": {
      const routines = [...state.routines, ...action.routines];
      return action.routines.every(validRoutine) &&
        unique(routines.map((r) => r.id))
        ? { ...state, routines }
        : state;
    }
    case "removeRoutine":
      return {
        ...state,
        routines: state.routines.filter((r) => r.id !== action.id),
      };
    case "reorderRoutines": {
      if (
        action.ids.length !== state.routines.length ||
        !unique(action.ids)
      )
        return state;
      const byId = new Map(state.routines.map((r) => [r.id, r]));
      const next: Routine[] = [];
      for (const id of action.ids) {
        const found = byId.get(id);
        if (!found) return state;
        next.push(found);
      }
      return { ...state, routines: next };
    }
    case "session":
      if (!validSession(action.session)) return state;
      if (
        action.session.completedAt !== null &&
        !action.session.sets.some(recordedSet)
      )
        return state;
      // Creating a second active session can strand the first one in the UI.
      if (
        action.session.completedAt === null &&
        state.sessions.some(
          (s) => s.id !== action.session.id && s.completedAt === null,
        )
      )
        return state;
      return { ...state, sessions: upsert(state.sessions, action.session) };
    case "workoutFlow":
      return updateSession(state, action.id, (session) =>
        transitionWorkout(session, action.event),
      );
    case "sessionSet":
      return updateSession(state, action.sessionId, (session) =>
        !session.sets.some((set) => set.id === action.setId)
          ? session
          : {
              ...session,
              sets: session.sets.map((set) =>
                set.id === action.setId
                  ? {
                      ...set,
                      ...action.patch,
                      id: set.id,
                      exerciseId: set.exerciseId,
                    }
                  : set,
              ),
            },
      );
    case "addSessionSet":
      return updateSession(state, action.sessionId, (session) =>
        session.sets.some((set) => set.id === action.set.id)
          ? session
          : { ...session, sets: [...session.sets, action.set] },
      );
    case "removeSessionSet":
      return updateSession(state, action.sessionId, (session) =>
        !session.sets.some((set) => set.id === action.setId)
          ? session
          : {
              ...session,
              sets: session.sets.filter((set) => set.id !== action.setId),
            },
      );
    case "patchSession":
      return updateSession(state, action.id, (session) => ({
        ...session,
        ...action.patch,
        id: session.id,
        routineId: session.routineId,
        sets: session.sets,
      }));
    case "finishSession":
      return updateSession(state, action.id, (session) =>
        session.completedAt !== null
          ? session
          : finishRunner(session, action.completedAt),
      );
    case "removeSession":
      return {
        ...state,
        sessions: state.sessions.filter((s) => s.id !== action.id),
      };
    case "recovery":
      return validDate(action.date) && validRecovery(action.recovery)
        ? {
            ...state,
            recovery: { ...state.recovery, [action.date]: action.recovery },
          }
        : state;
    case "googleHealthSync": {
      if (
        state.sample ||
        !validHealthHistory(action.history) ||
        action.history.syncedAt < (state.googleHealth?.syncedAt ?? 0)
      )
        return state;
      const days = { ...state.googleHealth?.days };
      for (const [date, patch] of Object.entries(action.history.days)) {
        days[date] = { ...days[date], ...patch };
      }
      return {
        ...state,
        googleHealth: { days, syncedAt: action.history.syncedAt },
      };
    }
    case "clearGoogleHealthData": {
      const { googleHealth, ...rest } = state;
      return googleHealth ? rest : state;
    }
    case "healthSync": {
      if (state.sample || !validHealthHistory(action.history)) return state;
      if (action.history.syncedAt < (state.healthConnect?.syncedAt ?? 0))
        return state;
      const days = { ...state.healthConnect?.days };
      for (const [date, patch] of Object.entries(action.history.days)) {
        days[date] = { ...days[date], ...patch };
      }
      return {
        ...state,
        healthConnect: {
          days,
          syncedAt: Math.max(
            action.history.syncedAt,
            state.healthConnect?.syncedAt ?? 0,
          ),
        },
      };
    }
    case "clearHealthData": {
      const { healthConnect, ...rest } = state;
      return healthConnect ? rest : state;
    }
    case "favourite":
      return idText(action.id)
        ? {
            ...state,
            favourites: isFavouriteExercise(state.favourites, action.id)
              ? state.favourites.filter(
                  (id) =>
                    canonicalExerciseId(id) !== canonicalExerciseId(action.id),
                )
              : [...state.favourites, canonicalExerciseId(action.id)],
          }
        : state;
    case "habit": {
      if (!validDate(action.date)) return state;
      const cur = state.habits?.[action.date] ?? {};
      const next: DailyHabit = { ...cur };
      if (action.patch.waterMl !== undefined) {
        if (
          typeof action.patch.waterMl !== "number" ||
          !Number.isFinite(action.patch.waterMl)
        )
          return state;
        next.waterMl = Math.min(20000, Math.max(0, Math.round(action.patch.waterMl)));
      }
      if (action.patch.creatine !== undefined) {
        if (typeof action.patch.creatine !== "boolean") return state;
        next.creatine = action.patch.creatine;
      }
      if (!validDailyHabit(next)) return state;
      return {
        ...state,
        habits: {
          ...state.habits,
          [action.date]: next,
        },
      };
    }
    case "bodyMeasurement": {
      if (!validDate(action.date) || !validBodyMeasurement(action.entry))
        return state;
      const prev = state.bodyMeasurements?.[action.date] ?? {};
      const merged: BodyMeasurement = {
        ...prev,
        ...action.entry,
      };
      if (!validBodyMeasurement(merged)) return state;
      return {
        ...state,
        bodyMeasurements: {
          ...state.bodyMeasurements,
          [action.date]: merged,
        },
      };
    }
    case "exerciseNote": {
      if (!idText(action.exerciseId)) return state;
      const canonical = canonicalExerciseId(action.exerciseId);
      const cleaned = action.note.replace(/\s+/g, " ").trim().slice(0, 240);
      const nextNotes = { ...state.exerciseNotes };
      if (cleaned) {
        nextNotes[canonical] = cleaned;
      } else {
        delete nextNotes[canonical];
      }
      return Object.keys(nextNotes).length
        ? { ...state, exerciseNotes: nextNotes }
        : (() => {
            const { exerciseNotes: _omit, ...rest } = state;
            return rest;
          })();
    }
  }
}
function updateSession(
  state: AppState,
  id: string,
  update: (session: Session) => Session,
): AppState {
  const current = state.sessions.find((session) => session.id === id);
  if (!current) return state;
  const updated = update(current);
  const next = updated === current ? current : reconcileRunner(updated);
  if (next === current || !validSession(next)) return state;
  // A finished session must retain at least one completed set after a correction.
  if (next.completedAt !== null && !next.sets.some(recordedSet)) return state;
  if (
    next.completedAt === null &&
    state.sessions.some((s) => s.id !== id && s.completedAt === null)
  )
    return state;
  return {
    ...state,
    sessions: state.sessions.map((session) =>
      session.id === id ? next : session,
    ),
  };
}

function recordedSet(set: LoggedSet): boolean {
  const quantity = set.durationSeconds ?? set.distanceMetres ?? set.reps;
  return set.complete && quantity > 0;
}

const dataError =
  "Unsupported or damaged app data. The saved copy has not been replaced.";
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const number = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const nullable = (v: unknown): v is number | null => v === null || number(v);
const text = (v: unknown): v is string => typeof v === "string";
const idText = (v: unknown): v is string => text(v) && v.trim().length > 0;
const whole = (v: unknown): v is number => number(v) && Number.isSafeInteger(v);
const timestamp = (v: unknown): v is number =>
  whole(v) && v <= 8640000000000000;
const unique = (items: readonly unknown[]): boolean =>
  new Set(items).size === items.length;
const uniqueIds = (items: readonly { id: string }[]): boolean =>
  unique(items.map((item) => item.id));
function validMacros(v: unknown): v is Macros {
  return (
    object(v) &&
    ["calories", "protein", "carbs", "fat"].every((k) => number(v[k]))
  );
}
function validProfile(v: unknown): v is Profile {
  return (
    object(v) &&
    text(v.name) &&
    text(v.birthDate) &&
    (!v.birthDate || validDate(v.birthDate)) &&
    nullable(v.weightKg) &&
    nullable(v.heightCm) &&
    text(v.goal) &&
    (v.maxHeartRate === undefined ||
      v.maxHeartRate === null ||
      (whole(v.maxHeartRate) && v.maxHeartRate >= 120 && v.maxHeartRate <= 230))
  );
}
function validTargets(v: unknown): v is Targets {
  return (
    object(v) &&
    whole(v.sleepMinutes) &&
    v.sleepMinutes <= 1440 &&
    [v.workoutBurnTarget, v.totalBurnTarget].every(
      (x) =>
        x === undefined ||
        x === null ||
        (typeof x === "number" && Number.isFinite(x) && x > 0 && x <= 30000),
    ) &&
    validMacros(v)
  );
}
const MEAL_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
function validDish(v: unknown): v is Omit<Meal, "date"> {
  if (!object(v)) return false;
  const raw = v as Record<string, unknown>;
  return (
    idText(raw.id) &&
    idText(raw.name) &&
    (raw.slot === undefined || MEAL_SLOTS.includes(raw.slot as MealSlot)) &&
    (raw.sodiumMg === undefined ||
      (number(raw.sodiumMg) && raw.sodiumMg <= 30000)) &&
    (raw.fiberG === undefined || (number(raw.fiberG) && raw.fiberG <= 500)) &&
    validMacros(raw)
  );
}
function validMeal(v: unknown): v is Meal {
  return object(v) && text(v.date) && validDate(v.date) && validDish(v);
}
function validRoutine(v: unknown): v is Routine {
  return (
    object(v) &&
    idText(v.id) &&
    idText(v.name) &&
    Array.isArray(v.exerciseIds) &&
    v.exerciseIds.every(idText) &&
    unique(v.exerciseIds) &&
    Array.isArray(v.weekdays) &&
    v.weekdays.every((d) => whole(d) && d <= 6) &&
    unique(v.weekdays) &&
    (v.lastChoices === undefined ||
      (object(v.lastChoices) &&
        Object.entries(v.lastChoices).every(
          ([primary, choice]) =>
            Array.isArray(v.exerciseIds) &&
            v.exerciseIds.includes(primary) &&
            idText(choice) &&
            (choice === primary ||
              (object(v.alternatives) &&
                Array.isArray(v.alternatives[primary]) &&
                (v.alternatives[primary] as unknown[]).includes(choice))),
        ))) &&
    (v.alternatives === undefined ||
      (object(v.alternatives) &&
        Object.entries(v.alternatives).every(
          ([primary, choices]) =>
            v.exerciseIds instanceof Array &&
            v.exerciseIds.includes(primary) &&
            Array.isArray(choices) &&
            choices.length <= 20 &&
            choices.every((id) => idText(id) && id !== primary) &&
            unique(choices),
        ))) &&
    (v.setsPerExercise === undefined ||
      (whole(v.setsPerExercise) &&
        v.setsPerExercise >= 1 &&
        v.setsPerExercise <= 10)) &&
    (v.setsByExercise === undefined ||
      (object(v.setsByExercise) &&
        Object.entries(v.setsByExercise).every(
          ([exerciseId, count]) =>
            Array.isArray(v.exerciseIds) &&
            v.exerciseIds.includes(exerciseId) &&
            whole(count) &&
            count >= 1 &&
            count <= 10,
        ))) &&
    (v.workoutMode === undefined ||
      v.workoutMode === "sets" ||
      v.workoutMode === "time") &&
    (v.defaultDurationSeconds === undefined ||
      (whole(v.defaultDurationSeconds) &&
        v.defaultDurationSeconds >= 5 &&
        v.defaultDurationSeconds <= 3600)) &&
    (v.trackingByExercise === undefined ||
      (object(v.trackingByExercise) &&
        Object.entries(v.trackingByExercise).every(
          ([exerciseId, mode]) =>
            Array.isArray(v.exerciseIds) &&
            v.exerciseIds.includes(exerciseId) &&
            (mode === "reps" || mode === "duration"),
        ))) &&
    (v.durationByExercise === undefined ||
      (object(v.durationByExercise) &&
        Object.entries(v.durationByExercise).every(
          ([exerciseId, seconds]) =>
            Array.isArray(v.exerciseIds) &&
            v.exerciseIds.includes(exerciseId) &&
            whole(seconds) &&
            seconds >= 5 &&
            seconds <= 3600,
        )))
  );
}
function validSet(v: unknown): v is LoggedSet {
  return (
    object(v) &&
    idText(v.id) &&
    idText(v.exerciseId) &&
    whole(v.reps) &&
    number(v.weightKg) &&
    typeof v.complete === "boolean" &&
    (v.loadMode === undefined ||
      v.loadMode === "bodyweight" ||
      v.loadMode === "weighted") &&
    (v.trackingMode === undefined ||
      v.trackingMode === "reps" ||
      v.trackingMode === "duration" ||
      v.trackingMode === "distance") &&
    (v.durationSeconds === undefined || whole(v.durationSeconds)) &&
    (v.distanceMetres === undefined || number(v.distanceMetres)) &&
    (v.setType === undefined ||
      v.setType === "warmup" ||
      v.setType === "working" ||
      v.setType === "drop" ||
      v.setType === "failure") &&
    (v.rir === undefined || (whole(v.rir) && v.rir <= 5))
  );
}
function validSession(v: unknown): v is Session {
  return (
    object(v) &&
    idText(v.id) &&
    idText(v.name) &&
    text(v.routineId) &&
    text(v.date) &&
    validDate(v.date) &&
    timestamp(v.startedAt) &&
    (v.completedAt === null ||
      (timestamp(v.completedAt) && v.completedAt >= v.startedAt)) &&
    Array.isArray(v.sets) &&
    v.sets.every(validSet) &&
    uniqueIds(v.sets) &&
    (v.restUntil === undefined ||
      v.restUntil === null ||
      timestamp(v.restUntil)) &&
    (v.runner === undefined || validRunner(v.runner))
  );
}
function validRunner(v: unknown): v is WorkoutRunner {
  return (
    object(v) &&
    Array.isArray(v.exerciseOrder) &&
    v.exerciseOrder.every(idText) &&
    unique(v.exerciseOrder) &&
    (v.currentSetId === null || idText(v.currentSetId)) &&
    (v.lastCompletedSetId === undefined ||
      v.lastCompletedSetId === null ||
      idText(v.lastCompletedSetId)) &&
    ["exercise", "rest", "complete"].includes(String(v.phase)) &&
    [60, 90, 120].includes(Number(v.restSeconds)) &&
    typeof v.restSeconds === "number" &&
    (v.pausedAt === null || timestamp(v.pausedAt)) &&
    whole(v.pausedMs) &&
    (v.remainingRestMs === null || whole(v.remainingRestMs))
  );
}
function validRecovery(v: unknown): v is Recovery {
  return (
    object(v) &&
    (v.sleepMinutes === null ||
      (whole(v.sleepMinutes) && v.sleepMinutes <= 1440)) &&
    nullable(v.workoutCalories) &&
    nullable(v.totalCalories)
  );
}
function validWatchWorkouts(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.every(
      (v) =>
        object(v) &&
        idText(v.id) &&
        idText(v.source) &&
        text(v.title) &&
        whole(v.exerciseType) &&
        text(v.startTime) &&
        text(v.endTime) &&
        Number.isFinite(Date.parse(v.startTime)) &&
        Date.parse(v.endTime) > Date.parse(v.startTime) &&
        whole(v.durationMinutes) &&
        (v.elapsedMinutes === undefined ||
          (whole(v.elapsedMinutes) &&
            v.elapsedMinutes >= v.durationMinutes &&
            v.elapsedMinutes <= 2880)) &&
        (v.caloriesKcal === undefined ||
          (typeof v.caloriesKcal === "number" &&
            Number.isFinite(v.caloriesKcal) &&
            v.caloriesKcal >= 0 &&
            v.caloriesKcal <= 30000)) &&
        (v.averageHeartRate === undefined ||
          (whole(v.averageHeartRate) &&
            v.averageHeartRate > 0 &&
            v.averageHeartRate <= 300)) &&
        (v.distanceMeters === undefined ||
          (typeof v.distanceMeters === "number" &&
            Number.isFinite(v.distanceMeters) &&
            v.distanceMeters >= 0 &&
            v.distanceMeters <= 500000)) &&
        (v.steps === undefined ||
          (whole(v.steps) && v.steps >= 0 && v.steps <= 250000)) &&
        (v.elevationGainMeters === undefined ||
          (typeof v.elevationGainMeters === "number" &&
            Number.isFinite(v.elevationGainMeters) &&
            v.elevationGainMeters >= 0 &&
            v.elevationGainMeters <= 30000)) &&
        (v.heartRate === null ||
          (object(v.heartRate) &&
            whole(v.heartRate.average) &&
            v.heartRate.average > 0 &&
            v.heartRate.average <= 300 &&
            whole(v.heartRate.peak) &&
            v.heartRate.peak >= v.heartRate.average &&
            v.heartRate.peak <= 300 &&
            whole(v.heartRate.samples) &&
            v.heartRate.samples > 0)),
    )
  );
}
const vitalBounds: Record<
  string,
  { min: number; max: number; wholeOnly?: boolean }
> = {
  vo2Max: { min: 5, max: 120 },
  hrv: { min: 1, max: 400 },
  steps: { min: 0, max: 250000, wholeOnly: true },
  activeZoneMinutes: { min: 0, max: 1440, wholeOnly: true },
  spO2: { min: 50, max: 100 },
  respiratoryRate: { min: 4, max: 60 },
  weightKg: { min: 20, max: 350 },
  bodyFatPct: { min: 2, max: 70 },
  skinTempDeltaC: { min: -5, max: 5 },
  distanceMeters: { min: 0, max: 500000, wholeOnly: true },
  floors: { min: 0, max: 2000, wholeOnly: true },
  sedentaryMinutes: { min: 0, max: 1440, wholeOnly: true },
};

function validNullableMinutes(value: unknown, max = 1440): boolean {
  return value === null || (whole(value) && value <= max);
}

function validNullableIsoText(value: unknown): boolean {
  return (
    value === null ||
    (typeof value === "string" && value.length > 0 && value.length <= 64)
  );
}

function validSleepHypnogram(value: unknown): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value) || value.length > 240) return false;
  return value.every(
    (seg) =>
      object(seg) &&
      whole(seg.s) &&
      seg.s <= 1440 &&
      whole(seg.e) &&
      seg.e > seg.s &&
      seg.e <= 1440 &&
      (seg.t === "D" || seg.t === "R" || seg.t === "L" || seg.t === "A"),
  );
}

function validHrZoneMinutes(entry: unknown): boolean {
  if (entry === null) return true;
  if (!object(entry)) return false;
  return (
    whole(entry.fatBurn) &&
    entry.fatBurn <= 1440 &&
    whole(entry.cardio) &&
    entry.cardio <= 1440 &&
    whole(entry.peak) &&
    entry.peak <= 1440 &&
    idText(entry.source) &&
    timestamp(entry.syncedAt)
  );
}

function validSleepDetails(entry: unknown): boolean {
  if (entry === null) return true;
  if (!object(entry)) return false;
  return (
    whole(entry.asleepMinutes) &&
    entry.asleepMinutes <= 1440 &&
    whole(entry.inBedMinutes) &&
    entry.inBedMinutes <= 1440 &&
    whole(entry.awakeMinutes) &&
    entry.awakeMinutes <= 1440 &&
    validNullableMinutes(entry.deepMinutes) &&
    validNullableMinutes(entry.remMinutes) &&
    validNullableMinutes(entry.lightMinutes) &&
    validNullableMinutes(entry.latencyMinutes, 600) &&
    (entry.efficiencyPct === null ||
      (whole(entry.efficiencyPct) && entry.efficiencyPct <= 100)) &&
    validNullableIsoText(entry.bedTime) &&
    validNullableIsoText(entry.wakeTime) &&
    validSleepHypnogram(entry.hypnogram) &&
    idText(entry.source) &&
    timestamp(entry.syncedAt)
  );
}

function validVitalSample(
  entry: unknown,
  bounds: { min: number; max: number; wholeOnly?: boolean },
): boolean {
  if (entry === null) return true;
  if (!object(entry)) return false;
  const val = entry.value;
  if (
    typeof val !== "number" ||
    !Number.isFinite(val) ||
    val < bounds.min ||
    val > bounds.max
  )
    return false;
  if (bounds.wholeOnly && !Number.isInteger(val)) return false;
  if (
    entry.level !== undefined &&
    (typeof entry.level !== "string" || entry.level.length > 40)
  )
    return false;
  if (entry.estimated !== undefined && typeof entry.estimated !== "boolean")
    return false;
  return idText(entry.source) && timestamp(entry.syncedAt);
}

function validHealthHistory(v: unknown): v is HealthHistory {
  return (
    object(v) &&
    timestamp(v.syncedAt) &&
    object(v.days) &&
    Object.entries(v.days).every(
      ([day, values]) =>
        validDate(day) &&
        object(values) &&
        Object.entries(values).every(([metric, entry]) => {
          if (metric === "workouts") return validWatchWorkouts(entry);
          if (metric === "sleepDetails") return validSleepDetails(entry);
          if (metric === "hrZoneMinutes") return validHrZoneMinutes(entry);
          if (Object.hasOwn(vitalBounds, metric))
            return validVitalSample(entry, vitalBounds[metric]);
          return (
            healthMetrics.includes(
              metric as (typeof healthMetrics)[number],
            ) &&
            (entry === null ||
              (object(entry) &&
                whole(entry.value) &&
                entry.value <=
                  (metric === "sleep"
                    ? 1440
                    : metric === "restingHeartRate"
                      ? 300
                      : 30000) &&
                idText(entry.source) &&
                timestamp(entry.syncedAt) &&
                idText(entry.timeZone) &&
                typeof entry.estimated === "boolean" &&
                Array.isArray(entry.recordIds) &&
                entry.recordIds.every(idText)))
          );
        }),
    )
  );
}
function validPreferences(value: unknown): value is AppPreferences {
  return (
    object(value) &&
    typeof value.autoplayDemos === "boolean" &&
    (value.weightUnit === undefined ||
      value.weightUnit === "kg" ||
      value.weightUnit === "lb") &&
    (value.hapticsEnabled === undefined ||
      typeof value.hapticsEnabled === "boolean") &&
    (value.restAlerts === undefined ||
      value.restAlerts === "sound" ||
      value.restAlerts === "vibrate" ||
      value.restAlerts === "silent") &&
    (value.biometricLock === undefined ||
      typeof value.biometricLock === "boolean")
  );
}
function validTargetPreferences(value: unknown): value is TargetPreferences {
  return (
    object(value) &&
    (value.sex === "male" || value.sex === "female") &&
    typeof value.activity === "string" &&
    Object.hasOwn(activityLevels, value.activity) &&
    goals.includes(value.goal as Goal)
  );
}
function validDailyHabit(v: unknown): v is DailyHabit {
  return (
    object(v) &&
    (v.waterMl === undefined || (whole(v.waterMl) && v.waterMl <= 20000)) &&
    (v.creatine === undefined || typeof v.creatine === "boolean")
  );
}
function validMeasurementCm(v: unknown): boolean {
  return (
    v === undefined ||
    (typeof v === "number" && Number.isFinite(v) && v >= 10 && v <= 300)
  );
}
function validBodyMeasurement(v: unknown): v is BodyMeasurement {
  return (
    object(v) &&
    validMeasurementCm(v.waistCm) &&
    validMeasurementCm(v.chestCm) &&
    validMeasurementCm(v.armsCm) &&
    validMeasurementCm(v.thighsCm)
  );
}
function validState(value: unknown): value is AppState {
  return (
    object(value) &&
    value.schema === 1 &&
    typeof value.sample === "boolean" &&
    (value.preferences === undefined || validPreferences(value.preferences)) &&
    (value.targetPreferences === undefined ||
      validTargetPreferences(value.targetPreferences)) &&
    (value.habits === undefined ||
      (object(value.habits) &&
        Object.entries(value.habits).every(
          ([date, habit]) => validDate(date) && validDailyHabit(habit),
        ))) &&
    (value.bodyMeasurements === undefined ||
      (object(value.bodyMeasurements) &&
        Object.entries(value.bodyMeasurements).every(
          ([date, entry]) => validDate(date) && validBodyMeasurement(entry),
        ))) &&
    (value.exerciseNotes === undefined ||
      (object(value.exerciseNotes) &&
        Object.entries(value.exerciseNotes).every(
          ([exId, note]) =>
            idText(exId) && typeof note === "string" && note.length <= 240,
        ))) &&
    (value.healthConnect === undefined ||
      validHealthHistory(value.healthConnect)) &&
    (value.googleHealth === undefined ||
      validHealthHistory(value.googleHealth)) &&
    (value.weightHistory === undefined ||
      (object(value.weightHistory) &&
        Object.entries(value.weightHistory).every(
          ([date, kg]) =>
            validDate(date) &&
            typeof kg === "number" &&
            Number.isFinite(kg) &&
            kg > 0 &&
            kg <= 500,
        ))) &&
    validProfile(value.profile) &&
    object(value.targets) &&
    Object.entries(value.targets).every(
      ([date, targets]) => validDate(date) && validTargets(targets),
    ) &&
    object(value.recovery) &&
    Object.entries(value.recovery).every(
      ([date, recovery]) => validDate(date) && validRecovery(recovery),
    ) &&
    Array.isArray(value.meals) &&
    value.meals.every(validMeal) &&
    uniqueIds(value.meals) &&
    Array.isArray(value.dishes) &&
    value.dishes.every(validDish) &&
    uniqueIds(value.dishes) &&
    Array.isArray(value.routines) &&
    value.routines.every(validRoutine) &&
    uniqueIds(value.routines) &&
    Array.isArray(value.sessions) &&
    value.sessions.every(validSession) &&
    uniqueIds(value.sessions) &&
    Array.isArray(value.favourites) &&
    value.favourites.every(idText) &&
    unique(value.favourites)
  );
}
export function decodeState(raw: string): AppState {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw Error(dataError);
  }
  if (!validState(value)) throw Error(dataError);
  return value;
}
/** Read both the original flattened export and an explicit { state } backup. */
export function decodeBackup(raw: string): AppState {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw Error(dataError);
  }
  if (object(value) && value.schema === undefined && object(value.state))
    value = value.state;
  if (!validState(value)) throw Error(dataError);
  // Export metadata must not become persisted application state.
  const {
    schema,
    sample,
    profile,
    targets,
    meals,
    dishes,
    routines,
    sessions,
    recovery,
    favourites,
  } = value;
  return {
    schema,
    sample,
    profile,
    targets,
    meals,
    dishes,
    routines,
    sessions,
    recovery,
    favourites,
    ...(value.weightHistory === undefined
      ? {}
      : { weightHistory: value.weightHistory }),
    ...(value.targetPreferences === undefined
      ? {}
      : { targetPreferences: value.targetPreferences }),
    ...(value.preferences === undefined
      ? {}
      : { preferences: value.preferences }),
    ...(value.healthConnect === undefined
      ? {}
      : { healthConnect: value.healthConnect }),
    ...(value.googleHealth === undefined
      ? {}
      : { googleHealth: value.googleHealth }),
    ...(value.habits === undefined ? {} : { habits: value.habits }),
    ...(value.bodyMeasurements === undefined
      ? {}
      : { bodyMeasurements: value.bodyMeasurements }),
    ...(value.exerciseNotes === undefined
      ? {}
      : { exerciseNotes: value.exerciseNotes }),
  };
}
