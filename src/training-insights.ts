import { Session, shiftDate, weekDates } from "./model";
import { trackingKind } from "./exerciseMetadata";

export function trainingInsights(sessions: Session[], date: string) {
  const start = shiftDate(date, -6);
  const recent = sessions.filter(
    (s) => s.completedAt != null && s.date >= start && s.date <= date,
  );
  const volume = recent.reduce(
    (sum, session) =>
      sum +
      session.sets.reduce(
        (total, set) =>
          total +
          (set.complete && trackingKind(set.exerciseId) === "reps"
            ? set.weightKg * set.reps
            : 0),
        0,
      ),
    0,
  );
  const first = shiftDate(weekDates(date)[0], -77);
  const counts = new Map<string, number>();
  for (const s of sessions)
    if (s.completedAt != null && s.date >= first && s.date <= date)
      counts.set(s.date, (counts.get(s.date) ?? 0) + 1);
  return {
    completed: recent.length,
    volume,
    activity: Array.from({ length: 84 }, (_, i) => {
      const day = shiftDate(first, i);
      return { date: day, count: counts.get(day) ?? 0, future: day > date };
    }),
  };
}
