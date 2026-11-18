import { activeSession, weekday, type AppState } from "./model";

/** One selected-day answer shared by the Today action and summary. */
export function dailyTraining(state: AppState, date: string) {
  const active = activeSession(state);
  const planned = state.routines.filter((routine) =>
    routine.weekdays.includes(weekday(date)),
  );
  const completed = state.sessions.filter(
    (session) => session.date === date && session.completedAt !== null,
  );
  const pending = planned.filter(
    (routine) => !completed.some((session) => session.routineId === routine.id),
  );
  const status = active
    ? "active"
    : pending.length
      ? "scheduled"
      : completed.length
        ? "complete"
        : state.routines.length
          ? "rest"
          : "empty";
  return { active, planned, completed, pending, status } as const;
}
