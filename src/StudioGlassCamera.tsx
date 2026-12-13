import React, { useEffect, useRef, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { Camera, ImageIcon, Zap } from "./icons";
import { font } from "./typography";
import { C, Row, T } from "./ui";

export type StudioFramingMode = "plate" | "label";

export type StudioCapturedPhoto = {
  previewUri: string;
  base64: string;
  mimeType: string;
};

export function StudioGlassCamera({
  onCapturePhoto,
  onFallbackSystemCamera,
  onPickGallery,
  onManual,
  onSwitchMode,
  disabled = false,
}: {
  onCapturePhoto: (
    captured: StudioCapturedPhoto,
    framing: StudioFramingMode,
  ) => void;
  onFallbackSystemCamera: (framing: StudioFramingMode) => void;
  onPickGallery: () => void;
  onManual: () => void;
  onSwitchMode: (mode: "describe" | "barcode") => void;
  disabled?: boolean;
}) {
  const [framing, setFraming] = useState<StudioFramingMode>("plate");
  const [zoom2x, setZoom2x] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [webStreamReady, setWebStreamReady] = useState(false);

  const [camPermission, requestCamPermission] = useCameraPermissions();
  const nativeCamRef = useRef<CameraView | null>(null);
  const webVideoRef = useRef<HTMLVideoElement | null>(null);
  const webStreamRef = useRef<MediaStream | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }
    let active = true;
    void navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        webStreamRef.current = stream;
        const vid = webVideoRef.current;
        if (vid) {
          vid.srcObject = stream;
          void vid.play().catch(() => {});
        }
        setWebStreamReady(true);
      })
      .catch(() => {
        if (active) setWebStreamReady(false);
      });
    return () => {
      active = false;
      const stream = webStreamRef.current;
      webStreamRef.current = null;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function triggerFlashPulse() {
    setFlashing(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashing(false), 240);
  }

  async function handleShutter() {
    if (disabled || capturing) return;
    triggerFlashPulse();

    if (Platform.OS === "web") {
      const vid = webVideoRef.current;
      if (
        webStreamReady &&
        vid &&
        vid.videoWidth > 0 &&
        vid.videoHeight > 0 &&
        typeof document !== "undefined"
      ) {
        setCapturing(true);
        try {
          const srcW = vid.videoWidth;
          const srcH = vid.videoHeight;
          const cropScale = zoom2x ? 0.72 : 1;
          const cw = Math.round(srcW * cropScale);
          const ch = Math.round(srcH * cropScale);
          const sx = Math.round((srcW - cw) / 2);
          const sy = Math.round((srcH - ch) / 2);
          const maxDim = 1024;
          const outScale = Math.min(1, maxDim / Math.max(cw, ch, 1));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(cw * outScale));
          canvas.height = Math.max(1, Math.round(ch * outScale));
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(
              vid,
              sx,
              sy,
              cw,
              ch,
              0,
              0,
              canvas.width,
              canvas.height,
            );
            const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
            const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
            if (base64.length > 0) {
              onCapturePhoto(
                { previewUri: dataUrl, base64, mimeType: "image/jpeg" },
                framing,
              );
              return;
            }
          }
        } catch {
          // Fall back cleanly to system file camera input if canvas capture fails
        } finally {
          setCapturing(false);
        }
      }
      onFallbackSystemCamera(framing);
      return;
    }

    if (camPermission?.granted && nativeCamRef.current) {
      setCapturing(true);
      try {
        const pic = await nativeCamRef.current.takePictureAsync({
          quality: 0.85,
          base64: true,
        });
        if (pic?.uri) {
          try {
            const maxDim = 1024;
            const w = pic.width ?? 0;
            const h = pic.height ?? 0;
            const actions: ImageManipulator.Action[] = [];
            if (Math.max(w, h) > maxDim) {
              actions.push({
                resize: w >= h ? { width: maxDim } : { height: maxDim },
              });
            }
            const resized = await ImageManipulator.manipulateAsync(
              pic.uri,
              actions,
              {
                compress: 0.8,
                format: ImageManipulator.SaveFormat.JPEG,
                base64: true,
              },
            );
            if (resized.base64) {
              onCapturePhoto(
                {
                  previewUri: resized.uri || pic.uri,
                  base64: resized.base64,
                  mimeType: "image/jpeg",
                },
                framing,
              );
              return;
            }
          } catch {
            // Use raw base64 if manipulator fails
          }
          if (pic.base64) {
            onCapturePhoto(
              {
                previewUri: pic.uri,
                base64: pic.base64,
                mimeType: "image/jpeg",
              },
              framing,
            );
            return;
          }
        }
      } catch {
        // Fall back to system camera picker on capture failure
      } finally {
        setCapturing(false);
      }
    }

    onFallbackSystemCamera(framing);
  }

  const boxW = framing === "plate" ? 192 : 168;
  const boxH = framing === "plate" ? 192 : 204;
  const framePrompt =
    framing === "plate" ? "Frame plate cleanly" : "Align nutrition facts";

  return (
    <View
      style={{
        height: 468,
        borderRadius: 24,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: C.line,
        backgroundColor: "#09090b",
        position: "relative",
        justifyContent: "space-between",
      }}
    >
      {/* Live Camera / Obsidian Darkroom Surface */}
      <View
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: "#0a0a0d",
        }}
      >
        {Platform.OS === "web" ? (
          webStreamReady ? (
            React.createElement("video", {
              ref: (el: HTMLVideoElement | null) => {
                webVideoRef.current = el;
                if (el && webStreamRef.current && el.srcObject !== webStreamRef.current) {
                  el.srcObject = webStreamRef.current;
                  void el.play().catch(() => {});
                }
              },
              autoPlay: true,
              playsInline: true,
              muted: true,
              style: {
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: zoom2x ? "scale(1.28)" : "scale(1)",
                filter: flashOn ? "brightness(1.14) contrast(1.04)" : "none",
                transition: "transform 220ms cubic-bezier(0.22, 1.4, 0.36, 1), filter 180ms ease",
              },
            })
          ) : (
            <View
              style={{
                flex: 1,
                backgroundColor: "#0b0b0e",
              }}
            />
          )
        ) : camPermission?.granted ? (
          <CameraView
            ref={nativeCamRef}
            style={{ flex: 1 }}
            facing="back"
            enableTorch={flashOn}
            zoom={zoom2x ? 0.25 : 0}
          />
        ) : (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#0b0b0e",
              gap: 10,
              paddingBottom: 60,
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => void requestCamPermission()}
              style={({ pressed }) => ({
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.08)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.16)",
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <T kind="small" style={{ color: C.ink, fontFamily: font.medium }}>
                Enable live lens preview
              </T>
            </Pressable>
          </View>
        )}
      </View>

      {/* Brief shutter flash overlay */}
      {flashing && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "rgba(255,255,255,0.7)",
            zIndex: 30,
          }}
        />
      )}

      {/* Top Floating Glass Chrome */}
      <Row
        style={{
          paddingHorizontal: 14,
          paddingTop: 14,
          justifyContent: "space-between",
          alignItems: "center",
          zIndex: 10,
        }}
      >
        <View
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: "rgba(14, 14, 18, 0.74)",
            borderWidth: 1,
            borderColor: "rgba(255, 255, 255, 0.14)",
          }}
        >
          <T
            kind="small"
            style={{
              fontSize: 11,
              letterSpacing: 0.7,
              color: C.ink,
              fontFamily: font.semibold,
            }}
          >
            FORM &amp; FUEL LENS
          </T>
        </View>

        <Row style={{ gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            testID="studio-zoom-toggle"
            accessibilityLabel={`Toggle camera zoom, currently ${zoom2x ? "2x" : "1x"}`}
            onPress={() => setZoom2x((v) => !v)}
            style={({ pressed }) => ({
              minWidth: 40,
              height: 34,
              paddingHorizontal: 10,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: zoom2x
                ? "rgba(242, 119, 126, 0.22)"
                : "rgba(14, 14, 18, 0.74)",
              borderWidth: 1,
              borderColor: zoom2x ? C.accent : "rgba(255, 255, 255, 0.14)",
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <T
              kind="small"
              style={{
                fontSize: 11.5,
                color: zoom2x ? "#ffe4e6" : C.ink,
                fontFamily: font.semibold,
              }}
            >
              {zoom2x ? "2×" : "1×"}
            </T>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            testID="studio-flash-toggle"
            accessibilityLabel={flashOn ? "Turn flash off" : "Turn flash on"}
            onPress={() => setFlashOn((v) => !v)}
            style={({ pressed }) => ({
              width: 34,
              height: 34,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: flashOn
                ? "rgba(251, 191, 36, 0.18)"
                : "rgba(14, 14, 18, 0.74)",
              borderWidth: 1,
              borderColor: flashOn
                ? "rgba(251, 191, 36, 0.7)"
                : "rgba(255, 255, 255, 0.14)",
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Zap size={15} color={flashOn ? "#fbbf24" : C.ink} />
          </Pressable>
        </Row>
      </Row>

      {/* Center Minimal Editorial Corner Brackets */}
      <View
        pointerEvents="none"
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          zIndex: 5,
        }}
      >
        <View
          style={{
            width: boxW,
            height: boxH,
            position: "relative",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {Platform.OS === "web" && !webStreamReady && (
            <View
              style={{
                position: "absolute",
                zIndex: 0,
                width: 144,
                height: 144,
                borderRadius: 72,
                backgroundColor: flashOn
                  ? "rgba(255, 255, 255, 0.06)"
                  : "rgba(242, 119, 126, 0.05)",
                borderWidth: 1,
                borderColor: "rgba(255, 255, 255, 0.06)",
              }}
            />
          )}
          {/* Top-left bracket */}
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 24,
              height: 24,
              borderTopWidth: 2.5,
              borderLeftWidth: 2.5,
              borderColor: C.ink,
              borderTopLeftRadius: 10,
            }}
          />
          {/* Top-right bracket */}
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 24,
              height: 24,
              borderTopWidth: 2.5,
              borderRightWidth: 2.5,
              borderColor: C.ink,
              borderTopRightRadius: 10,
            }}
          />
          {/* Bottom-left bracket */}
          <View
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              width: 24,
              height: 24,
              borderBottomWidth: 2.5,
              borderLeftWidth: 2.5,
              borderColor: C.ink,
              borderBottomLeftRadius: 10,
            }}
          />
          {/* Bottom-right bracket */}
          <View
            style={{
              position: "absolute",
              bottom: 0,
              right: 0,
              width: 24,
              height: 24,
              borderBottomWidth: 2.5,
              borderRightWidth: 2.5,
              borderColor: C.ink,
              borderBottomRightRadius: 10,
            }}
          />
        </View>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: "rgba(14, 14, 18, 0.72)",
            borderWidth: 1,
            borderColor: "rgba(255, 255, 255, 0.1)",
          }}
        >
          <T kind="small" style={{ fontSize: 11, color: C.muted }}>
            {framePrompt}
          </T>
        </View>
      </View>

      {/* Bottom Frosted Darkroom Dock */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 16,
          backgroundColor: "rgba(8, 8, 10, 0.88)",
          borderTopWidth: 1,
          borderTopColor: "rgba(255, 255, 255, 0.08)",
          gap: 12,
          zIndex: 10,
        }}
      >
        {/* Mode Strip: PLATE · LABEL · DESCRIBE · BARCODE */}
        <Row style={{ justifyContent: "center", gap: 14 }}>
          <Pressable
            accessibilityRole="button"
            testID="studio-frame-plate"
            onPress={() => setFraming("plate")}
            style={{ paddingVertical: 2 }}
          >
            <T
              kind="small"
              style={{
                fontSize: 11,
                letterSpacing: 0.9,
                color: framing === "plate" ? C.accent : C.muted,
                fontFamily: framing === "plate" ? font.semibold : font.medium,
              }}
            >
              PLATE
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            testID="studio-frame-label"
            onPress={() => setFraming("label")}
            style={{ paddingVertical: 2 }}
          >
            <T
              kind="small"
              style={{
                fontSize: 11,
                letterSpacing: 0.9,
                color: framing === "label" ? C.accent : C.muted,
                fontFamily: framing === "label" ? font.semibold : font.medium,
              }}
            >
              LABEL
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => onSwitchMode("describe")}
            style={{ paddingVertical: 2 }}
          >
            <T
              kind="small"
              style={{
                fontSize: 11,
                letterSpacing: 0.9,
                color: C.muted,
                fontFamily: font.medium,
              }}
            >
              DESCRIBE
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => onSwitchMode("barcode")}
            style={{ paddingVertical: 2 }}
          >
            <T
              kind="small"
              style={{
                fontSize: 11,
                letterSpacing: 0.9,
                color: C.muted,
                fontFamily: font.medium,
              }}
            >
              BARCODE
            </T>
          </Pressable>
        </Row>

        {/* Shutter Row */}
        <Row
          style={{
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 6,
          }}
        >
          <Pressable
            accessibilityRole="button"
            testID="scan-pick-gallery"
            accessibilityLabel="Choose from gallery"
            onPress={onPickGallery}
            style={({ pressed }) => ({
              minWidth: 74,
              height: 42,
              paddingHorizontal: 12,
              borderRadius: 999,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.14)",
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <ImageIcon size={15} color={C.ink} />
            <T kind="small" style={{ fontSize: 12, color: C.ink }}>
              Gallery
            </T>
          </Pressable>

          {/* Dual-Ring Studio Glass Shutter */}
          <Pressable
            accessibilityRole="button"
            testID="scan-take-photo"
            accessibilityLabel="Take photo"
            disabled={disabled || capturing}
            onPress={() => void handleShutter()}
            style={({ pressed }) => ({
              width: 70,
              height: 70,
              borderRadius: 35,
              padding: 4,
              borderWidth: 2.5,
              borderColor: C.ink,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ scale: pressed ? 0.91 : 1 }],
              opacity: disabled || capturing ? 0.5 : 1,
            })}
          >
            <View
              style={{
                width: "100%",
                height: "100%",
                borderRadius: 31,
                backgroundColor: C.ink,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: C.accent,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              />
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enter meal manually instead"
            onPress={onManual}
            style={({ pressed }) => ({
              minWidth: 74,
              height: 42,
              paddingHorizontal: 12,
              borderRadius: 999,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.14)",
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Camera size={14} color={C.muted} />
            <T kind="small" style={{ fontSize: 12, color: C.ink }}>
              Manual
            </T>
          </Pressable>
        </Row>
      </View>
    </View>
  );
}
