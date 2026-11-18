import { Platform } from "react-native";

// Keep the APK's bundled faces; provide a sans-serif fallback in browsers.
const family = (name: string) =>
  Platform.OS === "web" ? `${name}, system-ui, sans-serif` : name;

export const font = {
  regular: family("Inter_400Regular"),
  medium: family("Inter_500Medium"),
  semibold: family("Inter_600SemiBold"),
};
