import { AppState, decodeState, emptyState } from "./model";
import { tryAutoMergeStates } from "./cloud-merge";

export type CloudStatus =
  "loading" | "saved" | "saving" | "offline" | "conflict";
export type CloudMeta = {
  revision: number;
  dirty: boolean;
  /** Persist this flag so an unresolved conflict remains blocked after restart. */
  requiresResolution?: boolean;
};
export type CloudCopy = { revision: number; state: AppState | null };
export type CloudConflict = {
  local: AppState;
  remote: AppState | null;
  remoteRevision: number;
};
export type CloudResult = {
  state: AppState;
  meta: CloudMeta;
  status: CloudStatus;
  conflict?: CloudConflict;
};
export type CloudSyncOptions = {
  read: () => Promise<CloudCopy>;
  /** Must compare the revision and write the next revision in ONE transaction. */
  write: (expectedRevision: number, state: AppState) => Promise<number>;
  status: (status: CloudStatus, message?: string) => void;
  meta?: (meta: CloudMeta) => void;
};
export class CloudRevisionConflictError extends Error {
  readonly code = "cloud/revision-conflict";
  constructor() {
    super("Cloud progress changed on another device. Review both copies.");
    this.name = "CloudRevisionConflictError";
  }
}

const clone = (state: AppState): AppState => decodeState(JSON.stringify(state));
const validRevision = (value: number): boolean =>
  Number.isSafeInteger(value) && value >= 0;
// Firestore can return object fields in a different order; arrays retain their order.
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, stable(item)]),
    );
  }
  return value;
}
const equal = (a: AppState | null, b: AppState | null): boolean =>
  JSON.stringify(stable(a)) === JSON.stringify(stable(b));
const empty = (state: AppState): boolean => equal(state, emptyState());

/**
 * One coordinator per signed-in user and per account-scoped local cache.
 * Never pass a guest cache as an already-linked revision. Unscoped device data
 * requires an explicit conflict decision before upload. No website data migration.
 */
