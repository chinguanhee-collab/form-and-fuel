import React, { useEffect, useRef, useState } from "react";
import { AppState, Image, Platform, View } from "react-native";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { Pause, Play } from "./icons";
import { Button, C, Row, T } from "./ui";
import { useReducedMotion } from "./motion";
import { useStore } from "./store";
import type { IllustratedMovementId } from "./exercise-media";

// Bundled once for offline playback in every matching exercise context.
const pushUpClip = require("../assets/exercises/pushup-illustrated.mp4");
const pushUpPoster = require("../assets/exercises/pushup-poster.jpg");

type FrameSequenceSpec = {
  testID: string;
  accessibilityLabel: string;
  caption: string;
  aspectRatio: number;
  maxWidth?: number;
  backgroundColor: string;
  durationMs: number;
  frames: readonly number[];
  positions: readonly number[];
};

const frameSequences: Record<"barbellBench" | "pullup", FrameSequenceSpec> = {
  barbellBench: {
    testID: "illustrated-barbell-bench",
    accessibilityLabel: "Barbell bench press illustrated demonstration",
    caption: "Chest · Triceps · Front shoulders",
    aspectRatio: 854 / 480,
    backgroundColor: "#d7d7d2",
    durationMs: 3200,
    frames: [
      require("../assets/exercises/chest/barbellBench-top.jpg"),
      require("../assets/exercises/chest/barbellBench-f2.jpg"),
      require("../assets/exercises/chest/barbellBench-f3.jpg"),
      require("../assets/exercises/chest/barbellBench-f4.jpg"),
      require("../assets/exercises/chest/barbellBench-f5.jpg"),
    ],
    positions: [0.0, 0.18, 0.38, 0.58, 1.0],
  },
  pullup: {
    testID: "illustrated-pullup",
    accessibilityLabel: "Pull-up illustrated demonstration",
    caption: "Lats · Upper back · Biceps · Forearms",
    aspectRatio: 1,
    maxWidth: 420,
    backgroundColor: "#d9dad5",
    durationMs: 3400,
    frames: [
      require("../assets/exercises/upper-body/pullup-f1.jpg"),
      require("../assets/exercises/upper-body/pullup-f2.jpg"),
      require("../assets/exercises/upper-body/pullup-f3.jpg"),
      require("../assets/exercises/upper-body/pullup-f4.jpg"),
      require("../assets/exercises/upper-body/pullup-f5.jpg"),
      require("../assets/exercises/upper-body/pullup-f6.jpg"),
      require("../assets/exercises/upper-body/pullup-f7.jpg"),
      require("../assets/exercises/upper-body/pullup-f8.jpg"),
    ],
    positions: [0.0, 0.16, 0.34, 0.5, 0.64, 0.78, 0.91, 1.0],
  },
};

export function IllustratedMovement({
  id = "pushUp",
  fallback,
}: {
  id?: IllustratedMovementId;
  fallback: React.ReactNode;
}) {
  if (id === "barbellBench" || id === "pullup")
    return <IllustratedFrameSequence spec={frameSequences[id]} />;
  return <IllustratedPushUpMovement fallback={fallback} />;
}

