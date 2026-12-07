import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState as NativeAppState, Platform } from "react-native";
import { STORAGE_KEY } from "./model";
import { createWorkspace, WorkspaceSnapshot } from "./workspace";
import { readMobileCloud, writeMobileCloud } from "./cloud-storage";

type StoreActions = {
  dispatch: ReturnType<typeof createWorkspace>["dispatch"];
  retry: () => void;
  storageKey: string;
  flush: () => Promise<boolean>;
  flushCloud: () => Promise<boolean>;
  retryCloud: (onlyIfNeeded?: boolean) => Promise<void>;
  resolveCloud: (choice: "local" | "remote") => Promise<void>;
  importGuest: () => Promise<void>;
};
type Store = WorkspaceSnapshot & StoreActions;
const Context = createContext<Store | null>(null);
const ActionsContext = createContext<StoreActions | null>(null);
const WorkspaceContext = createContext<ReturnType<typeof createWorkspace> | null>(
  null,
);
export function StoreProvider({
  children,
  accountId,
}: {
  children: React.ReactNode;
  accountId?: string;
}) {
  const storageKey = accountId
    ? `${STORAGE_KEY}:account:${accountId}`
    : STORAGE_KEY;
  const [workspace] = useState(() =>
    createWorkspace({
      readLocal: () => AsyncStorage.getItem(storageKey),
      writeLocal: (raw) => AsyncStorage.setItem(storageKey, raw),
      backupBeforeCloud: (raw) =>
        AsyncStorage.setItem(`${storageKey}:before-cloud`, raw),
      ...(accountId
        ? {
            readGuest: () => AsyncStorage.getItem(STORAGE_KEY),
            remote: {
              read: () => readMobileCloud(accountId),
              write: (
                revision: number,
                state: Parameters<typeof writeMobileCloud>[2],
              ) => writeMobileCloud(accountId, revision, state),
            },
          }
        : {}),
    }),
  );
  const snapshot = useSyncExternalStore(
    workspace.subscribe,
    workspace.getSnapshot,
    workspace.getSnapshot,
  );
  useEffect(() => {
    void workspace.start();
    return () => {
      void workspace.flush().finally(() => workspace.dispose());
    };
  }, [workspace]);
  useEffect(() => {
    const sub = NativeAppState.addEventListener("change", (next) => {
      if (next === "active") {
        workspace.retry();
        if (accountId) void workspace.retryCloud(true);
      } else void workspace.flush();
    });
    if (Platform.OS !== "web" || typeof window === "undefined") {
      return () => sub.remove();
    }
    const onOnline = () => {
      workspace.retry();
      if (accountId) void workspace.retryCloud(true);
    };
    const onPageHide = () => {
      void workspace.flush();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      sub.remove();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [workspace, accountId]);
  const actions = useMemo<StoreActions>(
    () => ({
      dispatch: workspace.dispatch,
      retry: workspace.retry,
      storageKey,
      flush: workspace.flush,
      flushCloud: workspace.flushCloud,
      retryCloud: workspace.retryCloud,
      resolveCloud: workspace.resolveCloud,
      importGuest: workspace.importGuest,
    }),
    [workspace, storageKey],
  );
  const value = useMemo<Store>(
    () => ({
      ...snapshot,
      ...actions,
    }),
    [snapshot, actions],
  );
  return (
    <WorkspaceContext.Provider value={workspace}>
      <ActionsContext.Provider value={actions}>
        <Context.Provider value={value}>{children}</Context.Provider>
      </ActionsContext.Provider>
    </WorkspaceContext.Provider>
  );
}
export function useStore() {
  const value = useContext(Context);
  if (!value) throw Error("Missing StoreProvider");
  return value;
}
export function useStoreActions() {
  const actions = useContext(ActionsContext);
  if (!actions) throw Error("Missing StoreProvider");
  return actions;
}
export function useStoreSelector<T>(
  selector: (snapshot: WorkspaceSnapshot) => T,
): T {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw Error("Missing StoreProvider");
  return useSyncExternalStore(
    workspace.subscribe,
    () => selector(workspace.getSnapshot()),
    () => selector(workspace.getSnapshot()),
  );
}
