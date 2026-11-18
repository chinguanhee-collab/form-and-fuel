export function cachedHealthAccess() {
  return null;
}
export function forgetHealthAccess() {}
export function rememberHealthAccess(_authorization: {
  token: string;
  accountId: string;
  googleUserId: string;
}) {}
export function subscribeHealthAccess(_listener: () => void) {
  return () => {};
}
