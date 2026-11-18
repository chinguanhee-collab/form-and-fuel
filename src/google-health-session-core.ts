export type HealthAuthorization = {
  token: string;
  googleUserId: string;
  accountId: string;
};
export type StoredAuthorization = HealthAuthorization & { expiresAt: number };
export function usableAuthorization(
  value: unknown,
  accountId: string,
  googleUserId: string,
  now = Date.now(),
): value is StoredAuthorization {
  if (!value || typeof value !== "object") return false;
  const entry = value as StoredAuthorization;
  return (
    typeof entry.token === "string" &&
    entry.token.length > 0 &&
    entry.accountId === accountId &&
    entry.googleUserId === googleUserId &&
    Number.isFinite(entry.expiresAt) &&
    entry.expiresAt > now + 60000 &&
    entry.expiresAt <= now + 3600000
  );
}
const listeners = new Set<() => void>();
export function subscribeHealthSync(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function healthSyncBusy(accountId: string) {
  return active.has(accountId);
}
const notify = () => listeners.forEach((fn) => fn());
const active = new Set<string>();
const attempts = new Map<string, number>();
export function claimHealthSync(
  accountId: string,
  automatic: boolean,
  now = Date.now(),
) {
  if (
    active.has(accountId) ||
    (automatic && now - (attempts.get(accountId) ?? 0) < 15 * 60000)
  )
    return false;
  active.add(accountId);
  statuses.set(accountId, {
    phase: "updating",
    completedAt: statuses.get(accountId)?.completedAt,
  });
  notify();
  attempts.set(accountId, now);
  return true;
}
export function releaseHealthSync(accountId: string) {
  if (statuses.get(accountId)?.phase === "updating")
    statuses.set(accountId, {
      phase: "idle",
      completedAt: statuses.get(accountId)?.completedAt,
    });
  active.delete(accountId);
  notify();
}

export type HealthSyncStatus = {
  phase: "idle" | "updating" | "updated" | "incomplete" | "error" | "reconnect";
  message?: string;
  completedAt?: number;
};
const emptyStatus: HealthSyncStatus = { phase: "idle" };
const statuses = new Map<string, HealthSyncStatus>();
export function healthSyncStatus(accountId: string) {
  return statuses.get(accountId) ?? emptyStatus;
}
export function setHealthSyncStatus(
  accountId: string,
  status: HealthSyncStatus,
) {
  if (JSON.stringify(healthSyncStatus(accountId)) === JSON.stringify(status))
    return;
  statuses.set(accountId, status);
  notify();
}