function IllustratedFrameSequence({ spec }: { spec: FrameSequenceSpec }) {
  const reduce = useReducedMotion();
  const { state } = useStore();
  const autoplay = state.preferences?.autoplayDemos ?? true;
  const [playback, setPlayback] = useState<"auto" | "play" | "pause">("auto");
  const [rate, setRate] = useState(1);
  const [activeFrame, setActiveFrame] = useState(0);
  const activeFrameRef = useRef(0);
  const playing =
    playback === "play" || (playback === "auto" && !reduce && autoplay);

  useEffect(() => {
    const pause = () => setPlayback("pause");
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") pause();
    });
    const hidden = () => {
      if (document.hidden) pause();
    };
    if (Platform.OS === "web")
      document.addEventListener("visibilitychange", hidden);
    return () => {
      subscription.remove();
      if (Platform.OS === "web")
        document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const segs: { frame: number; dwellMs: number }[] = [];
    const stepMs = 20;
    const frameAt = (ms: number) => {
      const phase =
        (1 -
          Math.cos(((ms % spec.durationMs) / spec.durationMs) * Math.PI * 2)) /
        2;
      let best = 0;
      let bestDist = 99;
      for (let i = 0; i < spec.positions.length; i++) {
        const d = Math.abs(phase - spec.positions[i]);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      return best;
    };
    for (let t = 0; t < spec.durationMs; t += stepMs) {
      const f = frameAt(t);
      const last = segs[segs.length - 1];
      if (last && last.frame === f) last.dwellMs += stepMs;
      else segs.push({ frame: f, dwellMs: stepMs });
    }
    if (segs.length > 1 && segs[0].frame === segs[segs.length - 1].frame) {
      segs[0].dwellMs += segs.pop()!.dwellMs;
    }
    let idx = Math.max(
      0,
      segs.findIndex((s) => s.frame === activeFrameRef.current),
    );
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleNext = () => {
      const seg = segs[idx] ?? { frame: 0, dwellMs: 300 };
      if (seg.frame !== activeFrameRef.current) {
        activeFrameRef.current = seg.frame;
        setActiveFrame(seg.frame);
      }
      timer = setTimeout(
        () => {
          idx = (idx + 1) % segs.length;
          scheduleNext();
        },
        Math.max(40, Math.round(seg.dwellMs / rate)),
      );
    };
    scheduleNext();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [playing, rate, spec]);

  const layerStyle = {
    position: "absolute" as const,
    top: 0,
    left: 0,
    width: "100%" as const,
    height: "100%" as const,
  };

  return (
    <View style={{ gap: 14 }} testID={spec.testID}>
      <View
        style={{
          width: "100%",
          backgroundColor: spec.backgroundColor,
          borderRadius: 14,
          overflow: "hidden",
          alignItems: "center",
        }}
      >
        <View
          accessibilityLabel={spec.accessibilityLabel}
          style={{
            width: "100%",
            maxWidth: spec.maxWidth,
            aspectRatio: spec.aspectRatio,
            backgroundColor: spec.backgroundColor,
          }}
        >
          {spec.frames.map((src, i) => (
            <Image
              key={i}
              source={src}
              accessible={false}
              resizeMode="contain"
              style={[layerStyle, { opacity: i === activeFrame ? 1 : 0 }]}
            />
          ))}
        </View>
      </View>
      <Row style={{ flexWrap: "wrap", gap: 10, justifyContent: "flex-start" }}>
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
        <Button
          label="0.5×"
          selected={rate === 0.5}
          onPress={() => setRate(0.5)}
          compact
        />
        <Button
          label="1×"
          selected={rate === 1}
          onPress={() => setRate(1)}
          compact
        />
      </Row>
      {reduce && playback === "auto" && (
        <T kind="small" style={{ color: C.muted }}>
          Reduced motion is on. Press Play to watch.
        </T>
      )}
      {!reduce && !autoplay && playback === "auto" && (
        <T kind="small" style={{ color: C.muted }}>
          Press Play to watch.
        </T>
      )}
      <T kind="small" style={{ color: C.muted }}>
        {spec.caption}
      </T>
      <T kind="small" style={{ color: C.muted }}>
        AI-generated movement study. Follow the technique steps below.
      </T>
    </View>
  );
}

function IllustratedPushUpMovement({
  fallback,
}: {
  fallback: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const { state } = useStore();
  const autoplay = state.preferences?.autoplayDemos ?? true;
  const [playback, setPlayback] = useState<"auto" | "play" | "pause">("auto");
  const [rate, setRate] = useState(1);
  const [firstFrame, setFirstFrame] = useState(false);
  const player = useVideoPlayer(pushUpClip, (video) => {
    video.loop = true;
    video.muted = true;
  });
  const { isPlaying } = useEvent(player, "playingChange", {
    isPlaying: player.playing,
  });
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  const playing =
    playback === "play" || (playback === "auto" && !reduce && autoplay);

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);
  useEffect(() => {
    // expo-video exposes playback speed through a documented mutable native setter.
    // eslint-disable-next-line react-hooks/immutability
    player.playbackRate = rate;
  }, [player, rate]);
  useEffect(() => {
    const pause = () => setPlayback("pause");
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") pause();
    });
    const hidden = () => {
      if (document.hidden) pause();
    };
    if (Platform.OS === "web")
      document.addEventListener("visibilitychange", hidden);
    return () => {
      subscription.remove();
      if (Platform.OS === "web")
        document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  if (status === "error")
    return (
      <View style={{ gap: 12 }}>
        <T kind="small" style={{ color: C.muted }}>
          Video unavailable. Showing the anatomy guide instead.
        </T>
        {fallback}
      </View>
    );

  return (
    <View style={{ gap: 14 }} testID="illustrated-pushup">
      <View
        pointerEvents="none"
        style={{
          width: "100%",
          aspectRatio: 854 / 480,
          backgroundColor: "#d7d7d2",
        }}
      >
        <VideoView
          player={player}
          onFirstFrameRender={() => setFirstFrame(true)}
          nativeControls={false}
          contentFit="contain"
          surfaceType={Platform.OS === "android" ? "textureView" : undefined}
          accessibilityLabel="Push-up illustrated demonstration"
          style={{
            width: "100%",
            height: "100%",
            backgroundColor: "#d7d7d2",
          }}
        />
        {!firstFrame && (
          <Image
            testID="pushup-poster"
            source={pushUpPoster}
            accessible={false}
            pointerEvents="none"
            resizeMode="contain"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
            }}
          />
        )}
      </View>
      <Row style={{ flexWrap: "wrap", gap: 10, justifyContent: "flex-start" }}>
        <Button
          label={isPlaying ? "Pause" : "Play"}
          icon={
            isPlaying ? (
              <Pause size={16} color={C.ink} />
            ) : (
              <Play size={16} color={C.ink} />
            )
          }
          onPress={() => setPlayback(isPlaying ? "pause" : "play")}
          compact
        />
        <Button
          label="0.5×"
          selected={rate === 0.5}
          onPress={() => setRate(0.5)}
          compact
        />
        <Button
          label="1×"
          selected={rate === 1}
          onPress={() => setRate(1)}
          compact
        />
      </Row>
      {reduce && playback === "auto" && (
        <T kind="small" style={{ color: C.muted }}>
          Reduced motion is on. Press Play to watch.
        </T>
      )}
      {!reduce && !autoplay && playback === "auto" && (
        <T kind="small" style={{ color: C.muted }}>
          Press Play to watch.
        </T>
      )}
      <T kind="small" style={{ color: C.muted }}>
        Chest · Triceps · Front shoulders
      </T>
      <T kind="small" style={{ color: C.muted }}>
        AI-generated movement study. Follow the technique steps below.
      </T>
    </View>
  );
}
