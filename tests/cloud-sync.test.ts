import assert from "node:assert/strict";
import test from "node:test";
import {
  CloudCopy,
  CloudMeta,
  CloudRevisionConflictError,
  CloudStatus,
  createCloudSync,
} from "../src/cloud-sync";
import { AppState, emptyState } from "../src/model";

const copy = <T>(value: T): T => structuredClone(value);
function state(name: string): AppState {
  return { ...emptyState(), profile: { ...emptyState().profile, name } };
}
function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function server(initial: CloudCopy = { revision: 0, state: null }) {
  let remote = copy(initial);
  let offline = false;
  const writes: { expected: number; state: AppState }[] = [];
  const statuses: CloudStatus[] = [];
  const metadata: CloudMeta[] = [];
  const read = async (): Promise<CloudCopy> => {
    if (offline) throw Error("Network unavailable");
    return copy(remote);
  };
  const write = async (
    expected: number,
    snapshot: AppState,
  ): Promise<number> => {
    writes.push({ expected, state: copy(snapshot) });
    if (offline) throw Error("Network unavailable");
    if (remote.revision !== expected) throw new CloudRevisionConflictError();
    remote = { revision: expected + 1, state: copy(snapshot) };
    return remote.revision;
  };
  const options = {
    read,
    write,
    status: (s: CloudStatus) => statuses.push(s),
    meta: (m: CloudMeta) => metadata.push(m),
  };
  return {
    options,
    writes,
    statuses,
    metadata,
    get: () => copy(remote),
    set: (next: CloudCopy) => {
      remote = copy(next);
    },
    setOffline: (next: boolean) => {
      offline = next;
    },
  };
}

test("first cloud read loads a newer clean copy without writing over it", async () => {
  const remote = server({ revision: 3, state: state("Cloud athlete") });
  const sync = createCloudSync(remote.options);
  const result = await sync.initialize(state("Old device copy"), {
    revision: 1,
    dirty: false,
  });
  assert.equal(result.state.profile.name, "Cloud athlete");
  assert.deepEqual(result.meta, { revision: 3, dirty: false });
  assert.equal(result.status, "saved");
  assert.equal(remote.writes.length, 0);
});

test("an empty account stays empty and unscoped device progress requires explicit import", async () => {
  const remote = server();
  const clean = createCloudSync(remote.options);
  assert.equal((await clean.initialize()).status, "saved");
  const unscoped = createCloudSync(remote.options);
  const result = await unscoped.initialize(state("Device athlete"));
  assert.equal(result.status, "conflict");
  assert.equal(result.meta.requiresResolution, true);
  assert.equal(result.conflict?.remote, null);
  assert.equal(remote.writes.length, 0);
  const accepted = await unscoped.resolveConflict("local");
  assert.equal(accepted.status, "saved");
  assert.equal(remote.get().revision, 1);
  assert.equal(remote.get().state?.profile.name, "Device athlete");
});

test("a dirty copy based on the same revision uploads while a newer revision blocks", async () => {
  const matching = server({ revision: 1, state: state("Before") });
  const local = createCloudSync(matching.options);
  assert.equal(
    (await local.initialize(state("Edited"), { revision: 1, dirty: true }))
      .status,
    "saved",
  );
  assert.equal(matching.get().revision, 2);
  const newer = server({ revision: 3, state: state("Another device") });
  const divergent = createCloudSync(newer.options);
  const result = await divergent.initialize(state("Unsaved local"), {
    revision: 1,
    dirty: true,
  });
  assert.equal(result.status, "conflict");
  assert.equal(result.state.profile.name, "Unsaved local");
  assert.equal(result.conflict?.remote?.profile.name, "Another device");
  assert.equal(newer.writes.length, 0);
});

test("unresolved conflict metadata survives restart and prevents silent upload", async () => {
  const remote = server({ revision: 2, state: state("Cloud") });
  const first = createCloudSync(remote.options);
  const conflict = await first.initialize(state("Local"), {
    revision: 1,
    dirty: true,
  });
  first.dispose();
  // Even if the cloud later reverts to the old revision, review is still required.
  remote.set({ revision: 1, state: state("Still different") });
  const restarted = createCloudSync(remote.options);
  const result = await restarted.initialize(conflict.state, conflict.meta);
  assert.equal(result.status, "conflict");
  assert.equal(result.meta.requiresResolution, true);
  assert.equal(remote.writes.length, 0);
});

test("synchronous saves coalesce to the latest snapshot", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const sync = createCloudSync(remote.options);
  await sync.initialize();
  const first = sync.save(state("First"));
  const second = sync.save(state("Latest"));
  await Promise.all([first, second]);
  assert.equal(remote.writes.length, 1);
  assert.equal(remote.writes[0].state.profile.name, "Latest");
  assert.equal(sync.getSnapshot().meta.dirty, false);
  assert.equal(
    remote.metadata.some((m) => m.dirty),
    true,
  );
});

