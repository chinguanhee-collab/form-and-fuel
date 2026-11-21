import * as FirebaseAuth from "firebase/auth";
import {
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  Persistence,
  signInWithCredential,
  signOut,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { firebaseApp } from "./firebase-app";

export const auth = (() => {
  // Firebase 12's root declarations omit this native-only export. Metro resolves
  // the installed SDK's dist/rn/index.js, which provides the documented API.
  const nativeAuth = FirebaseAuth as typeof FirebaseAuth & {
    getReactNativePersistence(storage: typeof AsyncStorage): Persistence;
  };
  try {
    return initializeAuth(firebaseApp, {
      persistence: nativeAuth.getReactNativePersistence(AsyncStorage),
    });
  } catch (e) {
    if ((e as { code?: string }).code === "auth/already-initialized")
      return getAuth(firebaseApp);
    throw e;
  }
})();
const clientId = Constants.expoConfig?.extra?.googleWebClientId as
  string | undefined;
export const googleConfigured = !!clientId;
export const previewOnly = false;
export async function googleSignIn() {
  if (!clientId) throw Error("ANDROID_GOOGLE_SETUP_REQUIRED");
  const { GoogleOneTapSignIn, isSuccessResponse, isCancelledResponse } =
    await import("react-native-nitro-google-signin");
  GoogleOneTapSignIn.configure({ webClientId: clientId });
  await GoogleOneTapSignIn.checkPlayServices();
  const response = await GoogleOneTapSignIn.presentExplicitSignIn();
  if (isCancelledResponse(response)) return;
  if (!isSuccessResponse(response) || !response.data.idToken)
    throw Error("GOOGLE_SIGN_IN_FAILED");
  await signInWithCredential(
    auth,
    GoogleAuthProvider.credential(response.data.idToken),
  );
}
export async function googleSignOut() {
  await signOut(auth);
  try {
    const { GoogleOneTapSignIn } =
      await import("react-native-nitro-google-signin");
    if (clientId) GoogleOneTapSignIn.configure({ webClientId: clientId });
    await GoogleOneTapSignIn.signOut();
  } catch {
    /* Firebase session is already signed out. */
  }
}
