import assert from "node:assert/strict";
import test from "node:test";
import { CloudCopy, CloudRevisionConflictError } from "../src/cloud-sync";
import { AppState, emptyState } from "../src/model";
import { createWorkspace } from "../src/workspace";

const copy = <T>(value: T): T => structuredClone(value);
function state(name: string): AppState {
  return { ...emptyState(), profile: { ...emptyState().profile, name } };
}
function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}
function memory(initial: string | null = null, initialRemote?: CloudCopy) {
  let local = initial;
  let remote = copy(initialRemote ?? { revision: 0, state: null });
  let failLocal = false,
    offline = false;
  const localWrites: string[] = [];
  const remoteWrites: { revision: number; state: AppState }[] = [];
  const backups: string[] = [];
  const events: string[] = [];
  const options = {
    readLocal: async () => local,
    writeLocal: async (raw: string) => {
      if (failLocal) throw Error("Device disk full");
      local = raw;
      localWrites.push(raw);
      events.push("device");
    },
    backupBeforeCloud: async (raw: string) => {
      backups.push(raw);
      events.push("backup");
    },
    ...(initialRemote
      ? {
          remote: {
            read: async (): Promise<CloudCopy> => {
              if (offline) throw Error("Offline");
              return copy(remote);
            },
            write: async (
              revision: number,
              value: AppState,
            ): Promise<number> => {
              if (offline) throw Error("Offline");
              if (revision !== remote.revision)
                throw new CloudRevisionConflictError();
              remoteWrites.push({ revision, state: copy(value) });
              events.push("cloud");
              remote = { revision: revision + 1, state: copy(value) };
              return remote.revision;
            },
          },
        }
      : {}),
  };
  return {
    options,
    localWrites,
    remoteWrites,
    backups,
    events,
    local: () => local,
    remote: () => copy(remote),
    setRemote: (next: CloudCopy) => {
      remote = copy(next);
    },
    setOffline: (value: boolean) => {
      offline = value;
    },
    setFailLocal: (value: boolean) => {
      failLocal = value;
    },
  };
}
const cache = (value: AppState, revision: number, dirty = false) =>
  JSON.stringify({ cacheSchema: 1, state: value, cloud: { revision, dirty } });
function change(workspace: ReturnType<typeof createWorkspace>, name: string) {
  workspace.dispatch({
    type: "profile",
    profile: { ...workspace.getSnapshot().state.profile, name },
  });
}
function until(
  workspace: ReturnType<typeof createWorkspace>,
  predicate: (value: ReturnType<typeof workspace.getSnapshot>) => boolean,
): Promise<void> {
  if (predicate(workspace.getSnapshot())) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = workspace.subscribe(() => {
      if (predicate(workspace.getSnapshot())) {
        unsubscribe();
        resolve();
      }
    });
  });
}

test("signed-out records load and persist in their original schema without any cloud access", async (t) => {
  const io = memory(JSON.stringify(state("Local athlete")));
  const workspace = createWorkspace(io.options);
  t.after(() => workspace.dispose());
  await workspace.start();
  assert.equal(workspace.getSnapshot().ready, true);
  assert.equal(workspace.getSnapshot().cloudStatus, "local");
  change(workspace, "Edited athlete");
  assert.equal(await workspace.flush(), true);
  assert.equal(JSON.parse(io.local()!).schema, 1);
  assert.equal(JSON.parse(io.local()!).profile.name, "Edited athlete");
  assert.equal(io.remoteWrites.length, 0);
});

test("newer cloud progress replaces a clean account copy and persists state with its revision", async (t) => {
  const io = memory(cache(state("Old local"), 1), {
    revision: 2,
    state: state("Cloud athlete"),
  });
  const workspace = createWorkspace(io.options);
  t.after(() => workspace.dispose());
  await workspace.start();
  await workspace.flush();
  assert.equal(workspace.getSnapshot().state.profile.name, "Cloud athlete");
  const saved = JSON.parse(io.local()!);
  assert.equal(saved.cloud.revision, 2);
  assert.equal(saved.cloud.dirty, false);
  assert.equal(saved.state.profile.name, "Cloud athlete");
  assert.equal(io.remoteWrites.length, 0);
});

