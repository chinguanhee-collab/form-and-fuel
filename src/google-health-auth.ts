import { GoogleAuthProvider, reauthenticateWithPopup } from "firebase/auth";
import { auth, previewOnly } from "./account-auth";
import {
  GOOGLE_HEALTH_REQUEST_SCOPES,
  GoogleHealthError,
} from "./google-health";
import {
  cachedHealthAccess,
  rememberHealthAccess,
} from "./google-health-session";
export const directGoogleHealthSupported = !previewOnly;
export async function authorizeGoogleHealth(
  force = false,
  restore = false,
): Promise<{
  token: string;
  googleUserId: string;
  accountId: string;
}> {
  const existing = cachedHealthAccess();
  if (existing && !force) return existing;
  if (restore) throw new GoogleHealthError("expired");
  const user = auth.currentUser;
  const googleUserId = user?.providerData.find(
    (p) => p.providerId === "google.com",
  )?.uid;
  if (previewOnly || !user || !googleUserId)
    throw new GoogleHealthError("account");
  const provider = new GoogleAuthProvider();
  GOOGLE_HEALTH_REQUEST_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    ...(user.email ? { login_hint: user.email } : {}),
  });
  // Reauthentication refuses a different account instead of changing workspaces.
  const result = await reauthenticateWithPopup(user, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (auth.currentUser?.uid !== user.uid)
    throw new GoogleHealthError("account");
  if (!credential?.accessToken) throw new GoogleHealthError("permission");
  const authorization = {
    token: credential.accessToken,
    googleUserId,
    accountId: user.uid,
  };
  rememberHealthAccess(authorization);
  return authorization;
}
