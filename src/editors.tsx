import React, {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import * as LocalAuthentication from "expo-local-authentication";
import {
  Activity,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  Dumbbell,
  Goal,
  Sparkles,
  Star,
  UserRound,
} from "./icons";
import { useStore } from "./store";
import {
  activeSession,
  ageAt,
  AppState,
  decodeBackup,
  durationForRoutineExercise,
  effectiveSetTracking,
  formatWeight,
  kgToLb,
  lbToKg,
  localDate,
  Meal,
  type RoutineWorkoutMode,
  Targets,
  targetsFor,
  trackingForRoutineExercise,
  uid,
  validDate,
  sampleState,
  emptyState,
  LoggedSet,
  Session,
  setsForRoutineExercise,
  type WeightUnit,
} from "./model";
import {
  canonicalExerciseId,
  createLoggedSet,
  exerciseById,
  findExercises,
  isBodyweightExercise,
  isFavouriteExercise,
  motionIds,
  trackingKind,
} from "./library";
import {
  commitRestore,
  initialSetAmount,
  moveExercise,
  normalizeDecimalInput,
  parseEditorNumber as parseNumber,
  parseSetEntry,
  parseSleepDuration,
  SetPatch,
} from "./editor-core";
import { forgetHealthAccess } from "./google-health-session";
import {
  Button,
  C,
  DateControl,
  Empty,
  ErrorText,
  Field,
  IconButton,
  Panel,
  Row,
  Sheet,
  styles,
  T,
  useSheetFooter,
} from "./ui";
import { previousExercise, previousSetPatches } from "./progress-core";
import { strengthHistory } from "./strength-progress";
import { font } from "./typography";
import {
  CLOUD_SNAPSHOT_LIMIT_BYTES,
  snapshotByteSize,
} from "./cloud-storage";
import { metricPalette } from "./metric-palette";
import { cleanRoutineChoices } from "./routine-alternatives";
import { MotionSketch } from "./MotionSketch";
import { WorkoutRunner } from "./WorkoutRunner";
import { workoutElapsed } from "./workout-flow";
import { AccountPanel, useAccount } from "./account";
import { WebAppInstall } from "./WebAppInstall";
import { BirthDateField } from "./BirthDateField";
import { ProfileSectionRow } from "./ProfileSectionRow";
import {
  HealthConnectPanel,
  ImportedRecovery,
  useHealthConnect,
} from "./HealthConnect";
import { SuggestedRoutineForm, TargetCalculator } from "./PlanningForms";
import { MealPhotoScanner, type MealScanMode } from "./MealPhotoScanner";
import { ExerciseThumb } from "./ExerciseThumb";
import { estimateRoutineMinutes, goals, weekdayLabels } from "./planning";

export type Editor = {
  kind:
    | "meal"
    | "scanMeal"
    | "dish"
    | "targets"
    | "calculateTargets"
    | "recovery"
    | "profile"
    | "weighIn"
    | "routine"
    | "suggestRoutine"
    | "session"
    | "exercise"
    | "services"
    | "confirmReset"
    | "confirmSample";
  id?: string;
  addExerciseId?: string;
  scanMode?: MealScanMode;
  date: string;
};
type ExitChecks = {
  register: (key: symbol, check: () => string | null) => () => void;
  message: () => string | null;
  registerBackStep: (key: symbol, handler: () => boolean) => () => void;
  handleBackStep: () => boolean;
};
const ExitContext = createContext<ExitChecks | null>(null);

function useDraftGuard(dirty: boolean, message = "You have unsaved changes.") {
  const exit = useContext(ExitContext);
  useEffect(() => {
    return exit?.register(Symbol(), () => (dirty ? message : null));
  }, [dirty, message, exit]);
}

function SuggestedPlanGuard({ active }: { active: boolean }) {
  useDraftGuard(active, "You have a generated training week ready to save.");
  return null;
}

export function useBackStepGuard(active: boolean, onBack: () => boolean) {
  const exit = useContext(ExitContext);
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  }, [onBack]);
  useEffect(() => {
    if (!active || !exit) return;
    return exit.registerBackStep(Symbol(), () => onBackRef.current());
  }, [active, exit]);
}

export function EditorView({
  editor,
  onClose,
  onOpen,
  onRegisterBackClose,
}: {
  editor: Editor;
  onClose: () => void;
  onOpen: (e: Editor) => void;
  onRegisterBackClose?: (handler: (() => boolean) | null) => void;
}) {
  const [closing, setClosing] = useState(false);
  const closingAction = useRef<null | (() => void)>(null);
  const beginExit = (action: () => void) => {
    if (Platform.OS !== "web") {
      action();
      return;
    }
    if (closingAction.current) return;
    closingAction.current = action;
    setClosing(true);
  };
  const exitComplete = useCallback(() => {
    const action = closingAction.current;
    closingAction.current = null;
    action?.();
  }, []);
  // Switching records of the same kind must start a fresh draft.
  return (
    <EditorContent
      key={`${editor.kind}:${editor.id ?? "new"}:${editor.date}`}
      editor={editor}
      onClose={() => beginExit(onClose)}
      onOpen={(next) => beginExit(() => onOpen(next))}
      closing={closing}
      onExited={exitComplete}
      onRegisterBackClose={onRegisterBackClose}
    />
  );
}
function EditorContent({
  editor,
  onClose,
  onOpen,
  closing,
  onExited,
  onRegisterBackClose,
}: {
  editor: Editor;
  onClose: () => void;
  onOpen: (e: Editor) => void;
  closing: boolean;
  onExited: () => void;
  onRegisterBackClose?: (handler: (() => boolean) | null) => void;
}) {
  const { dispatch } = useStore();
  const { user } = useAccount();
  const health = useHealthConnect();
  const checks = useRef(new Map<symbol, () => string | null>());
  const backSteps = useRef(new Map<symbol, () => boolean>());
  const exit = useMemo<ExitChecks>(
    () => ({
      register: (key, check) => {
        checks.current.set(key, check);
        return () => {
          checks.current.delete(key);
        };
      },
      message: () => {
        for (const check of checks.current.values()) {
          const message = check();
          if (message) return message;
        }
        return null;
      },
      registerBackStep: (key, handler) => {
        backSteps.current.set(key, handler);
        return () => {
          backSteps.current.delete(key);
        };
      },
      handleBackStep: () => {
        const list = [...backSteps.current.values()];
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i]()) return true;
        }
        return false;
      },
    }),
    [],
  );
  const [suggestedPlanDirty, setSuggestedPlanDirty] = useState(false);
  const suggestedBackRef = useRef<(() => boolean) | null>(null);
  const registerSuggestedBackStep = useCallback(
    (handler: (() => boolean) | null) => {
      suggestedBackRef.current = handler;
    },
    [],
  );
  const [pending, setPending] = useState<{
    message: string;
    action: () => void;
  } | null>(null);
  function requestLeave(action: () => void) {
    if (pending) {
      setPending(null);
      return;
    }
    const message = exit.message();
    if (message) setPending({ message, action });
    else action();
  }
  function handleSheetBack() {
    if (pending) {
      setPending(null);
      return;
    }
    if (exit.handleBackStep()) return;
    if (suggestedBackRef.current?.()) return;
    requestLeave(onClose);
  }
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!onRegisterBackClose) return;
    const handleBack = () => {
      if (exit.handleBackStep() || suggestedBackRef.current?.()) return false;
      const message = exit.message();
      if (message) {
        setPending((prev) =>
          prev ? null : { message, action: () => onCloseRef.current() },
        );
        return false;
      }
      onCloseRef.current();
      return true;
    };
    onRegisterBackClose(handleBack);
    return () => onRegisterBackClose(null);
  }, [exit, onRegisterBackClose]);
  const title = {
    meal: editor.id ? "Edit meal" : "Log a meal",
    scanMeal: "Scan or describe meal",
    dish: "Edit dish",
    targets: "Daily targets",
    calculateTargets: "Calculate targets",
    recovery: "Sleep & activity",
    profile: "Your profile",
    weighIn: "Log weight",
    routine: editor.id ? "Edit routine" : "Build a routine",
    suggestRoutine: "Suggest a routine",
    session: "Workout session",
    exercise:
      (editor.id && exerciseById[editor.id]?.name) || "Exercise guide",
    services: "Connected services",
    confirmReset: "Clear preview data?",
    confirmSample: "Try sample data?",
  }[editor.kind];
  return (
    <Sheet
      title={title}
      onClose={() => requestLeave(onClose)}
      onBack={handleSheetBack}
      wide={editor.kind === "session"}
      bottomSheet={[
        "meal",
        "scanMeal",
        "dish",
        "weighIn",
        "recovery",
        "confirmReset",
        "confirmSample",
      ].includes(editor.kind)}
      closing={closing}
      onExited={onExited}
    >
        <ExitContext.Provider value={exit}>
        <SuggestedPlanGuard active={suggestedPlanDirty} />
        {pending && (
          <Panel>
            <T kind="heading">Keep editing?</T>
            <T>{pending.message} Leaving discards these unsaved entries.</T>
            <View style={styles.wrap}>
              <Button
                label="Keep editing"
                primary
                onPress={() => setPending(null)}
              />
              <Button
                label="Discard changes & leave"
                onPress={() => {
                  const action = pending.action;
                  setPending(null);
                  action();
                }}
              />
            </View>
          </Panel>
        )}
        <View style={{ gap: 20, display: pending ? "none" : "flex" }}>
          {editor.kind === "meal" && (
            <MealForm
              date={editor.date}
              id={editor.id}
              onClose={onClose}
              onScanPhoto={() =>
                requestLeave(() =>
                  onOpen({ kind: "scanMeal", date: editor.date, scanMode: "photo" }),
                )
              }
              onDescribeMeal={() =>
                requestLeave(() =>
                  onOpen({
                    kind: "scanMeal",
                    date: editor.date,
                    scanMode: "describe",
                  }),
                )
              }
            />
          )}
          {editor.kind === "scanMeal" && (
            <ScanMealDraft
              date={editor.date}
              initialMode={editor.scanMode}
              onClose={onClose}
              onManual={() => onOpen({ kind: "meal", date: editor.date })}
            />
          )}
          {editor.kind === "dish" && (
            <DishForm id={editor.id!} onClose={onClose} />
          )}
          {(editor.kind === "targets" ||
            editor.kind === "calculateTargets") && (
            <TargetsForm
              date={editor.date}
              startWithCalculator={editor.kind === "calculateTargets"}
              onClose={onClose}
            />
          )}
          {editor.kind === "recovery" && (
            <RecoveryForm date={editor.date} onClose={onClose} />
          )}
          {editor.kind === "profile" && (
            <ProfileForm
              onClose={onClose}
              onRecordsLoaded={() => requestLeave(onClose)}
              onOpen={(e) => requestLeave(() => onOpen(e))}
              date={editor.date}
            />
          )}
          {editor.kind === "weighIn" && (
            <WeighInForm
              date={editor.date}
              onClose={onClose}
              onOpen={(e) => requestLeave(() => onOpen(e))}
            />
          )}
          {editor.kind === "routine" && (
            <RoutineForm
              id={editor.id}
              addExerciseId={editor.addExerciseId}
              date={editor.date}
              onOpen={onOpen}
              onRequestLeave={requestLeave}
              onClose={onClose}
            />
          )}
          {editor.kind === "suggestRoutine" && (
            <SuggestedRoutineForm
              onClose={onClose}
              onPlanDirtyChange={setSuggestedPlanDirty}
              onRegisterBackStep={registerSuggestedBackStep}
            />
          )}
          {editor.kind === "session" && (
            <SessionForm
              id={editor.id!}
              date={editor.date}
              onOpen={onOpen}
              onClose={() => requestLeave(onClose)}
              onFinished={onClose}
            />
          )}
          {editor.kind === "exercise" && (
            <ExerciseDetail
              id={editor.id!}
              onAdd={(routineId) =>
                onOpen({
                  kind: "routine",
                  id: routineId,
                  addExerciseId: editor.id,
                  date: editor.date,
                })
              }
              onOpenSession={(session) =>
                onOpen({ kind: "session", date: session.date, id: session.id })
              }
            />
          )}
          {editor.kind === "services" && (
            <HealthConnectPanel date={editor.date} />
          )}
          {(editor.kind === "confirmReset" ||
            editor.kind === "confirmSample") && (
            <>
              <T>
                {editor.kind === "confirmReset"
                  ? "Clear this app’s meals, routines, targets, profile and history? This also updates your app account when connected. Website records stay separate. Export a backup first."
                  : "Sample meals, routines and recovery will replace this app’s signed-out records. Website and Google account records stay separate. Export a backup first."}
              </T>
              <Button
                primary
                disabled={
                  !health.loaded || (editor.kind === "confirmSample" && !!user)
                }
                label={
                  !health.loaded
                    ? "Checking watch sync…"
                    : editor.kind === "confirmReset"
                      ? "Clear preview records"
                      : "Load sample records"
                }
                onPress={async () => {
                  if (!(await health.stop())) return;
                  if (editor.kind === "confirmReset") {
                    forgetHealthAccess();
                  }
                  dispatch({
                    type: "replace",
                    state:
                      editor.kind === "confirmReset"
                        ? emptyState()
                        : sampleState(),
                  });
                  onClose();
                }}
              />
              <ErrorText message={health.error} />
              {editor.kind === "confirmSample" && user && (
                <T kind="small">Sign out before using sample data.</T>
              )}
              <Button label="Cancel" onPress={onClose} />
            </>
          )}
        </View>
      </ExitContext.Provider>
    </Sheet>
  );
}

