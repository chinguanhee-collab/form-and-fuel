import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { router, usePathname } from "expo-router";
import {
  BackHandler,
  Animated,
  AppState as NativeAppState,
  Keyboard,
  Platform,
  Image,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import {
  Activity,
  CalendarDays,
  Dumbbell,
  LayoutGrid,
  UserRound,
  Utensils,
} from "./icons";
import { CameraShutterBubble } from "./CameraShutterBubble";
import { StoreProvider, useStore } from "./store";
import { activeSession, localDate, Tab } from "./model";
import { Button, C, Row, T } from "./ui";
import { Editor, EditorView } from "./editors";
import { useReducedMotion } from "./motion";
import { AccountProvider, useAccount } from "./account";
import { HealthConnectProvider } from "./HealthConnect";
import { GoogleHealthAuto } from "./GoogleHealthAuto";
import { BiometricGate } from "./BiometricGate";
import { WebAppRuntime, WebUpdateNotice } from "./WebAppInstall";
import { font } from "./typography";
import {
  motionEase,
  motionSpringEase,
  motionTiming,
  recordTabTransition,
} from "./motion-tokens";

const navigationMotionCss = `
[data-motion-nav] { transition: background-color ${motionTiming.hover}ms ${motionEase}; }
[data-motion-nav]:focus-visible { outline: 2px solid ${C.ink}; outline-offset: -3px; }
[data-motion-nav] [data-nav-content] { transform: scale(1); transition: transform ${motionTiming.hover}ms ${motionSpringEase}; }
[data-nav-track] { position: absolute; pointer-events: none; inset: 6px 8px; }
[data-nav-track="rail"] { inset: 0; }
[data-nav-highlight] { position: absolute; border-radius: 999px; background: rgba(255, 255, 255, 0.14); transition: transform 300ms ${motionSpringEase}; }
[data-nav-track="rail"] [data-nav-highlight] { border-radius: 12px; background: rgba(255, 255, 255, 0.08); }
@media (prefers-reduced-motion: reduce) { [data-nav-highlight] { transition: none; } }
@media (hover: hover) and (pointer: fine) {
  [data-motion-nav]:hover [data-nav-content] { transform: scale(1.015); }
}
[data-motion-nav]:active [data-nav-content] { transform: scale(.97); transition-duration: ${motionTiming.press}ms; }
[data-motion-nav][data-motion-reduced="true"] *, [data-motion-nav][data-motion-reduced="true"] { transition: none !important; transform: none !important; }
@media (prefers-reduced-motion: reduce) {
  [data-motion-nav], [data-motion-nav] * { transition: none !important; }
  [data-motion-nav] [data-nav-content] { transform: none !important; }
}
`;
const tabs: Tab[] = ["Today", "Training", "Muscle", "Nutrition", "Progress"];
const navIcons = {
  Today: LayoutGrid,
  Training: Dumbbell,
  Muscle: Activity,
  Nutrition: Utensils,
  Progress: CalendarDays,
};
const routes: Record<
  Tab,
  "/" | "/training" | "/muscle" | "/nutrition" | "/progress"
> = {
  Today: "/",
  Training: "/training",
  Muscle: "/muscle",
  Nutrition: "/nutrition",
  Progress: "/progress",
};
const PreviewContext = createContext<null | {
  date: string;
  setDate: React.Dispatch<React.SetStateAction<string>>;
  today: string;
  setToday: React.Dispatch<React.SetStateAction<string>>;
  editor: Editor | null;
  setEditor: React.Dispatch<React.SetStateAction<Editor | null>>;
}>(null);
function navigateTab(tab: Tab) {
  recordTabTransition(tab);
  router.navigate(routes[tab]);
}
export function useAppNavigation() {
  const ui = useContext(PreviewContext);
  if (!ui) throw Error("Missing app navigation");
  return {
    date: ui.date,
    setDate: ui.setDate,
    today: ui.today,
    open: ui.setEditor,
    go: navigateTab,
  };
}
export function useToday(): string {
  return useContext(PreviewContext)?.today ?? localDate();
}
export function AppRoot({ children }: { children: React.ReactNode }) {
  const [date, setDate] = useState(localDate),
    [today, setToday] = useState(localDate),
    [editor, setEditor] = useState<Editor | null>(null);
  const [fonts, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const previewValue = useMemo(
    () => ({ date, setDate, today, setToday, editor, setEditor }),
    [date, today, editor],
  );
  if (!fonts && !fontError)
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View
          style={{
            flex: 1,
            backgroundColor: C.bg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <T>Opening Form & Fuel…</T>
        </View>
      </SafeAreaProvider>
    );
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <WebAppRuntime />
      <AccountProvider>
        <AccountWorkspace>
          <PreviewContext.Provider value={previewValue}>
            {children}
          </PreviewContext.Provider>
        </AccountWorkspace>
      </AccountProvider>
    </SafeAreaProvider>
  );
}
function AccountWorkspace({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAccount();
  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          padding: 24,
          justifyContent: "center",
        }}
      >
        <T>Opening your workspace…</T>
      </View>
    );
  return (
    <StoreProvider key={user?.uid ?? "guest"} accountId={user?.uid}>
      <HealthConnectProvider>
        <GoogleHealthAuto />
        {children}
      </HealthConnectProvider>
    </StoreProvider>
  );
}
export default function Shell({ children }: { children: React.ReactNode }) {
  const ui = useContext(PreviewContext)!;
  const { date, setDate, setToday, editor, setEditor } = ui;
  const pathname = usePathname();
  const tab = tabs.find((t) => routes[t] === pathname) ?? "Today",
    setTab = navigateTab;
  const { state, ready, localReady, error, saveStatus, cloudStatus, retry } =
      useStore(),
    { width } = useWindowDimensions();
  const desktop = width >= 1100;
  const localAvailable = ready || !!localReady;
  const reduced = useReducedMotion();
  const [navBarWidth, setNavBarWidth] = useState(0);
  const [stageDepth] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (Platform.OS === "web") return;
    stageDepth.stopAnimation();
    if (reduced || desktop) {
      stageDepth.setValue(0);
      return;
    }
    Animated.spring(stageDepth, {
      toValue: editor ? 1 : 0,
      tension: 165,
      friction: 17,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [editor, desktop, reduced, stageDepth]);
  const [androidKeyboardOpen, setAndroidKeyboardOpen] = useState(false);
  const { user } = useAccount();
  const editorRef = useRef(editor);
  const backCloseRef = useRef<(() => boolean) | null>(null);
  const pushedHistory = useRef(false);
  const closingFromPop = useRef(false);
  const registerBackClose = useCallback(
    (handler: (() => boolean) | null) => {
      backCloseRef.current = handler;
    },
    [],
  );
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    if (editor && !pushedHistory.current) {
      window.history.pushState({ ffEditor: true }, "");
      pushedHistory.current = true;
    } else if (!editor) {
      if (closingFromPop.current) {
        closingFromPop.current = false;
        pushedHistory.current = false;
      } else if (pushedHistory.current && window.history.state?.ffEditor) {
        pushedHistory.current = false;
        window.history.back();
      }
    }
  }, [editor]);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onPop = () => {
      if (editorRef.current) {
        if (backCloseRef.current) {
          const closed = backCloseRef.current();
          if (closed) {
            closingFromPop.current = true;
            pushedHistory.current = false;
          } else {
            window.history.pushState({ ffEditor: true }, "");
            pushedHistory.current = true;
          }
          return;
        }
        closingFromPop.current = true;
        pushedHistory.current = false;
        setEditor(null);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [setEditor]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (editor) {
        // A native Modal receives the back event first and runs its form guard.
        return true;
      }
      if (tab !== "Today") {
        setTab("Today");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [editor, tab, setEditor, setTab]);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const showSub = Keyboard.addListener("keyboardDidShow", () => {
      setAndroidKeyboardOpen(true);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setAndroidKeyboardOpen(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  useEffect(() => {
    let previous = localDate();
    let midnightTimer: ReturnType<typeof setTimeout> | null = null;
    const checkDay = () => {
      const currentDay = localDate();
      if (currentDay !== previous) {
        const old = previous;
        setDate((d) => (d === old ? currentDay : d));
        setToday(currentDay);
        previous = currentDay;
      }
      if (midnightTimer) clearTimeout(midnightTimer);
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      );
      midnightTimer = setTimeout(
        checkDay,
        Math.max(1000, nextMidnight.getTime() - now.getTime()),
      );
    };
    checkDay();
    const sub = NativeAppState.addEventListener("change", (next) => {
      if (next === "active") checkDay();
    });
    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      sub.remove();
    };
  }, [setDate, setToday]);
  const avatar = state.profile.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
  const liveSession = activeSession(state);
  const liveDone = liveSession
    ? liveSession.sets.filter((s) => s.complete).length
    : 0;
  const showBanner =
    state.sample || saveStatus === "error" || cloudStatus === "conflict";
  return (
    <BiometricGate key={localAvailable ? "loaded" : "boot"}>
      <SafeAreaView
        style={{ flex: 1, backgroundColor: C.bg }}
        edges={["top", "left", "right", "bottom"]}
      >
      {Platform.OS === "web" &&
        React.createElement(
          "style",
          { "data-navigation-motion": true },
          navigationMotionCss,
        )}
      <Animated.View
        style={[
          { flex: 1, flexDirection: desktop ? "row" : "column" },
          Platform.OS === "web"
            ? ({
                transition: reduced
                  ? "none"
                  : "transform 280ms cubic-bezier(0.34, 1.35, 0.64, 1)",
                transform:
                  !desktop && !reduced && editor
                    ? "scale(0.97) translateY(6px)"
                    : "none",
              } as any)
            : reduced || desktop
              ? undefined
              : {
                  transform: [
                    {
                      scale: stageDepth.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 0.97],
                      }),
                    },
                    {
                      translateY: stageDepth.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 6],
                      }),
                    },
                  ],
                },
        ]}
      >
        {desktop && (
          <View
            style={{
              width: 228,
              padding: 24,
              borderRightWidth: 1,
              borderRightColor: C.line,
              gap: 32,
            }}
          >
            <Brand />
            <View accessibilityRole="tablist" style={{ gap: 8 }}>
              {Platform.OS === "web" && <WebNavHighlight tab={tab} desktop />}
              {tabs.map((t) => (
                <NavItem
                  key={t}
                  tab={t}
                  active={tab === t}
                  onPress={() => setTab(t)}
                  desktop
                />
              ))}
            </View>
            <View style={{ flex: 1 }} />
            <T kind="small" style={{ color: C.muted }}>
              Form & Fuel{"\n"}
              {Platform.OS === "web" ? "Chrome app" : "Android preview"}
            </T>
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row
            style={{
              paddingHorizontal: desktop ? 36 : 20,
              paddingVertical: desktop ? 14 : 10,
              borderBottomWidth: 1,
              borderBottomColor: C.lineSubtle,
            }}
          >
            {desktop ? (
              <T kind="small" style={{ color: C.muted }}>
                {state.sample ? "Sample workspace" : "Personal workspace"} · on
                this device
              </T>
            ) : (
              <Brand />
            )}
            <Row style={{ gap: 8, flexShrink: 1 }}>
              {liveSession && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Resume ${liveSession.name}, ${liveDone} of ${liveSession.sets.length} sets`}
                  onPress={() =>
                    setEditor({
                      kind: "session",
                      date: liveSession.date,
                      id: liveSession.id,
                    })
                  }
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 10,
                    minHeight: 36,
                    maxWidth: 165,
                    borderRadius: 999,
                    backgroundColor: "rgba(61, 220, 151, 0.14)",
                    borderWidth: 1,
                    borderColor: "rgba(61, 220, 151, 0.42)",
                    opacity: pressed ? 0.78 : 1,
                  })}
                >
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: "#3ddc97",
                    }}
                  />
                  <T
                    kind="small"
                    numberOfLines={1}
                    style={{
                      color: "#3ddc97",
                      fontSize: 12,
                      fontFamily: font.semibold,
                      flexShrink: 1,
                    }}
                  >
                    {liveSession.name} · {liveDone}/{liveSession.sets.length}
                  </T>
                </Pressable>
              )}
              <Pressable
                {...(Platform.OS === "web"
                  ? { dataSet: { motionControl: "row" } }
                  : {})}
                accessibilityRole="button"
                accessibilityLabel={`Open your profile${saveStatus === "error" || cloudStatus === "conflict" ? " — sync needs attention" : saveStatus === "saving" || (user && cloudStatus === "saving") ? " — syncing" : ""}`}
                onPress={() => setEditor({ kind: "profile", date })}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  gap: 12,
                  alignItems: "center",
                  ...(Platform.OS === "web"
                    ? {}
                    : { opacity: pressed ? 0.7 : 1 }),
                  minHeight: 44,
                })}
              >
                {desktop && (
                  <T kind="small" style={{ color: C.muted }}>
                    {user?.displayName || state.profile.name || "Your profile"}
                  </T>
                )}
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    backgroundColor: C.raised,
                    borderWidth: 1,
                    borderColor: C.line,
                    alignItems: "center",
                    justifyContent: "center",
                    position: "relative",
                  }}
                >
                  {user?.photoURL ? (
                    <Image
                      source={{ uri: user.photoURL }}
                      style={{ width: 38, height: 38, borderRadius: 19 }}
                      accessibilityLabel="Your Google profile photo"
                    />
                  ) : avatar ? (
                    <T kind="small">{avatar}</T>
                  ) : (
                    <UserRound size={17} color={C.ink} />
                  )}
                  <View
                    pointerEvents="none"
                    testID="sync-status-dot"
                    style={{
                      position: "absolute",
                      right: -2,
                      bottom: -2,
                      width: 11,
                      height: 11,
                      borderRadius: 6,
                      borderWidth: 2,
                      borderColor: C.bg,
                      backgroundColor:
                        saveStatus === "error" || cloudStatus === "conflict"
                          ? C.error
                          : state.sample ||
                              saveStatus === "saving" ||
                              (user && cloudStatus !== "saved")
                            ? C.warning
                            : C.success,
                    }}
                  />
                </View>
              </Pressable>
            </Row>
          </Row>
          {showBanner && (
            <Row
              style={{
                justifyContent: "space-between",
                gap: 10,
                paddingHorizontal: desktop ? 36 : 20,
                paddingVertical: 6,
                backgroundColor: "rgba(255,255,255,0.03)",
                borderBottomWidth: 1,
                borderBottomColor: C.lineSubtle,
              }}
            >
              <Row style={{ gap: 8, flex: 1 }}>
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor:
                      saveStatus === "error" || cloudStatus === "conflict"
                        ? C.error
                        : C.warning,
                  }}
                />
                <T kind="small" style={{ color: C.muted, fontSize: 12, flex: 1 }}>
                  {state.sample
                    ? "Sample data · preview workspace"
                    : saveStatus === "error"
                      ? "Device save needs attention"
                      : "Cloud copy needs review"}
                </T>
              </Row>
              {state.sample ? (
                <Button
                  compact
                  variant="subtle"
                  label="Clear"
                  onPress={() => setEditor({ kind: "confirmReset", date })}
                />
              ) : cloudStatus === "conflict" ? (
                <Button
                  compact
                  variant="subtle"
                  label="Review"
                  onPress={() => setEditor({ kind: "profile", date })}
                />
              ) : null}
            </Row>
          )}
          {ready && (
            <WebUpdateNotice disabled={!!editor || !!activeSession(state)} />
          )}
          {!!error && (
            <Row style={{ padding: 16, backgroundColor: C.surface }}>
              <T
                accessibilityRole="alert"
                kind="small"
                style={{ color: C.error, flex: 1 }}
              >
                {error}
              </T>
              <Button label="Retry save" compact onPress={retry} />
            </Row>
          )}
          {!localAvailable ? (
            <View style={{ padding: 24 }}>
              <T>
                {error
                  ? "Saved data could not be opened. Retry to keep the original copy."
                  : "Loading your local records…"}
              </T>
            </View>
          ) : (
            <View style={{ flex: 1, minHeight: 0 }}>
              <ScreenErrorBoundary>{children}</ScreenErrorBoundary>
            </View>
          )}
          {localAvailable &&
            !editor &&
            !androidKeyboardOpen &&
            (tab === "Today" || tab === "Nutrition") && (
              <CameraShutterBubble
                date={date}
                desktop={desktop}
                onAction={(action) => {
                  if (action === "manual") setEditor({ kind: "meal", date });
                  else setEditor({ kind: "scanMeal", date, scanMode: action });
                }}
              />
            )}
          {!desktop && !androidKeyboardOpen && (
            <View
              accessibilityRole="tablist"
              testID="bottom-navigation-pill"
              onLayout={(event) => {
                const nextW = Math.round(event.nativeEvent.layout.width);
                if (nextW > 0 && nextW !== navBarWidth) setNavBarWidth(nextW);
              }}
              style={{
                flexDirection: "row",
                position: "absolute",
                bottom: 10,
                zIndex: 10,
                alignSelf: "center",
                width: "94%",
                maxWidth: 520,
                flexShrink: 0,
                borderColor: C.line,
                borderWidth: 1,
                borderRadius: 999,
                backgroundColor: "#191919",
                paddingVertical: 6,
                paddingHorizontal: 8,
              }}
            >
              {Platform.OS === "web" ? (
                <WebNavHighlight tab={tab} />
              ) : (
                <NativeNavHighlight
                  index={tabs.indexOf(tab)}
                  count={tabs.length}
                  barWidth={navBarWidth}
                />
              )}
              {tabs.map((t) => (
                <NavItem
                  key={t}
                  tab={t}
                  active={tab === t}
                  onPress={() => setTab(t)}
                />
              ))}
            </View>
          )}
        </View>
      </Animated.View>
      {editor && (
        <EditorView
          key={`${editor.kind}:${editor.id ?? "new"}:${editor.date}`}
          editor={editor}
          onClose={() => setEditor(null)}
          onOpen={setEditor}
          onRegisterBackClose={registerBackClose}
        />
      )}
    </SafeAreaView>
    </BiometricGate>
  );
}
function Brand() {
  return (
    <Row style={{ justifyContent: "flex-start", gap: 9 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: C.lineSubtle,
          overflow: "hidden",
          backgroundColor: C.surfaceSubtle,
        }}
      >
        <Image
          source={require("../assets/branding/form-fuel-icon.png")}
          accessible={false}
          testID="brand-logo"
          resizeMode="contain"
          style={{
            position: "absolute",
            width: 54,
            height: 54,
            left: -10,
            top: -10,
          }}
        />
      </View>
      <T
        style={{
          fontFamily: font.semibold,
          fontSize: 17,
          letterSpacing: -0.5,
        }}
      >
        form & fuel.
      </T>
    </Row>
  );
}
type NavItemProps = {
  tab: Tab;
  active: boolean;
  onPress: () => void;
  desktop?: boolean;
};
function NavItem(props: NavItemProps) {
  return Platform.OS === "web" ? (
    <WebNavItem {...props} />
  ) : (
    <NativeNavItem {...props} />
  );
}
function NativeNavHighlight({
  index,
  count,
  barWidth,
}: {
  index: number;
  count: number;
  barWidth: number;
}) {
  const reduced = useReducedMotion();
  const slotWidth = Math.max(0, (barWidth - 16) / count);
  const [x] = useState(() => new Animated.Value(index * slotWidth));
  const [stretch] = useState(() => new Animated.Value(1));
  const mounted = useRef(false);
  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = index * slotWidth;
    if (!mounted.current) {
      mounted.current = true;
      x.setValue(target);
      stretch.setValue(1);
      return;
    }
    x.stopAnimation();
    stretch.stopAnimation();
    if (reduced) {
      x.setValue(target);
      stretch.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.spring(x, {
        toValue: target,
        tension: 185,
        friction: 15,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.sequence([
        Animated.timing(stretch, {
          toValue: 1.18,
          duration: 95,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.spring(stretch, {
          toValue: 1,
          tension: 220,
          friction: 12,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    ]).start();
  }, [index, slotWidth, reduced, x, stretch]);

  if (slotWidth <= 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 6,
        bottom: 6,
        left: 8,
        width: slotWidth,
        borderRadius: 999,
        backgroundColor: "#303030",
        transform: [
          { translateX: x },
          { scaleX: stretch },
          {
            scaleY: stretch.interpolate({
              inputRange: [1, 1.18],
              outputRange: [1, 0.92],
            }),
          },
        ],
      }}
    />
  );
}

function WebNavHighlight({
  tab,
  desktop = false,
}: {
  tab: Tab;
  desktop?: boolean;
}) {
  const index = tabs.indexOf(tab);
  const reduced = useReducedMotion();
  const innerRef = useRef<HTMLDivElement | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const el = innerRef.current;
    if (!el || desktop || reduced || !el.animate) return;
    const anim = el.animate(
      [
        { transform: "scaleX(1) scaleY(1)" },
        { transform: "scaleX(1.18) scaleY(0.91)", offset: 0.38 },
        { transform: "scaleX(1) scaleY(1)" },
      ],
      { duration: 280, easing: motionSpringEase },
    );
    return () => anim.cancel();
  }, [index, desktop, reduced]);

  return React.createElement(
    "div",
    { "aria-hidden": true, "data-nav-track": desktop ? "rail" : "bar" },
    React.createElement(
      "div",
      {
        "data-nav-highlight": true,
        style: desktop
          ? {
              width: "100%",
              height: `calc((100% - ${(tabs.length - 1) * 8}px) / ${tabs.length})`,
              transform: `translateY(calc(${index * 100}% + ${index * 8}px))`,
            }
          : {
              width: `${100 / tabs.length}%`,
              height: "100%",
              backgroundColor: "transparent",
              transform: `translateX(${index * 100}%)`,
            },
      },
      desktop
        ? null
        : React.createElement("div", {
            ref: innerRef,
            style: {
              width: "100%",
              height: "100%",
              borderRadius: 999,
              background: "rgba(255, 255, 255, 0.14)",
            },
          }),
    ),
  );
}
function WebNavItem({ tab, active, onPress, desktop = false }: NavItemProps) {
  const Icon = navIcons[tab];
  const reduced = useReducedMotion();
  return React.createElement(
    "button",
    {
      type: "button",
      role: "tab",
      "aria-label": tab,
      "aria-selected": active,
      "data-motion-nav": true,
      "data-motion-reduced": reduced ? "true" : "false",
      onClick: onPress,
      style: {
        appearance: "none",
        border: 0,
        font: "inherit",
        color: "inherit",
        cursor: "pointer",
        WebkitTapHighlightColor: "transparent",
        userSelect: "none",
        touchAction: "manipulation",
        display: "flex",
        position: "relative",
        boxSizing: "border-box",
        flex: desktop ? undefined : 1,
        flexDirection: desktop ? "row" : "column",
        minHeight: desktop ? 50 : 60,
        alignItems: "center",
        justifyContent: desktop ? "flex-start" : "center",
        gap: desktop ? 12 : 6,
        padding: desktop ? "0 12px" : 0,
        borderRadius: desktop ? 8 : 999,
        backgroundColor: "transparent",
      },
    },
    <View
      {...{ dataSet: { navContent: "true" } }}
      style={{
        zIndex: 1,
        alignItems: "center",
        gap: 6,
        flexDirection: desktop ? "row" : "column",
      }}
    >
      <Icon
        size={21}
        strokeWidth={active ? 2 : 1.6}
        color={active ? C.ink : C.faint}
      />
      <T
        kind={desktop ? "body" : "small"}
        style={{
          color: active ? C.ink : C.faint,
          fontFamily: active ? font.semibold : font.regular,
          fontSize: desktop ? 14 : 12,
        }}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
      >
        {tab}
      </T>
    </View>,
  );
}
function NativeNavItem({
  tab,
  active,
  onPress,
  desktop = false,
}: {
  tab: Tab;
  active: boolean;
  onPress: () => void;
  desktop?: boolean;
}) {
  const Icon = navIcons[tab];
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => () => scale.stopAnimation(), [scale]);
  useEffect(() => {
    if (reduced) {
      scale.stopAnimation();
      scale.setValue(1);
    }
  }, [reduced, scale]);
  useEffect(() => {
    if (!active || reduced || desktop) return;
    scale.stopAnimation();
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.07,
        duration: 95,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 230,
        friction: 13,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    ]).start();
  }, [active, reduced, desktop, scale]);
  function press(toValue: number) {
    scale.stopAnimation();
    if (reduced) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue,
      speed: 35,
      bounciness: 1,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    }).start();
  }
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      {...(Platform.OS === "web" ? { "aria-selected": active } : {})}
      accessibilityLabel={tab}
      onPress={onPress}
      onPressIn={() => !reduced && press(0.94)}
      onPressOut={() => press(1)}
      style={({ pressed }) => ({
        flex: desktop ? undefined : 1,
        flexDirection: desktop ? "row" : "column",
        minHeight: desktop ? 50 : 60,
        alignItems: "center",
        justifyContent: desktop ? "flex-start" : "center",
        gap: desktop ? 12 : 6,
        paddingHorizontal: desktop ? 12 : 0,
        borderRadius: desktop ? 8 : 999,
        backgroundColor: pressed
          ? "#222222"
          : active && desktop
            ? "#1c1c1c"
            : "transparent",
      })}
    >
      <Animated.View
        style={{
          zIndex: 1,
          alignItems: "center",
          gap: 6,
          flexDirection: desktop ? "row" : "column",
          transform: [{ scale }],
        }}
      >
        <Icon
          size={21}
          strokeWidth={active ? 2 : 1.6}
          color={active ? C.ink : C.faint}
        />
        <T
          kind={desktop ? "body" : "small"}
          style={{
            color: active ? C.ink : C.faint,
            fontFamily: active ? font.semibold : font.regular,
            fontSize: desktop ? 14 : 12,
          }}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
        >
          {tab}
        </T>
      </Animated.View>
    </Pressable>
  );
}

class ScreenErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean; revision: number }
> {
  state = { failed: false, revision: 0 };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <View style={{ padding: 24, gap: 16 }}>
          <T kind="title">This view needs to reopen</T>
          <T>Your saved records are still on this device.</T>
          <Button
            label="Reopen view"
            onPress={() =>
              this.setState(({ revision }) => ({
                failed: false,
                revision: revision + 1,
              }))
            }
          />
        </View>
      );
    return (
      <React.Fragment key={this.state.revision}>
        {this.props.children}
      </React.Fragment>
    );
  }
}
