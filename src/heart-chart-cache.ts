import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { packCharts, unpackCharts, type ChartCache } from "./chart-cache-core";
export type { ChartCache } from "./chart-cache-core";
const key = (accountId: string) => `form-fuel-heart-charts-v1:${accountId}`;
const memory = new Map<string, ChartCache>();
const IDB_NAME = "form-fuel-charts";
const IDB_STORE = "charts";

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function isNativeFileCacheEnabled(): boolean {
  return Platform.OS !== "web" && !hasIndexedDb();
}

function safeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, (ch) => {
    const hex = ch.codePointAt(0)?.toString(16) ?? "0";
    return `_${hex}_`;
  });
}

function accountChartDir(accountId: string): Directory {
  return new Directory(Paths.cache, "heart-charts", safeSegment(accountId));
}

function nativeReadCharts(accountId: string): ChartCache {
  const dir = accountChartDir(accountId);
  if (!dir.exists) return {};
  const merged: ChartCache = {};
  for (const item of dir.list()) {
    if (!(item instanceof File) || !item.name.endsWith(".json")) continue;
    try {
      const text = item.textSync();
      const parsed = unpackCharts(text);
      Object.assign(merged, parsed);
    } catch {
      /* Skip unreadable cache fragment without aborting remaining charts. */
    }
  }
  return merged;
}

function nativeWriteCharts(accountId: string, charts: ChartCache): void {
  const dir = accountChartDir(accountId);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  const desiredFiles = new Map<string, ChartCache>();
  for (const [chartKey, entry] of Object.entries(charts)) {
    desiredFiles.set(`${safeSegment(chartKey)}.json`, { [chartKey]: entry });
  }
  for (const existing of dir.list()) {
    if (existing instanceof File && !desiredFiles.has(existing.name)) {
      try {
        existing.delete();
      } catch {
        /* Best-effort stale cache removal. */
      }
    }
  }
  for (const [fileName, single] of desiredFiles) {
    const file = new File(dir, fileName);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(packCharts(single));
  }
}

function nativeClearCharts(accountId: string): void {
  const dir = accountChartDir(accountId);
  if (dir.exists) {
    dir.delete();
  }
}

function openChartDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb-open"));
  });
}

async function idbGet(storageKey: string): Promise<string | null> {
  const db = await openChartDb();
  try {
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(storageKey);
      req.onsuccess = () =>
        resolve(typeof req.result === "string" ? req.result : null);
      req.onerror = () => reject(req.error ?? new Error("idb-get"));
    });
  } finally {
    db.close();
  }
}

async function idbSet(storageKey: string, value: string): Promise<void> {
  const db = await openChartDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, storageKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("idb-set"));
      tx.onabort = () => reject(tx.error ?? new Error("idb-abort"));
    });
  } finally {
    db.close();
  }
}

async function idbDelete(storageKey: string): Promise<void> {
  const db = await openChartDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(storageKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("idb-delete"));
      tx.onabort = () => reject(tx.error ?? new Error("idb-abort"));
    });
  } finally {
    db.close();
  }
}

export const workoutChartKey = (start: string, end: string) =>
  `${start}/${end}`;
export function peekChart(accountId: string, chart: string) {
  return memory.get(accountId)?.[chart] ?? null;
}
export async function readChartCache(accountId: string): Promise<ChartCache> {
  if (memory.has(accountId)) return memory.get(accountId)!;
  const storageKey = key(accountId);
  try {
    if (isNativeFileCacheEnabled()) {
      let result = nativeReadCharts(accountId);
      if (Object.keys(result).length === 0) {
        try {
          const legacy = await AsyncStorage.getItem(storageKey);
          if (legacy) {
            result = unpackCharts(legacy);
            nativeWriteCharts(accountId, result);
          }
          if (legacy !== null) await AsyncStorage.removeItem(storageKey);
        } catch {
          try {
            await AsyncStorage.removeItem(storageKey);
          } catch {}
        }
      }
      memory.set(accountId, result);
      return result;
    }
    let raw: string | null = null;
    if (hasIndexedDb()) {
      try {
        raw = await idbGet(storageKey);
      } catch {
        raw = null;
      }
      if (raw === null) {
        const legacy = await AsyncStorage.getItem(storageKey);
        if (legacy) {
          raw = legacy;
          try {
            await idbSet(storageKey, legacy);
            await AsyncStorage.removeItem(storageKey);
          } catch {}
        }
      }
    } else {
      raw = await AsyncStorage.getItem(storageKey);
    }
    const result = unpackCharts(raw);
    memory.set(accountId, result);
    return result;
  } catch {
    return {};
  }
}
export async function saveChartCache(accountId: string, charts: ChartCache) {
  const storageKey = key(accountId);
  memory.set(accountId, charts);
  if (isNativeFileCacheEnabled()) {
    nativeWriteCharts(accountId, charts);
    try {
      await AsyncStorage.removeItem(storageKey);
    } catch {}
    return;
  }
  const packed = packCharts(charts);
  if (hasIndexedDb()) {
    await idbSet(storageKey, packed);
    try {
      await AsyncStorage.removeItem(storageKey);
    } catch {}
    return;
  }
  await AsyncStorage.setItem(storageKey, packed);
}
export async function clearChartCache(accountId: string) {
  const storageKey = key(accountId);
  memory.delete(accountId);
  if (isNativeFileCacheEnabled()) {
    try {
      nativeClearCharts(accountId);
    } catch {}
  }
  if (hasIndexedDb()) {
    try {
      await idbDelete(storageKey);
    } catch {}
  }
  await AsyncStorage.removeItem(storageKey);
}
