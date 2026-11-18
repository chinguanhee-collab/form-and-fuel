import { onAuthStateChanged } from "firebase/auth";
import { auth, previewOnly } from "./account-auth";
import {
  usableAuthorization,
  type StoredAuthorization,
} from "./google-health-session-core";
const key = "form-fuel-google-health-session";
let memory: StoredAuthorization | null = null;
const listeners = new Set<() => void>();
export function subscribeHealthAccess(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function forgetHealthAccess() {
  memory = null;
  try {
    sessionStorage.removeItem(key);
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
  let entry: unknown = memory;
  if (!entry)
    try {
      entry = JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {}
  if (!usableAuthorization(entry, user.uid, googleId)) return null;
  memory = entry;
  return entry;
}
export function rememberHealthAccess(authorization: {
  token: string;
  accountId: string;
  googleUserId: string;
}) {
  memory = { ...authorization, expiresAt: Date.now() + 50 * 60000 };
  try {
    sessionStorage.setItem(key, JSON.stringify(memory));
  } catch {}
  listeners.forEach((fn) => fn());
}
// Clear credentials on sign-out or account switching. Never write them to fitness records/backups.
if (!previewOnly)
  onAuthStateChanged(auth, (user) => {
    let entry: StoredAuthorization | null = memory;
    if (!entry)
      try {
        entry = JSON.parse(sessionStorage.getItem(key) || "null");
      } catch {}
    if (entry && entry.accountId !== user?.uid) forgetHealthAccess();
  });
