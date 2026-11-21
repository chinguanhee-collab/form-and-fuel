export type SaveStatus = "saved" | "saving" | "error";
type Snapshot = { revision: number; value: string };

/** Serialize writes and collapse intermediate edits, without letting a stale
 * completion mark a newer record as saved. The latest failed copy is retryable. */
export function createSaveQueue(
  write: (value: string) => Promise<void>,
  status: (value: SaveStatus) => void,
) {
  let latest: Snapshot | null = null;
  let pending: Snapshot | null = null;
  let persisted = 0;
  let running: Promise<void> | null = null;
  let revision = 0;
  async function drain() {
    while (pending) {
      const snapshot = pending;
      pending = null;
      try {
        await write(snapshot.value);
        persisted = snapshot.revision;
        if (latest?.revision === persisted) status("saved");
      } catch {
        if (!pending) {
          status("error");
          break;
        }
      }
    }
  }
  function run() {
    if (!running) {
      // Schedule a microtask so several changes in the same event coalesce.
      running = Promise.resolve()
        .then(drain)
        .finally(() => {
          running = null;
          if (pending) void run();
        });
    }
    return running;
  }
  return {
    save(value: string) {
      if (latest?.value === value && persisted === latest.revision) return;
      latest = { revision: ++revision, value };
      pending = latest;
      status("saving");
      void run();
    },
    async flush() {
      if (latest && latest.revision !== persisted) {
        pending = latest;
        status("saving");
      }
      await run();
      return !latest || persisted === latest.revision;
    },
  };
}