test("staging edits checkpoints dirty metadata synchronously without uploading", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const sync = createCloudSync(remote.options);
  await sync.initialize();
  const staged = sync.stage(state("Draft before debounce"));
  assert.equal(staged.meta.dirty, true);
  assert.equal(remote.metadata.at(-1)?.dirty, true);
  assert.equal(remote.writes.length, 0);
  await Promise.resolve();
  assert.equal(remote.writes.length, 0);
  const saved = await sync.save(staged.state);
  assert.equal(saved.meta.dirty, false);
  assert.equal(remote.get().state?.profile.name, "Draft before debounce");
});

test("an old in-flight success cannot mark a newer staged draft clean or bypass debounce", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const entered = deferred(),
    release = deferred();
  const sync = createCloudSync({
    ...remote.options,
    write: async (revision, snapshot) => {
      entered.resolve();
      await release.promise;
      return remote.options.write(revision, snapshot);
    },
  });
  await sync.initialize();
  const first = sync.save(state("Earlier upload"));
  await entered.promise;
  sync.stage(state("New staged draft"));
  release.resolve();
  const pending = await first;
  assert.equal(remote.writes.length, 1);
  assert.equal(remote.get().state?.profile.name, "Earlier upload");
  assert.equal(pending.state.profile.name, "New staged draft");
  assert.equal(pending.meta.dirty, true);
  assert.equal(remote.metadata.at(-1)?.dirty, true);
  await sync.save(pending.state);
  assert.equal(remote.writes.length, 2);
  assert.equal(remote.get().state?.profile.name, "New staged draft");
});

test("staging while initializing keeps local edits and waits for an explicit save", async () => {
  const remote = server();
  const entered = deferred(),
    release = deferred();
  const sync = createCloudSync({
    ...remote.options,
    read: async () => {
      entered.resolve();
      await release.promise;
      return remote.options.read();
    },
  });
  const initial = sync.initialize();
  await entered.promise;
  sync.stage(state("Typed during loading"));
  release.resolve();
  const result = await initial;
  assert.equal(result.state.profile.name, "Typed during loading");
  assert.equal(result.meta.dirty, true);
  assert.equal(remote.writes.length, 0);
  await sync.save(result.state);
  assert.equal(remote.writes.length, 1);
});

test("retry explicitly uploads an already staged draft and identical saves do not rewrite", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const sync = createCloudSync(remote.options);
  await sync.initialize();
  sync.stage(state("Pending"));
  await sync.retry();
  assert.equal(remote.get().state?.profile.name, "Pending");
  await sync.save(state("Pending"));
  assert.equal(remote.writes.length, 1);
});

test("a save queued as the previous write settles is not stranded", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  let armed = false;
  const sync = createCloudSync({
    ...remote.options,
    status: (status) => {
      if (status === "saved" && armed) {
        armed = false;
        queueMicrotask(() => {
          void sync.save(state("Just after success"));
        });
      }
    },
  });
  await sync.initialize();
  armed = true;
  await sync.save(state("First change"));
  assert.equal(remote.get().state?.profile.name, "Just after success");
  assert.deepEqual(
    remote.writes.map((w) => w.expected),
    [1, 2],
  );
  assert.equal(sync.getSnapshot().meta.dirty, false);
});

test("a save arriving as initial read settles is uploaded after reconciliation", async () => {
  const remote = server({ revision: 1, state: state("Cloud") });
  let armed = true;
  const sync = createCloudSync({
    ...remote.options,
    status: (status) => {
      if (status === "saved" && armed) {
        armed = false;
        queueMicrotask(() => {
          void sync.save(state("Edited immediately"));
        });
      }
    },
  });
  const result = await sync.initialize();
  assert.equal(result.state.profile.name, "Edited immediately");
  assert.equal(remote.get().state?.profile.name, "Edited immediately");
  assert.equal(remote.writes.length, 1);
  assert.equal(result.meta.dirty, false);
});

test("a local edit while the first read is pending cannot replace unseen remote data", async () => {
  const remote = server({
    revision: 2,
    state: state("Existing cloud history"),
  });
  const entered = deferred(),
    release = deferred();
  const sync = createCloudSync({
    ...remote.options,
    read: async () => {
      entered.resolve();
      await release.promise;
      return remote.options.read();
    },
  });
  const loading = sync.initialize();
  await entered.promise;
  const edit = sync.save(state("New local edit"));
  release.resolve();
  const [result] = await Promise.all([loading, edit]);
  assert.equal(result.status, "conflict");
  assert.equal(result.state.profile.name, "New local edit");
  assert.equal(result.conflict?.remote?.profile.name, "Existing cloud history");
  assert.equal(remote.writes.length, 0);
});

