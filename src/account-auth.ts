import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { firebaseApp } from "./firebase-app";
export const auth = getAuth(firebaseApp);
export const googleConfigured = true;
export const previewOnly = process.env.EXPO_PUBLIC_PREVIEW_ONLY === "1";
export async function googleSignIn() {
  if (previewOnly) throw Error("BROWSER_PREVIEW_ONLY");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, provider);
}
export async function googleSignOut() {
  await signOut(auth);
}
