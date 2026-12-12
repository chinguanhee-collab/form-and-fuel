import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  useWindowDimensions,
} from "react-native";
import { X, ChevronLeft, ChevronRight, CalendarDays } from "./icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { shiftDate, validDate } from "./model";
import { metricPalette } from "./metric-palette";
import { useReducedMotion } from "./motion";
import { computeAndroidSheetBottomInset } from "./sheet-keyboard-core";
import { font } from "./typography";
import { exitSurface, useSurfaceTransition } from "./MotionSurface";
import { motionTiming } from "./motion-tokens";

function usePressFeedback(disabled = false) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [rippleScale] = useState(() => new Animated.Value(0.2));
  const [rippleOpacity] = useState(() => new Animated.Value(0));
  useEffect(
    () => () => {
      scale.stopAnimation();
      rippleScale.stopAnimation();
      rippleOpacity.stopAnimation();
    },
    [scale, rippleScale, rippleOpacity],
  );
  useEffect(() => {
    if (reduced || disabled) {
      scale.stopAnimation();
      scale.setValue(1);
      rippleScale.stopAnimation();
      rippleOpacity.stopAnimation();
      rippleOpacity.setValue(0);
    }
  }, [disabled, reduced, scale, rippleScale, rippleOpacity]);
  const animate = (value: number) => {
    if (Platform.OS === "web" || reduced || disabled) return;
    scale.stopAnimation();
    if (value < 1) {
      Animated.timing(scale, {
        toValue: value,
        duration: motionTiming.press,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    } else if (value === 1) {
      Animated.spring(scale, {
        toValue: 1,
        tension: 260,
        friction: 14,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    } else {
      Animated.timing(scale, {
        toValue: value,
        duration: motionTiming.hover,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    }
  };
  const triggerRipple = () => {
    if (reduced || disabled) return;
    rippleScale.stopAnimation();
    rippleOpacity.stopAnimation();
    rippleScale.setValue(0.25);
    rippleOpacity.setValue(0.26);
    Animated.parallel([
      Animated.timing(rippleScale, {
        toValue: 1.6,
        duration: 340,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
      Animated.timing(rippleOpacity, {
        toValue: 0,
        duration: 340,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    ]).start();
  };
  return {
    scale,
    rippleScale,
    rippleOpacity,
    reduced,
    onPressIn: () => {
      animate(0.94);
      triggerRipple();
    },
    onPressOut: () => animate(1),
    onHoverIn: () => animate(1.025),
    onHoverOut: () => animate(1),
  };
}
export const C = {
  bg: "#080808",
  surfaceSubtle: "#121212",
  surface: "#171717",
  raised: "#232323",
  ink: "#f5f5f3",
  muted: "#a8a8a4",
  faint: "#7d7d79",
  lineSubtle: "rgba(255,255,255,0.08)",
  line: "rgba(255,255,255,0.14)",
  lineStrong: "rgba(255,255,255,0.24)",
  accent: "#f2777e",
  error: "#ff9ba1",
  success: metricPalette.protein,
  warning: metricPalette.nutrition,
};
export const R = {
  xs: 4,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  sheetMobile: 28,
  pill: 999,
};
export function T({
  children,
  kind = "body",
  style,
  ...props
}: React.ComponentProps<typeof Text> & {
  kind?: "body" | "small" | "title" | "heading" | "number";
}) {
  return (
    <Text {...props} style={[styles.text, styles[kind], style]}>
      {children}
    </Text>
  );
}
export function Button({
  label,
  onPress,
  primary = false,
  variant,
  disabled = false,
  selected,
  icon,
  compact = false,
  testID,
  accessibilityLabel,
  fullWidth = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  variant?: "primary" | "secondary" | "subtle" | "ghost" | "danger";
  disabled?: boolean;
  selected?: boolean;
  icon?: React.ReactNode;
  compact?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  fullWidth?: boolean;
}) {
  const { scale, rippleScale, rippleOpacity, reduced, ...feedback } =
    usePressFeedback(disabled);
  const resolved = variant ?? (primary ? "primary" : "secondary");
  const isPrimary = resolved === "primary";
  const isSubtle = resolved === "subtle";
  const isGhost = resolved === "ghost";
  const isDanger = resolved === "danger";
  return (
    <Animated.View
      style={{
        transform: [{ scale }],
        alignSelf: fullWidth ? "stretch" : "flex-start",
        maxWidth: "100%",
        flexShrink: 1,
      }}
    >
      <Pressable
        {...(Platform.OS === "web"
          ? { dataSet: { motionControl: "button" } }
          : {})}
        testID={testID}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityRole="button"
        accessibilityState={{ disabled, selected }}
        {...(Platform.OS === "web" && selected != null
          ? { "aria-pressed": selected }
          : {})}
        onPress={onPress}
        disabled={disabled}
        {...feedback}
        style={({ pressed }) => [
          styles.button,
          compact && { paddingHorizontal: 14, minHeight: 44 },
          isSubtle && {
            backgroundColor: C.raised,
            borderColor: "transparent",
          },
          isGhost && {
            backgroundColor: "transparent",
            borderColor: "transparent",
            paddingHorizontal: 10,
          },
          isDanger && {
            backgroundColor: "rgba(242,119,126,0.12)",
            borderColor: "rgba(242,119,126,0.36)",
          },
          selected && {
            backgroundColor: "rgba(242,119,126,0.16)",
            borderColor: "#F2777E",
            borderWidth: 1.5,
          },
          isPrimary && { backgroundColor: C.ink, borderColor: C.ink },
          disabled && {
            backgroundColor: C.surfaceSubtle,
            borderColor: C.lineSubtle,
            opacity: 0.5,
          },
          pressed && { opacity: 0.8 },
          { overflow: "hidden", position: "relative" },
        ]}
      >
        {!reduced && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              width: 96,
              height: 96,
              borderRadius: 999,
              backgroundColor: isPrimary
                ? "rgba(8,8,8,0.16)"
                : "rgba(255,255,255,0.22)",
              opacity: rippleOpacity,
              transform: [{ scale: rippleScale }],
            }}
          />
        )}
        {icon}
        <T
          style={[
            styles.buttonText,
            compact && { fontSize: 13.5 },
            { flexShrink: 1, textAlign: "center" },
            {
              color: disabled
                ? C.faint
                : isPrimary
                  ? C.bg
                  : isDanger
                    ? C.error
                    : selected
                      ? "#FFE4E6"
                      : isGhost
                        ? C.muted
                        : C.ink,
            },
            selected && !isPrimary && !disabled && { fontFamily: font.semibold },
          ]}
        >
          {label}
        </T>
      </Pressable>
    </Animated.View>
  );
}
export function IconButton({
  label,
  onPress,
  children,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const {
    scale,
    rippleScale: _rs,
    rippleOpacity: _ro,
    reduced: _r,
    ...feedback
  } = usePressFeedback(disabled);
  return (
    <Animated.View style={{ transform: [{ scale }], flexShrink: 0 }}>
      <Pressable
        {...(Platform.OS === "web"
          ? { dataSet: { motionControl: "button" } }
          : {})}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        {...feedback}
        style={({ pressed }) => [
          styles.iconButton,
          disabled && { opacity: 0.5 },
          pressed && { backgroundColor: C.raised },
        ]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
export function Panel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: any;
}) {
  return <View style={[styles.panel, style]}>{children}</View>;
}
export function Row({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: any;
}) {
  return <View style={[styles.row, style]}>{children}</View>;
}
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 16 }}>
      <Row style={{ flexWrap: "wrap" }}>
        <T
          accessibilityRole="header"
          kind="heading"
          style={{ flexGrow: 1, flexShrink: 1 }}
        >
          {title}
        </T>
        {action}
      </Row>
      {children}
    </View>
  );
}
export function Field({
  label,
  grid = false,
  hideLabel = false,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { label: string; grid?: boolean; hideLabel?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        gap: 8,
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: grid ? 120 : "auto",
        minWidth: 0,
      }}
    >
      {!hideLabel && (
        <T kind="small" style={{ color: focused ? C.ink : C.muted }}>
          {label}
        </T>
      )}
      <TextInput
        {...props}
        accessibilityLabel={label}
        keyboardAppearance="dark"
        cursorColor={C.accent}
        selectionColor={C.accent}
        placeholderTextColor={C.faint}
        textAlignVertical={
          props.textAlignVertical ?? (props.multiline ? "top" : "center")
        }
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          focused && { borderColor: C.ink, backgroundColor: "#2a2a2a" },
          props.style,
        ]}
      />
    </View>
  );
}
export function ErrorText({ message }: { message: string }) {
  return message ? (
    <T accessibilityRole="alert" style={{ color: C.error }}>
      {message}
    </T>
  ) : null;
}
export function Empty({
  message,
  action,
}: {
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <View
      style={{
        gap: 12,
        paddingVertical: 20,
        paddingHorizontal: 16,
        borderRadius: 18,
        backgroundColor: "rgba(255,255,255,0.025)",
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: C.lineSubtle,
      }}
    >
      <T style={{ color: C.muted }}>{message}</T>
      {action}
    </View>
  );
}
type SheetSlots = {
  setFooter: (node: React.ReactNode) => void;
  setFlashRed: (active: boolean) => void;
};
const SheetSlotsContext = createContext<SheetSlots | null>(null);

export function useSheetFooter(node: React.ReactNode) {
  const slots = useContext(SheetSlotsContext);
  useEffect(() => {
    slots?.setFooter(node);
  }, [slots, node]);
  useEffect(() => {
    return () => {
      slots?.setFooter(null);
    };
  }, [slots]);
}

export function useSheetRedFlash(active: boolean) {
  const slots = useContext(SheetSlotsContext);
  useEffect(() => {
    slots?.setFlashRed(active);
  }, [slots, active]);
  useEffect(() => {
    return () => {
      slots?.setFlashRed(false);
    };
  }, [slots]);
}

function SheetRedFlashOverlay({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    pulse.stopAnimation();
    if (!active) {
      pulse.setValue(0);
      return;
    }
    if (reduced) {
      pulse.setValue(0.75);
      return;
    }
    if (Platform.OS === "web") return;
    pulse.setValue(0.15);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 460,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(pulse, {
          toValue: 0.14,
          duration: 490,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduced, pulse]);

  if (!active) return null;

  if (Platform.OS === "web") {
    return (
      <>
        {React.createElement(
          "style",
          null,
          `
            @keyframes ffSheetRedFlash {
              0%   { opacity: 0.14; }
              46%  { opacity: 1; }
              100% { opacity: 0.14; }
            }
          `,
        )}
        <View
          testID="workout-fullpage-red-flash"
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              zIndex: 1,
              backgroundColor: "rgba(220, 38, 38, 0.42)",
              ...(Platform.OS === "web"
                ? ({
                    backgroundImage:
                      "radial-gradient(circle at 50% 42%, rgba(239, 68, 68, 0.34) 0%, rgba(220, 38, 38, 0.64) 72%, rgba(185, 28, 28, 0.88) 100%)",
                    boxShadow: "inset 0 0 46px 12px rgba(239, 68, 68, 0.9)",
                    animation: reduced
                      ? "none"
                      : "ffSheetRedFlash 0.95s ease-in-out infinite",
                    opacity: reduced ? 0.8 : 1,
                  } as any)
                : {}),
            },
          ]}
        />
      </>
    );
  }

  return (
    <Animated.View
      testID="workout-fullpage-red-flash"
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          zIndex: 1,
          backgroundColor: "rgba(220, 38, 38, 0.56)",
          borderWidth: 4,
          borderColor: "rgba(239, 68, 68, 0.95)",
          opacity: pulse,
        },
      ]}
    />
  );
}