function ScanMealDraft({
  date,
  initialMode,
  onClose,
  onManual,
}: {
  date: string;
  initialMode?: MealScanMode;
  onClose: () => void;
  onManual: () => void;
}) {
  const [dirty, setDirty] = useState(false);
  useDraftGuard(dirty, "You have an unsaved meal calculation.");
  return (
    <MealPhotoScanner
      date={date}
      initialMode={initialMode}
      onClose={onClose}
      onManual={onManual}
      onDirtyChange={setDirty}
    />
  );
}
function MealForm({
  date,
  id,
  onClose,
  onScanPhoto,
  onDescribeMeal,
}: {
  date: string;
  id?: string;
  onClose: () => void;
  onScanPhoto?: () => void;
  onDescribeMeal?: () => void;
}) {
  const { state, dispatch } = useStore(),
    old = state.meals.find((m) => m.id === id);
  const [name, setName] = useState(old?.name ?? ""),
    [day, setDay] = useState(old?.date ?? date),
    [error, setError] = useState("");
  const [values, setValues] = useState({
    calories: old ? String(old.calories) : "",
    protein: old ? String(old.protein) : "",
    carbs: old ? String(old.carbs) : "",
    fat: old ? String(old.fat) : "",
  });
  const [saveDish, setSaveDish] = useState(false);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [creationId] = useState(uid);
  const [removing, setRemoving] = useState(false);
  const [initial] = useState(() =>
    JSON.stringify({ name, day, values, saveDish }),
  );
  useDraftGuard(JSON.stringify({ name, day, values, saveDish }) !== initial);
  function submit() {
    if (saving.current) return;
    saving.current = true;
    try {
      if (!name.trim()) throw Error("Enter a dish name.");
      if (!validDate(day)) throw Error("Enter a date as YYYY-MM-DD.");
      const numbers = Object.fromEntries(
        Object.entries(values).map(([k, v]) => [
          k,
          parseNumber(v, k, k === "calories" ? 10000 : 1500),
        ]),
      );
      const meal = {
        id: old?.id ?? creationId,
        date: day,
        name: name.trim(),
        ...numbers,
      } as Meal;
      setBusy(true);
      dispatch({ type: "meal", meal });
      if (saveDish) {
        const existing = state.dishes.find(
          (d) => d.name.toLowerCase() === meal.name.toLowerCase(),
        );
        dispatch({
          type: "dish",
          dish: {
            id: existing?.id ?? uid(),
            name: meal.name,
            calories: meal.calories,
            protein: meal.protein,
            carbs: meal.carbs,
            fat: meal.fat,
          },
        });
      }
      onClose();
    } catch (e) {
      saving.current = false;
      setBusy(false);
      setError((e as Error).message);
    }
  }
  return (
    <>
      {!old && (onScanPhoto || onDescribeMeal) && (
        <Row style={{ gap: 8 }}>
          {onScanPhoto && (
            <View style={{ flex: 1 }}>
              <Button
                fullWidth
                compact
                icon={<Camera size={15} color={C.ink} />}
                label="Scan photo"
                onPress={onScanPhoto}
              />
            </View>
          )}
          {onDescribeMeal && (
            <View style={{ flex: 1 }}>
              <Button
                fullWidth
                compact
                testID="meal-form-describe"
                icon={<Sparkles size={15} color={C.ink} />}
                label="Describe meal"
                onPress={onDescribeMeal}
              />
            </View>
          )}
        </Row>
      )}
      <Field
        label="Dish name"
        value={name}
        onChangeText={setName}
        placeholder="What did you eat?"
        maxLength={120}
      />
      {state.dishes.length > 0 && (
        <View style={{ gap: 8 }}>
          <T kind="small" style={{ color: C.muted }}>
            Use a saved dish
          </T>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {state.dishes.map((d) => (
              <Button
                key={d.id}
                compact
                label={d.name}
                onPress={() => {
                  setName(d.name);
                  setValues({
                    calories: String(d.calories),
                    protein: String(d.protein),
                    carbs: String(d.carbs),
                    fat: String(d.fat),
                  });
                }}
              />
            ))}
          </ScrollView>
        </View>
      )}
      <View style={styles.wrap}>
        {(["calories", "protein", "carbs", "fat"] as const).map((k) => (
          <Field
            grid
            key={k}
            label={
              k === "calories"
                ? "Calories (kcal)"
                : `${k[0].toUpperCase() + k.slice(1)} (g)`
            }
            keyboardType="decimal-pad"
            value={values[k]}
            onChangeText={(v) => setValues((x) => ({ ...x, [k]: v }))}
          />
        ))}
      </View>
      {(() => {
        const p =
          Math.max(0, Number(normalizeDecimalInput(values.protein)) || 0) * 4;
        const c =
          Math.max(0, Number(normalizeDecimalInput(values.carbs)) || 0) * 4;
        const f =
          Math.max(0, Number(normalizeDecimalInput(values.fat)) || 0) * 9;
        const sum = Math.round(p + c + f);
        if (sum <= 0) return null;
        const pp = Math.round((p / sum) * 100);
        const cp = Math.round((c / sum) * 100);
        const fp = Math.max(0, 100 - pp - cp);
        const curCal = Number(normalizeDecimalInput(values.calories));
        const showUseMacroCal =
          !values.calories.trim() ||
          (Number.isFinite(curCal) && Math.abs(curCal - sum) >= 25);
        return (
          <View style={{ gap: 8 }}>
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                Macro energy split
              </T>
              <T kind="small" style={{ color: C.muted }}>
                {pp}% P · {cp}% C · {fp}% F
              </T>
            </Row>
            <View
              style={{
                height: 7,
                borderRadius: 4,
                backgroundColor: "#262626",
                overflow: "hidden",
                flexDirection: "row",
              }}
            >
              {pp > 0 && (
                <View
                  style={{
                    flex: pp,
                    backgroundColor: metricPalette.protein,
                  }}
                />
              )}
              {cp > 0 && (
                <View
                  style={{
                    flex: cp,
                    backgroundColor: metricPalette.workoutBurn,
                  }}
                />
              )}
              {fp > 0 && (
                <View
                  style={{
                    flex: fp,
                    backgroundColor: metricPalette.weight,
                  }}
                />
              )}
            </View>
            {showUseMacroCal && (
              <Row
                style={{
                  backgroundColor: "#141414",
                  borderWidth: 1,
                  borderColor: "#2a2a2a",
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <T kind="small" style={{ color: C.muted, flex: 1 }}>
                  Macros total {sum} kcal
                </T>
                <Button
                  compact
                  label={`Use ${sum} kcal`}
                  onPress={() =>
                    setValues((x) => ({ ...x, calories: String(sum) }))
                  }
                />
              </Row>
            )}
          </View>
        );
      })()}
      <T kind="small" style={{ color: C.muted }}>
        Meal date
      </T>
      <DateControl
        date={validDate(day) ? day : date}
        onChange={setDay}
      />
      <Button
        selected={saveDish}
        label={saveDish ? "Save to my dishes: on" : "Also save to my dishes"}
        onPress={() => setSaveDish((v) => !v)}
      />
      <ErrorText message={error} />
      <Button
        primary
        label={busy ? "Saving…" : old ? "Save meal changes" : "Save meal"}
        disabled={busy}
        onPress={submit}
      />
      {old &&
        (removing ? (
          <Panel>
            <T>
              Delete “{old.name}” from {old.date}?
            </T>
            <View style={styles.wrap}>
              <Button
                label="Cancel deletion"
                onPress={() => setRemoving(false)}
              />
              <Button
                label="Confirm delete meal"
                onPress={() => {
                  dispatch({ type: "removeMeal", id: old.id });
                  onClose();
                }}
              />
            </View>
          </Panel>
        ) : (
          <Button label="Delete this meal" onPress={() => setRemoving(true)} />
        ))}
    </>
  );
}
function DishForm({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const old = state.dishes.find((d) => d.id === id);
  const [name, setName] = useState(old?.name ?? "");
  const [error, setError] = useState("");
  const [values, setValues] = useState({
    calories: old ? String(old.calories) : "",
    protein: old ? String(old.protein) : "",
    carbs: old ? String(old.carbs) : "",
    fat: old ? String(old.fat) : "",
  });
  const [initial] = useState(() => JSON.stringify({ name, values }));
  useDraftGuard(JSON.stringify({ name, values }) !== initial);
  if (!old) {
    return (
      <>
        <T style={{ color: C.muted }}>This saved dish no longer exists.</T>
        <Button label="Close" onPress={onClose} />
      </>
    );
  }
  function submit() {
    try {
      if (!name.trim()) throw Error("Enter a dish name.");
      const numbers = Object.fromEntries(
        Object.entries(values).map(([k, v]) => [
          k,
          parseNumber(v, k, k === "calories" ? 10000 : 1500),
        ]),
      ) as { calories: number; protein: number; carbs: number; fat: number };
      dispatch({
        type: "dish",
        dish: {
          id: old!.id,
          name: name.trim(),
          ...numbers,
        },
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <Field
        label="Dish name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Chicken rice"
        maxLength={100}
      />
      <Row style={{ alignItems: "flex-start" }}>
        <Field
          label="Calories (kcal)"
          value={values.calories}
          onChangeText={(v) => setValues((cur) => ({ ...cur, calories: v }))}
          keyboardType="decimal-pad"
        />
        <Field
          label="Protein (g)"
          value={values.protein}
          onChangeText={(v) => setValues((cur) => ({ ...cur, protein: v }))}
          keyboardType="decimal-pad"
        />
      </Row>
      <Row style={{ alignItems: "flex-start" }}>
        <Field
          label="Carbs (g)"
          value={values.carbs}
          onChangeText={(v) => setValues((cur) => ({ ...cur, carbs: v }))}
          keyboardType="decimal-pad"
        />
        <Field
          label="Fat (g)"
          value={values.fat}
          onChangeText={(v) => setValues((cur) => ({ ...cur, fat: v }))}
          keyboardType="decimal-pad"
        />
      </Row>
      <ErrorText message={error} />
      <Button primary label="Save dish changes" onPress={submit} />
    </>
  );
}
function TargetsForm({
  date,
  onClose,
  startWithCalculator,
}: {
  date: string;
  onClose: () => void;
  startWithCalculator: boolean;
}) {
  const { state, dispatch } = useStore(),
    old = targetsFor(state, date),
    [day, setDay] = useState(date),
    [error, setError] = useState("");
  const [showCalculator, setShowCalculator] = useState(startWithCalculator);
  const [calculated, setCalculated] = useState(false);
  const [values, setValues] = useState(
      Object.fromEntries(
        ["calories", "protein", "carbs", "fat"].map((k) => [
          k,
          old ? String(old[k as keyof Targets]) : "",
        ]),
      ),
    ),
    [hours, setHours] = useState(
      String(Math.floor((old?.sleepMinutes ?? 480) / 60)),
    ),
    [minutes, setMinutes] = useState(String((old?.sleepMinutes ?? 480) % 60));
  const [workoutBurn, setWorkoutBurn] = useState(
    String(old?.workoutBurnTarget ?? ""),
  );
  const [totalBurn, setTotalBurn] = useState(
    String(old?.totalBurnTarget ?? ""),
  );
  const [initial] = useState(() =>
    JSON.stringify({ day, values, hours, minutes, workoutBurn, totalBurn }),
  );
  useDraftGuard(
    JSON.stringify({ day, values, hours, minutes, workoutBurn, totalBurn }) !==
      initial,
  );
  useBackStepGuard(showCalculator, () => {
    setShowCalculator(false);
    return true;
  });
  function submit() {
    try {
      if (!validDate(day)) throw Error("Enter a valid effective date.");
      const t = Object.fromEntries(
        Object.entries(values).map(([k, v]) => [
          k,
          parseNumber(v, k[0].toUpperCase() + k.slice(1), k === "calories" ? 10000 : 1500),
        ]),
      );
      if (t.calories <= 0)
        throw Error("Calories target must be greater than zero.");
      const sleepMinutes = parseSleepDuration(hours, minutes, true)!;
      const parsedWorkoutBurn = workoutBurn.trim()
        ? parseNumber(workoutBurn, "Workout burn target", 30000)
        : null;
      const parsedTotalBurn = totalBurn.trim()
        ? parseNumber(totalBurn, "Daily burn target", 30000)
        : null;
      if (
        (parsedWorkoutBurn !== null && parsedWorkoutBurn <= 0) ||
        (parsedTotalBurn !== null && parsedTotalBurn <= 0)
      )
        throw Error("Burn targets must be greater than zero, or left blank.");
      dispatch({
        type: "targets",
        date: day,
        targets: {
          ...t,
          sleepMinutes,
          workoutBurnTarget: parsedWorkoutBurn,
          totalBurnTarget: parsedTotalBurn,
        } as Targets,
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <View style={showCalculator ? { gap: 20 } : { display: "none" }}>
        <TargetCalculator
          date={date}
          onManual={() => setShowCalculator(false)}
          onCalculate={(macros) => {
            setValues(
              Object.fromEntries(
                Object.entries(macros).map(([key, value]) => [
                  key,
                  String(value),
                ]),
              ),
            );
            setError("");
            setCalculated(true);
            setShowCalculator(false);
          }}
        />
      </View>
      {!showCalculator && (
        <>
          {calculated && (
            <View style={{ gap: 6 }}>
              <T kind="heading">Review your estimate</T>
              <T kind="small" style={{ color: C.muted }}>
                These are daily starting targets. You can adjust any value
                before saving.
              </T>
            </View>
          )}
          <T kind="small" style={{ color: C.muted }}>
            Apply from
          </T>
          <DateControl
            date={validDate(day) ? day : date}
            onChange={setDay}
          />
          <View style={styles.wrap}>
            {["calories", "protein", "carbs", "fat"].map((k) => (
              <Field
                grid
                key={k}
                label={
                  k === "calories"
                    ? "Calories (kcal)"
                    : `${k[0].toUpperCase() + k.slice(1)} (g)`
                }
                value={values[k]}
                onChangeText={(v) => setValues((x) => ({ ...x, [k]: v }))}
                keyboardType="decimal-pad"
              />
            ))}
          </View>
          <Row style={{ alignItems: "flex-start" }}>
            <Field
              label="Sleep target hours"
              value={hours}
              onChangeText={setHours}
              keyboardType="number-pad"
            />
            <Field
              label="Sleep target minutes"
              value={minutes}
              onChangeText={setMinutes}
              keyboardType="number-pad"
            />
          </Row>
          <Field
            label="Workout burn target (kcal, optional)"
            value={workoutBurn}
            onChangeText={setWorkoutBurn}
            keyboardType="decimal-pad"
          />
          <Field
            label="Total daily burn target (kcal, optional)"
            value={totalBurn}
            onChangeText={setTotalBurn}
            keyboardType="decimal-pad"
          />
          <T kind="small" style={{ color: C.muted }}>
            Applies on the chosen date and later, until your next target change.
            Earlier dates retain their targets.
          </T>
          <ErrorText message={error} />
          <View style={styles.wrap}>
            <Button primary label="Save targets" onPress={submit} />
            <Button
              label={calculated ? "Recalculate" : "Calculate from profile"}
              onPress={() => setShowCalculator(true)}
            />
          </View>
        </>
      )}
    </>
  );
}
function RecoveryForm({
  date,
  onClose,
}: {
  date: string;
  onClose: () => void;
}) {
  const { state, dispatch } = useStore();
  const [day, setDay] = useState(date);
  const old = state.recovery[day];
  const [hours, setHours] = useState(
      old?.sleepMinutes == null
        ? ""
        : String(Math.floor(old.sleepMinutes / 60)),
    ),
    [minutes, setMinutes] = useState(
      old?.sleepMinutes == null ? "" : String(old.sleepMinutes % 60),
    ),
    [active, setActive] = useState(
      old?.workoutCalories == null ? "" : String(old.workoutCalories),
    ),
    [total, setTotal] = useState(
      old?.totalCalories == null ? "" : String(old.totalCalories),
    ),
    [error, setError] = useState("");
  const [initial, setInitial] = useState(() =>
    JSON.stringify({ day, hours, minutes, active, total }),
  );
  useDraftGuard(
    JSON.stringify({ day, hours, minutes, active, total }) !== initial,
  );
  function changeDay(next: string) {
    const rec = state.recovery[next];
    const nextH =
      rec?.sleepMinutes == null ? "" : String(Math.floor(rec.sleepMinutes / 60));
    const nextM =
      rec?.sleepMinutes == null ? "" : String(rec.sleepMinutes % 60);
    const nextA = rec?.workoutCalories == null ? "" : String(rec.workoutCalories);
    const nextT = rec?.totalCalories == null ? "" : String(rec.totalCalories);
    setDay(next);
    setHours(nextH);
    setMinutes(nextM);
    setActive(nextA);
    setTotal(nextT);
    setInitial(
      JSON.stringify({
        day: next,
        hours: nextH,
        minutes: nextM,
        active: nextA,
        total: nextT,
      }),
    );
    setError("");
  }
  function submit() {
    try {
      if (!validDate(day)) throw Error("Enter a valid date.");
      const sleep = parseSleepDuration(hours, minutes);
      dispatch({
        type: "recovery",
        date: day,
        recovery: {
          sleepMinutes: sleep,
          workoutCalories: active.trim()
            ? parseNumber(active, "Workout calories", 10000)
            : null,
          totalCalories: total.trim()
            ? parseNumber(total, "Total calories", 15000)
            : null,
        },
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <T kind="small" style={{ color: C.muted }}>
        Log date
      </T>
      <DateControl date={day} onChange={changeDay} />
      <ImportedRecovery date={day} />
      <Row style={{ alignItems: "flex-start" }}>
        <Field
          label="Sleep hours"
          value={hours}
          onChangeText={setHours}
          keyboardType="number-pad"
        />
        <Field
          label="Sleep minutes"
          value={minutes}
          onChangeText={setMinutes}
          keyboardType="number-pad"
        />
      </Row>
      <Field
        label="Workout calories (kcal)"
        value={active}
        onChangeText={setActive}
        keyboardType="decimal-pad"
      />
      <Field
        label="Total daily calories burned (kcal)"
        value={total}
        onChangeText={setTotal}
        keyboardType="decimal-pad"
      />
      <T kind="small" style={{ color: C.muted }}>
        These are separate measures; they are never added together. Leave
        unknown values blank. Log overnight sleep on the day you woke up.
      </T>
      <ErrorText message={error} />
      <Button primary label="Save sleep & activity" onPress={submit} />
    </>
  );
}
function ProfileForm({
  onClose,
  onRecordsLoaded,
  onOpen,
  date,
}: {
  onClose: () => void;
  onRecordsLoaded: () => void;
  onOpen: (e: Editor) => void;
  date: string;
}) {
  const { state, dispatch, ready, storageKey } = useStore(),
    [profile, setProfile] = useState(state.profile),
    [weight, setWeight] = useState(state.profile.weightKg?.toString() ?? ""),
    [height, setHeight] = useState(state.profile.heightCm?.toString() ?? ""),
    [maxHrInput, setMaxHrInput] = useState(
      state.profile.maxHeartRate?.toString() ?? "",
    ),
    [error, setError] = useState(""),
    [exported, setExported] = useState(false),
    [backingUp, setBackingUp] = useState(false),
    [bioBusy, setBioBusy] = useState(false),
    [bioMessage, setBioMessage] = useState("");
  type Section =
    "personal" | "goals" | "connections" | "backup" | "preferences";
  const [section, setSection] = useState<Section | null>(null),
    [confirmBack, setConfirmBack] = useState(false),
    [reviewTargets, setReviewTargets] = useState(false),
    [showTools, setShowTools] = useState(false);
  const [initial, setInitial] = useState(() =>
    JSON.stringify({ profile, weight, height, maxHrInput }),
  );
  const storedProfile = JSON.stringify([
    state.profile.name,
    state.profile.birthDate,
    state.profile.weightKg,
    state.profile.heightCm,
    state.profile.goal,
    state.profile.maxHeartRate ?? null,
  ]);
  const [openedProfile, setOpenedProfile] = useState(storedProfile);
  const profileChanged = storedProfile !== openedProfile;
  const profileDirty =
    JSON.stringify({ profile, weight, height, maxHrInput }) !== initial;
  const { user } = useAccount();
  useDraftGuard(profileDirty);
  useBackStepGuard(section !== null, () => {
    if (confirmBack) {
      setConfirmBack(false);
      return true;
    }
    back();
    return true;
  });
  function resetDraft() {
    const next = state.profile;
    const nextWeight = next.weightKg?.toString() ?? "",
      nextHeight = next.heightCm?.toString() ?? "",
      nextMaxHr = next.maxHeartRate?.toString() ?? "";
    setProfile(next);
    setWeight(nextWeight);
    setHeight(nextHeight);
    setMaxHrInput(nextMaxHr);
    setInitial(
      JSON.stringify({
        profile: next,
        weight: nextWeight,
        height: nextHeight,
        maxHrInput: nextMaxHr,
      }),
    );
    setOpenedProfile(storedProfile);
    setError("");
  }
  function openSection(next: Section) {
    resetDraft();
    setSection(next);
    setConfirmBack(false);
  }
  function back() {
    if (profileDirty) setConfirmBack(true);
    else {
      resetDraft();
      setSection(null);
    }
  }
  async function backup() {
    if (backingUp) return;
    setBackingUp(true);
    setError("");
    try {
      const raw = ready
        ? JSON.stringify(
            { exportedAt: new Date().toISOString(), ...state },
            null,
            2,
          )
        : await AsyncStorage.getItem(storageKey);
      if (!raw)
        throw Error("No original saved records were found on this device.");
      if (Platform.OS === "web") {
        const url = URL.createObjectURL(
          new Blob([raw], { type: "application/json" }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = `form-fuel-preview-${localDate()}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const file = new File(
          Paths.cache,
          `form-fuel-preview-${localDate()}.json`,
        );
        file.create({ overwrite: true });
        await file.write(raw);
        if (await Sharing.isAvailableAsync())
          await Sharing.shareAsync(file.uri, { mimeType: "application/json" });
        else throw Error("File sharing is not available on this device.");
      }
      setExported(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBackingUp(false);
    }
  }
  function save() {
    try {
      if (
        profile.birthDate &&
        (ageAt(profile.birthDate) === null || ageAt(profile.birthDate)! > 120)
      )
        throw Error("Enter a valid date of birth.");
      const weightKg = weight.trim()
          ? parseNumber(weight, "Weight", 500)
          : null,
        heightCm = height.trim() ? parseNumber(height, "Height", 250) : null,
        maxHeartRate = maxHrInput.trim()
          ? parseNumber(maxHrInput, "Max heart rate", 230, true)
          : null;
      if (weightKg === 0 || heightCm === 0)
        throw Error("Height and weight must be greater than zero, or blank.");
      if (maxHeartRate !== null && maxHeartRate < 120)
        throw Error("Max heart rate: enter a whole number from 120 to 230.");
      const next = {
        ...profile,
        name: profile.name.trim(),
        weightKg,
        heightCm,
        ...(maxHeartRate !== null ? { maxHeartRate } : { maxHeartRate: null }),
      };
      const needsReview =
        next.weightKg !== state.profile.weightKg ||
        next.heightCm !== state.profile.heightCm ||
        next.birthDate !== state.profile.birthDate ||
        next.goal !== state.profile.goal;
      setProfile(next);
      setInitial(
        JSON.stringify({ profile: next, weight, height, maxHrInput }),
      );
      setOpenedProfile(
        JSON.stringify([
          next.name,
          next.birthDate,
          next.weightKg,
          next.heightCm,
          next.goal,
          next.maxHeartRate ?? null,
        ]),
      );
      dispatch({
        type: "profile",
        profile: next,
      });
      if (state.targetPreferences && next.goal !== state.profile.goal)
        dispatch({
          type: "targetPreferences",
          preferences: {
            ...state.targetPreferences,
            goal: goals.find((goal) => goal === next.goal) ?? "Maintain weight",
          },
        });
      setReviewTargets(needsReview || reviewTargets);
      setSection(null);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      {section && !confirmBack && (
        <Button
          compact
          variant="ghost"
          icon={<ChevronLeft size={16} color={C.muted} />}
          label="Back to profile"
          onPress={back}
        />
      )}
      {confirmBack && (
        <Panel>
          <T kind="heading">Discard these edits?</T>
          <Button
            primary
            label="Keep editing details"
            onPress={() => setConfirmBack(false)}
          />
          <Button
            variant="danger"
            label="Discard profile edits"
            onPress={() => {
              resetDraft();
              setConfirmBack(false);
              setSection(null);
            }}
          />
        </Panel>
      )}
      <View style={{ gap: 18, display: confirmBack ? "none" : "flex" }}>
        {section === null && (
          <>
            <AccountPanel compact onRecordsLoaded={onRecordsLoaded} />
            {reviewTargets && (
              <Panel style={{ padding: 16, gap: 12 }}>
                <T kind="small">
                  Your details changed. Nutrition targets stay as saved.
                </T>
                <Button
                  primary
                  fullWidth
                  label="Review updated targets"
                  onPress={() =>
                    onOpen({ kind: "calculateTargets", date: localDate() })
                  }
                />
              </Panel>
            )}
            <Panel style={{ paddingVertical: 4, paddingHorizontal: 16, gap: 0 }}>
              <ProfileSectionRow
                icon={<UserRound size={17} color={C.ink} />}
                label="Personal details"
                detail={[
                  state.profile.name || "Add your details",
                  state.profile.weightKg ? `${state.profile.weightKg} kg` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
                onPress={() => openSection("personal")}
              />
              <ProfileSectionRow
                icon={<Goal size={17} color={C.accent} />}
                label="Goals"
                detail={state.profile.goal}
                onPress={() => openSection("goals")}
              />
              <ProfileSectionRow
                icon={<Activity size={17} color={metricPalette.sleep} />}
                label="Connections"
                detail="Google account, watch and app install"
                onPress={() => openSection("connections")}
              />
              <ProfileSectionRow
                icon={<CalendarDays size={17} color={metricPalette.nutrition} />}
                label="Backup & data"
                detail="Export, restore and manage records"
                onPress={() => openSection("backup")}
              />
              <ProfileSectionRow
                icon={<Dumbbell size={17} color={metricPalette.protein} />}
                label="Preferences"
                detail={`Demos & weight unit (${(state.preferences?.weightUnit ?? "kg").toUpperCase()})`}
                last
                onPress={() => openSection("preferences")}
              />
            </Panel>
          </>
        )}
        {section === "connections" && (
          <>
            <AccountPanel onRecordsLoaded={onRecordsLoaded} />
            <HealthConnectPanel date={date} />
            <WebAppInstall />
          </>
        )}
        {section === "preferences" && (
          <Panel style={{ padding: 18, borderRadius: 22, gap: 14 }}>
            <T kind="heading">Preferences</T>
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                Exercise demos
              </T>
              <T kind="small">
                {state.preferences?.autoplayDemos === false ? "Off" : "On"}
              </T>
            </Row>
            <Button
              fullWidth
              label="Autoplay exercise demos"
              selected={state.preferences?.autoplayDemos !== false}
              onPress={() =>
                dispatch({
                  type: "preferences",
                  preferences: {
                    ...state.preferences,
                    autoplayDemos: state.preferences?.autoplayDemos === false,
                  },
                })
              }
            />
            <View style={styles.divider} />
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                Workout weight unit
              </T>
              <T kind="small">
                {(state.preferences?.weightUnit ?? "kg").toUpperCase()}
              </T>
            </Row>
            <View
              style={{
                flexDirection: "row",
                backgroundColor: C.surfaceSubtle,
                borderWidth: 1,
                borderColor: C.lineSubtle,
                borderRadius: 999,
                padding: 4,
                gap: 4,
              }}
            >
              {(["kg", "lb"] as const).map((unit) => {
                const active = (state.preferences?.weightUnit ?? "kg") === unit;
                return (
                  <Pressable
                    key={unit}
                    accessibilityRole="button"
                    accessibilityLabel={unit}
                    accessibilityState={{ selected: active }}
                    onPress={() =>
                      dispatch({
                        type: "preferences",
                        preferences: {
                          ...state.preferences,
                          autoplayDemos:
                            state.preferences?.autoplayDemos !== false,
                          weightUnit: unit,
                        },
                      })
                    }
                    style={{
                      flex: 1,
                      minHeight: 40,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active ? "#2c2c2c" : "transparent",
                    }}
                  >
                    <T kind="small" style={{ color: active ? C.ink : C.muted }}>
                      {unit}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.divider} />
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                Haptic feedback
              </T>
              <T kind="small">
                {state.preferences?.hapticsEnabled === false ? "Off" : "On"}
              </T>
            </Row>
            <Button
              fullWidth
              label="Enable tactile haptics"
              selected={state.preferences?.hapticsEnabled !== false}
              onPress={() =>
                dispatch({
                  type: "preferences",
                  preferences: {
                    ...state.preferences,
                    autoplayDemos: state.preferences?.autoplayDemos !== false,
                    hapticsEnabled: state.preferences?.hapticsEnabled === false,
                  },
                })
              }
            />
            <View style={styles.divider} />
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                Rest timer alerts
              </T>
              <T kind="small">
                {(state.preferences?.restAlerts ?? "sound") === "sound"
                  ? "Sound + vibrate"
                  : state.preferences?.restAlerts === "vibrate"
                    ? "Vibrate"
                    : "Silent"}
              </T>
            </Row>
            <View
              style={{
                flexDirection: "row",
                backgroundColor: C.surfaceSubtle,
                borderWidth: 1,
                borderColor: C.lineSubtle,
                borderRadius: 999,
                padding: 4,
                gap: 4,
              }}
            >
              {(
                [
                  ["sound", "Sound"],
                  ["vibrate", "Vibrate"],
                  ["silent", "Silent"],
                ] as const
              ).map(([mode, label]) => {
                const active = (state.preferences?.restAlerts ?? "sound") === mode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ selected: active }}
                    onPress={() =>
                      dispatch({
                        type: "preferences",
                        preferences: {
                          ...state.preferences,
                          autoplayDemos:
                            state.preferences?.autoplayDemos !== false,
                          restAlerts: mode,
                        },
                      })
                    }
                    style={{
                      flex: 1,
                      minHeight: 40,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active ? "#2c2c2c" : "transparent",
                    }}
                  >
                    <T kind="small" style={{ color: active ? C.ink : C.muted }}>
                      {label}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.divider} />
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                App privacy lock
              </T>
              <T kind="small">
                {Platform.OS === "web"
                  ? "Mobile only"
                  : state.preferences?.biometricLock === true
                    ? "On"
                    : "Off"}
              </T>
            </Row>
            <Button
              fullWidth
              disabled={Platform.OS === "web" || bioBusy}
              label={
                Platform.OS === "web"
                  ? "Available on Android and iOS"
                  : bioBusy
                    ? "Verifying…"
                    : state.preferences?.biometricLock === true
                      ? "Biometric lock: On"
                      : "Require biometrics after 30s away"
              }
              selected={
                Platform.OS !== "web" &&
                state.preferences?.biometricLock === true
              }
              onPress={async () => {
                if (Platform.OS === "web" || bioBusy) return;
                setBioMessage("");
                const currentlyOn = state.preferences?.biometricLock === true;
                if (currentlyOn) {
                  dispatch({
                    type: "preferences",
                    preferences: {
                      ...state.preferences,
                      autoplayDemos: state.preferences?.autoplayDemos !== false,
                      biometricLock: false,
                    },
                  });
                  return;
                }
                setBioBusy(true);
                try {
                  const hasHardware =
                    await LocalAuthentication.hasHardwareAsync();
                  const enrolled = hasHardware
                    ? await LocalAuthentication.isEnrolledAsync()
                    : false;
                  if (!hasHardware || !enrolled) {
                    setBioMessage(
                      "Set up fingerprint, face unlock, or a screen lock on this device first.",
                    );
                    return;
                  }
                  const res = await LocalAuthentication.authenticateAsync({
                    promptMessage: "Enable App Privacy Lock",
                    fallbackLabel: "Use device passcode",
                    cancelLabel: "Cancel",
                  });
                  if (res.success) {
                    dispatch({
                      type: "preferences",
                      preferences: {
                        ...state.preferences,
                        autoplayDemos:
                          state.preferences?.autoplayDemos !== false,
                        biometricLock: true,
                      },
                    });
                  } else {
                    setBioMessage("Verification cancelled.");
                  }
                } catch {
                  setBioMessage("Could not verify biometrics on this device.");
                } finally {
                  setBioBusy(false);
                }
              }}
            />
            {!!bioMessage && (
              <T kind="small" style={{ color: C.warning }}>
                {bioMessage}
              </T>
            )}
          </Panel>
        )}
        {profileChanged && (
          <T kind="small" style={{ color: C.muted }}>
            New profile data was loaded. Close and reopen your profile to review
            the latest details before saving.
          </T>
        )}
        {!ready && (
          <T kind="small" style={{ color: C.muted }}>
            Restore or retry saved records before editing your profile. You can
            export the original saved data below.
          </T>
        )}
        {section === "personal" && (
          <Panel style={{ padding: 18, borderRadius: 22, gap: 14 }}>
            <T kind="heading">Personal details</T>
            <Field
              label="Name"
              value={profile.name}
              editable={ready && !profileChanged}
              onChangeText={(name) => setProfile((p) => ({ ...p, name }))}
              maxLength={80}
            />
            <BirthDateField
              value={profile.birthDate}
              disabled={!ready || profileChanged}
              onChange={(birthDate) => setProfile((p) => ({ ...p, birthDate }))}
            />
            {ageAt(profile.birthDate) !== null && (
              <T kind="small" style={{ color: C.muted }}>
                Age: {ageAt(profile.birthDate)}
              </T>
            )}
            <Row style={{ alignItems: "flex-start" }}>
              <Field
                label="Weight (kg)"
                value={weight}
                editable={ready && !profileChanged}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
              />
              <Field
                label="Height (cm)"
                value={height}
                editable={ready && !profileChanged}
                onChangeText={setHeight}
                keyboardType="decimal-pad"
              />
            </Row>
            <Field
              label="Max heart rate (bpm)"
              value={maxHrInput}
              editable={ready && !profileChanged}
              onChangeText={setMaxHrInput}
              keyboardType="number-pad"
              placeholder="Auto (220 − age)"
            />
            <Button
              compact
              variant="subtle"
              label="Log a weigh-in"
              disabled={!ready || profileDirty}
              onPress={() => onOpen({ kind: "weighIn", date: localDate() })}
            />
          </Panel>
        )}
        {section === "goals" && (
          <Panel style={{ padding: 18, borderRadius: 22, gap: 14 }}>
            <T kind="heading">Your goal</T>
            <View style={styles.wrap}>
              {goals.map((goal) => (
                <Button
                  key={goal}
                  label={goal}
                  selected={profile.goal === goal}
                  disabled={!ready || profileChanged}
                  onPress={() => setProfile((p) => ({ ...p, goal }))}
                  compact
                />
              ))}
            </View>
            <Button
              compact
              variant="subtle"
              label="Review updated targets"
              disabled={profileDirty}
              onPress={() =>
                onOpen({ kind: "calculateTargets", date: localDate() })
              }
            />
          </Panel>
        )}
        <ErrorText message={error} />
        {(section === "personal" || section === "goals") && (
          <Button
            primary
            fullWidth
            label="Save profile"
            onPress={save}
            disabled={!ready || profileChanged}
          />
        )}
        {section === "backup" && (
          <Panel style={{ padding: 18, borderRadius: 22, gap: 14 }}>
            <T kind="heading">Backup & data</T>
            {(() => {
              const bytes = snapshotByteSize(state);
              const kb = (bytes / 1024).toFixed(1);
              const maxKb = Math.round(CLOUD_SNAPSHOT_LIMIT_BYTES / 1024);
              const pct = Math.min(
                100,
                Math.round((bytes / CLOUD_SNAPSHOT_LIMIT_BYTES) * 100),
              );
              return (
                <View style={{ gap: 6 }}>
                  <Row>
                    <T kind="small" style={{ color: C.muted }}>
                      Cloud backup size
                    </T>
                    <T kind="small" style={{ color: pct >= 85 ? C.error : C.muted }}>
                      {kb} / {maxKb} KB ({pct}%)
                    </T>
                  </Row>
                  <View
                    style={{
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: "rgba(255,255,255,0.09)",
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        height: 6,
                        width: `${pct}%`,
                        borderRadius: 999,
                        backgroundColor:
                          pct >= 85 ? C.error : metricPalette.weight,
                      }}
                    />
                  </View>
                </View>
              );
            })()}
            <Button
              fullWidth
              label={
                backingUp
                  ? "Preparing backup…"
                  : exported
                    ? "Share backup again"
                    : ready
                      ? "Export preview backup"
                      : "Export original saved data"
              }
              onPress={backup}
              disabled={backingUp || profileDirty}
            />
            <RestoreBackup disabled={profileDirty} onRestored={onClose} />
            <View style={styles.divider} />
            <Button
              compact
              variant="ghost"
              label={
                showTools ? "Hide advanced data tools" : "Advanced data tools"
              }
              onPress={() => setShowTools((value) => !value)}
            />
            {showTools && (
              <View style={{ gap: 12 }}>
                <T kind="heading">Preview tools</T>
                <Button
                  fullWidth
                  variant="subtle"
                  label="Try sample data"
                  disabled={!!user}
                  onPress={() => onOpen({ kind: "confirmSample", date })}
                />
                <Button
                  fullWidth
                  variant="danger"
                  label="Clear preview records"
                  onPress={() => onOpen({ kind: "confirmReset", date })}
                />
                <T kind="small" style={{ color: C.muted }}>
                  {user
                    ? "Sign out to try sample data. App and website records are separate."
                    : "Sample records replace this app’s signed-out records. Export a backup before switching to samples."}
                </T>
              </View>
            )}
          </Panel>
        )}
      </View>
    </>
  );
}
function WeighInForm({
  date,
  onClose,
  onOpen,
}: {
  date: string;
  onClose: () => void;
  onOpen: (editor: Editor) => void;
}) {
  const { state, dispatch, ready } = useStore();
  const [day, setDay] = useState(date),
    [weight, setWeight] = useState(
      String(state.weightHistory?.[date] ?? state.profile.weightKg ?? ""),
    );
  const [initial, setInitial] = useState(() => JSON.stringify({ day, weight }));
  const [error, setError] = useState(""),
    [saved, setSaved] = useState(false),
    [savedWeightKg, setSavedWeightKg] = useState<number | null>(null),
    [review, setReview] = useState(false);
  const saving = useRef(false);
  useDraftGuard(!saved && JSON.stringify({ day, weight }) !== initial);
  function changeDay(next: string) {
    setDay(next);
    const nextWeight = String(
      state.weightHistory?.[next] ?? state.profile.weightKg ?? "",
    );
    setWeight(nextWeight);
    setInitial(JSON.stringify({ day: next, weight: nextWeight }));
    setError("");
  }
  function submit() {
    if (saving.current || !ready) return;
    saving.current = true;
    try {
      if (!validDate(day) || day > localDate())
        throw Error("Choose today or an earlier date.");
      const weightKg = parseNumber(weight, "Weight", 500);
      if (weightKg <= 0) throw Error("Weight must be greater than zero.");
      const latest = Object.keys(state.weightHistory ?? {})
        .filter(validDate)
        .sort()
        .at(-1);
      setReview(
        (latest
          ? day >= latest
          : state.profile.weightKg === null || day >= localDate()) &&
          weightKg !== state.profile.weightKg,
      );
      dispatch({ type: "weighIn", date: day, weightKg });
      setInitial(JSON.stringify({ day, weight }));
      setSavedWeightKg(weightKg);
      setSaved(true);
      setError("");
    } catch (issue) {
      saving.current = false;
      setError((issue as Error).message);
    }
  }
  if (saved)
    return (
      <Panel>
        <T kind="heading">Weight saved</T>
        <T>
          {savedWeightKg ?? weight} kg · {day}
        </T>
        {review && (
          <>
            <T kind="small" style={{ color: C.muted }}>
              Nutrition targets stay as saved.
            </T>
            <Button
              label="Review updated targets"
              onPress={() =>
                onOpen({ kind: "calculateTargets", date: localDate() })
              }
            />
          </>
        )}
        <Button primary label="Done" onPress={onClose} />
        <Button
          compact
          label="Edit entry"
          onPress={() => {
            saving.current = false;
            setSaved(false);
          }}
        />
      </Panel>
    );
  return (
    <>
      <T kind="small" style={{ color: C.muted }}>
        Date
      </T>
      <DateControl date={day} onChange={changeDay} />
      <Field
        label="Weight (kg)"
        value={weight}
        onChangeText={setWeight}
        keyboardType="decimal-pad"
      />
      <ErrorText message={error} />
      <Button primary label="Save weight" disabled={!ready} onPress={submit} />
    </>
  );
}
function RestoreBackup({
  disabled,
  onRestored,
}: {
  disabled: boolean;
  onRestored: () => void;
}) {
  const { state, dispatch, storageKey, ready } = useStore();
  const { user } = useAccount();
  const [preview, setPreview] = useState<{
    name: string;
    state: AppState;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hasSafetyCopy, setHasSafetyCopy] = useState(false);
  const safetyKey = `${storageKey}:before-restore`;
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(safetyKey)
      .then((raw) => {
        if (live) setHasSafetyCopy(!!raw);
      })
      .catch(() => {
        /* A missing optional undo copy does not block export. */
      });
    return () => {
      live = false;
    };
  }, [safetyKey]);
  async function chooseBackup() {
    if (disabled || busy) return;
    if (Platform.OS !== "web") setBusy(true);
    setError("");
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain", "application/octet-stream"],
        multiple: false,
        base64: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      setBusy(true);
      const asset = result.assets[0];
      if ((asset.size ?? 0) > 10 * 1024 * 1024)
        throw Error("Choose a JSON backup smaller than 10 MB.");
      let raw: string;
      if (Platform.OS === "web") {
        if (asset.file) raw = await asset.file.text();
        else {
          const response = await fetch(asset.uri);
          if (!response.ok) throw Error("Could not read the chosen backup.");
          raw = await response.text();
        }
      } else raw = await new File(asset.uri).text();
      if (raw.length > 10 * 1024 * 1024)
        throw Error("Choose a JSON backup smaller than 10 MB.");
      setPreview({ name: asset.name, state: decodeBackup(raw) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function reviewSafetyCopy() {
    if (disabled || busy) return;
    setBusy(true);
    setError("");
    try {
      const raw = await AsyncStorage.getItem(safetyKey);
      if (!raw) throw Error("No previous restore is available on this device.");
      setPreview({
        name: "Records saved before the last restore",
        state: decodeBackup(raw),
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    if (!preview || disabled || busy) return;
    if (user && preview.state.sample) {
      setError(
        "Sample backups stay in the signed-out preview. Sign out before restoring sample data.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      // Do not replace records until a recoverable snapshot has reached storage.
      const prior = ready
        ? state
        : ((await AsyncStorage.getItem(storageKey)) ?? state);
      await commitRestore(
        prior,
        preview.state,
        (raw) => AsyncStorage.setItem(safetyKey, raw),
        (next) => dispatch({ type: "replace", state: next }),
      );
      onRestored();
    } catch {
      setError(
        "Could not save the safety copy. Your records have not been replaced. Export a backup and free some device storage before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        label={busy ? "Reading backup…" : "Restore from a backup"}
        onPress={chooseBackup}
        disabled={disabled || busy}
      />
      {hasSafetyCopy && (
        <Button
          label="Review previous restore backup"
          onPress={reviewSafetyCopy}
          disabled={disabled || busy}
        />
      )}
      {disabled && (
        <T kind="small" style={{ color: C.muted }}>
          Save profile edits before restoring records.
        </T>
      )}
      {preview && (
        <Panel>
          <T kind="heading">Review backup</T>
          <T kind="small">{preview.name}</T>
          <T kind="small">
            Profile · {preview.state.profile.name || "No name saved"}
          </T>
          <T>
            {preview.state.meals.length} meals · {preview.state.routines.length}{" "}
            routines · {preview.state.sessions.length} workouts
          </T>
          <T kind="small" style={{ color: C.muted }}>
            {Object.keys(preview.state.targets).length} target changes ·{" "}
            {Object.keys(preview.state.recovery).length} recovery days ·{" "}
            {preview.state.dishes.length} saved dishes
          </T>
          {preview.state.sample && (
            <T kind="small">
              {user
                ? "Sign out before restoring this sample backup."
                : "This backup contains sample records."}
            </T>
          )}
          <T kind="small">
            This replaces this app’s current records. A safety copy stays on
            this device. App and website records are separate.
          </T>
          <View style={styles.wrap}>
            <Button
              label="Cancel restore"
              disabled={busy}
              onPress={() => {
                setPreview(null);
                setError("");
              }}
            />
            <Button
              label="Confirm replace app records"
              disabled={disabled || busy || (!!user && preview.state.sample)}
              onPress={restore}
            />
          </View>
        </Panel>
      )}
      <ErrorText message={error} />
    </>
  );
}
function RoutineForm({
  id,
  addExerciseId,
  date,
  onOpen,
  onRequestLeave,
  onClose,
}: {
  id?: string;
  addExerciseId?: string;
  date: string;
  onOpen: (e: Editor) => void;
  onRequestLeave?: (action: () => void) => void;
  onClose: () => void;
}) {
  const { state, dispatch } = useStore(),
    old = state.routines.find((r) => r.id === id);
  const [name, setName] = useState(old?.name ?? ""),
    [ids, setIds] = useState(() => {
      const existing = old?.exerciseIds ?? [];
      return addExerciseId &&
        !existing.some(
          (key) =>
            canonicalExerciseId(key) === canonicalExerciseId(addExerciseId),
        )
        ? [...existing, canonicalExerciseId(addExerciseId)]
        : existing;
    }),
    [days, setDays] = useState(old?.weekdays ?? []),
    [workoutMode, setWorkoutMode] = useState<RoutineWorkoutMode>(
      old?.workoutMode ?? "sets",
    ),
    [defaultDurationSeconds, setDefaultDurationSeconds] = useState<number>(
      old?.defaultDurationSeconds ?? 45,
    ),
    [setsByExercise, setSetsByExercise] = useState<Record<string, number>>(
      () => {
        const init: Record<string, number> = {};
        const existing = old?.exerciseIds ?? [];
        const allIds =
          addExerciseId &&
          !existing.some(
            (key) =>
              canonicalExerciseId(key) === canonicalExerciseId(addExerciseId),
          )
            ? [...existing, canonicalExerciseId(addExerciseId)]
            : existing;
        for (const key of allIds) {
          init[key] = old ? setsForRoutineExercise(old, key) : 3;
        }
        return init;
      },
    ),
    [trackingByExercise, setTrackingByExercise] = useState<
      Record<string, "reps" | "duration">
    >(() => {
      const init: Record<string, "reps" | "duration"> = {};
      const existing = old?.exerciseIds ?? [];
      const allIds =
        addExerciseId &&
        !existing.some(
          (key) =>
            canonicalExerciseId(key) === canonicalExerciseId(addExerciseId),
        )
          ? [...existing, canonicalExerciseId(addExerciseId)]
          : existing;
      for (const key of allIds) {
        const def = trackingKind(key) === "duration" ? "duration" : "reps";
        const mode = old
          ? trackingForRoutineExercise(old, key, def)
          : def;
        init[key] = mode === "duration" ? "duration" : "reps";
      }
      return init;
    }),
    [durationByExercise, setDurationByExercise] = useState<
      Record<string, number>
    >(() => {
      const init: Record<string, number> = {};
      const existing = old?.exerciseIds ?? [];
      const allIds =
        addExerciseId &&
        !existing.some(
          (key) =>
            canonicalExerciseId(key) === canonicalExerciseId(addExerciseId),
        )
          ? [...existing, canonicalExerciseId(addExerciseId)]
          : existing;
      for (const key of allIds) {
        init[key] = old
          ? durationForRoutineExercise(old, key, old.defaultDurationSeconds ?? 45)
          : 45;
      }
      return init;
    }),
    [alternatives, setAlternatives] = useState<Record<string, string[]>>(
      old?.alternatives ?? {},
    ),
    [alternativeFor, setAlternativeFor] = useState<string | null>(null),
    [alternativeQuery, setAlternativeQuery] = useState(""),
    [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [limit, setLimit] = useState(8),
    [removing, setRemoving] = useState(false);

  const normalizedSetsMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const key of ids) {
      map[key] = Math.min(10, Math.max(1, setsByExercise[key] ?? 3));
    }
    return map;
  }, [ids, setsByExercise]);

  const normalizedTrackingMap = useMemo(() => {
    const map: Record<string, "reps" | "duration"> = {};
    for (const key of ids) {
      const fallback =
        workoutMode === "time"
          ? "duration"
          : trackingKind(key) === "duration"
            ? "duration"
            : "reps";
      map[key] = trackingByExercise[key] ?? fallback;
    }
    return map;
  }, [ids, trackingByExercise, workoutMode]);

  const normalizedDurationMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const key of ids) {
      if (normalizedTrackingMap[key] === "duration") {
        map[key] = Math.min(
          3600,
          Math.max(5, Math.round(durationByExercise[key] ?? defaultDurationSeconds)),
        );
      }
    }
    return map;
  }, [ids, normalizedTrackingMap, durationByExercise, defaultDurationSeconds]);

  const totalSets = useMemo(
    () => ids.reduce((sum, key) => sum + (normalizedSetsMap[key] ?? 3), 0),
    [ids, normalizedSetsMap],
  );
  const estimatedMins = useMemo(
    () =>
      ids.length
        ? estimateRoutineMinutes({
            exerciseIds: ids,
            setsByExercise: normalizedSetsMap,
          })
        : 0,
    [ids, normalizedSetsMap],
  );

  const [initial] = useState(() => {
    const oldMap: Record<string, number> = {};
    const oldTracking: Record<string, "reps" | "duration"> = {};
    const oldDuration: Record<string, number> = {};
    const oldDefDur = old?.defaultDurationSeconds ?? 45;
    for (const key of old?.exerciseIds ?? []) {
      oldMap[key] = old ? setsForRoutineExercise(old, key) : 3;
      const def = trackingKind(key) === "duration" ? "duration" : "reps";
      const mode = old ? trackingForRoutineExercise(old, key, def) : def;
      oldTracking[key] = mode === "duration" ? "duration" : "reps";
      if (oldTracking[key] === "duration") {
        oldDuration[key] = old
          ? durationForRoutineExercise(old, key, oldDefDur)
          : oldDefDur;
      }
    }
    return JSON.stringify({
      name: old?.name ?? "",
      ids: old?.exerciseIds ?? [],
      days: old?.weekdays ?? [],
      workoutMode: old?.workoutMode ?? "sets",
      defaultDurationSeconds: oldDefDur,
      setsByExercise: oldMap,
      trackingByExercise: oldTracking,
      durationByExercise: oldDuration,
      alternatives: old?.alternatives ?? {},
    });
  });
  useDraftGuard(
    JSON.stringify({
      name,
      ids,
      days,
      workoutMode,
      defaultDurationSeconds,
      setsByExercise: normalizedSetsMap,
      trackingByExercise: normalizedTrackingMap,
      durationByExercise: normalizedDurationMap,
      alternatives,
    }) !== initial,
  );
  const available = findExercises(query).filter((e) => !ids.includes(e.id));

  const submitRef = useRef<() => void>(() => {});
  function submit() {
    if (!name.trim()) {
      setError("Give your routine a name.");
      return;
    }
    if (!ids.length) {
      setError("Add at least one exercise.");
      return;
    }
    const cleanSets: Record<string, number> = {};
    for (const key of ids) {
      cleanSets[key] = Math.min(10, Math.max(1, setsByExercise[key] ?? 3));
    }
    const uniformSets = Object.values(cleanSets).every(
      (n) => n === cleanSets[ids[0]],
    )
      ? cleanSets[ids[0]]
      : 3;
    const hasAnyDuration = Object.values(normalizedTrackingMap).some(
      (m) => m === "duration",
    );
    dispatch({
      type: "routine",
      routine: {
        id: old?.id ?? uid(),
        name: name.trim(),
        exerciseIds: ids,
        weekdays: days,
        alternatives: Object.fromEntries(
          Object.entries(alternatives).filter(([primary]) =>
            ids.includes(primary),
          ),
        ),
        lastChoices: cleanRoutineChoices(
          {
            id: old?.id ?? "draft",
            name: name.trim(),
            exerciseIds: ids,
            weekdays: days,
            alternatives,
          },
          old?.lastChoices,
        ),
        setsPerExercise: uniformSets,
        setsByExercise: cleanSets,
        workoutMode,
        ...(workoutMode === "time" || hasAnyDuration
          ? { defaultDurationSeconds }
          : {}),
        trackingByExercise: normalizedTrackingMap,
        ...(Object.keys(normalizedDurationMap).length
          ? { durationByExercise: normalizedDurationMap }
          : {}),
      },
    });
    onClose();
  }
  useEffect(() => {
    submitRef.current = submit;
  });

  const floatingSave = useMemo(
    () => (
      <View style={{ gap: 8 }}>
        {!!error && <ErrorText message={error} />}
        <Button
          primary
          fullWidth
          testID="routine-save-floating"
          accessibilityLabel="Save routine"
          label={
            ids.length
              ? `Save routine (${totalSets} ${totalSets === 1 ? "set" : "sets"})`
              : "Save routine"
          }
          onPress={() => submitRef.current()}
        />
      </View>
    ),
    [error, ids.length, totalSets],
  );
  useSheetFooter(floatingSave);

  function duplicateRoutine() {
    if (!old) return;
    const copyId = uid();
    const run = () => {
      dispatch({
        type: "routine",
        routine: {
          ...old,
          id: copyId,
          name: `${old.name.slice(0, 70)} (copy)`,
          weekdays: [],
        },
      });
      onOpen({ kind: "routine", id: copyId, date });
    };
    if (onRequestLeave) onRequestLeave(run);
    else run();
  }

  function stepExerciseSets(exerciseId: string, delta: number) {
    setSetsByExercise((prev) => ({
      ...prev,
      [exerciseId]: Math.min(10, Math.max(1, (prev[exerciseId] ?? 3) + delta)),
    }));
  }

  function stepExerciseDuration(exerciseId: string, delta: number) {
    setDurationByExercise((prev) => ({
      ...prev,
      [exerciseId]: Math.min(
        3600,
        Math.max(5, (prev[exerciseId] ?? defaultDurationSeconds) + delta),
      ),
    }));
  }

  function switchRoutineMode(nextMode: RoutineWorkoutMode) {
    setWorkoutMode(nextMode);
    if (nextMode === "time") {
      setTrackingByExercise((prev) => {
        const next = { ...prev };
        for (const key of ids) next[key] = "duration";
        return next;
      });
      setDurationByExercise((prev) => {
        const next = { ...prev };
        for (const key of ids) {
          if (!next[key]) next[key] = defaultDurationSeconds;
        }
        return next;
      });
    } else {
      setTrackingByExercise((prev) => {
        const next = { ...prev };
        for (const key of ids) {
          next[key] = trackingKind(key) === "duration" ? "duration" : "reps";
        }
        return next;
      });
    }
  }

  function applyDefaultDuration(seconds: number) {
    const previousDefault = defaultDurationSeconds;
    setDefaultDurationSeconds(seconds);
    setDurationByExercise((prev) => {
      const next = { ...prev };
      for (const key of ids) {
        if (!next[key] || next[key] === previousDefault) {
          next[key] = seconds;
        }
      }
      return next;
    });
  }

  return (
    <>
      <Field
        label="Routine name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Full body A"
        maxLength={100}
      />
      <View style={{ gap: 8 }}>
        <T kind="small" style={{ color: C.muted }}>
          Training days · leave blank for flexible
        </T>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {weekdayLabels.map((day, i) => {
            const active = days.includes(i);
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={day}
                accessibilityState={{ selected: active }}
                onPress={() =>
                  setDays((ds) =>
                    ds.includes(i) ? ds.filter((d) => d !== i) : [...ds, i],
                  )
                }
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 38,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? C.ink : "#141417",
                  borderWidth: 1,
                  borderColor: active ? C.ink : "#2b2b30",
                  opacity: pressed ? 0.78 : 1,
                })}
              >
                <T
                  kind="small"
                  style={{
                    color: active ? C.bg : C.muted,
                    fontFamily: font.semibold,
                    fontSize: 12.5,
                  }}
                >
                  {day[0]}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <T kind="small" style={{ color: C.muted }}>
          Workout tracking · choose sets or timed intervals
        </T>
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: "row",
            backgroundColor: "#0c0c0f",
            borderWidth: 1,
            borderColor: "#2b2b33",
            borderRadius: 999,
            padding: 3,
            gap: 4,
          }}
        >
          {(
            [
              { id: "sets", text: "By sets (Reps)" },
              { id: "time", text: "By time (Timer)" },
            ] as const
          ).map(({ id: modeId, text }) => {
            const active = workoutMode === modeId;
            return (
              <Pressable
                key={modeId}
                testID={`routine-workout-mode-${modeId}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => switchRoutineMode(modeId)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 36,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? C.ink : "transparent",
                  opacity: pressed ? 0.78 : 1,
                })}
              >
                <T
                  kind="small"
                  style={{
                    color: active ? C.bg : C.muted,
                    fontFamily: active ? font.semibold : font.medium,
                    fontSize: 12.5,
                  }}
                >
                  {text}
                </T>
              </Pressable>
            );
          })}
        </View>
        {workoutMode === "time" && (
          <Row style={{ gap: 6, alignItems: "center" }}>
            <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
              Work timer
            </T>
            <View style={{ flexDirection: "row", gap: 6, flex: 1, justifyContent: "flex-end" }}>
              {[30, 45, 60, 90].map((secs) => {
                const selected = defaultDurationSeconds === secs;
                return (
                  <Pressable
                    key={secs}
                    testID={`routine-default-duration-${secs}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => applyDefaultDuration(secs)}
                    style={({ pressed }) => ({
                      paddingHorizontal: 11,
                      minHeight: 30,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: selected ? "#2b2b36" : "#141417",
                      borderWidth: 1,
                      borderColor: selected ? "rgba(255,255,255,0.34)" : "#2b2b30",
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <T
                      kind="small"
                      style={{
                        color: selected ? C.ink : C.muted,
                        fontFamily: font.semibold,
                        fontSize: 12,
                      }}
                    >
                      {secs}s
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </Row>
        )}
      </View>

      <Row style={{ alignItems: "center", gap: 8 }}>
        <T kind="heading" style={{ flex: 1 }}>
          Exercises · {ids.length}
        </T>
        {ids.length > 0 && (
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: "rgba(141, 207, 165, 0.12)",
              borderWidth: 1,
              borderColor: "rgba(141, 207, 165, 0.3)",
            }}
          >
            <T
              kind="small"
              style={{
                color: C.success,
                fontFamily: font.semibold,
                fontSize: 12,
              }}
            >
              {totalSets} {totalSets === 1 ? "set" : "sets"} · ~{estimatedMins}{" "}
              min
            </T>
          </View>
        )}
      </Row>

      {!ids.length && (
        <T kind="small" style={{ color: C.muted }}>
          Add exercises below — you can set the exact number of sets for each
          one.
        </T>
      )}
      {ids.map((key, i) => {
        const ex = exerciseById[key];
        const count = normalizedSetsMap[key] ?? 3;
        const exMode = normalizedTrackingMap[key] ?? "reps";
        const exDuration = normalizedDurationMap[key] ?? defaultDurationSeconds;
        const bw = isBodyweightExercise(key);
        return (
          <View
            key={key}
            style={{
              gap: 10,
              backgroundColor: "#141417",
              borderWidth: 1,
              borderColor: "#28282f",
              borderRadius: 18,
              padding: 12,
            }}
          >
            <Row style={{ gap: 10, alignItems: "center" }}>
              <ExerciseThumb id={key} size={42} />
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <T
                  style={{ fontFamily: font.semibold, fontSize: 14.5 }}
                  numberOfLines={2}
                >
                  {i + 1}. {ex?.name ?? key}
                </T>
                <T
                  kind="small"
                  style={{ color: C.muted, fontSize: 11.5 }}
                  numberOfLines={1}
                >
                  {bw
                    ? `Bodyweight / Weighted${ex?.equipment ? ` · ${ex.equipment}` : ""}`
                    : (ex?.equipment ?? "")}
                </T>
              </View>
              <Row style={{ gap: 4 }}>
                <IconButton
                  label={`Move ${ex?.name ?? key} up`}
                  disabled={i === 0}
                  onPress={() => setIds((xs) => moveExercise(xs, key, -1))}
                >
                  <T>↑</T>
                </IconButton>
                <IconButton
                  label={`Move ${ex?.name ?? key} down`}
                  disabled={i === ids.length - 1}
                  onPress={() => setIds((xs) => moveExercise(xs, key, 1))}
                >
                  <T>↓</T>
                </IconButton>
                <IconButton
                  label={`Remove ${ex?.name ?? key}`}
                  onPress={() => {
                    setIds((xs) => xs.filter((x) => x !== key));
                    setSetsByExercise((prev) => {
                      const next = { ...prev };
                      delete next[key];
                      return next;
                    });
                    setTrackingByExercise((prev) => {
                      const next = { ...prev };
                      delete next[key];
                      return next;
                    });
                    setDurationByExercise((prev) => {
                      const next = { ...prev };
                      delete next[key];
                      return next;
                    });
                  }}
                >
                  <T>✕</T>
                </IconButton>
              </Row>
            </Row>

            <Row
              style={{
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: "rgba(255,255,255,0.06)",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#0c0c0f",
                  borderWidth: 1,
                  borderColor: "#2c2c34",
                  borderRadius: 999,
                  padding: 3,
                  gap: 6,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease sets for ${ex?.name ?? key}`}
                  disabled={count <= 1}
                  onPress={() => stepExerciseSets(key, -1)}
                  style={({ pressed }) => ({
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: "#23232b",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: count <= 1 ? 0.35 : pressed ? 0.72 : 1,
                  })}
                >
                  <T style={{ fontFamily: font.semibold, fontSize: 16 }}>−</T>
                </Pressable>
                <T
                  kind="small"
                  testID={`routine-sets-${key}`}
                  style={{
                    color: C.ink,
                    fontFamily: font.semibold,
                    minWidth: 52,
                    textAlign: "center",
                    fontSize: 13,
                  }}
                >
                  {count} {count === 1 ? "set" : "sets"}
                </T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Increase sets for ${ex?.name ?? key}`}
                  disabled={count >= 10}
                  onPress={() => stepExerciseSets(key, 1)}
                  style={({ pressed }) => ({
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: "#23232b",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: count >= 10 ? 0.35 : pressed ? 0.72 : 1,
                  })}
                >
                  <T style={{ fontFamily: font.semibold, fontSize: 16 }}>+</T>
                </Pressable>
              </View>

              <View
                accessibilityRole="tablist"
                style={{
                  flexDirection: "row",
                  backgroundColor: "#0c0c0f",
                  borderWidth: 1,
                  borderColor: "#2c2c34",
                  borderRadius: 999,
                  padding: 3,
                  gap: 2,
                }}
              >
                {(
                  [
                    { id: "reps", text: "Reps" },
                    { id: "duration", text: "Time" },
                  ] as const
                ).map(({ id: mId, text }) => {
                  const active = exMode === mId;
                  return (
                    <Pressable
                      key={mId}
                      testID={`routine-mode-${key}-${mId === "duration" ? "time" : "reps"}`}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        setTrackingByExercise((prev) => ({
                          ...prev,
                          [key]: mId,
                        }));
                        if (mId === "duration" && !durationByExercise[key]) {
                          setDurationByExercise((prev) => ({
                            ...prev,
                            [key]: defaultDurationSeconds,
                          }));
                        }
                      }}
                      style={({ pressed }) => ({
                        minHeight: 30,
                        paddingHorizontal: 11,
                        borderRadius: 999,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: active ? "#272731" : "transparent",
                        opacity: pressed ? 0.78 : 1,
                      })}
                    >
                      <T
                        kind="small"
                        style={{
                          color: active ? C.ink : C.muted,
                          fontFamily: active ? font.semibold : font.medium,
                          fontSize: 12,
                        }}
                      >
                        {text}
                      </T>
                    </Pressable>
                  );
                })}
              </View>

              <Button
                compact
                variant="subtle"
                label="+ Alt"
                accessibilityLabel={`Add alternative for ${ex?.name ?? key}`}
                disabled={(alternatives[key] ?? []).length >= 20}
                onPress={() => {
                  setAlternativeFor(alternativeFor === key ? null : key);
                  setAlternativeQuery("");
                }}
              />
            </Row>

            {exMode === "duration" && (
              <Row style={{ gap: 8, alignItems: "center" }}>
                <T kind="small" style={{ color: C.muted, fontSize: 12 }}>
                  Time per set
                </T>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: "#0c0c0f",
                    borderWidth: 1,
                    borderColor: "#2c2c34",
                    borderRadius: 999,
                    padding: 3,
                    gap: 6,
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Decrease seconds for ${ex?.name ?? key}`}
                    disabled={exDuration <= 5}
                    onPress={() => stepExerciseDuration(key, -5)}
                    style={({ pressed }) => ({
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: "#23232b",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: exDuration <= 5 ? 0.35 : pressed ? 0.72 : 1,
                    })}
                  >
                    <T style={{ fontFamily: font.semibold, fontSize: 15 }}>−</T>
                  </Pressable>
                  <T
                    kind="small"
                    testID={`routine-duration-${key}`}
                    style={{
                      color: C.ink,
                      fontFamily: font.semibold,
                      minWidth: 42,
                      textAlign: "center",
                      fontSize: 12.5,
                    }}
                  >
                    {exDuration}s
                  </T>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Increase seconds for ${ex?.name ?? key}`}
                    disabled={exDuration >= 300}
                    onPress={() => stepExerciseDuration(key, 5)}
                    style={({ pressed }) => ({
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: "#23232b",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: exDuration >= 300 ? 0.35 : pressed ? 0.72 : 1,
                    })}
                  >
                    <T style={{ fontFamily: font.semibold, fontSize: 15 }}>+</T>
                  </Pressable>
                </View>
              </Row>
            )}

            {(alternatives[key] ?? []).map((alt) => (
              <Row key={alt}>
                <T kind="small" style={{ flex: 1, color: C.muted }}>
                  Alt: {exerciseById[alt]?.name ?? alt}
                </T>
                <Button
                  compact
                  label="Remove"
                  accessibilityLabel={`Remove alternative ${exerciseById[alt]?.name ?? alt}`}
                  onPress={() =>
                    setAlternatives((all) => ({
                      ...all,
                      [key]: (all[key] ?? []).filter((id) => id !== alt),
                    }))
                  }
                />
              </Row>
            ))}
            {alternativeFor === key && (
              <Panel>
                <Field
                  label="Find alternative"
                  value={alternativeQuery}
                  onChangeText={setAlternativeQuery}
                  placeholder="e.g. Pull-up"
                />
                {findExercises(alternativeQuery)
                  .filter(
                    (e) =>
                      e.id !== key && !(alternatives[key] ?? []).includes(e.id),
                  )
                  .slice(0, 8)
                  .map((e) => (
                    <Button
                      key={e.id}
                      compact
                      label={`Choose ${e.name}`}
                      onPress={() => {
                        setAlternatives((all) => ({
                          ...all,
                          [key]: [...(all[key] ?? []), e.id],
                        }));
                        setAlternativeFor(null);
                      }}
                    />
                  ))}
              </Panel>
            )}
          </View>
        );
      })}
      <Field
        label="Find an exercise"
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setLimit(8);
        }}
        placeholder="Name, equipment or muscle"
      />
      <View style={{ gap: 8 }}>
        <T kind="small" style={{ color: C.muted }}>
          {available.length} exercises available
        </T>
        {available.slice(0, limit).map((e) => (
          <Row key={e.id} style={{ gap: 10 }}>
            <ExerciseThumb id={e.id} size={40} />
            <View style={{ flex: 1 }}>
              <T>{e.name}</T>
              <T kind="small" style={{ color: C.muted }}>
                {e.equipment}
              </T>
            </View>
            <Button
              compact
              label="Add"
              onPress={() => {
                setIds((xs) => (xs.includes(e.id) ? xs : [...xs, e.id]));
                setSetsByExercise((prev) =>
                  prev[e.id] ? prev : { ...prev, [e.id]: 3 },
                );
                setTrackingByExercise((prev) =>
                  prev[e.id]
                    ? prev
                    : {
                        ...prev,
                        [e.id]:
                          workoutMode === "time"
                            ? "duration"
                            : trackingKind(e.id) === "duration"
                              ? "duration"
                              : "reps",
                      },
                );
                setDurationByExercise((prev) =>
                  prev[e.id] ? prev : { ...prev, [e.id]: defaultDurationSeconds },
                );
              }}
            />
          </Row>
        ))}
        {!available.length && (
          <T kind="small">No matches. Try another name, muscle or equipment.</T>
        )}
        {available.length > limit && (
          <Button
            label={`Show more exercises (${available.length - limit} left)`}
            onPress={() => setLimit((v) => v + 12)}
          />
        )}
      </View>
      {old && <Button label="Duplicate routine" onPress={duplicateRoutine} />}
      {old &&
        (removing ? (
          <Panel>
            <T>
              Delete “{old.name}”? Completed workouts will stay in your history.
            </T>
            <View style={styles.wrap}>
              <Button
                label="Cancel deletion"
                onPress={() => setRemoving(false)}
              />
              <Button
                label="Confirm delete routine"
                onPress={() => {
                  dispatch({ type: "removeRoutine", id: old.id });
                  onClose();
                }}
              />
            </View>
          </Panel>
        ) : (
          <Button label="Delete routine" onPress={() => setRemoving(true)} />
        ))}
    </>
  );
}
function buildRepeatedSession(session: Session, date: string): Session {
  const sourceSets = session.sets.filter((s) => s.complete);
  return {
    id: uid(),
    routineId: session.routineId,
    name: session.name,
    date,
    startedAt: Date.now(),
    completedAt: null,
    sets: (sourceSets.length ? sourceSets : session.sets).map((s) => ({
      ...s,
      id: uid(),
      complete: false,
    })),
  };
}
function SessionForm({
  id,
  date,
  onOpen,
  onClose,
  onFinished,
}: {
  id: string;
  date: string;
  onOpen: (e: Editor) => void;
  onClose: () => void;
  onFinished: () => void;
}) {
  const { state, dispatch } = useStore(),
    session = state.sessions.find((s) => s.id === id),
    [reuseVersion, setReuseVersion] = useState(0),
    [error, setError] = useState(""),
    [discard, setDiscard] = useState(false),
    [editing, setEditing] = useState(false),
    [name, setName] = useState(session?.name ?? ""),
    [day, setDay] = useState(session?.date ?? ""),
    [guide, setGuide] = useState<string | null>(null),
    [addingExercise, setAddingExercise] = useState(false),
    [query, setQuery] = useState("");
  const [activeInvalid, setActiveInvalid] = useState<string | null>(null);
  useDraftGuard(activeInvalid !== null, activeInvalid ?? "");
  const exit = useContext(ExitContext);
  useDraftGuard(
    editing && (!name.trim() || !validDate(day)),
    "A workout name or date is incomplete.",
  );
  if (!session) return <Empty message="This session is no longer available." />;
  if (session.completedAt === null)
    return (
      <WorkoutRunner
        session={session}
        onClose={onClose}
        onFinished={onFinished}
        onInvalid={setActiveInvalid}
        guardMessage={() => exit?.message() ?? null}
        onRegisterBackStep={exit?.registerBackStep}
      />
    );
  const groups = [...new Set(session.sets.map((s) => s.exerciseId))],
    done = session.sets.filter((s) => s.complete).length,
    finished = !!session.completedAt,
    readonly = finished && !editing;
  function changeSet(setId: string, patch: SetPatch, changedAt: number) {
    const current = session!.sets.find((s) => s.id === setId);
    if (
      finished &&
      current?.complete &&
      patch.complete === false &&
      done === 1
    ) {
      setError("A completed workout needs at least one completed set.");
      return;
    }
    dispatch({
      type: "sessionSet",
      sessionId: id,
      setId,
      patch,
    });
    if (!finished && patch.complete === true && !current?.complete)
      dispatch({
        type: "patchSession",
        id,
        patch: { restUntil: changedAt + 90000 },
      });
    setError("");
  }
  function finish() {
    const invalid = exit?.message();
    if (invalid) {
      setError(`${invalid} Correct the highlighted set before finishing.`);
      return;
    }
    if (!done) {
      setError("Complete at least one set before finishing.");
      return;
    }
    dispatch({ type: "finishSession", id, completedAt: Date.now() });
    onFinished();
  }
  function repeatWorkout() {
    const repeated = buildRepeatedSession(session!, date);
    dispatch({ type: "session", session: repeated });
    onOpen({ kind: "session", id: repeated.id, date });
  }
  function saveAsRoutine() {
    if (!groups.length) return;
    const routineId = uid();
    const firstExerciseSets = session!.sets.filter(
      (s) => s.exerciseId === groups[0],
    ).length;
    const clampedSets = Math.min(6, Math.max(1, firstExerciseSets || 3));
    dispatch({
      type: "routine",
      routine: {
        id: routineId,
        name: session!.name,
        exerciseIds: groups,
        weekdays: [],
        setsPerExercise: clampedSets,
      },
    });
    onOpen({ kind: "routine", id: routineId, date });
  }
  return (
    <>
      <T kind="heading">{session.name}</T>
      <T kind="small" style={{ color: C.muted }}>
        {session.date} · {done}/{session.sets.length} sets completed
      </T>
      <SessionTimer
        startedAt={session.startedAt}
        recordedElapsedMs={workoutElapsed(
          session,
          session.completedAt ?? session.startedAt,
        )}
        completedAt={session.completedAt}
        restUntil={session.restUntil ?? null}
        onRest={(restUntil) =>
          dispatch({ type: "patchSession", id, patch: { restUntil } })
        }
      />
      {finished && (
        <>
          <View style={styles.wrap}>
            {!editing && !activeSession(state) && done > 0 && (
              <Button
                primary
                compact
                label="Repeat workout"
                onPress={repeatWorkout}
              />
            )}
            {!editing &&
              groups.length > 0 &&
              (!session.routineId ||
                !state.routines.some((r) => r.id === session.routineId)) && (
                <Button
                  compact
                  label="Save as routine"
                  onPress={saveAsRoutine}
                />
              )}
            <Button
              compact={!editing}
              label={editing ? "Done editing" : "Correct this workout"}
              onPress={() => {
                const invalid = exit?.message();
                if (editing && invalid) {
                  setError(invalid);
                  return;
                }
                setEditing((v) => !v);
                setError("");
              }}
            />
          </View>
          {editing && (
            <Panel>
              <T kind="small" style={{ color: C.muted }}>
                Valid corrections save immediately.
              </T>
              <Field
                label="Workout name"
                value={name}
                maxLength={100}
                onChangeText={(v) => {
                  setName(v);
                  if (v.trim())
                    dispatch({
                      type: "patchSession",
                      id,
                      patch: { name: v.trim() },
                    });
                }}
              />
              <T kind="small" style={{ color: C.muted }}>
                Workout date
              </T>
              <DateControl
                date={validDate(day) ? day : session.date}
                onChange={(next) => {
                  setDay(next);
                  dispatch({ type: "patchSession", id, patch: { date: next } });
                }}
              />
            </Panel>
          )}
        </>
      )}
      {groups.map((key) => {
        const exercise = exerciseById[key];
        const previous = previousExercise(state, key, session.id);
        const weightUnit: WeightUnit = state.preferences?.weightUnit ?? "kg";
        return (
          <View key={key} style={{ gap: 12 }}>
            <T kind="heading">{exercise?.name ?? key}</T>
            {previous && (
              <Panel style={{ padding: 12, gap: 8 }}>
                <T kind="small">Last workout · {previous.session.date}</T>
                <T kind="small">
                  {previous.sets
                    .map((set) => {
                      const mode = effectiveSetTracking(set, trackingKind(key));
                      return `${formatWeight(set.weightKg, weightUnit)} × ${mode === "duration" ? `${set.durationSeconds ?? 0}s` : mode === "distance" ? `${set.distanceMetres ?? 0}m` : set.reps}`;
                    })
                    .join(" · ")}
                </T>
                {!readonly && (
                  <Button
                    compact
                    label="Use previous values"
                    onPress={() => {
                      setReuseVersion((v) => v + 1);
                      previousSetPatches(
                        session.sets,
                        previous.slots,
                        key,
                      ).forEach(({ id, patch }) =>
                        dispatch({
                          type: "sessionSet",
                          sessionId: session.id,
                          setId: id,
                          patch,
                        }),
                      );
                    }}
                  />
                )}
              </Panel>
            )}

            <T kind="small" style={{ color: C.muted }}>
              Load is per implement as you record it; use the same convention
              each session.
            </T>
            {exercise && (
              <Button
                compact
                label={guide === key ? "Hide technique" : "View technique"}
                onPress={() => setGuide((v) => (v === key ? null : key))}
              />
            )}
            {guide === key && exercise && (
              <Panel>
                {motionIds.includes(canonicalExerciseId(key)) && (
                  <MotionSketch id={canonicalExerciseId(key)} />
                )}
                {exercise.steps.map((step, i) => (
                  <T key={i} kind="small">
                    {i + 1}. {step}
                  </T>
                ))}
                <T kind="small" style={{ color: C.muted }}>
                  {exercise.tip}
                </T>
              </Panel>
            )}
            {session.sets
              .filter((s) => s.exerciseId === key)
              .map((set, i) => (
                <SetRow
                  key={`${set.id}:${reuseVersion}:${weightUnit}`}
                  index={i + 1}
                  set={set}
                  weightUnit={weightUnit}
                  onSave={(patch) => changeSet(set.id, patch, Date.now())}
                  onRemove={() => {
                    if (finished && set.complete && done === 1) {
                      setError(
                        "Keep at least one completed set in this workout.",
                      );
                      return;
                    }
                    dispatch({
                      type: "removeSessionSet",
                      sessionId: id,
                      setId: set.id,
                    });
                  }}
                  readonly={readonly}
                />
              ))}
            {!readonly && (
              <Button
                compact
                label="Add set"
                onPress={() => {
                  const prev = session.sets
                    .filter((s) => s.exerciseId === key)
                    .at(-1)!;
                  dispatch({
                    type: "addSessionSet",
                    sessionId: id,
                    set: { ...prev, id: uid(), complete: false },
                  });
                }}
              />
            )}
          </View>
        );
      })}
      {!readonly && (
        <>
          <Button
            label={addingExercise ? "Hide exercise picker" : "Add an exercise"}
            onPress={() => setAddingExercise((v) => !v)}
          />
          {addingExercise && (
            <Panel>
              <Field
                label="Exercise to add"
                value={query}
                onChangeText={setQuery}
                placeholder="Search the library"
              />
              {findExercises(query)
                .filter((e) => !groups.includes(e.id))
                .slice(0, 8)
                .map((e) => (
                  <Row key={e.id}>
                    <T style={{ flex: 1 }}>{e.name}</T>
                    <Button
                      label="Add"
                      compact
                      onPress={() => {
                        dispatch({
                          type: "addSessionSet",
                          sessionId: id,
                          set: createLoggedSet(e.id),
                        });
                        setAddingExercise(false);
                        setQuery("");
                      }}
                    />
                  </Row>
                ))}
              <T kind="small" style={{ color: C.muted }}>
                Search by name or equipment to find more exercises.
              </T>
            </Panel>
          )}
        </>
      )}
      <ErrorText message={error} />
      {!finished && (
        <>
          <Button primary label="Finish workout" onPress={finish} />
        </>
      )}
      <Button
        label={finished ? "Close workout" : "Save & close"}
        onPress={onClose}
      />
      {discard ? (
        <>
          <T>
            {finished
              ? "Delete this completed workout?"
              : "Discard this unfinished session?"}{" "}
            This cannot be undone.
          </T>
          <Button label="Keep workout" onPress={() => setDiscard(false)} />
          <Button
            label={finished ? "Confirm delete workout" : "Confirm discard"}
            onPress={() => {
              dispatch({ type: "removeSession", id });
              onFinished();
            }}
          />
        </>
      ) : (
        <Button
          label={finished ? "Delete workout" : "Discard session"}
          onPress={() => setDiscard(true)}
        />
      )}
    </>
  );
}
function SessionTimer({
  recordedElapsedMs,
  startedAt,
  completedAt,
  restUntil,
  onRest,
}: {
  recordedElapsedMs?: number;
  startedAt: number;
  completedAt: number | null;
  restUntil: number | null;
  onRest: (deadline: number | null) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (completedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [completedAt]);
  const remaining = restUntil
    ? Math.max(0, Math.ceil((restUntil - now) / 1000))
    : 0;
  const elapsed = Math.max(
    0,
    Math.floor((recordedElapsedMs ?? (completedAt ?? now) - startedAt) / 60000),
  );
  return (
    <>
      <T kind="small" style={styles.numeric}>
        {elapsed} min {completedAt ? "recorded" : "elapsed"}
      </T>
      {!completedAt && (
        <Panel>
          <Row>
            <T>Rest timer</T>
            <T style={styles.numeric}>
              {restUntil
                ? remaining > 0
                  ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`
                  : "Rest complete"
                : "Ready"}
            </T>
          </Row>
          <View style={styles.wrap}>
            {[60, 90, 120].map((seconds) => (
              <Button
                key={seconds}
                compact
                label={`${seconds} seconds`}
                onPress={() => {
                  const time = Date.now();
                  setNow(time);
                  onRest(time + seconds * 1000);
                }}
              />
            ))}
            <Button
              compact
              label="Stop"
              disabled={!restUntil}
              onPress={() => onRest(null)}
            />
          </View>
        </Panel>
      )}
    </>
  );
}
function SetRow({
  set,
  index,
  weightUnit = "kg",
  onSave,
  onRemove,
  readonly,
}: {
  set: LoggedSet;
  index: number;
  weightUnit?: WeightUnit;
  onSave: (patch: SetPatch) => void;
  onRemove: () => void;
  readonly: boolean;
}) {
  const tracking = effectiveSetTracking(set, trackingKind(set.exerciseId));
  const isLb = weightUnit === "lb";
  const missingMetric =
    tracking === "duration"
      ? set.durationSeconds === undefined
      : tracking === "distance" && set.distanceMetres === undefined;
  const [weight, setWeight] = useState(
      String(isLb ? kgToLb(set.weightKg) : set.weightKg),
    ),
    [amount, setAmount] = useState(initialSetAmount(set, tracking)),
    [error, setError] = useState(""),
    [removing, setRemoving] = useState(false);
  function toKgText(displayWeight: string) {
    if (!isLb) return displayWeight;
    const trimmed = normalizeDecimalInput(displayWeight);
    if (!trimmed) return "";
    const n = parseNumber(trimmed, "Weight (lb)", Math.round(kgToLb(1000)));
    return String(lbToKg(n));
  }
  let invalid: string | null = null;
  try {
    parseSetEntry(toKgText(weight), amount, tracking);
  } catch (e) {
    invalid = (e as Error).message;
  }
  useDraftGuard(
    !readonly && !!invalid,
    `Set ${index} of ${exerciseById[set.exerciseId]?.name ?? "this exercise"} has an invalid weight or ${tracking === "reps" ? "repetition count" : tracking === "duration" ? "duration" : "distance"}.`,
  );
  function save(
    nextWeight = weight,
    nextAmount = amount,
    complete?: boolean,
    showError = false,
  ) {
    try {
      const patch = parseSetEntry(toKgText(nextWeight), nextAmount, tracking);
      onSave({ ...patch, ...(complete === undefined ? {} : { complete }) });
      setError("");
    } catch (e) {
      if (showError) setError((e as Error).message);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ alignItems: "flex-end" }}>
        <T kind="small" style={{ width: 20, paddingBottom: 14 }}>
          {index}
        </T>
        <Field
          label={weightUnit}
          value={weight}
          onChangeText={(v) => {
            setWeight(v);
            save(v, amount);
          }}
          onEndEditing={() => save(weight, amount, undefined, true)}
          editable={!readonly}
          keyboardType="decimal-pad"
          style={{
            minWidth: 40,
            ...(invalid && !readonly ? { borderColor: C.error } : {}),
          }}
        />
        <Field
          label={
            tracking === "duration"
              ? "Seconds"
              : tracking === "distance"
                ? "Metres"
                : "Reps"
          }
          value={readonly && missingMetric ? "" : amount}
          placeholder={readonly && missingMetric ? "Not logged" : undefined}
          onChangeText={(v) => {
            setAmount(v);
            save(weight, v);
          }}
          onEndEditing={() => save(weight, amount, undefined, true)}
          editable={!readonly}
          keyboardType={tracking === "distance" ? "decimal-pad" : "number-pad"}
          style={{
            minWidth: 40,
            ...(invalid && !readonly ? { borderColor: C.error } : {}),
          }}
        />
        <IconButton
          label={
            set.complete
              ? `Mark set ${index} incomplete`
              : `Complete set ${index}`
          }
          disabled={readonly}
          onPress={() => {
            if (!readonly) save(weight, amount, !set.complete, true);
          }}
        >
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: set.complete ? C.ink : C.raised,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: "#777777",
            }}
          >
            <Check size={18} color={set.complete ? C.bg : C.muted} />
          </View>
        </IconButton>
      </Row>
      <ErrorText message={error} />
      {missingMetric && (
        <T kind="small" style={{ color: C.muted }}>
          {readonly
            ? "This older set has no recorded duration or distance."
            : "20 is a suggested starting value. Enter the actual amount before completing this set."}
        </T>
      )}
      {!readonly && (
        <View style={{ alignItems: "flex-end" }}>
          {removing ? (
            <>
              <T kind="small">Remove set {index}?</T>
              <View style={styles.wrap}>
                <Button
                  compact
                  label="Keep set"
                  onPress={() => setRemoving(false)}
                />
                <Button
                  compact
                  label={`Confirm remove set ${index}`}
                  onPress={onRemove}
                />
              </View>
            </>
          ) : (
            <Button
              compact
              label={`Remove set ${index}`}
              onPress={() => setRemoving(true)}
            />
          )}
        </View>
      )}
    </View>
  );
}
function ExerciseDetail({
  id,
  onAdd,
  onOpenSession,
}: {
  id: string;
  onAdd: (routineId?: string) => void;
  onOpenSession: (session: Session) => void;
}) {
  const [choosingRoutine, setChoosingRoutine] = useState(false);
  const { state, dispatch } = useStore(),
    e = exerciseById[id];
  const weightUnit = state.preferences?.weightUnit ?? "kg";
  const live = activeSession(state);
  const history = useMemo(
    () => strengthHistory(state.sessions, id, localDate()),
    [state.sessions, id],
  );
  const inRoutines = useMemo(
    () =>
      state.routines.filter((r) =>
        r.exerciseIds.some(
          (key) => canonicalExerciseId(key) === canonicalExerciseId(id),
        ),
      ),
    [state.routines, id],
  );
  if (!e) return <Empty message="Exercise not found." />;
  const kind = trackingKind(id);
  const best = history.length
    ? history.reduce((prior, row) => {
        if (kind === "duration")
          return (row.seconds ?? 0) > (prior.seconds ?? 0) ? row : prior;
        if (kind === "distance")
          return (row.metres ?? 0) > (prior.metres ?? 0) ? row : prior;
        return row.bestLoad > prior.bestLoad ||
          (row.bestLoad === prior.bestLoad && row.bestReps > prior.bestReps)
          ? row
          : prior;
      })
    : null;
  const lastRow = history.at(-1) ?? null;
  const bestLabel = !best
    ? "—"
    : kind === "duration"
      ? `${best.seconds ?? 0}s`
      : kind === "distance"
        ? `${best.metres ?? 0}m`
        : best.bestLoad > 0
          ? `${formatWeight(best.bestLoad, weightUnit)} × ${best.bestReps}`
          : `BW × ${best.bestReps}`;
  const lastDateLabel = lastRow
    ? lastRow.date === localDate()
      ? "Today"
      : new Date(`${lastRow.date}T12:00:00`).toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
        })
    : "—";

  function addToLiveWorkout() {
    if (!live) return;
    const addedSets = Array.from({ length: 3 }, () => createLoggedSet(id));
    const nextSession: Session = {
      ...live,
      sets: [...live.sets, ...addedSets],
    };
    dispatch({ type: "session", session: nextSession });
    onOpenSession(nextSession);
  }

  return (
    <>
      <Row style={{ gap: 10 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <T kind="small" style={{ color: C.muted }}>
            {e.equipment}
          </T>
          {inRoutines.length > 0 && (
            <T kind="small" style={{ color: "#8dcfa5" }}>
              In {inRoutines.map((r) => r.name).join(" · ")}
            </T>
          )}
        </View>
        <IconButton
          label={
            isFavouriteExercise(state.favourites, id)
              ? "Remove favourite"
              : "Save favourite"
          }
          onPress={() => dispatch({ type: "favourite", id })}
        >
          <Star
            color={C.ink}
            fill={isFavouriteExercise(state.favourites, id) ? C.ink : "none"}
            size={22}
          />
        </IconButton>
      </Row>
      {motionIds.includes(canonicalExerciseId(id)) && (
        <MotionSketch id={canonicalExerciseId(id)} />
      )}
      {history.length > 0 && (
        <Panel
          style={{
            padding: 14,
            borderRadius: 18,
            backgroundColor: C.surfaceSubtle,
            gap: 8,
          }}
        >
          <T
            kind="small"
            style={{ color: C.muted, fontFamily: font.semibold }}
          >
            Your history
          </T>
          <Row style={{ gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T kind="small" style={{ color: C.faint }}>
                Best set
              </T>
              <T style={{ fontFamily: font.semibold, fontSize: 15 }}>
                {bestLabel}
              </T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T kind="small" style={{ color: C.faint }}>
                Last done
              </T>
              <T style={{ fontFamily: font.semibold, fontSize: 15 }}>
                {lastDateLabel}
              </T>
            </View>
            <View style={{ gap: 2 }}>
              <T kind="small" style={{ color: C.faint }}>
                Sessions
              </T>
              <T style={{ fontFamily: font.semibold, fontSize: 15 }}>
                {history.length}
              </T>
            </View>
          </Row>
        </Panel>
      )}
      <Row style={{ flexWrap: "wrap", gap: 8 }}>
        {live && (
          <Button
            primary
            compact
            label="Add to current workout"
            onPress={addToLiveWorkout}
          />
        )}
        <Button
          compact
          variant={live ? "subtle" : "secondary"}
          label="Add to routine"
          onPress={() =>
            state.routines.length
              ? setChoosingRoutine(!choosingRoutine)
              : onAdd()
          }
        />
      </Row>
      {choosingRoutine && (
        <Panel>
          <T kind="heading">Choose a routine</T>
          {state.routines.map((routine) => {
            const included = routine.exerciseIds.some(
              (key) => canonicalExerciseId(key) === canonicalExerciseId(id),
            );
            return (
              <Button
                key={routine.id}
                label={
                  included ? `${routine.name} · Already added` : routine.name
                }
                disabled={included}
                onPress={() => onAdd(routine.id)}
              />
            );
          })}
          <Button label="Create a new routine" onPress={() => onAdd()} />
        </Panel>
      )}
      <T kind="heading">How to do it</T>
      {e.steps.map((step, i) => (
        <Row key={i} style={{ alignItems: "flex-start" }}>
          <T kind="small" style={{ color: C.faint, width: 20 }}>
            {i + 1}.
          </T>
          <T style={{ flex: 1 }}>{step}</T>
        </Row>
      ))}
      <Panel>
        <T kind="heading">Keep in mind</T>
        <T>{e.tip}</T>
      </Panel>
      <T kind="small" style={{ color: C.muted }}>
        {e.sets} · example range, not a personalised prescription
      </T>
    </>
  );
}
