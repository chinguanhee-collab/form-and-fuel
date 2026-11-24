import { View } from "react-native";
import { birthDateRange, BirthDateProps } from "./birth-date";
import { localDate } from "./model";
import { C, T } from "./ui";
import { font } from "./typography";

export function BirthDateField({ value, onChange, disabled }: BirthDateProps) {
  const { minimumDate, maximumDate } = birthDateRange();
  return (
    <View style={{ gap: 8 }}>
      <T kind="small" style={{ color: C.muted }}>
        Date of birth
      </T>
      <input
        type="date"
        aria-label="Date of birth"
        value={value}
        min={localDate(minimumDate)}
        max={localDate(maximumDate)}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
        style={{
          colorScheme: "dark",
          minHeight: 48,
          width: "100%",
          minWidth: 0,
          boxSizing: "border-box",
          border: "1px solid #494949",
          borderRadius: 8,
          padding: 12,
          color: C.ink,
          backgroundColor: C.raised,
          fontFamily: font.regular,
          fontSize: 16,
        }}
      />
    </View>
  );
}
