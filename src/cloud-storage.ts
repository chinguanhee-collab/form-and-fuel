import {
  doc,
  getDocFromServer,
  getFirestore,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { firebaseApp } from "./firebase-app";
import { AppState, decodeState } from "./model";
import { CloudRevisionConflictError } from "./cloud-sync";

// A separate document leaves the established website's progress untouched.
const db = getFirestore(firebaseApp);
function reference(uid: string) {
  return doc(db, "users", uid, "mobile", "v1");
}
export async function readMobileCloud(uid: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const snapshot = await Promise.race([
    getDocFromServer(reference(uid)),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error("CLOUD_READ_TIMEOUT")), 6000);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
  if (!snapshot.exists()) return { revision: 0, state: null };
  const data = snapshot.data();
  if (
    data.schema !== 1 ||
    !Number.isInteger(data.revision) ||
    data.revision < 1 ||
    typeof data.snapshot !== "string"
  )
    throw Error("UNSUPPORTED_CLOUD_COPY");
  return {
    revision: data.revision as number,
    state: decodeState(data.snapshot),
  };
}
export const CLOUD_SNAPSHOT_LIMIT_BYTES = 750000;

export function snapshotByteSize(state: AppState): number {
  return new TextEncoder().encode(JSON.stringify(state)).length;
}

export async function writeMobileCloud(
  uid: string,
  expectedRevision: number,
  state: AppState,
) {
  if (state.sample) throw Error("SAMPLE_DATA_NOT_SYNCED");
  const snapshot = JSON.stringify(state);
  if (new TextEncoder().encode(snapshot).length > CLOUD_SNAPSHOT_LIMIT_BYTES)
    throw Error("CLOUD_COPY_TOO_LARGE");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  return Promise.race([
    runTransaction(db, async (transaction) => {
      if (timedOut) throw Error("CLOUD_WRITE_TIMEOUT");
      const ref = reference(uid);
      const current = await transaction.get(ref);
      if (timedOut) throw Error("CLOUD_WRITE_TIMEOUT");
      const revision = current.exists() ? current.data().revision : 0;
      if (revision !== expectedRevision) throw new CloudRevisionConflictError();
      transaction.set(ref, {
        schema: 1,
        revision: revision + 1,
        snapshot,
        updatedAt: serverTimestamp(),
      });
      return revision + 1;
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        reject(Error("CLOUD_WRITE_TIMEOUT"));
      }, 20000);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}
