import AsyncStorage from "@react-native-async-storage/async-storage";
import { packCharts, unpackCharts, type ChartCache } from "./chart-cache-core";
export type { ChartCache } from "./chart-cache-core";
const key = (accountId: string) => `form-fuel-heart-charts-v1:${accountId}`;
const memory = new Map<string, ChartCache>();
export const workoutChartKey = (start: string, end: string) =>
  `${start}/${end}`;
export function peekChart(accountId: string, chart: string) {
  return memory.get(accountId)?.[chart] ?? null;
}
export async function readChartCache(accountId: string): Promise<ChartCache> {
  if (memory.has(accountId)) return memory.get(accountId)!;
  try {
    const raw = await AsyncStorage.getItem(key(accountId));
    const result = unpackCharts(raw);
    memory.set(accountId, result);
    return result;
  } catch {
    return {};
  }
}
export async function saveChartCache(accountId: string, charts: ChartCache) {
  await AsyncStorage.setItem(key(accountId), packCharts(charts));
  memory.set(accountId, charts);
}
export async function clearChartCache(accountId: string) {
  memory.delete(accountId);
  await AsyncStorage.removeItem(key(accountId));
}
