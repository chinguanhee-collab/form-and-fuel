import React, { useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform, View } from "react-native";
import Svg, { G, Line, Path, Rect } from "react-native-svg";
import { Pause, Play } from "./icons";
import { Button, C, Row, T } from "./ui";
import { useReducedMotion } from "./motion";
import { anatomyRig, trainingFocus } from "./anatomy-rig";
import {
  AnatomicalFigure,
  type AnatomicalFigureHandle,
} from "./AnatomicalFigure";
import { movementClock } from "./exercise-playback";
import { MotionProp } from "./MotionProps";
import { exerciseById } from "./library";
import { illustratedMovementFor } from "./exercise-media";
import { IllustratedMovement } from "./IllustratedMovement";
import { useStore } from "./store";
export function MotionSketch({ id }: { id: string }) {
  const [view, setView] = useState<"animation" | "anatomy">("animation");
  const illustrated = illustratedMovementFor(id);
  if (!illustrated) return <AnatomicalMotionSketch id={id} />;
  return (
    <View style={{ gap: 14 }}>
      <Row style={{ flexWrap: "wrap", gap: 10 }}>
        <Button
          label="Animation"
          compact
          selected={view === "animation"}
          onPress={() => setView("animation")}
        />
        <Button
          label="Muscle view"
          compact
          selected={view === "anatomy"}
          onPress={() => setView("anatomy")}
        />
      </Row>
      {view === "animation" ? (
        <IllustratedMovement
          id={illustrated}
          fallback={<AnatomicalMotionSketch id={id} />}
        />
      ) : (
        <AnatomicalMotionSketch id={id} />
      )}
    </View>
  );
}
function AnatomicalMotionSketch({ id }: { id: string }) {
  const [playback, setPlayback] = useState<"auto" | "play" | "pause">("auto");
  const [phase, setPhase] = useState(0);
  const [speed, setSpeed] = useState(1);
  const reduce = useReducedMotion();
  const { state } = useStore();
  const autoplay = state.preferences?.autoplayDemos ?? true;
  const playing =
    playback === "play" || (playback === "auto" && !reduce && autoplay);
  const elapsed = useRef(0);
  const figure = useRef<AnatomicalFigureHandle | null>(null);
  const initialRig = useMemo(() => anatomyRig(id, 0), [id]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") setPlayback("pause");
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const clock = movementClock(
      performance.now(),
      elapsed.current,
      speed,
      Platform.OS === "web" ? 60 : 30,
    );
    const tick = (now: number) => {
      // Repeat a complete four-second movement. Keep the exact displayed
      // position on pause, and continue from it when playback resumes.
      const next = clock(now);
      if (next) {
        elapsed.current = next.elapsed;
        if (Platform.OS === "web") {
          const rig = anatomyRig(id, next.phase);
          if (rig) figure.current?.draw(rig);
        } else setPhase(next.phase);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [id, playing, speed]);
  const rig = Platform.OS === "web" ? initialRig : anatomyRig(id, phase);
  if (!rig) return null;
  const label = `${exerciseById[id].name} anatomical demonstration`;
  const framing =
    id === "pushUp"
      ? { viewBox: "15 120 270 165", height: 220 }
      : id === "gluteBridge"
        ? { viewBox: "25 150 250 130", height: 185 }
        : id === "dumbbellFloorPress"
          ? { viewBox: "30 120 260 165", height: 220 }
          : id === "barbellBench"
            ? { viewBox: "20 90 265 195", height: 235 }
            : rig.framing === "plank"
              ? { viewBox: "15 105 270 180", height: 225 }
              : rig.framing === "floor"
                ? { viewBox: "20 120 270 165", height: 215 }
                : rig.framing === "bench"
                  ? { viewBox: "20 90 265 195", height: 235 }
                  : rig.framing === "hanging"
                    ? { viewBox: "0 -6 300 296", height: 285 }
                    : { viewBox: "0 -8 300 300", height: 290 };
  return (
    <View
      style={{
        backgroundColor: "#101010",
        borderRadius: 16,
        overflow: "hidden",
        gap: 12,
      }}
    >
      <View
        style={{ backgroundColor: "#e7e7e3", padding: 16, paddingBottom: 0 }}
      >
        <Row style={{ justifyContent: "space-between" }}>
          <T kind="small" style={{ color: "#454943" }}>
            Side view
          </T>
          <Row style={{ gap: 6 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: "#d94c3e",
              }}
            />
            <T kind="small" style={{ color: "#454943" }}>
              Target muscles
            </T>
          </Row>
        </Row>
        <Svg
          viewBox={framing.viewBox}
          width="100%"
          height={framing.height}
          {...(Platform.OS === "web"
            ? {
                "aria-label": label,
              }
            : {
                accessibilityLabel: label,
              })}
        >
          <Line
            x1={24}
            x2={276}
            y1={275}
            y2={275}
            stroke="#bfc1b9"
            strokeWidth={0.8}
          />
          {id === "shoulderPress" && (
            <>
              <Line
                x1={103}
                x2={103}
                y1={88}
                y2={180}
                stroke="#777b74"
                strokeWidth={8}
              />
              <Line
                x1={100}
                x2={178}
                y1={183}
                y2={183}
                stroke="#777b74"
                strokeWidth={8}
              />
              <Line
                x1={108}
                x2={108}
                y1={183}
                y2={270}
                stroke="#777b74"
                strokeWidth={5}
              />
              <Line
                x1={170}
                x2={170}
                y1={183}
                y2={270}
                stroke="#777b74"
                strokeWidth={5}
              />
            </>
          )}
          {id === "barbellBench" && (
            <G>
              <Rect
                x={52}
                y={132}
                width={7}
                height={142}
                rx={1.5}
                fill="#6b706b"
                stroke="#454944"
                strokeWidth={0.8}
              />
              <Rect
                x={40}
                y={268}
                width={38}
                height={6}
                rx={2}
                fill="#4f5450"
                stroke="#323532"
                strokeWidth={0.8}
              />
              <Path
                d="M59 166 L67 166 Q70 166 70 162 L70 156"
                fill="none"
                stroke="#454944"
                strokeWidth={3}
                strokeLinecap="round"
              />
              <Rect
                x={59}
                y={207}
                width={44}
                height={5}
                rx={1.5}
                fill="#5e635e"
                stroke="#3c403c"
                strokeWidth={0.7}
              />
              <Rect
                x={74}
                y={226}
                width={8}
                height={48}
                rx={1.5}
                fill="#6b706b"
                stroke="#454944"
                strokeWidth={0.8}
              />
              <Rect
                x={190}
                y={226}
                width={8}
                height={48}
                rx={1.5}
                fill="#6b706b"
                stroke="#454944"
                strokeWidth={0.8}
              />
              <Rect x={69} y={269} width={18} height={5.5} rx={2} fill="#3a3d3a" />
              <Rect
                x={185}
                y={269}
                width={18}
                height={5.5}
                rx={2}
                fill="#3a3d3a"
              />
              <Rect
                x={62}
                y={216}
                width={144}
                height={11}
                rx={4}
                fill="#2d302d"
                stroke="#1d1f1d"
                strokeWidth={0.9}
              />
              <Line
                x1={66}
                y1={218.5}
                x2={202}
                y2={218.5}
                stroke="#4a4f4a"
                strokeWidth={1}
              />
            </G>
          )}
          {id !== "shoulderPress" && id !== "barbellBench" && (
            <MotionProp prop={rig.prop} />
          )}
          <AnatomicalFigure ref={figure} id={id} rig={rig} />
        </Svg>
      </View>
      <Row style={{ paddingHorizontal: 16 }}>
        <View style={{ gap: 4, flex: 1 }}>
          <T kind="small" style={{ color: C.muted }}>
            Muscles trained
          </T>
          <T kind="small">{trainingFocus[id].label}</T>
        </View>
        <Button
          label={playing ? "Pause" : "Play"}
          icon={
            playing ? (
              <Pause size={16} color={C.ink} />
            ) : (
              <Play size={16} color={C.ink} />
            )
          }
          onPress={() => setPlayback(playing ? "pause" : "play")}
          compact
        />
      </Row>
      <Row style={{ paddingHorizontal: 16, flexWrap: "wrap", gap: 8 }}>
        <Button
          compact
          selected={speed === 0.5}
          label="Slow motion"
          onPress={() => setSpeed(speed === 1 ? 0.5 : 1)}
        />
        {[0, 1].map((position) => (
          <Button
            key={position}
            compact
            label={position === 0 ? "Start position" : "End position"}
            onPress={() => {
              setPlayback("pause");
              elapsed.current = position * 2000;
              if (Platform.OS === "web") {
                const next = anatomyRig(id, position);
                if (next) figure.current?.draw(next);
              } else setPhase(position);
            }}
          />
        ))}
      </Row>
      {reduce && playback === "auto" && (
        <T kind="small" style={{ color: C.muted, paddingHorizontal: 16 }}>
          Reduced motion is enabled. Press Play to watch the full movement.
        </T>
      )}
      {!reduce && !autoplay && playback === "auto" && (
        <T kind="small" style={{ color: C.muted, paddingHorizontal: 16 }}>
          Press Play to watch.
        </T>
      )}
      <T
        kind="small"
        style={{ color: C.muted, paddingHorizontal: 16, paddingBottom: 16 }}
      >
        Illustrative anatomy. Follow the steps below for technique.
      </T>
    </View>
  );
}
