import { useEffect, useRef, useState } from "react";
import { Keyboard, View } from "react-native";
import { parseEditorNumber } from "./editor-core";
import { exerciseById } from "./library";
import { ageAt, localDate, uid, validDate, type Macros } from "./model";
import {
  activityLevels,
  equipmentOptions,
  estimateTargets,
  experienceOptions,
  focusOptions,
  goals,
  profileGoal,
  suggestRoutines,
  weekdayLabels,
} from "./planning";
import { useStore } from "./store";
import { Button, C, ErrorText, Field, Panel, Row, styles, T } from "./ui";

function Options<Value extends string | number>({
  label,
  options,
  selected,
  onSelect,
  format = String,
}: {
  label: string;
  options: readonly Value[];
  selected: Value | null;
  onSelect: (value: Value) => void;
  format?: (value: Value) => string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <T kind="small" style={{ color: C.muted }}>
        {label}
      </T>
      <View style={styles.wrap}>
        {options.map((option) => (
          <Button
            key={option}
            compact
            label={format(option)}
            selected={option === selected}
            onPress={() => onSelect(option)}
          />
        ))}
      </View>
    </View>
  );
}

type Sex = Parameters<typeof estimateTargets>[0]["sex"];
type Activity = Parameters<typeof estimateTargets>[0]["activity"];
const activityOptions = Object.keys(activityLevels) as Activity[];

export function TargetCalculator({
  date,
  onCalculate,
  onManual,
}: {
  date: string;
  onCalculate: (macros: Macros) => void;
  onManual: () => void;
}) {
  const {
    state: { profile, targetPreferences },
    dispatch,
  } = useStore();
  const [age, setAge] = useState(
    String(
      ageAt(profile.birthDate, validDate(date) ? date : localDate()) ?? "",
    ),
  );
  const [height, setHeight] = useState(String(profile.heightCm ?? ""));
  const [weight, setWeight] = useState(String(profile.weightKg ?? ""));
  const [sex, setSex] = useState<Sex | null>(
    targetPreferences
      ? targetPreferences.sex === "male"
        ? "Male"
        : "Female"
      : null,
  );
  const [activity, setActivity] = useState<Activity | null>(
    targetPreferences?.activity ?? null,
  );
  const [goal, setGoal] = useState(
    targetPreferences?.goal ?? profileGoal(profile.goal),
  );
  const [error, setError] = useState("");

  function calculate() {
    try {
      const ageYears = parseEditorNumber(age, "age", 120);
      const heightCm = parseEditorNumber(height, "height", 250);
      const weightKg = parseEditorNumber(weight, "weight", 500);
      if (!sex) throw Error("Choose a sex for the calorie equation.");
      if (!activity) throw Error("Choose your usual activity level.");
      const macros = estimateTargets({
        age: ageYears,
        height: heightCm,
        weight: weightKg,
        sex,
        activity,
        goal,
      });
      Keyboard.dismiss();
      dispatch({
        type: "targetPreferences",
        preferences: {
          sex: sex === "Male" ? "male" : "female",
          activity,
          goal,
        },
      });
      onCalculate(macros);
    } catch (issue) {
      setError((issue as Error).message);
    }
  }

  return (
    <>
      <T style={{ color: C.muted }}>
        Get a daily nutrition estimate from your body stats and goal. Review it
        before saving.
      </T>
      <Row style={{ alignItems: "flex-start" }}>
        <Field
          label="Age (years)"
          value={age}
          onChangeText={setAge}
          keyboardType="number-pad"
        />
        <Field
          label="Height (cm)"
          value={height}
          onChangeText={setHeight}
          keyboardType="decimal-pad"
        />
        <Field
          label="Weight (kg)"
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
        />
      </Row>
      <Options
        label="Sex for calorie equation"
        options={["Male", "Female"] as const}
        selected={sex}
        onSelect={setSex}
      />
      <Options
        label="Typical activity, including training"
        options={activityOptions}
        selected={activity}
        onSelect={setActivity}
      />
      <T kind="small" style={{ color: C.muted }}>
        Consider your whole week, including rest days, exercise and daily
        movement.
      </T>
      <Options
        label="Goal"
        options={goals}
        selected={goal}
        onSelect={setGoal}
      />
      <ErrorText message={error} />
      <View style={styles.wrap}>
        <Button primary label="Estimate daily targets" onPress={calculate} />
        <Button label="Enter targets manually" onPress={onManual} />
      </View>
    </>
  );
}

const durations = [20, 30, 45, 60] as const;
type RoutineOptions = Parameters<typeof suggestRoutines>[0];

