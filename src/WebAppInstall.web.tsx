import React, { useEffect, useState } from "react";
import { activeSession } from "./model";
import { useStore, useStoreActions } from "./store";
import { Button, C, Panel, Row, T } from "./ui";
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
let deferredInstall: InstallEvent | null = null;
let waitingWorker: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
// Capture the install event before Profile is opened.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstall = event as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredInstall = null;
    notify();
  });
}
export function WebAppRuntime() {
  useEffect(() => {
    if (!window.isSecureContext || !("serviceWorker" in navigator)) return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let checkedAt = 0;
    const watched = new Map<ServiceWorker, () => void>();
    const inspect = () => {
      if (!active) return;
      const worker = registration?.waiting;
      if (
        worker &&
        worker.state === "installed" &&
        navigator.serviceWorker.controller
      ) {
        waitingWorker = worker;
        notify();
      }
    };
    const watch = (worker: ServiceWorker | null | undefined) => {
      if (!worker || watched.has(worker)) return;
      const changed = () => {
        if (!active) return;
        // Use the worker itself: registration.waiting can lag this event.
        if (
          worker.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          waitingWorker = worker;
          notify();
        } else if (
          (worker.state === "redundant" || worker.state === "activated") &&
          waitingWorker === worker
        ) {
          waitingWorker = null;
          notify();
        }
        inspect();
      };
      watched.set(worker, changed);
      worker.addEventListener("statechange", changed);
      changed();
    };
    const found = () => watch(registration?.installing);
    const check = () => {
      inspect();
      if (
        !registration ||
        document.visibilityState === "hidden" ||
        !navigator.onLine ||
        Date.now() - checkedAt < 60_000
      )
        return;
      checkedAt = Date.now();
      void registration
        .update()
        .then(inspect)
        .catch(() => {});
    };
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, 60_000);
    void navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((value) => {
        if (!active) return;
        registration = value;
        inspect();
        found();
        registration.addEventListener("updatefound", found);
        check();
      })
      .catch(() => {
        /* Offline caching is optional; ordinary browser use still works. */
      });
    return () => {
      active = false;
      clearInterval(timer);
      registration?.removeEventListener("updatefound", found);
      watched.forEach((listener, worker) =>
        worker.removeEventListener("statechange", listener),
      );
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return null;
}
export function WebAppInstall({ disabled = false }: { disabled?: boolean }) {
  const { state, flush } = useStore();
  const updateBlocked = disabled || !!activeSession(state);
  const [, render] = useState(0);
  const [online, setOnline] = useState(true);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const update = () => render((value) => value + 1);
    const connection = () => setOnline(navigator.onLine);
    listeners.add(update);
    connection();
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    return () => {
      listeners.delete(update);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, []);
  const installed = window.matchMedia("(display-mode: standalone)").matches;
  async function install() {
    const event = deferredInstall;
    if (!event) return;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      setNotice(
        choice.outcome === "accepted"
          ? "Form & Fuel is being added to your home screen."
          : "You can install later from Chrome’s menu.",
      );
    } catch {
      setNotice("Use Chrome’s menu to install Form & Fuel.");
    }
    deferredInstall = null;
    notify();
  }
  async function update() {
    if (!waitingWorker || updateBlocked || !(await flush())) return;
    // Explicit update avoids reloading in the middle of a workout or unsaved form.
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.location.reload(),
      { once: true },
    );
    waitingWorker.postMessage({ type: "ACTIVATE_UPDATE" });
  }
  return (
    <Panel>
      <T kind="heading">
        {installed ? "Form & Fuel app" : "Install Form & Fuel"}
      </T>
      <T kind="small" style={{ color: C.muted }}>
        {installed
          ? "Installed on this device."
          : "Open the same app from your home screen. In Chrome, choose ⋮ → Add to Home screen → Install."}
      </T>
      {deferredInstall && !installed && (
        <Button
          label="Install app"
          primary
          disabled={disabled}
          onPress={() => void install()}
        />
      )}
      {!online && (
        <T kind="small">
          You’re offline. Keep logging on this device; Google sign-in and watch
          sync need internet.
        </T>
      )}
      {waitingWorker && (
        <Button
          label="Apply app update"
          disabled={updateBlocked}
          onPress={() => void update()}
        />
      )}
      {!!notice && <T kind="small">{notice}</T>}
    </Panel>
  );
}

export function WebUpdateNotice({ disabled = false }: { disabled?: boolean }) {
  const [, render] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { flush } = useStoreActions();
  useEffect(() => {
    const changed = () => render((v) => v + 1);
    listeners.add(changed);
    return () => {
      listeners.delete(changed);
    };
  }, []);
  if (!waitingWorker) return null;
  async function apply() {
    if (disabled || busy || !waitingWorker) return;
    setBusy(true);
    if (!(await flush())) {
      setError("Save failed. Retry before updating.");
      setBusy(false);
      return;
    }
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.location.reload(),
      { once: true },
    );
    waitingWorker?.postMessage({ type: "ACTIVATE_UPDATE" });
  }
  return (
    <Panel style={{ padding: 12, gap: 8 }}>
      <Row>
        <T kind="small">
          {disabled
            ? "Update ready · finish editing or your workout"
            : "App update available"}
        </T>
        <Button
          compact
          label={busy ? "Updating…" : "Update now"}
          disabled={disabled || busy}
          onPress={() => void apply()}
        />
      </Row>
      {!!error && <T kind="small">{error}</T>}
    </Panel>
  );
}