function AndroidSheetViewport({
  children,
}: {
  children: (androidKeyboardOpen: boolean) => React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const initialKb =
    Platform.OS === "android" && Keyboard.isVisible()
      ? Math.max(0, Math.round(Keyboard.metrics()?.height ?? 0))
      : 0;
  const [keyboardHeight, setKeyboardHeight] = useState(initialKb);
  const keyboardHeightRef = useRef(initialKb);
  const [viewport, setViewport] = useState({
    width: 0,
    height: 0,
    baselineHeight: 0,
  });

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
      const next = Math.max(0, Math.round(event.endCoordinates?.height ?? 0));
      keyboardHeightRef.current = next;
      setKeyboardHeight(next);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextW = Math.round(event.nativeEvent.layout.width);
    const nextH = Math.round(event.nativeEvent.layout.height);
    if (nextH <= 0) return;
    setViewport((prev) => {
      const orientationChanged = prev.width > 0 && prev.width !== nextW;
      const nextBaseline =
        keyboardHeightRef.current === 0 ||
        orientationChanged ||
        prev.baselineHeight === 0
          ? nextH
          : Math.max(prev.baselineHeight, nextH);
      if (
        prev.width === nextW &&
        prev.height === nextH &&
        prev.baselineHeight === nextBaseline
      ) {
        return prev;
      }
      return { width: nextW, height: nextH, baselineHeight: nextBaseline };
    });
  };

  const paddingBottom = computeAndroidSheetBottomInset({
    keyboardHeight,
    baselineHeight: viewport.baselineHeight,
    currentHeight: viewport.height,
    safeAreaBottom: insets.bottom,
  });

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.backdrop,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          paddingBottom,
        },
      ]}
    >
      {children(keyboardHeight > 0)}
    </View>
  );
}