test("edits during a write are serialized and intermediate snapshots are coalesced", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const entered = deferred(),
    release = deferred();
  let attempts = 0;
  const sync = createCloudSync({
    ...remote.options,
    write: async (revision, snapshot) => {
      if (++attempts === 1) {
        entered.resolve();
        await release.promise;
      }
      return remote.options.write(revision, snapshot);
    },
  });
  await sync.initialize();
  const first = sync.save(state("First"));
  await entered.promise;
  const second = sync.save(state("Second"));
  const latest = sync.save(state("Third"));
  release.resolve();
  await Promise.all([first, second, latest]);
  assert.deepEqual(
    remote.writes.map((w) => [w.expected, w.state.profile.name]),
    [
      [1, "First"],
      [2, "Third"],
    ],
  );
  assert.equal(remote.get().revision, 3);
  assert.equal(sync.getSnapshot().status, "saved");
});

test("a competing cloud write becomes a conflict without overwriting newer records", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const sync = createCloudSync(remote.options);
  await sync.initialize();
  remote.set({ revision: 2, state: state("Newer cloud") });
  const result = await sync.save(state("Local edit"));
  assert.equal(result.status, "conflict");
  assert.equal(remote.get().state?.profile.name, "Newer cloud");
  assert.equal(remote.get().revision, 2);
  assert.equal(result.meta.requiresResolution, true);
  assert.equal(result.state.profile.name, "Local edit");
});

test("offline changes remain dirty and retry against the original revision", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const sync = createCloudSync(remote.options);
  await sync.initialize();
  remote.setOffline(true);
  const offline = await sync.save(state("Offline edit"));
  assert.equal(offline.status, "offline");
  assert.equal(offline.meta.dirty, true);
  assert.equal(offline.state.profile.name, "Offline edit");
  remote.setOffline(false);
  const retried = await sync.retry();
  assert.equal(retried.status, "saved");
  assert.equal(retried.meta.revision, 2);
  assert.equal(remote.get().state?.profile.name, "Offline edit");
});

test("a failed initial read cannot turn unscoped data into an authorized upload", async () => {
  const remote = server();
  remote.setOffline(true);
  const sync = createCloudSync(remote.options);
  const offline = await sync.initialize(state("Guest history"));
  assert.equal(offline.status, "offline");
  assert.equal(offline.meta.requiresResolution, true);
  remote.setOffline(false);
  const retry = await sync.retry();
  assert.equal(retry.status, "conflict");
  assert.equal(remote.writes.length, 0);
});

test("a lost success response is recognized from the remote copy without duplicate writes", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const sync = createCloudSync({
    ...remote.options,
    write: async (revision, snapshot) => {
      await remote.options.write(revision, snapshot);
      throw Error("Response lost");
    },
  });
  await sync.initialize();
  const result = await sync.save(state("Arrived"));
  assert.equal(result.status, "saved");
  assert.equal(result.meta.revision, 2);
  assert.equal(remote.writes.length, 1);
});

test("a lost response with newer pending edits advances only from the confirmed snapshot", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const entered = deferred(),
    release = deferred();
  let attempts = 0;
  const sync = createCloudSync({
    ...remote.options,
    write: async (revision, snapshot) => {
      if (++attempts === 1) {
        await remote.options.write(revision, snapshot);
        entered.resolve();
        await release.promise;
        throw Error("Response lost");
      }
      return remote.options.write(revision, snapshot);
    },
  });
  await sync.initialize();
  const first = sync.save(state("First"));
  await entered.promise;
  const newer = sync.save(state("Newer local"));
  release.resolve();
  await Promise.all([first, newer]);
  assert.deepEqual(
    remote.writes.map((w) => w.expected),
    [1, 2],
  );
  assert.equal(remote.get().state?.profile.name, "Newer local");
  assert.equal(sync.getSnapshot().meta.dirty, false);
});

test("conflict decisions re-read and require another decision when the remote changed", async () => {
  const remote = server({ revision: 2, state: state("Cloud two") });
  const sync = createCloudSync(remote.options);
  await sync.initialize(state("Local"), { revision: 1, dirty: true });
  remote.set({ revision: 3, state: state("Cloud three") });
  const stale = await sync.resolveConflict("local");
  assert.equal(stale.status, "conflict");
  assert.equal(stale.conflict?.remoteRevision, 3);
  assert.equal(remote.writes.length, 0);
  const accepted = await sync.resolveConflict("local");
  assert.equal(accepted.status, "saved");
  assert.equal(remote.get().revision, 4);
  assert.equal(remote.get().state?.profile.name, "Local");
});

