import { localDate, validDate } from "./model";

export type BirthDateProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function birthDateRange(now = new Date()) {
  const y = now.getFullYear(),
    m = now.getMonth(),
    d = now.getDate();
  const lastInvalidYear = y - 121;
  const day = Math.min(d, new Date(lastInvalidYear, m + 1, 0).getDate());
  return {
    minimumDate: new Date(lastInvalidYear, m, day + 1, 12),
    maximumDate: new Date(y, m, d, 12),
  };
}

export function birthDateSelection(
  value: string,
  maximumDate: Date,
  minimumDate?: Date,
) {
  if (!validDate(value)) return maximumDate;
  if (value > localDate(maximumDate)) return maximumDate;
  if (minimumDate && value < localDate(minimumDate)) return minimumDate;
  return new Date(`${value}T12:00:00`);
}