function SheetViewport({
  children,
}: {
  children: (androidKeyboardOpen: boolean) => React.ReactNode;
}) {
  if (Platform.OS === "android") {
    return <AndroidSheetViewport>{children}</AndroidSheetViewport>;
  }
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.backdrop}>
      {children(false)}
    </SafeAreaView>
  );
}

export function Sheet({
  title,
  onClose,
  onBack,
  children,
  wide = false,
  bottomSheet = false,
  closing,
  onExited,
}: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: React.ReactNode;
  wide?: boolean;
  bottomSheet?: boolean;
  closing?: boolean;
  onExited?: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width < 600 || height < 600;
  const reduced = useReducedMotion();
  const surface = useSurfaceTransition(
    "sheet",
    closing !== true,
    motionTiming.dialogIn,
    bottomSheet ? 24 : 12,
  );
  const [localClosing, setLocalClosing] = useState(false);
  const [footer, setFooter] = useState<React.ReactNode>(null);
  const [flashRed, setFlashRed] = useState(false);
  const slots = useMemo<SheetSlots>(
    () => ({ setFooter, setFlashRed }),
    [],
  );
  const exitDone = useRef(onExited ?? onClose);
  useEffect(() => {
    exitDone.current = onExited ?? onClose;
  }, [onExited, onClose]);
  const isClosing = closing ?? localClosing;
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const node = surface.current as unknown as HTMLElement | null;
    if (!node) return;
    node.toggleAttribute("inert", isClosing);
    return () => {
      node.removeAttribute("inert");
    };
  }, [isClosing, surface]);
  useEffect(() => {
    if (Platform.OS === "web" && isClosing)
      return exitSurface(surface, () => exitDone.current(), reduced);
  }, [isClosing, reduced, surface]);
  const requestClose = () => {
    if (closing !== undefined || Platform.OS !== "web") onClose();
    else setLocalClosing(true);
  };
  const closeRef = useRef(requestClose);
  useEffect(() => {
    closeRef.current = requestClose;
  });
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, []);
  const [entrance] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (Platform.OS === "web") return;
    entrance.stopAnimation();
    if (reduced) {
      entrance.setValue(1);
      return;
    }
    Animated.spring(entrance, {
      toValue: 1,
      tension: 155,
      friction: 16,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
    return () => entrance.stopAnimation();
  }, [entrance, reduced]);
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={onBack ?? requestClose}
      visible
    >
      <SafeAreaProvider>
        <SheetViewport>
          {(androidKeyboardOpen) => (
            <KeyboardAvoidingView
              enabled={Platform.OS === "ios"}
              behavior="padding"
              style={{
                flex: 1,
                width: "100%",
                alignItems: "center",
                justifyContent:
                  bottomSheet && width < 600 ? "flex-end" : "center",
              }}
            >
              <Pressable
                accessible={false}
                disabled={isClosing}
                onPress={requestClose}
                style={StyleSheet.absoluteFill}
              />
              <Animated.View
                ref={surface}
                testID="app-sheet"
                pointerEvents={isClosing ? "none" : "auto"}
                {...(Platform.OS === "web"
                  ? {
                      role: "dialog",
                      "aria-modal": true,
                      "aria-label": title,
                      inert: isClosing,
                    }
                  : {})}
                style={[
                  styles.sheet,
                  { maxWidth: wide ? 880 : 600, position: "relative" },
                  flashRed
                    ? {
                        borderColor: "#ef4444",
                      }
                    : null,
                  width < 600 &&
                    (bottomSheet
                      ? {
                          maxHeight: androidKeyboardOpen ? "100%" : "92%",
                          borderTopLeftRadius: 28,
                          borderTopRightRadius: 28,
                          borderBottomLeftRadius: 0,
                          borderBottomRightRadius: 0,
                          borderTopWidth: 1,
                          borderColor: "#2f2f2f",
                        }
                      : {
                          flex: 1,
                          minHeight: 0,
                          maxHeight: "100%",
                          borderRadius: 0,
                        }),
                  width >= 600 &&
                    compact &&
                    androidKeyboardOpen && {
                      maxHeight: "100%",
                    },
                  Platform.OS === "web"
                    ? {}
                    : {
                        opacity: entrance.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 1],
                          extrapolate: "clamp",
                        }),
                        transform: [
                          {
                            translateY: entrance.interpolate({
                              inputRange: [0, 1],
                              outputRange: [bottomSheet ? 44 : 22, 0],
                            }),
                          },
                          {
                            scale: entrance.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.965, 1],
                            }),
                          },
                        ],
                      },
                ]}
              >
                {bottomSheet && width < 600 && (
                  <View style={{ alignItems: "center", paddingTop: 10 }}>
                    <View
                      style={{
                        width: 36,
                        height: 4,
                        borderRadius: 999,
                        backgroundColor: "rgba(255,255,255,0.22)",
                      }}
                    />
                  </View>
                )}
                <SheetRedFlashOverlay active={flashRed} />
                <Row
                  style={{
                    zIndex: 3,
                    paddingHorizontal: 20,
                    paddingVertical: 16,
                    borderBottomColor: flashRed
                      ? "rgba(255,255,255,0.18)"
                      : C.lineSubtle,
                    borderBottomWidth: 1,
                  }}
                >
                  <T
                    accessibilityRole="header"
                    kind="heading"
                    style={{ flex: 1 }}
                  >
                    {title}
                  </T>
                  <IconButton label="Close window" onPress={requestClose}>
                    <X size={20} color={C.ink} />
                  </IconButton>
                </Row>
                <SheetSlotsContext.Provider value={slots}>
                  <ScrollView
                    style={{ flexShrink: 1, minHeight: 0, zIndex: 2 }}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode={
                      Platform.OS === "web" ? "none" : "on-drag"
                    }
                    contentContainerStyle={{
                      padding: 20,
                      gap: 20,
                      paddingBottom: footer
                        ? Platform.OS === "android" && androidKeyboardOpen
                          ? 16
                          : 168
                        : androidKeyboardOpen
                          ? 24
                          : 40,
                    }}
                  >
                    {children}
                  </ScrollView>
                </SheetSlotsContext.Provider>
                {footer && (
                  <View
                    pointerEvents="box-none"
                    style={
                      Platform.OS === "android" && androidKeyboardOpen
                        ? {
                            zIndex: 12,
                            paddingHorizontal: 16,
                            paddingVertical: 10,
                            borderTopWidth: 1,
                            borderTopColor: flashRed
                              ? "rgba(239,68,68,0.45)"
                              : C.lineSubtle,
                            backgroundColor: flashRed
                              ? "rgba(69, 10, 10, 0.94)"
                              : "rgba(16, 16, 18, 0.98)",
                          }
                        : {
                            position: "absolute",
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: 12,
                            paddingHorizontal: 16,
                            paddingTop: 22,
                            paddingBottom: 16,
                            ...(Platform.OS === "web"
                              ? ({
                                  backgroundImage: flashRed
                                    ? "linear-gradient(180deg, rgba(127,29,29,0) 0%, rgba(127,29,29,0.52) 44%, rgba(69,10,10,0.86) 100%)"
                                    : "linear-gradient(180deg, rgba(16,16,18,0) 0%, rgba(16,16,18,0.86) 38%, rgba(16,16,18,0.98) 100%)",
                                } as any)
                              : {
                                  backgroundColor: flashRed
                                    ? "rgba(69, 10, 10, 0.85)"
                                    : "rgba(16, 16, 18, 0.94)",
                                }),
                          }
                    }
                  >
                    {footer}
                  </View>
                )}
              </Animated.View>
            </KeyboardAvoidingView>
          )}
        </SheetViewport>
      </SafeAreaProvider>
    </Modal>
  );
}
export function DateControl({
  date,
  onChange,
}: {
  date: string;
  onChange: (d: string) => void;
}) {
  return <DateInput date={date} onChange={onChange} />;
}
function DateInput({
  date,
  onChange,
}: {
  date: string;
  onChange: (d: string) => void;
}) {
  const [editing, setEditing] = useState({ date, draft: date }),
    [issue, setIssue] = useState({ date, message: "" });
  const lastCommitted = useRef(date);
  const opening = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    lastCommitted.current = date;
  }, [date]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (Platform.OS === "android" && opening.current) {
        opening.current = false;
        void DateTimePickerAndroid.dismiss("date", "material");
      }
    };
  }, []);
  const draft = editing.date === date ? editing.draft : date;
  const error = issue.date === date ? issue.message : "";
  function setError(message: string) {
    setIssue({ date, message });
  }
  function commit() {
    if (validDate(draft)) {
      if (lastCommitted.current !== draft) {
        lastCommitted.current = draft;
        onChange(draft);
      }
      setError("");
    } else setError("Use YYYY-MM-DD.");
  }
  function move(offset: number) {
    try {
      const next = shiftDate(date, offset);
      lastCommitted.current = next;
      onChange(next);
      setError("");
    } catch {
      setError("That date is outside the supported calendar.");
    }
  }
  function openAndroidPicker() {
    if (opening.current) return;
    Keyboard.dismiss();
    opening.current = true;
    const base = validDate(date) ? new Date(`${date}T12:00:00`) : new Date();
    const done = (picked?: Date) => {
      opening.current = false;
      if (!alive.current) return;
      if (picked) {
        const iso = `${picked.getFullYear()}-${String(picked.getMonth() + 1).padStart(2, "0")}-${String(picked.getDate()).padStart(2, "0")}`;
        if (validDate(iso)) {
          lastCommitted.current = iso;
          onChange(iso);
          setError("");
        }
      }
    };
    try {
      DateTimePickerAndroid.open({
        value: base,
        mode: "date",
        design: "material",
        minimumDate: new Date(1900, 0, 1, 12),
        maximumDate: new Date(2100, 11, 31, 12),
        onValueChange: (_event, picked) => done(picked),
        onDismiss: () => done(),
        onError: () => {
          opening.current = false;
          if (alive.current) setError("Couldn't open the calendar.");
        },
      });
    } catch {
      opening.current = false;
      setError("Couldn't open the calendar.");
    }
  }
  const formattedLabel = validDate(date)
    ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : date;
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: "flex-start", gap: 8 }}>
        <IconButton label="Previous day" onPress={() => move(-1)}>
          <ChevronLeft size={18} color={C.ink} />
        </IconButton>
        {Platform.OS === "android" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Selected date"
            accessibilityHint="Opens calendar picker"
            onPress={openAndroidPicker}
            style={({ pressed }) => [
              styles.input,
              {
                minHeight: 44,
                minWidth: 164,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                paddingHorizontal: 12,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <T style={{ color: C.ink, fontSize: 14 }}>{formattedLabel}</T>
            <CalendarDays size={16} color={C.muted} />
          </Pressable>
        ) : (
          <TextInput
            accessibilityLabel="Selected date"
            accessibilityHint="Enter the year, month and day as YYYY-MM-DD."
            value={draft}
            maxLength={10}
            onChangeText={(value) => {
              setEditing({ date, draft: value });
              if (validDate(value)) {
                lastCommitted.current = value;
                onChange(value);
                setError("");
              }
            }}
            autoCorrect={false}
            autoCapitalize="none"
            keyboardAppearance="dark"
            cursorColor={C.accent}
            selectionColor={C.accent}
            returnKeyType="done"
            onEndEditing={commit}
            onBlur={Platform.OS === "web" ? commit : undefined}
            onSubmitEditing={commit}
            style={[
              styles.input,
              {
                minHeight: 44,
                width: 132,
                textAlign: "center",
                paddingHorizontal: 8,
              },
            ]}
            selectTextOnFocus
          />
        )}
        <IconButton label="Next day" onPress={() => move(1)}>
          <ChevronRight size={18} color={C.ink} />
        </IconButton>
      </Row>
      <ErrorText message={error} />
    </View>
  );
}
export const metricColors: Record<string, string> = {
  Calories: metricPalette.nutrition,
  Protein: "#8dcfa5",
  Carbs: "#e6bc72",
  Fat: "#91b8ea",
  Sleep: metricPalette.sleep,
  "Workout burn": "#efa474",
  "Total daily burn": "#76c6cb",
  "Active calories": "#efa474",
};

