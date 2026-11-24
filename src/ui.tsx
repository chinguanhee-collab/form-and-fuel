import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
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
import { X, ChevronLeft, ChevronRight } from "./icons";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { shiftDate, validDate } from "./model";
import { metricPalette } from "./metric-palette";
import { useReducedMotion } from "./motion";
import { font } from "./typography";
import { exitSurface, useSurfaceTransition } from "./MotionSurface";
import { motionTiming } from "./motion-tokens";

function usePressFeedback(disabled = false) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => () => scale.stopAnimation(), [scale]);
  useEffect(() => {
    if (reduced || disabled) {
      scale.stopAnimation();
      scale.setValue(1);
    }
  }, [disabled, reduced, scale]);
  const animate = (value: number) => {
    if (Platform.OS === "web" || reduced || disabled) return;
    scale.stopAnimation();
    Animated.timing(scale, {
      toValue: value,
      duration: value < 1 ? motionTiming.press : motionTiming.hover,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  };
  return {
    scale,
    onPressIn: () => animate(0.97),
    onPressOut: () => animate(1),
    onHoverIn: () => animate(1.025),
    onHoverOut: () => animate(1),
  };
}
export const C = {
  bg: "#080808",
  surface: "#1b1b1b",
  raised: "#292929",
  ink: "#f5f5f3",
  muted: "#b4b4b4",
  faint: "#a6a6a6",
  line: "#343434",
  accent: "#f2777e",
  error: "#ff9ba1",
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
  disabled?: boolean;
  selected?: boolean;
  icon?: React.ReactNode;
  compact?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  fullWidth?: boolean;
}) {
  const { scale, ...feedback } = usePressFeedback(disabled);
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
          compact && { paddingHorizontal: 14 },
          selected && { backgroundColor: C.raised, borderColor: "#777777" },
          primary && { backgroundColor: C.ink, borderColor: C.ink },
          disabled && { backgroundColor: C.raised, borderColor: C.line },
          pressed && { opacity: 0.8 },
        ]}
      >
        {icon}
        <T
          style={[
            styles.buttonText,
            { flexShrink: 1, textAlign: "center" },
            { color: disabled ? C.muted : primary ? C.bg : C.ink },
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
  const { scale, ...feedback } = usePressFeedback(disabled);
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
        selectionColor={C.accent}
        placeholderTextColor={C.faint}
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
    <View style={{ gap: 16, paddingVertical: 8 }}>
      <T style={{ color: C.muted }}>{message}</T>
      {action}
    </View>
  );
}
export function Sheet({
  title,
  onClose,
  children,
  wide = false,
  bottomSheet = false,
  closing,
  onExited,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  bottomSheet?: boolean;
  closing?: boolean;
  onExited?: () => void;
}) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const surface = useSurfaceTransition(
    "sheet",
    closing !== true,
    motionTiming.dialogIn,
  );
  const [localClosing, setLocalClosing] = useState(false);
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
    Animated.timing(entrance, {
      toValue: 1,
      duration: reduced ? 0 : motionTiming.dialogIn,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
    return () => entrance.stopAnimation();
  }, [entrance, reduced]);
  return (
    <Modal
      transparent
      animationType="none"
      onRequestClose={requestClose}
      visible
    >
      <SafeAreaProvider>
        <SafeAreaView edges={["top", "bottom"]} style={styles.backdrop}>
          <KeyboardAvoidingView
            // Android's Modal window already uses adjustResize. A second
            // height adjustment makes the form shrink when the IME opens.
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
                { maxWidth: wide ? 880 : 600 },
                width < 600 &&
                  (bottomSheet
                    ? {
                        maxHeight: "92%",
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
                Platform.OS === "web"
                  ? {}
                  : {
                      opacity: entrance,
                      transform: [
                        {
                          translateY: entrance.interpolate({
                            inputRange: [0, 1],
                            outputRange: [16, 0],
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
                      width: 40,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: "#3f3f3f",
                    }}
                  />
                </View>
              )}
              <Row
                style={{
                  padding: 20,
                  borderBottomColor: C.line,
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
                  <X size={22} color={C.ink} />
                </IconButton>
              </Row>
              <ScrollView
                style={{ flexShrink: 1, minHeight: 0 }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === "web" ? "none" : "on-drag"}
                contentContainerStyle={{
                  padding: 20,
                  gap: 20,
                  paddingBottom: 40,
                }}
              >
                {children}
              </ScrollView>
            </Animated.View>
          </KeyboardAvoidingView>
        </SafeAreaView>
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
  const draft = editing.date === date ? editing.draft : date;
  const error = issue.date === date ? issue.message : "";
  function setError(message: string) {
    setIssue({ date, message });
  }
  function commit() {
    if (validDate(draft)) {
      onChange(draft);
      setError("");
    } else setError("Use YYYY-MM-DD.");
  }
  function move(offset: number) {
    try {
      onChange(shiftDate(date, offset));
      setError("");
    } catch {
      setError("That date is outside the supported calendar.");
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: "flex-start", gap: 8 }}>
        <IconButton label="Previous day" onPress={() => move(-1)}>
          <ChevronLeft size={18} color={C.ink} />
        </IconButton>
        <TextInput
          accessibilityLabel="Selected date"
          accessibilityHint="Enter the year, month and day as YYYY-MM-DD."
          value={draft}
          maxLength={10}
          onChangeText={(value) => setEditing({ date, draft: value })}
          autoCorrect={false}
          autoCapitalize="none"
          keyboardAppearance="dark"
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
          height: 7,
          backgroundColor: "#333333",
          borderRadius: 4,
          overflow: "hidden",
        }}
      >
        {Platform.OS === "web" ? (
          <View
            {...{ dataSet: { motionFill: "true" } }}
            style={{
              height: 7,
              width: "100%",
              transform: [{ scaleX: ratio }],
              backgroundColor: metricColors[label] ?? C.accent,
            }}
          />
        ) : (
          <Animated.View
            style={{
              height: 7,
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
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#2d2d2d",
    padding: 22,
    gap: 20,
  },
  button: {
    borderWidth: 1,
    borderColor: "#505050",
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
    backgroundColor: C.raised,
    flexShrink: 0,
  },
  input: {
    backgroundColor: "#242424",
    borderWidth: 1,
    borderColor: "#383838",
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
    backgroundColor: "rgba(0,0,0,.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    width: "100%",
    maxHeight: "94%",
    backgroundColor: "#131313",
    borderRadius: 28,
    overflow: "hidden",
  },
  divider: { height: 1, backgroundColor: C.line },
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
