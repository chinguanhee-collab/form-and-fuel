import Constants from "expo-constants";
import { auth } from "./account-auth";
import {
  GOOGLE_HEALTH_REQUEST_SCOPES,
  GOOGLE_HEALTH_SCOPES,
  GoogleHealthError,
} from "./google-health";
import { rememberHealthAccess } from "./google-health-session";
export const directGoogleHealthSupported = true;

export async function authorizeGoogleHealth(_force = false, restore = false) {
  const accountId = auth.currentUser?.uid;
  const googleUserId = auth.currentUser?.providerData.find(
    (p) => p.providerId === "google.com",
  )?.uid;
  const clientId = Constants.expoConfig?.extra?.googleWebClientId;
  if (!accountId || !googleUserId) throw new GoogleHealthError("account");
  if (typeof clientId !== "string" || !clientId)
    throw new GoogleHealthError("setup");
  const { GoogleOneTapSignIn, isSuccessResponse } =
    await import("react-native-nitro-google-signin");
  GoogleOneTapSignIn.configure({ webClientId: clientId });
  if (GoogleOneTapSignIn.getCurrentUser()?.user.id !== googleUserId) {
    if (restore) throw new GoogleHealthError("expired");
    await GoogleOneTapSignIn.checkPlayServices();
    const result = await GoogleOneTapSignIn.presentExplicitSignIn();
    if (!isSuccessResponse(result)) throw new GoogleHealthError("cancelled");
    if (result.data.user.id !== googleUserId)
      throw new GoogleHealthError("account");
  }
  if (
    restore &&
    !GOOGLE_HEALTH_SCOPES.every((scope) =>
      GoogleOneTapSignIn.getCurrentUser()?.scopes.includes(scope),
    )
  )
    throw new GoogleHealthError("expired");
  const result = restore
    ? await GoogleOneTapSignIn.getTokens()
    : await GoogleOneTapSignIn.requestScopes([
        "openid",
        ...GOOGLE_HEALTH_REQUEST_SCOPES,
      ]);
  if (!result.accessToken) throw new GoogleHealthError("permission");
  if (
    auth.currentUser?.uid !== accountId ||
    GoogleOneTapSignIn.getCurrentUser()?.user.id !== googleUserId
  )
    throw new GoogleHealthError("account");
  // Token stays in memory for this request only; never in backups or Firestore.
  rememberHealthAccess({ token: result.accessToken, googleUserId, accountId });
  return { token: result.accessToken, googleUserId, accountId };
}