export function createCloudSync(options: CloudSyncOptions) {
  let current = emptyState();
  let metadata: CloudMeta = { revision: 0, dirty: false };
  let phase: CloudStatus = "loading";
  let conflict: CloudConflict | undefined;
  let initialized = false;
  let attempted = false;
  let disposed = false;
  let mutations = 0;
  let requestedMutation = 0;
  let initialization: Promise<CloudResult> | null = null;
  let flushing: Promise<CloudResult> | null = null;
  let resolving: Promise<CloudResult> | null = null;
  let lastAttemptedSent: { revision: number; state: AppState } | null = null;

  function result(): CloudResult {
    return {
      state: clone(current),
      meta: { ...metadata },
      status: phase,
      ...(conflict
        ? {
            conflict: {
              local: clone(current),
              remote: conflict.remote ? clone(conflict.remote) : null,
              remoteRevision: conflict.remoteRevision,
            },
          }
        : {}),
    };
  }
  function report(status: CloudStatus, message?: string) {
    if (disposed) return;
    phase = status;
    options.status(status, message);
  }
  function meta(next: CloudMeta) {
    metadata = { ...next };
    if (!disposed) options.meta?.({ ...metadata });
  }
  async function read(): Promise<CloudCopy> {
    const copy = await options.read();
    if (
      !copy ||
      !validRevision(copy.revision) ||
      (copy.state === null ? copy.revision !== 0 : copy.revision < 1)
    ) {
      throw Error(
        "Cloud progress has an invalid revision. Device data is safe.",
      );
    }
    return {
      revision: copy.revision,
      state: copy.state === null ? null : clone(copy.state),
    };
  }
  function setConflict(
    remote: CloudCopy,
    message = "Progress differs between this device and the cloud. Choose which copy to keep.",
  ) {
    conflict = {
      local: clone(current),
      remote: remote.state,
      remoteRevision: remote.revision,
    };
    meta({ ...metadata, dirty: true, requiresResolution: true });
    report("conflict", message);
  }
  function accept(remote: CloudCopy) {
    current = remote.state ?? emptyState();
    conflict = undefined;
    lastAttemptedSent = null;
    initialized = true;
    meta({ revision: remote.revision, dirty: false });
    report("saved");
  }
  function sameAsRemote(remote: CloudCopy): boolean {
    return (
      equal(current, remote.state) || (remote.state === null && empty(current))
    );
  }
  function reconcile(remote: CloudCopy) {
    initialized = true;
    if (sameAsRemote(remote)) {
      accept(remote);
    } else if (metadata.requiresResolution) {
      setConflict(remote);
    } else if (metadata.dirty && remote.revision === metadata.revision) {
      // The local changes still have the remote revision they were based on.
      conflict = undefined;
    } else if (
      metadata.dirty &&
      lastAttemptedSent &&
      remote.revision === lastAttemptedSent.revision + 1 &&
      equal(remote.state, lastAttemptedSent.state)
    ) {
      // A prior write succeeded after timeout; advance cleanly and upload newer local edits.
      lastAttemptedSent = null;
      conflict = undefined;
      meta({ revision: remote.revision, dirty: true });
    } else if (!metadata.dirty && remote.revision > metadata.revision) {
      accept(remote);
    } else if (
      metadata.dirty &&
      metadata.revision > 0 &&
      !metadata.requiresResolution &&
      remote.revision > metadata.revision &&
      remote.state
    ) {
      const merged = tryAutoMergeStates(current, remote.state);
      if (merged) {
        current = merged;
        lastAttemptedSent = null;
        conflict = undefined;
        meta({ revision: remote.revision, dirty: true });
      } else {
        setConflict(remote);
      }
    } else {
      // Includes rollback, inconsistent clean metadata and changed remote data.
      setConflict(remote);
    }
  }
  function canUpload(): boolean {
    return (
      !disposed &&
      initialized &&
      metadata.dirty &&
      !conflict &&
      !metadata.requiresResolution &&
      requestedMutation === mutations
    );
  }
  async function flush(): Promise<CloudResult> {
    if (flushing) return flushing;
    let endedAtMutation = mutations;
    let endedAtRequested = requestedMutation;
    flushing = Promise.resolve()
      .then(async () => {
        while (canUpload()) {
          const sent = clone(current);
          const revision = metadata.revision;
          lastAttemptedSent = { revision, state: sent };
          report("saving");
          try {
            const nextRevision = await options.write(revision, clone(sent));
            if (disposed) break;
            if (nextRevision !== revision + 1 || !validRevision(nextRevision))
              throw Error("Invalid cloud write revision.");
            lastAttemptedSent = null;
            meta({ revision: nextRevision, dirty: !equal(current, sent) });
            if (!metadata.dirty) report("saved");
          } catch (writeError) {
            if (disposed) break;
            const code = (writeError as { code?: string })?.code ?? "";
            const msg = (writeError as Error)?.message ?? "";
            if (msg === "CLOUD_COPY_TOO_LARGE") {
              report(
                "offline",
                "Cloud backup reached its size limit. Your device copy is safe; export a JSON backup in Profile.",
              );
              break;
            }
            if (code === "permission-denied" || code === "unauthenticated") {
              report(
                "offline",
                "Cloud access was denied. Sign out and sign back in to resume syncing.",
              );
              break;
            }
            // A response can be lost after a successful write. Read before retrying.
            try {
              const remote = await read();
              if (disposed) break;
              if (sameAsRemote(remote)) {
                accept(remote);
              } else if (
                (equal(remote.state, sent) && remote.revision === revision + 1) ||
                (lastAttemptedSent &&
                  remote.revision === lastAttemptedSent.revision + 1 &&
                  equal(remote.state, lastAttemptedSent.state))
              ) {
                // Our earlier snapshot arrived; newer local edits are still pending.
                lastAttemptedSent = null;
                meta({ revision: remote.revision, dirty: true });
                continue;
              } else if (remote.revision !== revision) {
                const merged =
                  revision > 0 &&
                  !metadata.requiresResolution &&
                  remote.revision > revision &&
                  remote.state
                    ? tryAutoMergeStates(current, remote.state)
                    : null;
                if (merged) {
                  current = merged;
                  lastAttemptedSent = null;
                  conflict = undefined;
                  meta({ revision: remote.revision, dirty: true });
                  continue;
                }
                setConflict(remote);
              } else {
                report(
                  "offline",
                  "Cloud save failed. Your changes remain on this device; retry when connected.",
                );
              }
            } catch {
              report(
                "offline",
                "Cloud save failed. Your changes remain on this device; retry when connected.",
              );
            }
            break;
          }
        }
        endedAtMutation = mutations;
        endedAtRequested = requestedMutation;
        return result();
      })
      .then(
        () => {
          flushing = null;
          // A save can arrive between the loop finishing and this promise settling.
          if (
            canUpload() &&
            (mutations !== endedAtMutation ||
              requestedMutation !== endedAtRequested)
          )
            return flush();
          return result();
        },
        (error) => {
          flushing = null;
          throw error;
        },
      );
    return flushing;
  }
  function load(): Promise<CloudResult> {
    if (initialization) return initialization;
    report("loading");
    initialization = (async () => {
      try {
        const remote = await read();
        if (!disposed) reconcile(remote);
      } catch {
        report(
          "offline",
          "Could not load cloud progress. Device data is safe; retry when connected.",
        );
      }
      if (canUpload()) return flush();
      return result();
    })().then(
      () => {
        initialization = null;
        // Do not leave a save stranded behind the initial-read promise.
        if (canUpload() && phase !== "offline") return flush();
        return result();
      },
      (error) => {
        initialization = null;
        throw error;
      },
    );
    return initialization;
  }
  async function initialize(
    local?: AppState,
    localMeta?: CloudMeta,
  ): Promise<CloudResult> {
    if (disposed) return result();
    if (attempted) return initialization ?? result();
    if (
      localMeta &&
      (!validRevision(localMeta.revision) ||
        typeof localMeta.dirty !== "boolean" ||
        (localMeta.requiresResolution !== undefined &&
          typeof localMeta.requiresResolution !== "boolean"))
    ) {
      throw Error("Invalid device cloud metadata. No data was replaced.");
    }
    attempted = true;
    current = local ? clone(local) : emptyState();
    meta(
      localMeta
        ? { ...localMeta }
        : {
            revision: 0,
            dirty: !!local && !empty(current),
            requiresResolution: !!local && !empty(current),
          },
    );
    return load();
  }
  /** Register edits immediately while the caller debounces its upload request. */
  function stage(state: AppState): CloudResult {
    if (disposed) return result();
    if (!attempted) throw Error("Initialize cloud progress before saving.");
    if (state === current) return result();
    const next = clone(state);
    if (JSON.stringify(current) === JSON.stringify(next) || equal(current, next))
      return result();
    current = next;
    mutations++;
    meta({ ...metadata, dirty: true });
    if (conflict) {
      conflict.local = clone(current);
      report(
        "conflict",
        "Device changes are saved locally. Resolve the cloud conflict before uploading.",
      );
      return result();
    }
    report("saving", "Cloud upload pending.");
    return result();
  }
  async function save(state: AppState): Promise<CloudResult> {
    if (disposed) return result();
    stage(state);
    requestedMutation = mutations;
    if (conflict) return result();
    if (initialization) return initialization;
    if (!initialized) {
      report(
        "offline",
        "Cloud progress has not loaded yet. Your changes remain on this device.",
      );
      return result();
    }
    return flush();
  }
  async function retry(): Promise<CloudResult> {
    if (disposed) return result();
    if (!attempted) return initialize();
    requestedMutation = mutations;
    if (initialization) return initialization;
    if (flushing) return flushing;
    if (resolving) return resolving;
    return load();
  }
  async function performResolution(
    choice: "local" | "remote",
  ): Promise<CloudResult> {
    if (disposed || !conflict) return result();
    const expected = conflict;
    const changedAt = mutations;
    try {
      const remote = await read();
      if (disposed) return result();
      if (
        remote.revision !== expected.remoteRevision ||
        !equal(remote.state, expected.remote) ||
        mutations !== changedAt
      ) {
        setConflict(
          remote,
          "Progress changed while you were choosing. Review the latest copies before continuing.",
        );
        return result();
      }
      if (choice === "remote") accept(remote);
      else {
        conflict = undefined;
        initialized = true;
        meta({ revision: remote.revision, dirty: true });
        requestedMutation = mutations;
        return flush();
      }
    } catch {
      report(
        "offline",
        "Could not check the latest cloud copy. Nothing was overwritten.",
      );
    }
    return result();
  }
  function resolveConflict(choice: "local" | "remote"): Promise<CloudResult> {
    if (resolving) return resolving;
    resolving = performResolution(choice).finally(() => {
      resolving = null;
    });
    return resolving;
  }
  return {
    initialize,
    stage,
    save,
    retry,
    resolveConflict,
    getSnapshot: result,
    dispose() {
      disposed = true;
    },
  };
}
