import * as Haptics from "expo-haptics";
import { Platform, Vibration } from "react-native";

export async function hapticTap(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === "web") return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    try {
      Vibration.vibrate(15);
    } catch {
      /* Ignore haptic errors on unsupported devices. */
    }
  }
}

export async function hapticSelection(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === "web") return;
  try {
    await Haptics.selectionAsync();
  } catch {
    try {
      Vibration.vibrate(10);
    } catch {
      /* Ignore haptic errors on unsupported devices. */
    }
  }
}

export async function hapticSuccess(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    try {
      Vibration.vibrate([0, 60, 60, 120]);
    } catch {
      /* Ignore haptic errors on unsupported devices. */
    }
  }
}

export async function hapticWarning(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    /* Ignore haptic errors on unsupported devices. */
  }
}
