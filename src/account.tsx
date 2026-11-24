import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Image, View } from "react-native";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  auth,
  googleConfigured,
  googleSignIn,
  googleSignOut,
  previewOnly,
} from "./account-auth";
import { Button, C, Panel, Row, T } from "./ui";
import { useStore } from "./store";
import { clearChartCache } from "./heart-chart-cache";
import { forgetHealthAccess } from "./google-health-session";
import { emptyState } from "./model";
import { font } from "./typography";

type Account = {
  user: User | null;
  ready: boolean;
  busy: boolean;
  error: string;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};
const Context = createContext<Account | null>(null);
function friendly(error: unknown) {
  const e = error as { code?: string; message?: string };
  if (e.message === "ANDROID_GOOGLE_SETUP_REQUIRED")
    return "Android Google sign-in needs to be enabled in Firebase first. Your device records are safe.";
  if (
    e.code === "auth/popup-closed-by-user" ||
    e.code === "auth/cancelled-popup-request"
  )
    return "";
  if (e.code === "auth/unauthorized-domain")
    return "This preview address is not authorized for Google sign-in. Use the installed Android app.";
  if (e.code === "auth/network-request-failed")
    return "Connect to the internet and try signing in again.";
  if (e.code === "auth/popup-blocked")
    return "Allow the Google sign-in window in your browser and try again.";
  return "Google sign-in could not finish. Please try again. Device records have not changed.";
}
export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(previewOnly),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(
    () =>
      previewOnly
        ? undefined
        : onAuthStateChanged(
            auth,
            (next) => {
              setUser(next);
              setReady(true);
            },
            () => {
              setReady(true);
              setError(
                "Account connection is unavailable. You can keep using this device.",
              );
            },
          ),
    [],
  );
  const busyRef = useRef(false);
  const act = useCallback(async (action: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(friendly(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);
  const signIn = useCallback(() => act(googleSignIn), [act]);
  const signOut = useCallback(() => act(googleSignOut), [act]);
  const value = useMemo<Account>(
    () => ({ user, ready, busy, error, signIn, signOut }),
    [user, ready, busy, error, signIn, signOut],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAccount() {
  const account = useContext(Context);
  if (!account) throw Error("Missing account provider");
  return account;
}
const EMPTY_STATE_JSON = JSON.stringify(emptyState());

export function AccountPanel({
  disabled = false,
  onRecordsLoaded,
  compact = false,
}: {
  disabled?: boolean;
  onRecordsLoaded?: () => void;
  compact?: boolean;
}) {
  const { user, busy, error, signIn, signOut } = useAccount();
  const {
    state,
    saveStatus,
    cloudStatus,
    cloudMessage,
    hasConflict,
    flushCloud,
    retryCloud,
    resolveCloud,
    importGuest,
  } = useStore();
  const [working, setWorking] = useState(false),
    [notice, setNotice] = useState(""),
    [choice, setChoice] = useState<"local" | "remote" | null>(null);
  async function perform(action: () => Promise<unknown>) {
    if (working) return;
    setWorking(true);
    setNotice("");
    try {
      await action();
    } catch (e) {
      setNotice(
        (e as Error).message || "Please try again. Your device copy is safe.",
      );
    } finally {
      setWorking(false);
    }
  }
  async function leaveAccount() {
    if (!(await flushCloud()))
      throw Error(
        "Save on this device failed. Retry or export a backup before signing out.",
      );
    const uid = user?.uid;
    forgetHealthAccess();
    if (uid) {
      try {
        await clearChartCache(uid);
      } catch {
        /* Best-effort local chart cleanup on sign-out. */
      }
    }
    await signOut();
  }
  const isEmpty = useMemo(
    () => JSON.stringify(state) === EMPTY_STATE_JSON,
    [state],
  );
  if (compact)
    return (
      <Panel style={{ gap: 12, padding: 18 }}>
        <Row style={{ gap: 12, justifyContent: "flex-start" }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: C.raised,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {user?.photoURL ? (
              <Image
                source={{ uri: user.photoURL }}
                style={{ width: 48, height: 48 }}
                accessibilityLabel="Your Google profile photo"
              />
            ) : (
              <T kind="heading">
                {(user?.displayName || state.profile.name || "G")
                  .slice(0, 1)
                  .toUpperCase()}
              </T>
            )}
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <T style={{ fontFamily: font.semibold }}>
              {user?.displayName || state.profile.name || "Your account"}
            </T>
            <T kind="small" style={{ color: C.muted }}>
              {user?.email || "Saved on this device"}
            </T>
          </View>
        </Row>
        <Button
          compact
          primary={!user}
          label={
            busy
              ? "Connecting…"
              : user
                ? "Sign out of Google"
                : "Sign in with Google"
          }
          disabled={previewOnly || disabled || busy || working || state.sample}
          onPress={() => {
            void perform(user ? leaveAccount : signIn);
          }}
        />
        {user && (
          <T
            kind="small"
            style={{
              color: hasConflict || saveStatus === "error" ? C.error : C.muted,
            }}
          >
            {hasConflict
              ? "Review cloud copies in Connections."
              : saveStatus === "error"
                ? "Device save needs attention."
                : cloudStatus === "saved"
                  ? "Saved to your account"
                  : cloudStatus === "saving"
                    ? "Syncing…"
                    : "Saved on this device"}
          </T>
        )}
        {previewOnly && (
          <T kind="small" style={{ color: C.muted }}>
            Google sign-in is disabled in this preview.
          </T>
        )}
        {state.sample && (
          <T kind="small" style={{ color: C.muted }}>
            Sample workspace · sign-in unavailable
          </T>
        )}
        {!!(error || notice) && (
          <T accessibilityRole="alert" kind="small" style={{ color: C.error }}>
            {error || notice}
          </T>
        )}
      </Panel>
    );
  return (
    <Panel style={{ gap: 16 }}>
      <Row style={{ gap: 14, justifyContent: "flex-start" }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: C.raised,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {user?.photoURL ? (
            <Image
              source={{ uri: user.photoURL }}
              style={{ width: 52, height: 52 }}
              accessibilityLabel="Your Google profile photo"
            />
          ) : (
            <T kind="heading">
              {(user?.displayName || "G").slice(0, 1).toUpperCase()}
            </T>
          )}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T style={{ fontFamily: font.semibold }}>
            {user?.displayName || "Your Google account"}
          </T>
          <T kind="small" style={{ color: C.muted }}>
            {user?.email || "Sign in to keep a separate account workspace."}
          </T>
        </View>
      </Row>
      <Button
        primary={!user}
        disabled={previewOnly || disabled || busy || working || state.sample}
        label={
          busy
            ? "Connecting…"
            : user
              ? "Sign out of Google"
              : "Sign in with Google"
        }
        onPress={() => {
          void perform(user ? leaveAccount : signIn);
        }}
      />
      {previewOnly && (
        <T kind="small" style={{ color: C.muted }}>
          Preview only · Google sign-in is disabled on this temporary link.
        </T>
      )}
      {disabled && (
        <T kind="small" style={{ color: C.muted }}>
          Save your profile changes before switching accounts.
        </T>
      )}
      {state.sample && (
        <T kind="small" style={{ color: C.muted }}>
          Clear the sample workspace before signing in. Sample records stay
          local.
        </T>
      )}
      {!googleConfigured && (
        <T kind="small" style={{ color: C.muted }}>
          Android sign-in setup is pending.
        </T>
      )}
      {user && (
        <>
          <T
            kind="small"
            accessibilityLiveRegion="polite"
            style={{ color: hasConflict ? C.error : C.muted }}
          >
            {saveStatus === "error"
              ? "Device save needs attention"
              : cloudStatus === "saved"
                ? "App progress saved to your account"
                : cloudStatus === "saving"
                  ? "Saving app progress…"
                  : cloudStatus === "loading"
                    ? "Checking your cloud copy…"
                    : cloudMessage || "App progress is saved on this device."}
          </T>
          <T kind="small" style={{ color: C.muted }}>
            App and website records are currently separate.
          </T>
          {!hasConflict && (
            <Button
              compact
              disabled={working || disabled}
              label="Retry cloud save"
              onPress={() => {
                void perform(retryCloud);
              }}
            />
          )}
          {isEmpty && (
            <Button
              compact
              disabled={working || disabled}
              label="Import signed-out device records"
              onPress={() => {
                void perform(async () => {
                  await importGuest();
                  onRecordsLoaded?.();
                });
              }}
            />
          )}
          {hasConflict && (
            <View style={{ gap: 12 }}>
              <T kind="small">
                Your device and cloud have different records. Choose a copy to
                continue.
              </T>
              <Row
                style={{
                  flexWrap: "wrap",
                  justifyContent: "flex-start",
                  gap: 10,
                }}
              >
                <Button
                  compact
                  disabled={disabled || working}
                  label="Use device copy"
                  onPress={() => setChoice("local")}
                />
                <Button
                  compact
                  disabled={disabled || working}
                  label="Load cloud copy"
                  onPress={() => setChoice("remote")}
                />
              </Row>
              {choice && (
                <View style={{ gap: 12 }}>
                  <T kind="small">
                    {choice === "local"
                      ? "Replace the cloud copy with this device’s records?"
                      : "Replace this device’s records with the cloud copy?"}{" "}
                    A safety copy is kept on this device.
                  </T>
                  <Row style={{ gap: 10, justifyContent: "flex-start" }}>
                    <Button
                      compact
                      primary
                      disabled={working || disabled}
                      label="Confirm copy"
                      onPress={() => {
                        void perform(async () => {
                          await resolveCloud(choice);
                          setChoice(null);
                          if (choice === "remote") onRecordsLoaded?.();
                        });
                      }}
                    />
                    <Button
                      compact
                      label="Cancel"
                      onPress={() => setChoice(null)}
                    />
                  </Row>
                </View>
              )}
            </View>
          )}
        </>
      )}
      {!!notice && (
        <T kind="small" accessibilityRole="alert" style={{ color: C.error }}>
          {notice}
        </T>
      )}
      {!!error && (
        <T accessibilityRole="alert" kind="small" style={{ color: C.error }}>
          {error}
        </T>
      )}
    </Panel>
  );
}
