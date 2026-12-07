import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  cachedHealthAccess,
  forgetHealthAccess,
  subscribeHealthAccess,
} from "./google-health-session";
import {
  setHealthSyncStatus,
  healthSyncStatus,
  subscribeHealthSync,
  healthSyncBusy,
  claimHealthSync,
  releaseHealthSync,
} from "./google-health-session-core";
import { localDate } from "./model";
import { AppState, Linking, Platform } from "react-native";
import { useAccount } from "./account";
import { useStore } from "./store";
import {
  authorizeGoogleHealth,
  directGoogleHealthSupported,
} from "./google-health-auth";
import { googleHealthMessage } from "./google-health";
import { readHeartTimeline } from "./heart-rate-detail";
import { readWorkoutRoute } from "./watch-route";
import { watchCategory } from "./watch-insights";
import {
  saveChartCache,
  readChartCache,
  clearChartCache,
  workoutChartKey,
  type ChartCache,
} from "./heart-chart-cache";
import { readGoogleHealth } from "./google-health-sync";
import { healthDates } from "./health-core";
import { Button, C, ErrorText, Panel, T } from "./ui";

const pausedAutoSyncUsers = new Set<string>();

export function GoogleHealthPanel({
  date,
  automatic = false,
}: {
  date: string;
  automatic?: boolean;
}) {
  const { user } = useAccount();
  const { state, ready, hasConflict, cloudStatus, dispatch, storageKey } =
    useStore();
  const sharedBusy = useSyncExternalStore(
    subscribeHealthSync,
    () => healthSyncBusy(user?.uid ?? ""),
    () => false,
  );
  const sharedStatus = useSyncExternalStore(
    subscribeHealthSync,
    () => healthSyncStatus(user?.uid ?? ""),
    () => healthSyncStatus(""),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const blocked =
    !ready || state.sample || hasConflict || cloudStatus === "loading" || !user;
  const current = useRef({ blocked, uid: user?.uid, storageKey });
  useLayoutEffect(() => {
    current.current = { blocked, uid: user?.uid, storageKey };
  }, [blocked, user?.uid, storageKey]);
  useEffect(
    () => () => {
      mounted.current = false;
      if (automatic) {
        request.current?.abort();
        request.current = null;
      }
    },
    [automatic],
  );

  async function sync(silent = false) {
    if (blocked || request.current) return;
    const targetUid = user?.uid;
    if (silent && targetUid && pausedAutoSyncUsers.has(targetUid)) {
      return;
    }
    if (!silent && targetUid) {
      pausedAutoSyncUsers.delete(targetUid);
    }
    if (silent && Platform.OS === "web" && !cachedHealthAccess()) {
      setHealthSyncStatus(user!.uid, {
        phase: "reconnect",
        message: "Reconnect watch to resume automatic updates.",
      });
      return;
    }
    if (!claimHealthSync(user!.uid, silent)) return;
    const controller = new AbortController();
    request.current = controller;
    const key = storageKey;
    const uid = user?.uid;
    const valid = () =>
      !controller.signal.aborted &&
      !current.current.blocked &&
      current.current.uid === uid &&
      current.current.storageKey === key;
    setBusy(true);
    setError("");
    setMessage("");
    const timeout = setTimeout(() => controller.abort(), 120000);
    try {
      const authorization = silent
        ? await authorizeGoogleHealth(false, true)
        : await authorizeGoogleHealth();
      if (!authorization) return;
      if (!valid() || authorization.accountId !== uid) return;
      const { history, unavailable } = await readGoogleHealth(
        authorization.token,
        authorization.googleUserId,
        healthDates(silent ? localDate() : date),
        controller.signal,
      );
      if (!valid()) return;
      dispatch({ type: "googleHealthSync", history });
      if (mounted.current) setMessage("Saving workout charts…");
      const previous = await readChartCache(authorization.accountId);
      const charts: ChartCache = Object.fromEntries(
        Object.entries(previous).filter(
          ([, entry]) => entry.syncedAt >= Date.now() - 30 * 86400000,
        ),
      );
      let chartFailures = 0;
      let chartReason = "";
      const dayEntries = Object.entries(history.days);
      const chunkSize = 3;
      for (let i = 0; i < dayEntries.length; i += chunkSize) {
        if (!valid()) return;
        await Promise.all(
          dayEntries.slice(i, i + chunkSize).map(async ([day, records]) => {
            if (!valid()) return;
            const workouts = records.workouts ?? [];
            const start = new Date(`${day}T00:00:00`).getTime();
            const next = new Date(start);
            next.setDate(next.getDate() + 1);
            const from = Math.min(
              start,
              ...workouts.map((w) => Date.parse(w.startTime)),
            );
            const to = Math.max(
              next.getTime(),
              ...workouts.map((w) => Date.parse(w.endTime)),
            );
            try {
              const samples = await readHeartTimeline(
                authorization.token,
                authorization.googleUserId,
                from,
                to,
                controller.signal,
                undefined,
                true,
              );
              charts[day] = {
                syncedAt: Date.now(),
                samples: samples.filter(
                  (p) => p.time >= start && p.time < next.getTime(),
                ),
                ...(previous[day]?.sleepWindow
                  ? { sleepWindow: previous[day].sleepWindow }
                  : {}),
              };
              await Promise.all(
                workouts.map(async (workout) => {
                  const workoutKey = workoutChartKey(
                    workout.startTime,
                    workout.endTime,
                  );
                  const cat = watchCategory(workout);
                  let route = previous[workoutKey]?.route;
                  if (cat === "run" || cat === "walk" || cat === "cycle") {
                    const fetched = await readWorkoutRoute(
                      authorization.token,
                      workout.id,
                      Date.parse(workout.startTime),
                      Date.parse(workout.endTime),
                      controller.signal,
                    );
                    if (fetched.length >= 2) route = fetched;
                  }
                  charts[workoutKey] = {
                    syncedAt: Date.now(),
                    samples: samples.filter(
                      (p) =>
                        p.time >= Date.parse(workout.startTime) &&
                        p.time < Date.parse(workout.endTime),
                    ),
                    ...(route?.length ? { route } : {}),
                  };
                }),
              );
            } catch (err) {
              chartFailures++;
              if (!chartReason) {
                const code = (err as { code?: string })?.code;
                chartReason =
                  typeof code === "string" &&
                  /^[a-zA-Z0-9/_-]{1,32}$/.test(code)
                    ? code
                    : err instanceof Error &&
                        /^[a-zA-Z0-9_-]{1,24}$/.test(err.name)
                      ? err.name
                      : "fetch";
              }
              if (previous[day]) charts[day] = previous[day];
              for (const workout of workouts) {
                const workoutKey = workoutChartKey(
                  workout.startTime,
                  workout.endTime,
                );
                if (previous[workoutKey])
                  charts[workoutKey] = previous[workoutKey];
              }
            }
          }),
        );
      }
      if (!valid()) return;
      try {
        await saveChartCache(authorization.accountId, charts);
      } catch {
        // Retry with a smaller 7-day cache if storage quota is full.
        try {
          const trimmed: ChartCache = Object.fromEntries(
            Object.entries(charts).filter(
              ([, entry]) => entry.syncedAt >= Date.now() - 7 * 86400000,
            ),
          );
          await saveChartCache(authorization.accountId, trimmed);
        } catch {
          chartFailures++;
          if (!chartReason) chartReason = "storage";
        }
      }
      if (!valid()) return;

      setHealthSyncStatus(authorization.accountId, {
        phase: chartFailures || unavailable.length ? "incomplete" : "updated",
        completedAt:
          chartFailures || unavailable.length
            ? healthSyncStatus(authorization.accountId).completedAt
            : Date.now(),
        message: chartFailures
          ? `Some charts could not update${chartReason ? ` (${chartReason})` : ""}. Retry sync.`
          : unavailable.length
            ? `Missing access: ${unavailable.join(", ")}.`
            : undefined,
      });
      const count = Object.values(history.days).filter((d) =>
        Object.values(d).some((value) =>
          Array.isArray(value) ? value.length > 0 : value != null,
        ),
      ).length;
      if (mounted.current)
        setMessage(
          count
            ? `Synced ${count} days.${chartFailures ? " Some charts could not update; sync again later." : " Workout charts saved."}${unavailable.length ? ` Permission not granted: ${unavailable.join(", ")}. Previously imported values for those categories were kept.` : ""}`
            : `No accessible records returned for these seven days.${unavailable.length ? ` Permission not granted: ${unavailable.join(", ")}.` : ""}`,
        );
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === "expired") forgetHealthAccess();
      if (
        silent &&
        uid &&
        (code === "cancelled" || code === "expired" || code === "permission")
      ) {
        pausedAutoSyncUsers.add(uid);
      }
      if (uid && current.current.uid === uid && request.current === controller)
        setHealthSyncStatus(uid, {
          phase:
            (e as { code?: string })?.code === "expired"
              ? "reconnect"
              : "error",
          message: controller.signal.aborted
            ? "Sync timed out. Retry when connected."
            : googleHealthMessage(e),
          completedAt: healthSyncStatus(uid).completedAt,
        });
    } finally {
      clearTimeout(timeout);
      if (uid) releaseHealthSync(uid);
      if (request.current === controller) {
        request.current = null;
        if (mounted.current) setBusy(false);
      }
    }
  }

  const synchronize = useRef(sync);
  useLayoutEffect(() => {
    synchronize.current = sync;
  });
  useEffect(() => {
    if (!automatic || blocked) return;
    if (Platform.OS === "android") {
      const run = () => {
        if (AppState.currentState === "active") void synchronize.current(true);
      };
      const listener = AppState.addEventListener("change", run);
      run();
      return () => listener.remove();
    }
    if (Platform.OS !== "web") return;
    const run = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void synchronize.current(true);
    };
    const timer = setInterval(run, 60000);
    window.addEventListener("online", run);
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", run);
    const unsubscribe = subscribeHealthAccess(run);
    void Promise.resolve().then(run);
    return () => {
      clearInterval(timer);
      unsubscribe();
      window.removeEventListener("online", run);
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [automatic, blocked, user?.uid, storageKey]);
  if (automatic) return null;
  return (
    <Panel>
      <T kind="heading">Google Health directly</T>
      <T style={{ color: C.muted }}>
        Sleep, calories, workouts, heart rate and outdoor routes.
      </T>
      <T kind="small" style={{ color: C.muted }}>
        Read-only · 7 days ending {date}. Manual entries take priority.
      </T>
      {!directGoogleHealthSupported ? (
        <T kind="small">
          Google Health sign-in is disabled in this design preview.
        </T>
      ) : (
        <>
          {!user && <T kind="small">Sign in with Google in Profile first.</T>}
          <Button
            primary
            label={
              busy || sharedBusy
                ? "Connecting to Google Health…"
                : "Connect / sync Google Health"
            }
            disabled={blocked || busy || sharedBusy}
            onPress={() => void sync()}
          />
        </>
      )}
      {state.googleHealth && (
        <>
          <T kind="small" style={{ color: C.muted }}>
            Last successful sync:{" "}
            {new Date(state.googleHealth.syncedAt).toLocaleString()}
          </T>
          <Button
            label="Remove Google Health imports"
            disabled={blocked || busy || sharedBusy}
            onPress={() => setConfirm(true)}
          />
          {confirm && (
            <>
              <T kind="small">
                Remove direct Google Health summaries from this account? Health
                Connect records will remain.
              </T>
              <Button label="Keep imports" onPress={() => setConfirm(false)} />
              <Button
                label="Remove direct imports"
                disabled={blocked || busy || sharedBusy}
                onPress={() => {
                  forgetHealthAccess();
                  if (user) setHealthSyncStatus(user.uid, { phase: "idle" });
                  if (user)
                    void clearChartCache(user.uid).catch(() =>
                      setError(
                        "Could not clear saved charts. Please try again.",
                      ),
                    );
                  dispatch({ type: "clearGoogleHealthData" });
                  setConfirm(false);
                  setMessage("");
                }}
              />
            </>
          )}
        </>
      )}
      <Button
        label="Manage Google account access"
        compact
        onPress={() => {
          void Linking.openURL(
            "https://myaccount.google.com/connections",
          ).catch(() =>
            setError("Open myaccount.google.com/connections to manage access."),
          );
        }}
      />
      <ErrorText message={sharedStatus.message ?? error} />
      {!!message && sharedStatus.phase === "updated" && (
        <T kind="small">{message}</T>
      )}
    </Panel>
  );
}
