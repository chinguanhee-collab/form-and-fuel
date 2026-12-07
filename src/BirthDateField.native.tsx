import { useEffect, useRef, useState } from "react";
import { Keyboard, Platform, Pressable, View } from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { CalendarDays } from "./icons";
import {
  birthDateRange,
  birthDateSelection,
  BirthDateProps,
} from "./birth-date";
import { localDate } from "./model";
import { Button, C, ErrorText, Row, styles, T } from "./ui";

export function BirthDateField({ value, onChange, disabled }: BirthDateProps) {
  const [draft, setDraft] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const opening = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (Platform.OS === "android" && opening.current) {
        opening.current = false;
        void DateTimePickerAndroid.dismiss("date", "material");
      }
    };
  }, []);
  const limits = birthDateRange();
  const selected = birthDateSelection(
    value,
    limits.maximumDate,
    limits.minimumDate,
  );
  const label = value
    ? selected.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Choose date";
  const finish = (date?: Date) => {
    opening.current = false;
    if (!alive.current) return;
    setDraft(null);
    if (date) onChange(localDate(date));
  };
  function open() {
    if (disabled || opening.current) return;
    Keyboard.dismiss();
    setError("");
    if (Platform.OS !== "android") {
      setDraft(selected);
      return;
    }
    opening.current = true;
    const failed = () => {
      opening.current = false;
      if (!alive.current) return;
      setDraft(null);
      setError("Couldn't open the calendar. Try again.");
    };
    try {
      DateTimePickerAndroid.open({
        ...limits,
        value: selected,
        mode: "date",
        design: "material",
        startOnYearSelection: !value,
        onValueChange: (_event, date) => finish(date),
        onDismiss: () => finish(),
        onError: failed,
      });
    } catch {
      failed();
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <T kind="small" style={{ color: C.muted }}>
        Date of birth
      </T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          value ? `Change date of birth, ${label}` : "Choose date of birth"
        }
        accessibilityHint="Opens a calendar. Tap the year to change it."
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={open}
        style={({ pressed }) => [
          styles.input,
          {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: disabled || pressed ? 0.65 : 1,
          },
        ]}
      >
        <T style={{ color: value ? C.ink : C.muted }}>{label}</T>
        <CalendarDays size={19} color={C.muted} />
      </Pressable>
      {!draft && !!value && !disabled && (
        <Button compact label="Clear date" onPress={() => onChange("")} />
      )}
      {draft && !disabled && (
        <>
          <DateTimePicker
            {...limits}
            mode="date"
            display="inline"
            value={draft}
            onValueChange={(_event, date) => setDraft(date)}
          />
          <Row style={{ justifyContent: "flex-start" }}>
            <Button
              compact
              primary
              label="Use date"
              onPress={() => finish(draft)}
            />
            <Button compact label="Cancel" onPress={() => finish()} />
          </Row>
        </>
      )}
      <ErrorText message={error} />
    </View>
  );
}
