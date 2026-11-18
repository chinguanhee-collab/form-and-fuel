import { getApps, initializeApp } from "firebase/app";
// Firebase client configuration is public; account access is enforced by rules.
export const firebaseApp =
  getApps()[0] ??
  initializeApp({
    apiKey: "AIzaSyB_saR17ESa0Zr68UgE9AL0zXJGMQBZVDI",
    authDomain: "form-and-fuel.firebaseapp.com",
    projectId: "form-and-fuel",
    storageBucket: "form-and-fuel.firebasestorage.app",
    messagingSenderId: "341518746868",
    appId: "1:341518746868:web:975e43bfcc52a4cfda8aa1",
  });