export function ProgressBar({
  label,
  value,
  target,
  unit,
  formatValue,
  showStatus = false,
}: {
  label: string;
  value: number | null;
  target: number | null;
  unit: string;
  formatValue?: (value: number) => string;
  showStatus?: boolean;
}) {
  const reduced = useReducedMotion();
  const ratio = Math.max(
    0,
    Math.min(
      1,
      target && value != null && Number.isFinite(value) ? value / target : 0,
    ),
  );
  const [progress] = useState(() => new Animated.Value(ratio));
  useEffect(() => {
    if (Platform.OS === "web") return;
    progress.stopAnimation();
    Animated.timing(progress, {
      toValue: ratio,
      duration: reduced ? 0 : motionTiming.data,
      useNativeDriver: false,
      isInteraction: false,
    }).start();
    return () => progress.stopAnimation();
  }, [progress, ratio, reduced]);
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ flexWrap: "wrap" }}>
        <T style={{ flexGrow: 1 }}>{label}</T>
        <T style={[styles.numeric, { flexShrink: 1 }]}>
          {value == null
            ? "Not logged"
            : formatValue
              ? formatValue(value)
              : value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
          <T kind="small" style={{ color: C.muted }}>
            {" "}
            /{" "}
            {target == null
              ? "—"
              : formatValue
                ? formatValue(target)
                : target.toLocaleString(undefined, {
                    maximumFractionDigits: 1,
                  })}{" "}
            {unit}
          </T>
        </T>
      </Row>
      <View
        accessibilityRole="progressbar"
        {...(Platform.OS === "web" && target && value != null
          ? {
              "aria-valuemin": 0,
              "aria-valuemax": target,
              "aria-valuenow": Math.min(value, target),
            }
          : {})}
        accessibilityLabel={`${label}: ${value ?? "not logged"} of ${target ?? "no target"} ${unit}`}
        accessibilityValue={
          target && value != null
            ? { min: 0, max: target, now: Math.min(value, target) }
            : undefined
        }
        style={{
          height: 6,
          backgroundColor: "rgba(255,255,255,0.09)",
          borderRadius: 999,
          overflow: "hidden",
        }}
      >
        {Platform.OS === "web" ? (
          <View
            {...{ dataSet: { motionFill: "true" } }}
            style={{
              height: 6,
              width: "100%",
              transform: [{ scaleX: ratio }],
              backgroundColor: metricColors[label] ?? C.accent,
            }}
          />
        ) : (
          <Animated.View
            style={{
              height: 6,
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ["0%", "100%"],
              }),
              backgroundColor: metricColors[label] ?? C.accent,
            }}
          />
        )}
      </View>
      {showStatus && (
        <T kind="small" style={{ color: C.muted }}>
          {!target
            ? "Set a target"
            : value == null
              ? "No entry yet"
              : value >= target
                ? "Target reached"
                : `${Math.round((value / target) * 100)}% of target`}
        </T>
      )}
    </View>
  );
}
export const styles = StyleSheet.create({
  text: {
    fontFamily: font.regular,
    fontVariant: ["tabular-nums"],
    color: C.ink,
    fontSize: 16,
    lineHeight: 24,
  },
  body: {},
  small: { fontSize: 13, lineHeight: 19 },
  title: {
    fontFamily: font.semibold,
    fontSize: 32,
    lineHeight: 39,
    letterSpacing: -1.1,
  },
  heading: {
    fontFamily: font.semibold,
    fontSize: 21,
    lineHeight: 29,
    letterSpacing: -0.5,
  },
  number: {
    fontFamily: font.medium,
    fontSize: 44,
    lineHeight: 52,
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
  numeric: { fontVariant: ["tabular-nums"], textAlign: "right" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  panel: {
    backgroundColor: C.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.lineSubtle,
    padding: 20,
    gap: 18,
  },
  button: {
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "rgba(255,255,255,0.04)",
    paddingHorizontal: 20,
    minHeight: 48,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20 },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.06)",
    flexShrink: 0,
  },
  input: {
    backgroundColor: "#1f1f1f",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.ink,
    fontFamily: font.regular,
    fontSize: 16,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,.68)",
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    width: "100%",
    maxHeight: "94%",
    backgroundColor: C.surfaceSubtle,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    overflow: "hidden",
  },
  divider: { height: 1, backgroundColor: C.lineSubtle },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#494949",
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: "#303030", borderColor: "#777777" },
});
