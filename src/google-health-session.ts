import { onAuthStateChanged } from "firebase/auth";
import { auth, previewOnly } from "./account-auth";
import {
  usableAuthorization,
  type StoredAuthorization,
} from "./google-health-session-core";

const legacyKey = "form-fuel-google-health-session";
// Keep OAuth bearer tokens strictly in closure memory (never sessionStorage/localStorage).
let memory: StoredAuthorization | null = null;
const listeners = new Set<() => void>();

try {
  sessionStorage.removeItem(legacyKey);
} catch {}

export function subscribeHealthAccess(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function forgetHealthAccess() {
  memory = null;
  try {
    sessionStorage.removeItem(legacyKey);
  } catch {}
  listeners.forEach((fn) => fn());
}
export function cachedHealthAccess() {
  if (previewOnly) return null;
  const user = auth.currentUser,
    googleId = user?.providerData.find(
      (p) => p.providerId === "google.com",
    )?.uid;
  if (!user || !googleId) return null;
  if (!usableAuthorization(memory, user.uid, googleId)) {
    if (memory) {
      memory = null;
      listeners.forEach((fn) => fn());
    }
    return null;
  }
  return memory;
}
export function rememberHealthAccess(authorization: {
  token: string;
  accountId: string;
  googleUserId: string;
}) {
  memory = { ...authorization, expiresAt: Date.now() + 50 * 60000 };
  listeners.forEach((fn) => fn());
}
// Clear credentials on sign-out or account switching. Never write them to fitness records/backups.
if (!previewOnly)
  onAuthStateChanged(auth, (user) => {
    if (memory && memory.accountId !== user?.uid) forgetHealthAccess();
  });
