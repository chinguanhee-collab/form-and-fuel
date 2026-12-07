import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, View } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { Lock } from "./icons";
import { useStoreSelector } from "./store";
import { Button, C, Panel, T } from "./ui";

const RELOCK_BACKGROUND_MS = 30_000;

export function BiometricGate({ children }: { children: React.ReactNode }) {
  const enabled = useStoreSelector(
    (s) => s.state.preferences?.biometricLock === true,
  );
  const [locked, setLocked] = useState(
    () => Platform.OS !== "web" && enabled,
  );
  const [authenticating, setAuthenticating] = useState(false);
  const [authError, setAuthError] = useState("");
  const backgroundedAt = useRef<number | null>(null);
  const promptedOnce = useRef(false);

  const unlock = useCallback(async () => {
    if (Platform.OS === "web" || authenticating) return;
    setAuthenticating(true);
    setAuthError("");
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = hasHardware
        ? await LocalAuthentication.isEnrolledAsync()
        : false;
      if (!hasHardware || !enrolled) {
        setLocked(false);
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock Form & Fuel",
        fallbackLabel: "Use device passcode",
        cancelLabel: "Cancel",
      });
      if (res.success) {
        setLocked(false);
        setAuthError("");
      } else {
        setAuthError("Authentication was cancelled. Tap Unlock to retry.");
      }
    } catch {
      setAuthError("Could not verify biometrics on this device.");
    } finally {
      setAuthenticating(false);
    }
  }, [authenticating]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (next) => {
      if (!enabled) return;
      if (next === "background" || next === "inactive") {
        if (backgroundedAt.current === null) {
          backgroundedAt.current = Date.now();
        }
      } else if (next === "active") {
        const elapsed =
          backgroundedAt.current !== null
            ? Date.now() - backgroundedAt.current
            : 0;
        backgroundedAt.current = null;
        if (elapsed >= RELOCK_BACKGROUND_MS) {
          promptedOnce.current = false;
          setLocked(true);
        }
      }
    });
    return () => sub.remove();
  }, [enabled]);

  useEffect(() => {
    if (Platform.OS === "web" || !enabled || !locked || promptedOnce.current) {
      return;
    }
    promptedOnce.current = true;
    const id = setTimeout(() => {
      void unlock();
    }, 0);
    return () => clearTimeout(id);
  }, [enabled, locked, unlock]);

  if (Platform.OS === "web" || !enabled || !locked) {
    return <>{children}</>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Panel
          style={{
            width: "100%",
            maxWidth: 360,
            padding: 24,
            borderRadius: 24,
            alignItems: "center",
            gap: 14,
          }}
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: C.raised,
              borderWidth: 1,
              borderColor: C.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Lock size={24} color={C.ink} />
          </View>
          <T kind="heading" style={{ textAlign: "center" }}>
            Form & Fuel is locked
          </T>
          <T kind="small" style={{ color: C.muted, textAlign: "center" }}>
            Unlock with your fingerprint, face, or device passcode to view your
            training and health records.
          </T>
          {authError ? (
            <T kind="small" style={{ color: C.error, textAlign: "center" }}>
              {authError}
            </T>
          ) : null}
          <Button
            primary
            fullWidth
            label={authenticating ? "Unlocking…" : "Unlock"}
            disabled={authenticating}
            onPress={() => void unlock()}
          />
        </Panel>
      </View>
    </View>
  );
}