test("all account checkpoints pairing a clean revision contain that revision's state", async (t) => {
  const io = memory(cache(state("Old local"), 1), {
    revision: 2,
    state: state("Cloud athlete"),
  });
  const workspace = createWorkspace(io.options);
  t.after(() => workspace.dispose());
  await workspace.start();
  await workspace.flush();
  const inconsistent = io.localWrites
    .map((raw) => JSON.parse(raw))
    .filter(
      (value) =>
        value.cloud?.revision === 2 &&
        !value.cloud?.dirty &&
        value.state.profile.name !== "Cloud athlete",
    );
  assert.deepEqual(inconsistent, []);
});

test(
  "an in-flight old upload never checkpoints a newer unuploaded edit as clean",
  { timeout: 5000 },
  async (t) => {
    const io = memory(cache(state("Initial"), 1), {
      revision: 1,
      state: state("Initial"),
    });
    const entered = deferred(),
      release = deferred();
    const workspace = createWorkspace({
      ...io.options,
      remote: {
        ...io.options.remote!,
        write: async (revision, value) => {
          if (value.profile.name === "Earlier upload") {
            entered.resolve();
            await release.promise;
          }
          return io.options.remote!.write(revision, value);
        },
      },
    });
    t.after(() => {
      release.resolve();
      workspace.dispose();
    });
    await workspace.start();
    change(workspace, "Earlier upload");
    await workspace.flush();
    await entered.promise;
    change(workspace, "New debounced draft");
    const before = io.localWrites.length;
    release.resolve();
    // Observe the old network operation completing without forcing the next debounce.
    await until(
      workspace,
      (value) => value.cloudStatus !== "saving" || io.remoteWrites.length > 0,
    );
    await Promise.resolve();
    const checkpoints = io.localWrites
      .slice(before)
      .map((raw) => JSON.parse(raw));
    assert.ok(
      checkpoints.every(
        (value) =>
          value.state.profile.name !== "New debounced draft" ||
          value.cloud.dirty,
      ),
    );
    assert.equal(
      workspace.getSnapshot().state.profile.name,
      "New debounced draft",
    );
    await workspace.flush();
    await until(workspace, (value) => value.cloudStatus === "saved");
    assert.equal(io.remote().state?.profile.name, "New debounced draft");
  },
);

test(
  "edits during the first cloud read survive and cannot replace unseen newer cloud data",
  { timeout: 5000 },
  async (t) => {
    const io = memory(cache(state("Old device"), 1), {
      revision: 2,
      state: state("New cloud"),
    });
    const entered = deferred(),
      release = deferred();
    const workspace = createWorkspace({
      ...io.options,
      remote: {
        ...io.options.remote!,
        read: async () => {
          entered.resolve();
          await release.promise;
          return io.options.remote!.read();
        },
      },
    });
    t.after(() => {
      release.resolve();
      workspace.dispose();
    });
    const loading = workspace.start();
    await entered.promise;
    change(workspace, "Typed while cloud loads");
    release.resolve();
    await loading;
    assert.equal(
      workspace.getSnapshot().state.profile.name,
      "Typed while cloud loads",
    );
    assert.equal(workspace.getSnapshot().hasConflict, true);
    assert.equal(io.remote().state?.profile.name, "New cloud");
    assert.equal(io.remoteWrites.length, 0);
  },
);

test("offline account edits are recoverable from durable dirty metadata after restart", async (t) => {
  const io = memory(cache(state("Initial"), 1), {
    revision: 1,
    state: state("Initial"),
  });
  const first = createWorkspace(io.options);
  t.after(() => first.dispose());
  await first.start();
  io.setOffline(true);
  change(first, "Offline progress");
  await first.flush();
  await until(first, (value) => value.cloudStatus === "offline");
  await first.flush();
  const stored = JSON.parse(io.local()!);
  assert.equal(stored.state.profile.name, "Offline progress");
  assert.equal(stored.cloud.dirty, true);
  first.dispose();
  io.setOffline(false);
  const reopened = createWorkspace(io.options);
  t.after(() => reopened.dispose());
  await reopened.start();
  assert.equal(io.remote().state?.profile.name, "Offline progress");
  assert.equal(reopened.getSnapshot().cloudStatus, "saved");
});

