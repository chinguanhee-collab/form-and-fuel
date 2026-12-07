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
  let failed = false;
  async function drain() {
    while (pending) {
      const snapshot = pending;
      pending = null;
      try {
        await write(snapshot.value);
        persisted = snapshot.revision;
        failed = false;
        if (latest?.revision === persisted) status("saved");
      } catch {
        if (!pending) {
          failed = true;
          status("error");
          break;
        }
      }
    }
  }
  function run(): Promise<void> {
    if (!running) {
      // Schedule a microtask so several changes in the same event coalesce.
      running = (async () => {
        await Promise.resolve();
        try {
          await drain();
        } finally {
          running = null;
        }
        if (pending && !failed) {
          await run();
        }
      })();
    }
    return running;
  }
  return {
    save(value: string) {
      if (latest?.value === value && !failed) return;
      latest = { revision: ++revision, value };
      pending = latest;
      failed = false;
      status("saving");
      void run();
    },
    async flush() {
      if (failed && latest && latest.revision !== persisted) {
        pending = latest;
        failed = false;
        status("saving");
      }
      while (running || (pending && !failed)) {
        await run();
      }
      return !latest || persisted === latest.revision;
    },
  };
}
