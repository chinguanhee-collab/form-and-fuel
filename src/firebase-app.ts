import { getApps, initializeApp } from "firebase/app";

// Firebase client configuration is public; account access is enforced by rules.
// Override via EXPO_PUBLIC_FIREBASE_* env vars for staging or separate environments.
export const firebaseApp =
  getApps()[0] ??
  initializeApp({
    apiKey:
      process.env.EXPO_PUBLIC_FIREBASE_API_KEY ||
      "AIzaSyB_saR17ESa0Zr68UgE9AL0zXJGMQBZVDI",
    authDomain:
      process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ||
      "form-and-fuel.firebaseapp.com",
    projectId:
      process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "form-and-fuel",
    storageBucket:
      process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ||
      "form-and-fuel.firebasestorage.app",
    messagingSenderId:
      process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "341518746868",
    appId:
      process.env.EXPO_PUBLIC_FIREBASE_APP_ID ||
      "1:341518746868:web:975e43bfcc52a4cfda8aa1",
  });