test("a failed device checkpoint prevents a remote write until local storage recovers", async (t) => {
  const io = memory(cache(state("Initial"), 1), {
    revision: 1,
    state: state("Initial"),
  });
  const workspace = createWorkspace(io.options);
  t.after(() => workspace.dispose());
  await workspace.start();
  await workspace.flush();
  io.setFailLocal(true);
  change(workspace, "Device full");
  assert.equal(await workspace.flush(), false);
  await until(workspace, (value) => value.cloudStatus === "offline");
  assert.equal(io.remoteWrites.length, 0);
  assert.equal(io.remote().state?.profile.name, "Initial");
  io.setFailLocal(false);
  await workspace.retryCloud();
  assert.equal(io.remote().state?.profile.name, "Device full");
});

test("corrupt local records remain untouched and ordinary edits stay blocked", async (t) => {
  const original = "{broken saved record";
  const io = memory(original);
  const workspace = createWorkspace(io.options);
  t.after(() => workspace.dispose());
  await workspace.start();
  assert.equal(workspace.getSnapshot().ready, false);
  assert.ok(workspace.getSnapshot().error);
  change(workspace, "May not replace damaged records");
  assert.equal(await workspace.flush(), false);
  assert.equal(io.local(), original);
  assert.equal(io.localWrites.length, 0);
});

test(
  "reviewed recovery preserves the damaged original byte-for-byte before local replacement",
  { timeout: 5000 },
  async (t) => {
    const original = "{broken original with important bytes\r\n";
    const io = memory(original);
    const workspace = createWorkspace(io.options);
    t.after(() => workspace.dispose());
    await workspace.start();
    workspace.dispatch({ type: "replace", state: state("Reviewed backup") });
    await until(workspace, (value) => value.ready);
    await workspace.flush();
    assert.deepEqual(io.backups, [original]);
    assert.equal(io.events[0], "backup");
    assert.equal(JSON.parse(io.local()!).profile.name, "Reviewed backup");
  },
);

test(
  "recovery blocks replacement when the damaged original cannot be backed up",
  { timeout: 5000 },
  async (t) => {
    const original = "{damaged";
    const io = memory(original);
    const workspace = createWorkspace({
      ...io.options,
      backupBeforeCloud: async () => {
        throw Error("Safety backup failed");
      },
    });
    t.after(() => workspace.dispose());
    await workspace.start();
    workspace.dispatch({ type: "replace", state: state("May not replace") });
    await until(workspace, (value) =>
      value.error.includes("Safety backup failed"),
    );
    assert.equal(workspace.getSnapshot().ready, false);
    assert.equal(io.local(), original);
    assert.equal(io.localWrites.length, 0);
  },
);

test(
  "signed-in recovery initializes cloud safely and keeps cloud replacement explicit",
  { timeout: 5000 },
  async (t) => {
    const original = "{broken account cache";
    const io = memory(original, { revision: 4, state: state("Cloud history") });
    const workspace = createWorkspace(io.options);
    t.after(() => workspace.dispose());
    await workspace.start();
    workspace.dispatch({
      type: "replace",
      state: state("Recovered device backup"),
    });
    await until(workspace, (value) => value.ready);
    assert.equal(workspace.getSnapshot().hasConflict, true);
    assert.equal(io.backups[0], original);
    assert.equal(io.remoteWrites.length, 0);
    await workspace.resolveCloud("local");
    assert.equal(io.remote().revision, 5);
    assert.equal(io.remote().state?.profile.name, "Recovered device backup");
    assert.equal(workspace.getSnapshot().cloudStatus, "saved");
  },
);

test(
  "an obsolete failed recovery cannot disable a newer successful restore",
  { timeout: 5000 },
  async (t) => {
    const io = memory("{damaged");
    const entered = deferred(),
      release = deferred();
    let attempts = 0;
    const workspace = createWorkspace({
      ...io.options,
      backupBeforeCloud: async (raw) => {
        if (++attempts === 1) {
          entered.resolve();
          await release.promise;
          throw Error("Obsolete backup failed");
        }
        io.backups.push(raw);
      },
    });
    t.after(() => {
      release.resolve();
      workspace.dispose();
    });
    await workspace.start();
    workspace.dispatch({
      type: "replace",
      state: state("First attempted restore"),
    });
    await entered.promise;
    workspace.dispatch({
      type: "replace",
      state: state("Second successful restore"),
    });
    await until(workspace, (value) => value.ready);
    release.resolve();
    for (let i = 0; i < 8; i++) await Promise.resolve();
    change(workspace, "Editing still works");
    assert.equal(
      workspace.getSnapshot().state.profile.name,
      "Editing still works",
    );
    assert.equal(workspace.getSnapshot().error, "");
    assert.equal(await workspace.flush(), true);
  },
);

