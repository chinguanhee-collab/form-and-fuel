import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Platform,
  Pressable,
  View,
  type GestureResponderEvent,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { C, T } from "./ui";
import { font } from "./typography";
import { Camera, Plus, Sparkles } from "./icons";
import { hapticSelection, hapticSuccess, hapticTap } from "./haptics";
import { useReducedMotion } from "./motion";
import { useStoreSelector } from "./store";

export type CameraBubbleAction = "photo" | "describe" | "manual";

type BubblePref = {
  side: "left" | "right";
  yRatio: number;
};

type RadialOption = {
  id: CameraBubbleAction;
  label: string;
  cx: number;
  cy: number;
  color: string;
};

const STORAGE_KEY = "form-fuel-camera-bubble-pos-v2";
const BUBBLE_SIZE = 48;
const EDGE_MARGIN = 14;
const HOLD_DELAY_MS = 240;
const DRAG_THRESHOLD_PX = Platform.OS === "web" ? 8 : 14;
const SWIPE_ACTIVATION_PX = 24;
const SCROLL_HIDE_DELAY_MS = 650;

const scrollListeners = new Set<() => void>();
export function notifyCameraBubbleScroll() {
  for (const listener of scrollListeners) {
    listener();
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function computeRadialOptions(
  bubbleX: number,
  bubbleY: number,
  boundsW: number,
  boundsH: number,
): RadialOption[] {
  const cx = bubbleX + BUBBLE_SIZE / 2;
  const cy = bubbleY + BUBBLE_SIZE / 2;
  const dirX = cx > boundsW / 2 ? -1 : 1;
  const radius = Math.min(118, Math.max(82, Math.min(boundsW, boundsH) * 0.28));
  const minOy = boundsH < 460 ? 54 : 96;
  const maxOy = Math.max(minOy, boundsH - (boundsH < 460 ? 64 : 122));

  let anglesDeg: [number, number, number];
  if (cy < 195) {
    anglesDeg = [4, 48, 92];
  } else if (cy > boundsH - 210) {
    anglesDeg = [-92, -46, 2];
  } else {
    anglesDeg = [-64, -8, 48];
  }

  const specs: { id: CameraBubbleAction; label: string; color: string }[] = [
    { id: "photo", label: "Camera", color: "#ef5968" },
    { id: "describe", label: "Describe", color: "#f3c46b" },
    { id: "manual", label: "Manual", color: "#8dcfa5" },
  ];

  return specs.map((spec, idx) => {
    const rad = (anglesDeg[idx] * Math.PI) / 180;
    const ox = clamp(
      cx + dirX * Math.cos(rad) * radius,
      44,
      Math.max(44, boundsW - 44),
    );
    const oy = clamp(cy + Math.sin(rad) * radius, minOy, maxOy);
    return { ...spec, cx: ox, cy: oy };
  });
}

function CoralShutterGlyph() {
  return (
    <Svg width={BUBBLE_SIZE} height={BUBBLE_SIZE} viewBox="0 0 58 58">
      <Defs>
        <LinearGradient id="coralOrb" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#ff8a92" />
          <Stop offset="55%" stopColor="#ef5968" />
          <Stop offset="100%" stopColor="#cf3b4e" />
        </LinearGradient>
      </Defs>
      <Circle
        cx={29}
        cy={29}
        r={27.5}
        fill="url(#coralOrb)"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth={2}
      />
      <Path
        d="M21 23.2h2.6l1.5-2.1h7.8l1.5 2.1H37a2.5 2.5 0 0 1 2.5 2.5v8.6a2.5 2.5 0 0 1-2.5 2.5H21a2.5 2.5 0 0 1-2.5-2.5v-8.6a2.5 2.5 0 0 1 2.5-2.5z"
        fill="#ffffff"
      />
      <Circle cx={29} cy={29.9} r={3.8} fill="#d94b5a" />
      <Circle cx={27.8} cy={28.7} r={1.1} fill="#ffffff" fillOpacity={0.85} />
      <Path
        d="M36.8 18.2l.48 1.35 1.35.48-1.35.48-.48 1.35-.48-1.35-1.35-.48 1.35-.48.48-1.35z"
        fill="#ffffff"
      />
    </Svg>
  );
}

export function CameraShutterBubble({
  desktop,
  onAction,
}: {
  date?: string;
  desktop: boolean;
  onAction: (action: CameraBubbleAction) => void;
}) {
  const reduced = useReducedMotion();
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [pref, setPref] = useState<BubblePref>({ side: "right", yRatio: 0.98 });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [phase, setPhase] = useState<"idle" | "holding" | "dragging" | "radial">(
    "idle",
  );
  const [scrollingAway, setScrollingAway] = useState(false);
  const [chargePct, setChargePct] = useState(0);
  const [radialOpts, setRadialOpts] = useState<RadialOption[]>([]);
  const [activeOption, setActiveOption] = useState<CameraBubbleAction | null>(
    null,
  );
  const [tetherPoint, setTetherPoint] = useState<{ x: number; y: number } | null>(
    null,
  );
  const hapticsEnabled = useStoreSelector(
    (s) => s.state.preferences?.hapticsEnabled !== false,
  );

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as Partial<BubblePref>;
        if (
          (parsed.side === "left" || parsed.side === "right") &&
          typeof parsed.yRatio === "number" &&
          Number.isFinite(parsed.yRatio)
        ) {
          setPref({
            side: parsed.side,
            yRatio: clamp(parsed.yRatio, 0, 1),
          });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const minX = EDGE_MARGIN;
  const maxX = Math.max(minX, bounds.width - BUBBLE_SIZE - EDGE_MARGIN);
  const minY = desktop ? 74 : 108;
  const maxY = Math.max(
    minY + 1,
    bounds.height - (desktop ? 34 : 96) - BUBBLE_SIZE,
  );

  const basePos = {
    x: pref.side === "left" ? minX : maxX,
    y: Math.round(minY + (maxY - minY) * pref.yRatio),
  };
  const bubblePos = dragPos ?? basePos;

  // Mutable refs read/updated only inside PanResponder callbacks & useEffect
  const latestRef = useRef({
    boundsW: bounds.width,
    boundsH: bounds.height,
    minX,
    maxX,
    minY,
    maxY,
    bubbleX: bubblePos.x,
    bubbleY: bubblePos.y,
    onAction,
  });
  useLayoutEffect(() => {
    latestRef.current = {
      boundsW: bounds.width,
      boundsH: bounds.height,
      minX,
      maxX,
      minY,
      maxY,
      bubbleX: bubblePos.x,
      bubbleY: bubblePos.y,
      onAction,
    };
  });

  const gestureRef = useRef<{
    mode: "idle" | "pending" | "dragging" | "radial";
    startPageX: number;
    startPageY: number;
    originX: number;
    originY: number;
    boundsW: number;
    boundsH: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    holdTimer: ReturnType<typeof setTimeout> | null;
    chargeRaf: number | null;
    options: RadialOption[];
    pickedId: CameraBubbleAction | null;
  }>({
    mode: "idle",
    startPageX: 0,
    startPageY: 0,
    originX: 0,
    originY: 0,
    boundsW: 0,
    boundsH: 0,
    minX: EDGE_MARGIN,
    maxX: EDGE_MARGIN,
    minY: 108,
    maxY: 600,
    holdTimer: null,
    chargeRaf: null,
    options: [],
    pickedId: null,
  });

  function stopHoldTimers() {
    const g = gestureRef.current;
    if (g.holdTimer) {
      clearTimeout(g.holdTimer);
      g.holdTimer = null;
    }
    if (g.chargeRaf !== null) {
      cancelAnimationFrame(g.chargeRaf);
      g.chargeRaf = null;
    }
    setChargePct(0);
  }

  useEffect(() => () => stopHoldTimers(), []);

  const [tuckAnim] = useState(() => new Animated.Value(0));
  const phaseRef = useRef(phase);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useLayoutEffect(() => {
    phaseRef.current = phase;
  });

  useEffect(() => {
    const onScroll = () => {
      if (phaseRef.current !== "idle") return;
      setScrollingAway(true);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = setTimeout(() => {
        scrollTimerRef.current = null;
        setScrollingAway(false);
      }, SCROLL_HIDE_DELAY_MS);
    };
    scrollListeners.add(onScroll);
    return () => {
      scrollListeners.delete(onScroll);
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (phase !== "idle" && scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
  }, [phase]);

  const isTucked = scrollingAway && phase === "idle";

  useEffect(() => {
    if (Platform.OS === "web") return;
    tuckAnim.stopAnimation();
    if (isTucked) {
      Animated.timing(tuckAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    } else {
      Animated.spring(tuckAnim, {
        toValue: 0,
        tension: 210,
        friction: 16,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    }
  }, [isTucked, tuckAnim]);

  useEffect(() => {
    if (phase === "idle") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      stopHoldTimers();
      gestureRef.current.mode = "idle";
      gestureRef.current.pickedId = null;
      setDragPos(null);
      setPhase("idle");
      setActiveOption(null);
      setTetherPoint(null);
      setRadialOpts([]);
      return true;
    });
    return () => sub.remove();
  }, [phase]);

  function handleResponderGrant(e: GestureResponderEvent) {
    stopHoldTimers();
    if (scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
    setScrollingAway(false);
    const cur = latestRef.current;
    const g = gestureRef.current;
    g.mode = "pending";
    g.startPageX = e.nativeEvent.pageX;
    g.startPageY = e.nativeEvent.pageY;
    g.originX = cur.bubbleX;
    g.originY = cur.bubbleY;
    g.boundsW = cur.boundsW;
    g.boundsH = cur.boundsH;
    g.minX = cur.minX;
    g.maxX = cur.maxX;
    g.minY = cur.minY;
    g.maxY = cur.maxY;
    g.options = [];
    g.pickedId = null;

    setPhase("holding");
    setActiveOption(null);
    setTetherPoint(null);

    const startedAt = Date.now();
    let lastDraw = 0;
    const tick = () => {
      if (gestureRef.current.mode !== "pending") return;
      const now = Date.now();
      if (now - lastDraw >= 32) {
        lastDraw = now;
        setChargePct(clamp((now - startedAt) / HOLD_DELAY_MS, 0, 1));
      }
      gestureRef.current.chargeRaf = requestAnimationFrame(tick);
    };
    g.chargeRaf = requestAnimationFrame(tick);

    g.holdTimer = setTimeout(() => {
      if (g.mode !== "pending") return;
      stopHoldTimers();
      g.mode = "radial";
      const opts = computeRadialOptions(
        g.originX,
        g.originY,
        g.boundsW,
        g.boundsH,
      );
      g.options = opts;
      setRadialOpts(opts);
      setPhase("radial");
      void hapticTap(hapticsEnabled);
    }, HOLD_DELAY_MS);
  }

  function handleResponderMove(e: GestureResponderEvent) {
    const g = gestureRef.current;
    const dx = e.nativeEvent.pageX - g.startPageX;
    const dy = e.nativeEvent.pageY - g.startPageY;
    const movedDist = Math.hypot(dx, dy);

    if (g.mode === "pending" && movedDist >= DRAG_THRESHOLD_PX) {
      stopHoldTimers();
      g.mode = "dragging";
      setPhase("dragging");
    }

    if (g.mode === "dragging") {
      const nextX = clamp(g.originX + dx, g.minX, g.maxX);
      const nextY = clamp(g.originY + dy, g.minY, g.maxY);
      setDragPos({ x: nextX, y: nextY });
      return;
    }

    if (g.mode === "radial") {
      const cx = g.originX + BUBBLE_SIZE / 2;
      const cy = g.originY + BUBBLE_SIZE / 2;
      const fx = cx + dx;
      const fy = cy + dy;

      let bestOpt: RadialOption | null = null;
      if (movedDist >= SWIPE_ACTIVATION_PX) {
        let bestDist = Infinity;
        for (const opt of g.options) {
          const d = Math.hypot(fx - opt.cx, fy - opt.cy);
          if (d < bestDist && d < 135) {
            bestDist = d;
            bestOpt = opt;
          }
        }
      }

      const nextOpt = bestOpt ? bestOpt.id : null;
      if (nextOpt && g.pickedId !== nextOpt) {
        void hapticSelection(hapticsEnabled);
      }
      g.pickedId = nextOpt;
      setActiveOption(nextOpt);
      setTetherPoint(
        bestOpt
          ? { x: bestOpt.cx, y: bestOpt.cy }
          : movedDist >= 10
            ? { x: fx, y: fy }
            : null,
      );
    }
  }

  function handleResponderRelease(e: GestureResponderEvent) {
    stopHoldTimers();
    const g = gestureRef.current;
    const dx = e.nativeEvent.pageX - g.startPageX;
    const dy = e.nativeEvent.pageY - g.startPageY;
    const finishedMode = g.mode;
    const picked = g.pickedId;
    g.mode = "idle";
    g.pickedId = null;

    if (finishedMode === "pending") {
      setPhase("idle");
      latestRef.current.onAction("photo");
      return;
    }

    if (finishedMode === "dragging") {
      const finalX = clamp(g.originX + dx, g.minX, g.maxX);
      const finalY = clamp(g.originY + dy, g.minY, g.maxY);
      const side: "left" | "right" =
        finalX + BUBBLE_SIZE / 2 < g.boundsW / 2 ? "left" : "right";
      const yRatio = clamp(
        (finalY - g.minY) / Math.max(1, g.maxY - g.minY),
        0,
        1,
      );
      const nextPref: BubblePref = { side, yRatio };
      setPref(nextPref);
      setDragPos(null);
      setPhase("idle");
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextPref)).catch(
        () => {},
      );
      return;
    }

    if (finishedMode === "radial" && !picked) {
      if (Math.hypot(dx, dy) < SWIPE_ACTIVATION_PX) {
        // Latch radial menu open so users can tap a button directly (or TalkBack).
        setActiveOption(null);
        setTetherPoint(null);
        return;
      }
    }

    setPhase("idle");
    setActiveOption(null);
    setTetherPoint(null);
    setRadialOpts([]);
    if (picked) {
      void hapticSuccess(hapticsEnabled);
      latestRef.current.onAction(picked);
    }
  }

  function handleResponderTerminate() {
    stopHoldTimers();
    gestureRef.current.mode = "idle";
    gestureRef.current.pickedId = null;
    setDragPos(null);
    setPhase("idle");
    setActiveOption(null);
    setTetherPoint(null);
    setRadialOpts([]);
  }

  const bubbleCenterX = bubblePos.x + BUBBLE_SIZE / 2;
  const bubbleCenterY = bubblePos.y + BUBBLE_SIZE / 2;
  const ringCircumference = 2 * Math.PI * 27;
  const nativeTuckOpacity = tuckAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.24],
  });
  const nativeTuckTranslateY = tuckAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, reduced ? 0 : 14],
  });
  const nativeTuckScale = tuckAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, reduced ? 1 : 0.84],
  });
  const isMeasured = bounds.width > 0 && bounds.height > 0;

  return (
    <View
      pointerEvents="box-none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== bounds.width || height !== bounds.height) {
          setBounds({ width, height });
        }
      }}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: phase === "radial" ? 40 : 12,
      }}
    >
      {phase === "radial" && (
        <Pressable
          accessibilityLabel="Close camera options"
          onPress={() => {
            gestureRef.current.mode = "idle";
            setPhase("idle");
            setActiveOption(null);
            setTetherPoint(null);
            setRadialOpts([]);
          }}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "rgba(0, 0, 0, 0.56)",
          }}
        />
      )}

      {phase === "radial" && isMeasured && tetherPoint && (
        <Svg
          pointerEvents="none"
          width={bounds.width}
          height={bounds.height}
          viewBox={`0 0 ${bounds.width} ${bounds.height}`}
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          <Line
            x1={bubbleCenterX}
            y1={bubbleCenterY}
            x2={tetherPoint.x}
            y2={tetherPoint.y}
            stroke={
              activeOption
                ? radialOpts.find((o) => o.id === activeOption)?.color ?? "#f2777e"
                : "rgba(255,255,255,0.45)"
            }
            strokeWidth={activeOption ? 3 : 2}
            strokeDasharray={activeOption ? "none" : "4 5"}
            strokeLinecap="round"
          />
          <Circle
            cx={tetherPoint.x}
            cy={tetherPoint.y}
            r={activeOption ? 5 : 4}
            fill={
              activeOption
                ? radialOpts.find((o) => o.id === activeOption)?.color ?? "#f2777e"
                : "#ffffff"
            }
          />
        </Svg>
      )}

      {phase === "radial" &&
        radialOpts.map((opt) => {
          const selected = opt.id === activeOption;
          const IconComp =
            opt.id === "photo"
              ? Camera
              : opt.id === "describe"
                ? Sparkles
                : Plus;
          return (
            <Pressable
              key={opt.id}
              testID={`camera-radial-${opt.id}`}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              onPress={() => {
                gestureRef.current.mode = "idle";
                setPhase("idle");
                setActiveOption(null);
                setTetherPoint(null);
                setRadialOpts([]);
                onAction(opt.id);
              }}
              style={{
                position: "absolute",
                left: opt.cx - 27,
                top: opt.cy - 27,
                width: 54,
                height: 54,
                alignItems: "center",
                justifyContent: "center",
                zIndex: selected ? 45 : 42,
                transform: [{ scale: selected ? 1.18 : 1 }],
              }}
            >
              <View
                style={{
                  position: "absolute",
                  top: -24,
                  paddingHorizontal: 8,
                  paddingVertical: 2.5,
                  borderRadius: 999,
                  backgroundColor: selected ? C.ink : "rgba(18,18,20,0.94)",
                  borderWidth: 1,
                  borderColor: selected ? C.ink : "rgba(255,255,255,0.16)",
                }}
              >
                <T
                  kind="small"
                  style={{
                    color: selected ? C.bg : C.ink,
                    fontSize: 11,
                    lineHeight: 14,
                    fontFamily: font.semibold,
                  }}
                >
                  {opt.label}
                </T>
              </View>
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: selected ? opt.color : "#1d1d21",
                  borderWidth: 1.5,
                  borderColor: selected ? "#ffffff" : "rgba(255,255,255,0.22)",
                  alignItems: "center",
                  justifyContent: "center",
                  ...(Platform.OS === "web"
                    ? ({ boxShadow: "0 12px 26px rgba(0, 0, 0, 0.68)" } as any)
                    : {
                        shadowColor: "#000000",
                        shadowOffset: { width: 0, height: 8 },
                        shadowOpacity: 0.45,
                        shadowRadius: 14,
                        elevation: 10,
                      }),
                }}
              >
                <IconComp size={21} color="#ffffff" />
              </View>
            </Pressable>
          );
        })}

      {isMeasured && (
        <Animated.View
          pointerEvents={scrollingAway && phase === "idle" ? "none" : "auto"}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={handleResponderGrant}
          onResponderMove={handleResponderMove}
          onResponderRelease={handleResponderRelease}
          onResponderTerminate={handleResponderTerminate}
          testID="scan-meal-fab"
          accessibilityRole="button"
          accessibilityLabel="Scan or describe a meal to log. Hold and swipe for Camera, Describe, or Manual."
          style={{
            position: "absolute",
            left: bubblePos.x,
            top: bubblePos.y,
            width: BUBBLE_SIZE,
            height: BUBBLE_SIZE,
            zIndex: 44,
            alignItems: "center",
            justifyContent: "center",
            opacity:
              Platform.OS === "web"
                ? scrollingAway && phase === "idle"
                  ? 0.24
                  : 1
                : nativeTuckOpacity,
            transform: [
              ...(Platform.OS === "web"
                ? [
                    {
                      translateY:
                        scrollingAway && phase === "idle" && !reduced ? 14 : 0,
                    },
                    {
                      scale:
                        phase === "dragging"
                          ? 1.09
                          : phase === "radial"
                            ? 0.94
                            : scrollingAway && phase === "idle" && !reduced
                              ? 0.84
                              : 1,
                    },
                  ]
                : [
                    { translateY: nativeTuckTranslateY },
                    { scale: nativeTuckScale },
                    {
                      scale:
                        phase === "dragging"
                          ? 1.09
                          : phase === "radial"
                            ? 0.94
                            : 1,
                    },
                  ]),
            ],
            ...(Platform.OS === "web"
              ? ({
                  cursor: phase === "dragging" ? "grabbing" : "grab",
                  userSelect: "none",
                  touchAction: "none",
                  transition: reduced
                    ? "opacity 150ms ease"
                    : "transform 220ms cubic-bezier(0.22, 1.4, 0.36, 1), opacity 180ms ease",
                  filter:
                    phase === "radial"
                      ? "drop-shadow(0 0 12px rgba(242,119,126,0.45))"
                      : "drop-shadow(0 10px 20px rgba(239,89,104,0.38))",
                } as any)
              : {
                  borderRadius: BUBBLE_SIZE / 2,
                  backgroundColor: "#ef5968",
                  shadowColor: "#ef5968",
                  shadowOffset: { width: 0, height: 8 },
                  shadowOpacity: 0.42,
                  shadowRadius: 14,
                  elevation: 10,
                }),
          }}
        >
          {phase === "holding" && (
            <Svg
              pointerEvents="none"
              width={62}
              height={62}
              viewBox="0 0 62 62"
              style={{ position: "absolute", top: -7, left: -7 }}
            >
              <Circle
                cx={31}
                cy={31}
                r={27}
                stroke="rgba(255,255,255,0.16)"
                strokeWidth={3}
                fill="none"
              />
              <Circle
                cx={31}
                cy={31}
                r={27}
                stroke="#ffffff"
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${ringCircumference}`}
                strokeDashoffset={ringCircumference * (1 - chargePct)}
                rotation={-90}
                origin="31, 31"
              />
            </Svg>
          )}
          <CoralShutterGlyph />
        </Animated.View>
      )}
    </View>
  );
}