test("choosing the cloud discards no server records and uploads nothing", async () => {
  const remote = server({ revision: 2, state: state("Cloud") });
  const sync = createCloudSync(remote.options);
  await sync.initialize(state("Local"), { revision: 1, dirty: true });
  const result = await sync.resolveConflict("remote");
  assert.equal(result.state.profile.name, "Cloud");
  assert.deepEqual(result.meta, { revision: 2, dirty: false });
  assert.equal(result.conflict, undefined);
  assert.equal(remote.writes.length, 0);
});

test("local edits during a conflict decision cannot be replaced by a stale choice", async () => {
  const remote = server({ revision: 2, state: state("Cloud") });
  const entered = deferred(),
    release = deferred();
  let gate = false;
  const sync = createCloudSync({
    ...remote.options,
    read: async () => {
      if (gate) {
        entered.resolve();
        await release.promise;
      }
      return remote.options.read();
    },
  });
  await sync.initialize(state("Local"), { revision: 1, dirty: true });
  gate = true;
  const choice = sync.resolveConflict("remote");
  await entered.promise;
  await sync.save(state("New local edits"));
  release.resolve();
  const result = await choice;
  assert.equal(result.status, "conflict");
  assert.equal(result.state.profile.name, "New local edits");
  assert.equal(remote.writes.length, 0);
});

test("double-clicking conflicting decisions shares a single in-flight decision", async () => {
  const remote = server({ revision: 2, state: state("Cloud") });
  const entered = deferred(),
    release = deferred();
  let gate = false;
  const sync = createCloudSync({
    ...remote.options,
    read: async () => {
      if (gate) {
        entered.resolve();
        await release.promise;
      }
      return remote.options.read();
    },
  });
  await sync.initialize(state("Local"), { revision: 1, dirty: true });
  gate = true;
  const local = sync.resolveConflict("local");
  await entered.promise;
  const cloud = sync.resolveConflict("remote");
  assert.equal(local, cloud);
  release.resolve();
  await local;
  assert.equal(remote.get().state?.profile.name, "Local");
  assert.equal(remote.writes.length, 1);
});

test("dispose suppresses late callbacks and prevents queued writes for an old account", async () => {
  const remote = server({ revision: 1, state: state("Initial") });
  const entered = deferred(),
    release = deferred();
  const sync = createCloudSync({
    ...remote.options,
    write: async (revision, snapshot) => {
      entered.resolve();
      await release.promise;
      return remote.options.write(revision, snapshot);
    },
  });
  await sync.initialize();
  const first = sync.save(state("Already started"));
  await entered.promise;
  const queued = sync.save(state("Must not upload"));
  const statuses = remote.statuses.length;
  const metadata = remote.metadata.length;
  sync.dispose();
  release.resolve();
  await Promise.all([first, queued]);
  await sync.save(state("After signout"));
  assert.equal(remote.writes.length, 1);
  assert.equal(remote.get().state?.profile.name, "Already started");
  assert.equal(remote.statuses.length, statuses);
  assert.equal(remote.metadata.length, metadata);
});

test("matching records with different object key order need no conflict or upload", async () => {
  const local = state("Same");
  local.recovery["2026-11-09"] = {
    sleepMinutes: 480,
    workoutCalories: 300,
    totalCalories: 2700,
  };
  const cloud = {
    ...copy(local),
    recovery: {
      "2026-11-09": {
        totalCalories: 2700,
        workoutCalories: 300,
        sleepMinutes: 480,
      },
    },
  };
  const remote = server({ revision: 4, state: cloud });
  const sync = createCloudSync(remote.options);
  const result = await sync.initialize(local, { revision: 1, dirty: true });
  assert.equal(result.status, "saved");
  assert.equal(result.meta.revision, 4);
  assert.equal(remote.writes.length, 0);
  result.state.profile.name = "Outside mutation";
  assert.equal(sync.getSnapshot().state.profile.name, "Same");
});

test("malformed cloud copies and stale revision rollbacks never replace local records", async () => {
  const local = state("Local");
  const remote = server({ revision: 1, state: state("Older remote") });
  const sync = createCloudSync(remote.options);
  assert.equal(
    (await sync.initialize(local, { revision: 2, dirty: false })).status,
    "conflict",
  );
  const bad = createCloudSync({
    ...remote.options,
    read: async () => ({ revision: -1, state: null }),
  });
  const result = await bad.initialize(local, { revision: 2, dirty: true });
  assert.equal(result.status, "offline");
  assert.equal(result.state.profile.name, "Local");
  assert.equal(remote.writes.length, 0);
  await assert.rejects(
    bad.save({ ...local, schema: 2 } as unknown as AppState),
  );
  assert.equal(bad.getSnapshot().state.profile.name, "Local");
});