export function SuggestedRoutineForm({
  onClose,
  onPlanDirtyChange,
  onRegisterBackStep,
}: {
  onClose: () => void;
  onPlanDirtyChange?: (dirty: boolean) => void;
  onRegisterBackStep?: (handler: (() => boolean) | null) => void;
}) {
  const { state, dispatch } = useStore();
  const [goal, setGoal] = useState(profileGoal(state.profile.goal));
  const [experience, setExperience] =
    useState<RoutineOptions["experience"]>("Beginner");
  const [equipment, setEquipment] =
    useState<RoutineOptions["equipment"]>("Bodyweight");
  const [focus, setFocus] = useState<RoutineOptions["focus"]>("Balanced");
  const [minutes, setMinutes] = useState<RoutineOptions["minutes"]>(45);
  const [weekdays, setWeekdays] = useState([1, 4]);
  const [plan, setPlan] = useState<ReturnType<typeof suggestRoutines> | null>(
    null,
  );
  const [error, setError] = useState("");
  const saving = useRef(false);

  useEffect(() => {
    onPlanDirtyChange?.(!!plan);
    return () => onPlanDirtyChange?.(false);
  }, [plan, onPlanDirtyChange]);

  useEffect(() => {
    if (!onRegisterBackStep) return;
    if (!plan) {
      onRegisterBackStep(null);
      return;
    }
    onRegisterBackStep(() => {
      setPlan(null);
      return true;
    });
    return () => onRegisterBackStep(null);
  }, [plan, onRegisterBackStep]);

  function generate() {
    try {
      setPlan(
        suggestRoutines({
          goal,
          equipment,
          experience,
          focus,
          minutes,
          weekdays,
        }),
      );
      setError("");
    } catch (issue) {
      setError((issue as Error).message);
    }
  }

  if (plan) {
    return (
      <>
        <T kind="heading">Review your training week</T>
        <T kind="small" style={{ color: C.muted }}>
          {goal} · {equipment} · {plan.length}{" "}
          {plan.length === 1 ? "day" : "days"} per week
        </T>
        {plan.map(
          ({
            name,
            weekdays,
            exerciseIds,
            setsPerExercise,
            estimatedMinutes,
          }) => (
            <Panel key={name}>
              <Row style={{ flexWrap: "wrap" }}>
                <T kind="heading">{name}</T>
                <T kind="small" style={{ color: C.muted }}>
                  {weekdayLabels[weekdays[0]]} · about {estimatedMinutes} min
                </T>
              </Row>
              {exerciseIds.map((id) => (
                <Row key={id} style={{ alignItems: "flex-start" }}>
                  <T style={{ flex: 1 }}>{exerciseById[id].name}</T>
                  <T kind="small" style={{ color: C.muted }}>
                    {setsPerExercise} sets
                  </T>
                </Row>
              ))}
            </Panel>
          ),
        )}
        <T kind="small" style={{ color: C.muted }}>
          Sessions include a short warm-up. Saved routines can be edited in My
          workouts.
        </T>
        <View style={styles.wrap}>
          <Button
            primary
            label="Save to My workouts"
            onPress={() => {
              if (saving.current) return;
              saving.current = true;
              dispatch({
                type: "addRoutines",
                routines: plan.map(
                  ({ name, weekdays, exerciseIds, setsPerExercise }) => ({
                    id: uid(),
                    name,
                    weekdays,
                    exerciseIds,
                    setsPerExercise,
                  }),
                ),
              });
              onClose();
            }}
          />
          <Button label="Edit preferences" onPress={() => setPlan(null)} />
        </View>
      </>
    );
  }
  return (
    <>
      <Options
        label="Training goal"
        options={goals}
        selected={goal}
        onSelect={setGoal}
      />
      <Options
        label="Experience"
        options={experienceOptions}
        selected={experience}
        onSelect={setExperience}
      />
      <Options
        label="Equipment available"
        options={equipmentOptions}
        selected={equipment}
        onSelect={setEquipment}
      />
      <Options
        label="Focus"
        options={focusOptions}
        selected={focus}
        onSelect={setFocus}
      />
      <Options
        label="Time per session"
        options={durations}
        selected={minutes}
        onSelect={setMinutes}
        format={(value) => `${value} min`}
      />
      <View style={{ gap: 8 }}>
        <T kind="small" style={{ color: C.muted }}>
          Training days (choose up to four)
        </T>
        <View style={styles.wrap}>
          {[1, 2, 3, 4, 5, 6, 0].map((day) => (
            <Button
              compact
              key={day}
              label={weekdayLabels[day]}
              selected={weekdays.includes(day)}
              disabled={weekdays.length >= 4 && !weekdays.includes(day)}
              onPress={() =>
                setWeekdays((previous) =>
                  previous.includes(day)
                    ? previous.filter((value) => value !== day)
                    : [...previous, day],
                )
              }
            />
          ))}
        </View>
      </View>
      <ErrorText message={error} />
      <Button primary label="Generate routine" onPress={generate} />
    </>
  );
}
