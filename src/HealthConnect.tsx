import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState as NativeAppState, View, Pressable } from "react-native";
import { ChevronRight } from "./icons";
import { healthAdapter, healthSupported } from "./health-api";
import { healthDates, healthSourceName } from "./health-core";
import {
  healthMetrics,
  type HealthPermission,
  type HealthSettings,
  type HealthStatus,
} from "./health-types";
import { localDate, sleepLabel } from "./model";
import { useStore, useStoreActions, useStoreSelector } from "./store";
import { Button, C, ErrorText, Panel, Row, styles, T } from "./ui";
import {
  WatchActivityIcon,
  WatchRestingHeartIcon,
} from "./WatchActivityIcon";
import { WatchDetail } from "./WatchDetail";
import { useAppNavigation } from "./AppShell";
import type { WatchWorkout } from "./health-workouts";
import { formatDistance, watchCategory } from "./watch-insights";
import { GoogleHealthPanel } from "./GoogleHealthPanel";

const disabledSettings: HealthSettings = { enabled: false, source: null };
type Connection = {
  settings: HealthSettings;
  loaded: boolean;
  busy: boolean;
  error: string;
  message: string;
  status: HealthStatus | null;
  granted: HealthPermission[];
  sources: string[];
  connect: () => Promise<void>;
  chooseSource: (source: string) => Promise<void>;
  stop: () => Promise<boolean>;
  sync: (dates?: string[], force?: boolean) => Promise<void>;
  manage: () => void;
};
const Context = createContext<Connection | null>(null);

