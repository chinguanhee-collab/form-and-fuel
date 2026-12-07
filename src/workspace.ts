import { Action, AppState, decodeState, emptyState, reducer } from "./model";
import { createSaveQueue, SaveStatus } from "./persistence";
import {
  CloudCopy,
  CloudMeta,
  CloudResult,
  CloudStatus,
  createCloudSync,
} from "./cloud-sync";

export type WorkspaceSnapshot = {
  state: AppState;
  ready: boolean;
  localReady?: boolean;
  error: string;
  saveStatus: SaveStatus;
  cloudStatus: CloudStatus | "local";
  cloudMessage: string;
  hasConflict: boolean;
};
type Options = {
  readLocal: () => Promise<string | null>;
  writeLocal: (raw: string) => Promise<void>;
  readGuest?: () => Promise<string | null>;
  remote?: {
    read: () => Promise<CloudCopy>;
    write: (revision: number, state: AppState) => Promise<number>;
  };
  backupBeforeCloud: (raw: string) => Promise<void>;
};

/** One lifecycle per account. The UI never shares another user's cache, and
 * the dirty checkpoint is durable before a remote transaction begins. */
export function createWorkspace(options: Options) {
  let snapshot: WorkspaceSnapshot = {
    state: emptyState(),
    ready: false,
    localReady: false,
    error: "",
    saveStatus: "saved",
    cloudStatus: options.remote ? "loading" : "local",
    cloudMessage: "",
    hasConflict: false,
  };
  const listeners = new Set<() => void>();
  let cloudMeta: CloudMeta | undefined;
  let loaded = false;
  let disposed = false;
  let version = 0;
  let generation = 0;
  let starting: Promise<void> | null = null;
  let cloudTimer: ReturnType<typeof setTimeout> | null = null;
  function update(patch: Partial<WorkspaceSnapshot>) {
    if (disposed) return;
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((listener) => listener());
  }
  function serialized() {
    return JSON.stringify(
      options.remote
        ? { cacheSchema: 1, state: snapshot.state, cloud: cloudMeta }
        : snapshot.state,
    );
  }
  const queue = createSaveQueue(options.writeLocal, (status) =>
    update({
      saveStatus: status,
      error:
        status === "error"
          ? "Could not save on this device. Keep the app open and retry."
          : "",
    }),
  );
  function persist() {
    if (loaded && !disposed) queue.save(serialized());
  }
  const sync = options.remote
    ? createCloudSync({
        read: options.remote.read,
        write: async (revision, state) => {
          // A cloud write may never outrun the account's local dirty checkpoint.
          if (!(await queue.flush())) throw Error("LOCAL_SAVE_FAILED");
          if (disposed) throw Error("WORKSPACE_CLOSED");
          return options.remote!.write(revision, state);
        },
        status: (status, message) =>
          update({
            cloudStatus: status,
            cloudMessage: message ?? "",
            hasConflict:
              status === "conflict" ||
              (status === "loading" && !!cloudMeta?.requiresResolution),
          }),
        meta: (value) => {
          cloudMeta = value;
          // Accepting a remote copy emits clean metadata before its state is
          // returned. Keep both fields atomic; apply persists the clean pair.
          if (value.dirty) persist();
        },
      })
    : null;
  function apply(result: CloudResult, atVersion: number) {
    if (disposed) return;
    // Promise continuations can settle after a newer edit. Coordinator callbacks
    // are current; never replace their dirty flag with an older returned copy.
    const current = sync?.getSnapshot() ?? result;
    cloudMeta = current.meta;
    if (atVersion === version) update({ state: current.state });
    update({ cloudStatus: current.status, hasConflict: !!current.conflict });
    persist();
  }
  async function start() {
    if (starting) return starting;
    if (loaded) return;
    starting = (async () => {
      const loadingGeneration = ++generation;
      const atVersion = version;
      try {
        const raw = await options.readLocal();
        if (disposed || loadingGeneration !== generation) return;
        let state = emptyState();
        if (raw) {
          const parsed = JSON.parse(raw);
          if (options.remote && parsed.cacheSchema === 1) {
            state = decodeState(JSON.stringify(parsed.state));
            cloudMeta = parsed.cloud;
          } else state = decodeState(raw);
        }
        update({ state, localReady: true, error: "" });
        loaded = true;
        if (sync) {
          // Sample workspaces are never imported into a Google account.
          if (state.sample)
            throw Error(
              "This account cache contains sample data. Restore a personal backup or sign out to use sample mode.",
            );
          const result = await sync.initialize(
            raw ? state : undefined,
            cloudMeta,
          );
          if (disposed || loadingGeneration !== generation) return;
          apply(result, atVersion);
        }
        update({ ready: true, error: "" });
        persist();
      } catch (e) {
        if (disposed || loadingGeneration !== generation) return;
        loaded = false;
        update({
          error:
            (e as Error).message ||
            "Saved records could not be opened. The original copy is preserved.",
        });
      }
    })().finally(() => {
      starting = null;
    });
    return starting;
  }
  function dispatch(action: Action) {
    if (disposed) return;
    if (!loaded && action.type !== "replace") return;
    if (!loaded && action.type === "replace") {
      void recover(action.state);
      return;
    }
    const state = reducer(snapshot.state, action);
    if (options.remote && state.sample) {
      update({
        error:
          "Sample data stays in the signed-out preview. Sign out to try sample mode.",
      });
      return;
    }
    if (state === snapshot.state) return;
    version++;
    update({ state });
    if (sync) {
      sync.stage(state);
      persist();
      if (cloudTimer) clearTimeout(cloudTimer);
      const atVersion = version;
      // Coalesce typing; storage still saves immediately. The sync coordinator
      // also serializes snapshots when the network is slower than the input.
      cloudTimer = setTimeout(() => {
        cloudTimer = null;
        void sync
          .save(snapshot.state)
          .then((result) => apply(result, atVersion))
          .catch(() =>
            update({
              cloudStatus: "offline",
              cloudMessage: "Cloud save is waiting. Your device copy is safe.",
            }),
          );
      }, 800);
    } else persist();
  }
  async function recover(replacement: AppState) {
    const recoveryGeneration = ++generation;
    const atVersion = ++version;
    try {
      if (options.remote && replacement.sample)
        throw Error("Sample data cannot be restored into a Google account.");
      // Preserve even a damaged original byte-for-byte before any replacement.
      const original = await options.readLocal();
      if (original !== null) await options.backupBeforeCloud(original);
      if (disposed || recoveryGeneration !== generation) return;
      update({ state: decodeState(JSON.stringify(replacement)), error: "" });
      loaded = true;
      if (sync) {
        const result = await sync.initialize(replacement);
        if (disposed || recoveryGeneration !== generation) return;
        apply(result, atVersion);
      }
      update({ ready: true });
      persist();
    } catch (e) {
      if (disposed || recoveryGeneration !== generation) return;
      loaded = false;
      update({ error: (e as Error).message });
    }
  }
  async function flush() {
    if (!loaded) return false;
    if (cloudTimer && sync) {
      clearTimeout(cloudTimer);
      cloudTimer = null;
      const atVersion = version;
      void sync
        .save(snapshot.state)
        .then((result) => apply(result, atVersion))
        .catch(() => {});
    }
    return queue.flush();
  }
  async function flushCloud(timeoutMs = 5000) {
    if (!loaded) return false;
    const localOk = await queue.flush();
    if (!localOk) return false;
    if (!sync) return true;
    if (cloudTimer) {
      clearTimeout(cloudTimer);
      cloudTimer = null;
    }
    const atVersion = version;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        sync.save(snapshot.state),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), timeoutMs);
        }),
      ]);
      if (result) apply(result, atVersion);
    } catch {
      /* Local copy is already persisted; cloud will retry on reconnect. */
    } finally {
      if (timer) clearTimeout(timer);
    }
    return true;
  }
  async function retryCloud(onlyIfNeeded = false) {
    if (!sync || !loaded) return;
    if (
      onlyIfNeeded &&
      snapshot.cloudStatus === "saved" &&
      !cloudMeta?.dirty &&
      !snapshot.hasConflict
    ) {
      return;
    }
    if (cloudTimer) {
      clearTimeout(cloudTimer);
      cloudTimer = null;
    }
    const atVersion = version;
    // Register current edits before reconciliation, including edits made offline.
    if (cloudMeta?.dirty) await sync.save(snapshot.state);
    const result = await sync.retry();
    apply(result, atVersion);
  }
  async function resolveCloud(choice: "local" | "remote") {
    if (!sync || !loaded) return;
    if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
    const atVersion = version;
    // Retain a restorable device copy before either conflict decision.
    const conflict = sync.getSnapshot().conflict;
    await options.backupBeforeCloud(
      JSON.stringify({
        state: snapshot.state,
        remoteSafetyCopy: conflict?.remote ?? null,
        exportedAt: new Date().toISOString(),
      }),
    );
    if (disposed) return;
    if (version !== atVersion) throw Error("Device records changed while making the safety copy. Review the copies again.");
    const result = await sync.resolveConflict(choice);
    apply(result, atVersion);
  }
  async function importGuest() {
    if (!options.readGuest || !sync) return;
    const raw = await options.readGuest();
    if (!raw) throw Error("No signed-out records were found on this device.");
    const guest = decodeState(raw);
    if (guest.sample)
      throw Error("Sample data cannot be imported into your Google account.");
    if (JSON.stringify(snapshot.state) !== JSON.stringify(emptyState()))
      throw Error(
        "This account already has records. Restore a reviewed backup to replace them.",
      );
    dispatch({ type: "replace", state: guest });
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start,
    dispatch,
    flush,
    flushCloud,
    retryCloud,
    resolveCloud,
    importGuest,
    retry() {
      if (!loaded) void start();
      else void flush();
    },
    dispose() {
      disposed = true;
      if (cloudTimer) clearTimeout(cloudTimer);
      sync?.dispose();
      listeners.clear();
    },
  };
}
