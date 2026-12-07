import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from "expo-notifications";
import { Platform } from "react-native";
import type { RestAlertMode } from "./model";

let activeRestNotificationId: string | null = null;
let permissionChecked = false;
let permissionGranted = false;
let channelsConfigured = false;
let handlerConfigured = false;

function ensureNotificationHandler() {
  if (handlerConfigured || Platform.OS === "web") return;
  handlerConfigured = true;
  try {
    setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    /* Non-fatal if native notification handler is unavailable. */
  }
}

async function ensureChannels() {
  if (channelsConfigured || Platform.OS !== "android") return;
  channelsConfigured = true;
  try {
    await setNotificationChannelAsync("rest-timer-sound", {
      name: "Rest timer (sound & vibrate)",
      importance: AndroidImportance.HIGH,
      sound: "default",
      enableVibrate: true,
      vibrationPattern: [0, 140, 80, 220],
    });
    await setNotificationChannelAsync("rest-timer-vibrate", {
      name: "Rest timer (vibrate only)",
      importance: AndroidImportance.HIGH,
      sound: null,
      enableVibrate: true,
      vibrationPattern: [0, 140, 80, 220],
    });
  } catch {
    /* Ignore notification channel configuration errors on unsupported OS. */
  }
}

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  if (permissionChecked) return permissionGranted;
  permissionChecked = true;
  try {
    const existing = await getPermissionsAsync();
    if (existing.granted) {
      permissionGranted = true;
      return true;
    }
    const requested = await requestPermissionsAsync();
    permissionGranted = !!requested.granted;
    return permissionGranted;
  } catch {
    permissionGranted = false;
    return false;
  }
}

export async function cancelRestNotification(): Promise<void> {
  if (Platform.OS === "web" || !activeRestNotificationId) return;
  const id = activeRestNotificationId;
  activeRestNotificationId = null;
  try {
    await cancelScheduledNotificationAsync(id);
  } catch {
    /* Ignore cancellation errors for already delivered notifications. */
  }
}

export async function scheduleRestNotification(
  restUntilMs: number,
  nextExerciseName?: string,
  mode: RestAlertMode = "sound",
): Promise<void> {
  if (Platform.OS === "web" || mode === "silent") return;
  const secondsRemaining = Math.round((restUntilMs - Date.now()) / 1000);
  if (secondsRemaining < 1) return;
  ensureNotificationHandler();
  const granted = await ensurePermission();
  if (!granted) return;
  await ensureChannels();
  await cancelRestNotification();
  try {
    const channelId =
      mode === "sound" ? "rest-timer-sound" : "rest-timer-vibrate";
    activeRestNotificationId = await scheduleNotificationAsync({
      content: {
        title: "Rest complete",
        body: nextExerciseName
          ? `Up next: ${nextExerciseName}`
          : "Time for your next set.",
        sound: mode === "sound" ? "default" : false,
      },
      trigger: {
        type: SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsRemaining,
        ...(Platform.OS === "android" ? { channelId } : {}),
      },
    });
  } catch {
    activeRestNotificationId = null;
  }
}