export function HealthConnectProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { state, ready, storageKey, cloudStatus, hasConflict, dispatch } =
    useStore();
  const [settings, setSettings] = useState(disabledSettings);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [granted, setGranted] = useState<HealthPermission[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const mounted = useRef(true);
  const generation = useRef(0);
  const running = useRef(false);
  const lastAttempt = useRef(0);
  const preferenceWrites = useRef(Promise.resolve());
  const prefsKey = `${storageKey}:health-connect`;
  const usable =
    healthSupported &&
    ready &&
    !state.sample &&
    !hasConflict &&
    cloudStatus !== "loading";
  const current = useRef({ usable, settings });
  useLayoutEffect(() => {
    current.current = { usable, settings };
  }, [usable, settings]);

  function invalidateRequests() {
    generation.current++;
  }

  useEffect(() => {
    let cancelled = false;
    mounted.current = true;
    void AsyncStorage.getItem(prefsKey)
      .then((raw) => {
        if (cancelled) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (
            typeof parsed.enabled !== "boolean" ||
            (parsed.source !== null &&
              (typeof parsed.source !== "string" || !parsed.source.trim())) ||
            (parsed.enabled && !parsed.source)
          ) {
            throw Error(
              "Reconnect Health Connect to set your sync preference.",
            );
          }
          setSettings({ enabled: parsed.enabled, source: parsed.source });
        }
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setError(
          "Couldn't load the sync preference. Reconnect Health Connect to continue.",
        );
        setLoaded(true);
      });
    return () => {
      cancelled = true;
      mounted.current = false;
      invalidateRequests();
    };
  }, [prefsKey]);

  async function persist(next: HealthSettings) {
    const token = ++generation.current;
    // Stop in-flight imports immediately, even if the preference write fails.
    if (!next.enabled) {
      current.current = { ...current.current, settings: next };
      setSettings(next);
    }
    const write = preferenceWrites.current.then(() =>
      AsyncStorage.setItem(prefsKey, JSON.stringify(next)),
    );
    preferenceWrites.current = write.catch(() => {});
    await write;
    if (!mounted.current || token !== generation.current) return false;
    current.current = { ...current.current, settings: next };
    setSettings(next);
    return true;
  }

  async function sync(dates = healthDates(), force = false) {
    const { settings, usable } = current.current;
    if (!usable || !settings.enabled || !settings.source || running.current)
      return;
    if (!force && Date.now() - lastAttempt.current < 300000) return;
    running.current = true;
    lastAttempt.current = Date.now();
    const token = generation.current;
    setBusy(true);
    setError("");
    try {
      const access = await healthAdapter.permissions();
      if (!mounted.current || token !== generation.current) return;
      setGranted(access);
      if (!access.length)
        throw Error(
          "Health Connect access is off. Use Connect Health Connect to choose permissions again.",
        );
      const history = await healthAdapter.read(dates, settings.source, access);
      if (
        !mounted.current ||
        token !== generation.current ||
        !current.current.usable
      )
        return;
      dispatch({ type: "healthSync", history });
      const hasRecords = Object.values(history.days).some(
        (day) =>
          healthMetrics.some((metric) => day[metric] != null) ||
          !!day.workouts?.length,
      );
      setMessage(
        hasRecords
          ? "Health summaries updated."
          : "No records found for these dates. Sync your watch in its companion app, then try again.",
      );
    } catch (issue) {
      if (mounted.current && token === generation.current)
        setError((issue as Error).message);
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const syncRef = useRef(sync);
  useLayoutEffect(() => {
    syncRef.current = sync;
  });
  useEffect(() => {
    if (!loaded || !usable || !settings.enabled || !settings.source) return;
    if (NativeAppState.currentState === "active") void syncRef.current();
    const subscription = NativeAppState.addEventListener("change", (state) => {
      if (state === "active") void syncRef.current();
    });
    const timer = setInterval(() => {
      if (NativeAppState.currentState === "active") void syncRef.current();
    }, 300000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [loaded, usable, settings.enabled, settings.source]);

  async function connect() {
    if (!current.current.usable || !loaded || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const token = generation.current;
    try {
      const availability = await healthAdapter.status();
      if (!mounted.current || token !== generation.current) return;
      setStatus(availability);
      if (availability !== "available")
        throw Error(
          "Install or update Health Connect in your Android settings, then try again.",
        );
      const access = await healthAdapter.permissions(true);
      if (!mounted.current || token !== generation.current) return;
      setGranted(access);
      if (!access.length)
        throw Error("Choose at least one read permission to connect.");
      const found = await healthAdapter.sources(access);
      if (!mounted.current || token !== generation.current) return;
      setSources(found);
      setMessage(
        found.length
          ? "Choose the app that receives your watch data."
          : "No recent source data found. Sync your watch to Google Health or its companion app, then try Connect Health Connect again.",
      );
    } catch (issue) {
      if (mounted.current && token === generation.current)
        setError((issue as Error).message);
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function chooseSource(source: string) {
    if (!current.current.usable || running.current || !sources.includes(source))
      return;
    setError("");
    setBusy(true);
    running.current = true;
    let saved = false;
    try {
      saved = await persist({ enabled: true, source });
      lastAttempt.current = 0;
    } catch {
      if (mounted.current) setError("Couldn't save the connection. Try again.");
    } finally {
      running.current = false;
      if (mounted.current) {
        setBusy(false);
        if (saved) void syncRef.current(undefined, true);
      }
    }
  }

  async function stop() {
    if (!loaded) return false;
    setError("");
    try {
      const saved = await persist({
        ...current.current.settings,
        enabled: false,
      });
      if (mounted.current)
        setMessage(
          "Automatic sync is off on this device. You can also remove access in Health Connect permissions.",
        );
      return saved;
    } catch {
      if (mounted.current)
        setError(
          "Couldn't save the sync preference. Open Health Connect permissions to remove this app's access.",
        );
      return false;
    }
  }

  return (
    <Context.Provider
      value={{
        settings,
        loaded,
        busy,
        error,
        message,
        status,
        granted,
        sources,
        connect,
        chooseSource,
        stop,
        sync,
        manage: () => {
          try {
            healthAdapter.settings();
          } catch {
            setError("Open Health Connect from your phone's Android settings.");
          }
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useHealthConnect() {
  const connection = useContext(Context);
  if (!connection) throw Error("Health Connect provider is missing.");
  return connection;
}

const metricNames: Record<HealthPermission, string> = {
  restingHeartRate: "Resting heart rate",
  workouts: "Workouts",
  heartRate: "Heart rate",
  distance: "Distance",
  steps: "Steps",
  elevation: "Elevation gain",
  sleep: "Sleep",
  totalCalories: "Total daily calories",
  activeCalories: "Active calories",
};

export function HealthConnectPanel({ date }: { date: string }) {
  const connection = useHealthConnect();
  const { state, ready, hasConflict, cloudStatus, dispatch } = useStore();
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const { settings, loaded, busy, granted, sources } = connection;
  const blocked =
    !ready || hasConflict || cloudStatus === "loading" || state.sample;
  return (
    <>
      <GoogleHealthPanel date={date} />
      <T kind="heading">Health Connect</T>
      <T style={{ color: C.muted }}>
        Sleep, calories, heart rate and workouts.
      </T>
      {!healthSupported ? (
        <Panel>
          <T>Available in the Android app.</T>
        </Panel>
      ) : (
        <>
          <Panel>
            <T kind="heading">
              {settings.enabled
                ? "Automatic sync is on"
                : "Connect your watch app"}
            </T>
            <T kind="small" style={{ color: C.muted }}>
              {settings.source
                ? healthSourceName(settings.source)
                : "Select a source after allowing access."}
            </T>
            <T kind="small" style={{ color: C.muted }}>
              Syncs seven days while the app is open.
            </T>
            <T kind="small" style={{ color: C.muted }}>
              Saves to your account. Manual entries take priority.
            </T>
            {state.healthConnect && (
              <T kind="small" style={{ color: C.muted }}>
                Last sync ·{" "}
                {new Date(state.healthConnect.syncedAt).toLocaleString()}
              </T>
            )}
            {settings.enabled && (
              <View style={styles.wrap}>
                <Button
                  primary
                  label={busy ? "Syncing…" : "Sync now"}
                  disabled={blocked || busy}
                  onPress={() => void connection.sync(undefined, true)}
                />
                <Button
                  label="Stop sync"
                  onPress={() => void connection.stop()}
                  disabled={!loaded}
                />
              </View>
            )}
            <Button
              label={busy ? "Connecting…" : "Connect Health Connect"}
              disabled={blocked || busy || !loaded}
              primary={!settings.enabled}
              onPress={() => void connection.connect()}
            />
            <Button
              compact
              label="Manage Health Connect permissions"
              onPress={connection.manage}
            />
          </Panel>
          {state.sample && (
            <T>
              Clear the sample workspace in Profile before connecting your
              watch.
            </T>
          )}
          {hasConflict && (
            <T>
              Resolve the account save conflict before importing health records.
            </T>
          )}
          {granted.length > 0 && (
            <T kind="small" style={{ color: C.muted }}>
              Allowed ·{" "}
              {granted.map((metric) => metricNames[metric]).join(" · ")}
            </T>
          )}
          {sources.length > 0 && (
            <View style={{ gap: 12 }}>
              <T kind="heading">Choose your source</T>
              {sources.map((source) => (
                <Button
                  key={source}
                  label={`Use ${healthSourceName(source)}`}
                  selected={settings.source === source}
                  disabled={busy || blocked}
                  onPress={() => void connection.chooseSource(source)}
                />
              ))}
            </View>
          )}
          {settings.enabled && date !== localDate() && (
            <Button
              label={`Sync ${date}`}
              disabled={busy || blocked}
              onPress={() => void connection.sync([date], true)}
            />
          )}
          <ErrorText message={connection.error} />
          {!!connection.message && (
            <T kind="small" style={{ color: C.muted }}>
              {connection.message}
            </T>
          )}
        </>
      )}
      {state.healthConnect && (
        <View style={{ gap: 12 }}>
          <Button
            label="Remove imported health records"
            disabled={blocked || busy}
            onPress={() => setConfirmRemoval(true)}
          />
          {confirmRemoval && (
            <Panel>
              <T>
                Remove imported sleep and calorie summaries from this workspace?
              </T>
              <View style={styles.wrap}>
                <Button
                  label="Keep records"
                  onPress={() => setConfirmRemoval(false)}
                />
                <Button
                  label="Remove imported records"
                  onPress={() => {
                    void connection.stop().then((stopped) => {
                      if (!stopped) return;
                      dispatch({ type: "clearHealthData" });
                      setConfirmRemoval(false);
                    });
                  }}
                />
              </View>
            </Panel>
          )}
        </View>
      )}
    </>
  );
}

export function HealthSourceNote({ date }: { date: string }) {
  const { state } = useStore();
  const day = {
    ...state.healthConnect?.days[date],
    ...state.googleHealth?.days[date],
  };
  const entries = healthMetrics
    .map((metric) => day?.[metric])
    .filter((value) => value != null);
  if (!entries.length) return null;
  const sources = [
    ...new Set(entries.map((value) => healthSourceName(value.source))),
  ];
  return (
    <View style={{ gap: 4 }}>
      <T kind="small" style={{ color: C.muted }}>
        {sources.join(" · ")}
      </T>
      {day?.sleep?.estimated && (
        <T kind="small" style={{ color: C.muted }}>
          Sleep estimated from the source’s session duration.
        </T>
      )}
      {(state.recovery[date]?.sleepMinutes != null ||
        state.recovery[date]?.totalCalories != null) && (
        <T kind="small" style={{ color: C.muted }}>
          Using manual entries.
        </T>
      )}
    </View>
  );
}

export function ImportedRecovery({ date }: { date: string }) {
  const { state } = useStore();
  const day = {
    ...state.healthConnect?.days[date],
    ...state.googleHealth?.days[date],
  };
  if (!day || !healthMetrics.some((metric) => day[metric] != null)) return null;
  return (
    <Panel>
      <T kind="heading">Synced for this day</T>
      {healthMetrics.map(
        (metric) =>
          day[metric] && (
            <Row key={metric} style={{ flexWrap: "wrap" }}>
              <T kind="small" style={{ color: C.muted }}>
                {metricNames[metric]}
              </T>
              <T>
                {metric === "sleep"
                  ? sleepLabel(day[metric]!.value)
                  : `${day[metric]!.value} ${metric === "restingHeartRate" ? "bpm" : "kcal"}`}
              </T>
            </Row>
          ),
      )}
      <T kind="small" style={{ color: C.muted }}>
        Manual entries override synced values.
      </T>
    </Panel>
  );
}

export function WatchSummary({ date }: { date: string }) {
  const { storageKey } = useStoreActions();
  return <WatchSummaryContent key={storageKey + date} date={date} />;
}
function WatchSummaryContent({ date }: { date: string }) {
  const [detail, setDetail] = useState<WatchWorkout | "heart" | null>(null);
  const { open } = useAppNavigation();
  const healthConnect = useStoreSelector((s) => s.state.healthConnect);
  const googleHealth = useStoreSelector((s) => s.state.googleHealth);
  const day = {
    ...healthConnect?.days[date],
    ...googleHealth?.days[date],
  };
  const direct = googleHealth?.days[date]?.restingHeartRate;
  const resting = direct ?? healthConnect?.days[date]?.restingHeartRate;
  function showDetail(next: WatchWorkout | "heart") {
    setDetail(next);
  }
  const syncedAt = Math.max(
    googleHealth?.syncedAt ?? 0,
    healthConnect?.syncedAt ?? 0,
  );
  if (!healthConnect && !googleHealth) return null;
  return (
    <Panel style={{ padding: 16, borderRadius: 22, gap: 0 }}>
      <Row
        style={{
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderBottomColor: "#222222",
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <T kind="heading">From your watch</T>
          {syncedAt > 0 && (
            <T kind="small" style={{ color: C.muted }}>
              Synced{" "}
              {new Date(syncedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </T>
          )}
        </View>
        <Button
          compact
          variant="subtle"
          label="Sync"
          accessibilityLabel="Open watch sync settings"
          onPress={() => open({ kind: "services", date })}
        />
      </Row>
      {detail && (
        <WatchDetail
          key={date + (detail === "heart" ? "heart" : detail.id)}
          date={date}
          workout={detail === "heart" ? undefined : detail}
          resting={resting?.value}
          onOpenSession={(id, sessionDate) =>
            open({ kind: "session", date: sessionDate, id })
          }
          onOpenServices={() => {
            setDetail(null);
            open({ kind: "services", date });
          }}
          onClose={() => setDetail(null)}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View heart-rate details"
        onPress={() => showDetail("heart")}
        style={({ pressed }) => ({
          paddingVertical: 12,
          borderBottomWidth: day?.workouts?.length ? 1 : 0,
          borderBottomColor: "#222222",
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Row style={{ gap: 12 }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              backgroundColor: C.raised,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <WatchRestingHeartIcon />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T>Resting heart rate</T>
            <T kind="small" style={{ color: C.muted }}>
              {resting
                ? direct
                  ? "Google Health"
                  : "Health Connect"
                : "Tap for daily chart"}
            </T>
          </View>
          <T style={styles.numeric}>
            {resting ? `${resting.value} bpm` : "—"}
          </T>
          <ChevronRight size={16} color={C.muted} />
        </Row>
      </Pressable>
      {day?.workouts?.length ? (
        day.workouts.map((workout, idx) => {
          const avgHr = workout.averageHeartRate ?? workout.heartRate?.average;
          const peakHr = workout.heartRate?.peak;
          const cat = watchCategory(workout);
          const meta = [
            new Date(workout.startTime).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            workout.distanceMeters
              ? formatDistance(workout.distanceMeters, cat === "swim")
              : null,
            avgHr != null && peakHr != null
              ? `${avgHr} avg / ${peakHr} peak bpm`
              : avgHr != null
                ? `${avgHr} bpm`
                : null,
            workout.caloriesKcal != null
              ? `${Math.round(workout.caloriesKcal)} kcal`
              : null,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${workout.title} details at ${new Date(workout.startTime).toLocaleTimeString()}`}
              onPress={() => showDetail(workout)}
              key={workout.id}
              style={({ pressed }) => ({
                borderBottomWidth: idx === day.workouts!.length - 1 ? 0 : 1,
                borderBottomColor: "#222222",
                paddingVertical: 12,
                justifyContent: "center",
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Row style={{ gap: 12 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: C.raised,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <WatchActivityIcon workout={workout} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T>{workout.title}</T>
                  <T kind="small" style={{ color: C.muted }}>
                    {meta}
                  </T>
                </View>
                <T style={styles.numeric}>{workout.durationMinutes} min</T>
                <ChevronRight size={16} color={C.muted} />
              </Row>
            </Pressable>
          );
        })
      ) : (
        <T kind="small" style={{ color: C.muted, paddingTop: 4 }}>
          No synced workouts
        </T>
      )}
    </Panel>
  );
}
