import AsyncStorage from "@react-native-async-storage/async-storage";

const usageKey = (date: string) => `form-fuel-ai-usage-v1:${date}`;

export async function getAiScanCount(date: string): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(usageKey(date));
    const parsed = raw ? Number(raw) : 0;
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export async function incrementAiScanCount(date: string): Promise<number> {
  const current = await getAiScanCount(date);
  const next = current + 1;
  try {
    await AsyncStorage.setItem(usageKey(date), String(next));
  } catch {
    /* Non-fatal: keep returning updated in-memory count. */
  }
  return next;
}