test("a failed safety backup prevents either cloud conflict decision", async (t) => {
  const io = memory(cache(state("Unsaved local"), 1, true), {
    revision: 2,
    state: state("Cloud"),
  });
  const workspace = createWorkspace({
    ...io.options,
    backupBeforeCloud: async () => {
      throw Error("Backup disk full");
    },
  });
  t.after(() => workspace.dispose());
  await workspace.start();
  assert.equal(workspace.getSnapshot().hasConflict, true);
  await assert.rejects(workspace.resolveCloud("remote"), /Backup disk full/);
  assert.equal(workspace.getSnapshot().state.profile.name, "Unsaved local");
  assert.equal(io.remote().state?.profile.name, "Cloud");
  assert.equal(io.remoteWrites.length, 0);
});

test("changes during the safety backup require a new conflict decision", async (t) => {
  const io = memory(cache(state("Local"), 1, true), {
    revision: 2,
    state: state("Cloud"),
  });
  const entered = deferred(),
    release = deferred();
  const workspace = createWorkspace({
    ...io.options,
    backupBeforeCloud: async (raw) => {
      io.backups.push(raw);
      entered.resolve();
      await release.promise;
    },
  });
  t.after(() => {
    release.resolve();
    workspace.dispose();
  });
  await workspace.start();
  const choice = workspace.resolveCloud("remote");
  await entered.promise;
  change(workspace, "New unbacked edits");
  release.resolve();
  try {
    await choice;
  } catch {
    /* A visible retry error is also a safe outcome. */
  }
  assert.equal(
    workspace.getSnapshot().state.profile.name,
    "New unbacked edits",
  );
  assert.equal(workspace.getSnapshot().hasConflict, true);
  assert.equal(io.remote().state?.profile.name, "Cloud");
});

test("sign-out disposes late cloud reads and account closures keep users isolated", async (t) => {
  const a = memory(null, { revision: 1, state: state("Athlete A") });
  const b = memory(null, { revision: 1, state: state("Athlete B") });
  const entered = deferred(),
    release = deferred();
  const first = createWorkspace({
    ...a.options,
    remote: {
      ...a.options.remote!,
      read: async () => {
        entered.resolve();
        await release.promise;
        return a.options.remote!.read();
      },
    },
  });
  t.after(() => {
    release.resolve();
    first.dispose();
  });
  let lateNotifications = 0;
  first.subscribe(() => {
    lateNotifications++;
  });
  const loading = first.start();
  await entered.promise;
  first.dispose();
  const afterDispose = lateNotifications;
  const second = createWorkspace(b.options);
  t.after(() => second.dispose());
  await second.start();
  release.resolve();
  await loading;
  assert.equal(second.getSnapshot().state.profile.name, "Athlete B");
  assert.equal(lateNotifications, afterDispose);
  assert.equal(a.remoteWrites.length, 0);
  assert.equal(b.remoteWrites.length, 0);
});

test("guest import is explicit and refuses sample data or a nonempty account", async (t) => {
  const io = memory(null, { revision: 1, state: state("Existing account") });
  const workspace = createWorkspace({
    ...io.options,
    readGuest: async () => JSON.stringify(state("Guest")),
  });
  t.after(() => workspace.dispose());
  await workspace.start();
  await assert.rejects(workspace.importGuest(), /already has records/);
  assert.equal(workspace.getSnapshot().state.profile.name, "Existing account");
  const empty = memory(null, { revision: 0, state: null });
  const sample = createWorkspace({
    ...empty.options,
    readGuest: async () =>
      JSON.stringify({ ...state("Example"), sample: true }),
  });
  t.after(() => sample.dispose());
  await sample.start();
  await assert.rejects(sample.importGuest(), /Sample data/);
  assert.equal(empty.remoteWrites.length, 0);
});
