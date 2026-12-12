import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { File as ExpoFile } from "expo-file-system";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Camera, ImageIcon, RotateCcw, ScanBarcode, Sparkles } from "./icons";
import { useReducedMotion } from "./motion";
import { motionSpringEase } from "./motion-tokens";
import { useStore } from "./store";
import { localDate, Meal, type MealSlot, targetsFor, uid, validDate } from "./model";
import {
  defaultMealSlotForHour,
  MEAL_SLOT_LABELS,
} from "./fitness-upgrades-core";
import { getAiScanCount, incrementAiScanCount } from "./ai-usage";
import { lookupMealByBarcode } from "./barcode-lookup";
import {
  normalizeDecimalInput,
  parseEditorNumber as parseNumber,
} from "./editor-core";
import {
  analyzeMealDescription,
  analyzeMealPhoto,
  MealPhotoEstimate,
  normalizeImageMime,
  PORTION_MULTIPLIERS,
  scaleMealScan,
} from "./meal-photo-core";
import {
  Button,
  C,
  DateControl,
  ErrorText,
  Field,
  Panel,
  Row,
  styles,
  T,
} from "./ui";
import { font } from "./typography";
import { metricPalette } from "./metric-palette";

export type MealScanMode = "photo" | "describe" | "barcode";

type CapturedPhoto = {
  previewUri: string;
  base64: string;
  mimeType: string;
};

async function readBlobAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file."));
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

async function prepareWebImage(file: globalThis.File): Promise<CapturedPhoto> {
  const dataUrl = await readBlobAsDataUrl(file);
  const rawMime = normalizeImageMime(file.type);
  const rawBase64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";

  if (typeof document === "undefined" || typeof window === "undefined") {
    return { previewUri: dataUrl, base64: rawBase64, mimeType: rawMime };
  }

  try {
    const compressed = await new Promise<string>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Image decode failed"));
      img.src = dataUrl;
    });
    const base64 = compressed.includes(",") ? compressed.split(",")[1] : "";
    if (base64.length > 0) {
      return {
        previewUri: compressed,
        base64,
        mimeType: "image/jpeg",
      };
    }
  } catch {
    // Fall back to the original encoded file if browser canvas cannot decode it.
  }

  return { previewUri: dataUrl, base64: rawBase64, mimeType: rawMime };
}

export function MealPhotoScanner({
  date,
  initialMode = "photo",
  onClose,
  onManual,
  onDirtyChange,
}: {
  date: string;
  initialMode?: MealScanMode;
  onClose: () => void;
  onManual: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { state, dispatch } = useStore();
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<MealScanMode>(initialMode);
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const [modePillX] = useState(() => new Animated.Value(0));
  const [modePillStretch] = useState(() => new Animated.Value(1));
  const modeIndex = mode === "photo" ? 0 : mode === "describe" ? 1 : 2;
  const modeSlotW = Math.max(0, (tabBarWidth - 8) / 3);
  useEffect(() => {
    if (Platform.OS === "web" || modeSlotW <= 0) return;
    const target = modeIndex * modeSlotW;
    modePillX.stopAnimation();
    modePillStretch.stopAnimation();
    if (reduced) {
      modePillX.setValue(target);
      modePillStretch.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.spring(modePillX, {
        toValue: target,
        tension: 195,
        friction: 15,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.sequence([
        Animated.timing(modePillStretch, {
          toValue: 1.14,
          duration: 85,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.spring(modePillStretch, {
          toValue: 1,
          tension: 220,
          friction: 13,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    ]).start();
  }, [modeIndex, modeSlotW, reduced, modePillX, modePillStretch]);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [description, setDescription] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [scannerOpen, setScannerOpen] = useState(true);
  const lastBarcodeRef = useRef<string | null>(null);
  const [camPermission, requestCamPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [baseEstimate, setBaseEstimate] = useState<MealPhotoEstimate | null>(
    null,
  );
  const [portion, setPortion] = useState<number>(1);
  const [hint, setHint] = useState("");
  const [name, setName] = useState("");
  const [day, setDay] = useState(date);
  const [slot, setSlot] = useState<MealSlot>(() => defaultMealSlotForHour());
  const [values, setValues] = useState({
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
  });
  const [saveDish, setSaveDish] = useState(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [creationId] = useState(uid);
  const [scanCount, setScanCount] = useState<number | null>(null);
  const saving = useRef(false);
  useEffect(() => {
    let alive = true;
    void getAiScanCount(localDate()).then((n) => {
      if (alive) setScanCount(n);
    });
    return () => {
      alive = false;
    };
  }, []);
  const scanSeq = useRef(0);
  const scanAbort = useRef<AbortController | null>(null);
  const pickingRef = useRef(false);
  const mountRunPhoto = useRef<typeof runPhotoScan | null>(null);
  useEffect(() => {
    mountRunPhoto.current = runPhotoScan;
  });

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onDirtyChange?.(
      !!baseEstimate?.isFood ||
        description.trim().length > 0 ||
        barcodeInput.trim().length > 0,
    );
    return () => onDirtyChange?.(false);
  }, [baseEstimate, description, barcodeInput, onDirtyChange]);

  useEffect(() => {
    return () => {
      scanAbort.current?.abort();
      scanAbort.current = null;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    let active = true;
    void ImagePicker.getPendingResultAsync()
      .then(async (pending) => {
        if (!active || !Array.isArray(pending)) return;
        const first = pending[0];
        if (!first || !("canceled" in first) || first.canceled || !first.assets?.[0]) {
          return;
        }
        const asset = first.assets[0];
        const prepared = await prepareNativeImage(asset);
        if (active) await mountRunPhoto.current?.(prepared);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function prepareNativeImage(
    asset: ImagePicker.ImagePickerAsset,
  ): Promise<CapturedPhoto> {
    try {
      const maxDim = 1024;
      const w = asset.width ?? 0;
      const h = asset.height ?? 0;
      const actions: ImageManipulator.Action[] = [];
      if (Math.max(w, h) > maxDim) {
        actions.push({
          resize: w >= h ? { width: maxDim } : { height: maxDim },
        });
      }
      const result = await ImageManipulator.manipulateAsync(
        asset.uri,
        actions,
        {
          compress: 0.8,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        },
      );
      if (result.base64) {
        return {
          previewUri: result.uri || asset.uri,
          base64: result.base64,
          mimeType: "image/jpeg",
        };
      }
    } catch {
      /* Fallback to reading original picked file if manipulator fails. */
    }
    const base64 = asset.base64 || (await new ExpoFile(asset.uri).base64());
    return {
      previewUri: asset.uri,
      base64,
      mimeType: normalizeImageMime(asset.mimeType),
    };
  }

  function switchMode(next: MealScanMode) {
    if (next === mode) return;
    Keyboard.dismiss();
    scanAbort.current?.abort();
    scanAbort.current = null;
    scanSeq.current += 1;
    setMode(next);
    setScanning(false);
    setScanError("");
    setFormError("");
    setBaseEstimate(null);
    setHint("");
    setPortion(1);
    lastBarcodeRef.current = null;
    setScannerOpen(true);
    if (next !== "photo") setPhoto(null);
  }

  function applyEstimate(est: MealPhotoEstimate, mult: number) {
    const scaled = scaleMealScan(est, mult);
    setPortion(mult);
    setName(scaled.name);
    setValues({
      calories: String(scaled.calories),
      protein: String(scaled.protein),
      carbs: String(scaled.carbs),
      fat: String(scaled.fat),
    });
  }

  async function runPhotoScan(captured: CapturedPhoto, extraHint?: string) {
    scanAbort.current?.abort();
    const controller = new AbortController();
    scanAbort.current = controller;
    const seq = ++scanSeq.current;
    setPhoto(captured);
    setScanning(true);
    setScanError("");
    setFormError("");
    try {
      const estimate = await analyzeMealPhoto({
        base64: captured.base64,
        mimeType: captured.mimeType,
        hint: extraHint,
        signal: controller.signal,
        userContext: {
          profile: state.profile,
          targets: targetsFor(state, validDate(day) ? day : date),
        },
      });
      if (scanSeq.current !== seq) return;
      setBaseEstimate(estimate);
      if (estimate.isFood) {
        applyEstimate(estimate, 1);
        void incrementAiScanCount(localDate()).then(setScanCount);
      } else {
        setScanError(estimate.note);
      }
    } catch (err) {
      if (scanSeq.current !== seq) return;
      setBaseEstimate(null);
      setScanError(
        err instanceof Error
          ? err.message
          : "Couldn't analyze that photo right now.",
      );
    } finally {
      if (scanAbort.current === controller) scanAbort.current = null;
      if (scanSeq.current === seq) setScanning(false);
    }
  }

  async function runDescribeScan(text: string, extraHint?: string) {
    Keyboard.dismiss();
    scanAbort.current?.abort();
    const controller = new AbortController();
    scanAbort.current = controller;
    const seq = ++scanSeq.current;
    setScanning(true);
    setScanError("");
    setFormError("");
    try {
      const estimate = await analyzeMealDescription({
        description: text,
        hint: extraHint,
        signal: controller.signal,
        userContext: {
          profile: state.profile,
          targets: targetsFor(state, validDate(day) ? day : date),
        },
      });
      if (scanSeq.current !== seq) return;
      setBaseEstimate(estimate);
      if (estimate.isFood) {
        applyEstimate(estimate, 1);
        void incrementAiScanCount(localDate()).then(setScanCount);
      } else {
        setScanError(estimate.note);
      }
    } catch (err) {
      if (scanSeq.current !== seq) return;
      setBaseEstimate(null);
      setScanError(
        err instanceof Error
          ? err.message
          : "Couldn't calculate that meal right now.",
      );
    } finally {
      if (scanAbort.current === controller) scanAbort.current = null;
      if (scanSeq.current === seq) setScanning(false);
    }
  }

  async function runBarcodeScan(rawCode: string) {
    Keyboard.dismiss();
    scanAbort.current?.abort();
    const controller = new AbortController();
    scanAbort.current = controller;
    const seq = ++scanSeq.current;
    setBarcodeInput(rawCode.trim());
    setScanning(true);
    setScanError("");
    setFormError("");
    try {
      const estimate = await lookupMealByBarcode(rawCode, controller.signal);
      if (scanSeq.current !== seq) return;
      setBaseEstimate(estimate);
      applyEstimate(estimate, 1);
      setScannerOpen(false);
    } catch (err) {
      if (scanSeq.current !== seq) return;
      lastBarcodeRef.current = null;
      setBaseEstimate(null);
      setScanError(
        err instanceof Error
          ? err.message
          : "Couldn't look up that barcode right now.",
      );
    } finally {
      if (scanAbort.current === controller) scanAbort.current = null;
      if (scanSeq.current === seq) setScanning(false);
    }
  }

  async function handleWebFile(file?: globalThis.File | null) {
    if (!file) return;
    setScanError("");
    setScanning(true);
    try {
      const prepared = await prepareWebImage(file);
      await runPhotoScan(prepared);
    } catch (err) {
      setScanning(false);
      setScanError(
        err instanceof Error
          ? err.message
          : "Could not open that photo. Please try another image.",
      );
    }
  }

  async function handleNativeImage(source: "camera" | "gallery") {
    if (pickingRef.current) return;
    pickingRef.current = true;
    setScanError("");
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setScanError(
          source === "camera"
            ? "Camera permission is needed to take a meal photo. You can enable it in your phone Settings or pick from gallery."
            : "Photo library permission is needed to pick a meal photo. You can enable it in your phone Settings.",
        );
        return;
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        quality: 1,
        base64: false,
        allowsEditing: false,
      };
      const picked =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      setScanning(true);
      const prepared = await prepareNativeImage(asset);
      await runPhotoScan(prepared);
    } catch (err) {
      setScanning(false);
      setScanError(
        err instanceof Error
          ? err.message
          : "Could not open that photo. Please try another image.",
      );
    } finally {
      pickingRef.current = false;
    }
  }

  function triggerCamera() {
    if (Platform.OS === "web") {
      if (cameraInputRef.current) {
        cameraInputRef.current.value = "";
        cameraInputRef.current.click();
      }
      return;
    }
    void handleNativeImage("camera");
  }

  function triggerGallery() {
    if (Platform.OS === "web") {
      if (galleryInputRef.current) {
        galleryInputRef.current.value = "";
        galleryInputRef.current.click();
      }
      return;
    }
    void handleNativeImage("gallery");
  }

  function submit() {
    if (saving.current) return;
    Keyboard.dismiss();
    saving.current = true;
    try {
      if (!name.trim()) throw Error("Enter a dish name.");
      if (!validDate(day)) throw Error("Enter a date as YYYY-MM-DD.");
      const numbers = Object.fromEntries(
        Object.entries(values).map(([k, v]) => [
          k,
          parseNumber(v, k, k === "calories" ? 10000 : 1500),
        ]),
      );
      const meal = {
        id: creationId,
        date: day,
        name: name.trim(),
        slot,
        ...(scaledPreview?.sodiumMg ? { sodiumMg: scaledPreview.sodiumMg } : {}),
        ...numbers,
      } as Meal;
      setBusy(true);
      dispatch({ type: "meal", meal });
      if (saveDish) {
        const existing = state.dishes.find(
          (d) => d.name.toLowerCase() === meal.name.toLowerCase(),
        );
        dispatch({
          type: "dish",
          dish: {
            id: existing?.id ?? uid(),
            name: meal.name,
            calories: meal.calories,
            protein: meal.protein,
            carbs: meal.carbs,
            fat: meal.fat,
          },
        });
      }
      onDirtyChange?.(false);
      onClose();
    } catch (e) {
      saving.current = false;
      setBusy(false);
      setFormError((e as Error).message);
    }
  }

  const scaledPreview =
    baseEstimate && baseEstimate.isFood
      ? scaleMealScan(baseEstimate, portion)
      : null;

  const confidenceColor =
    baseEstimate?.confidence === "high"
      ? C.success
      : baseEstimate?.confidence === "low"
        ? C.warning
        : metricPalette.weight;

  return (
    <View style={{ gap: 16 }}>
      {Platform.OS === "web" &&
        React.createElement(
          React.Fragment,
          null,
          React.createElement("input", {
            ref: cameraInputRef,
            type: "file",
            accept: "image/*",
            capture: "environment",
            "aria-hidden": true,
            tabIndex: -1,
            style: { display: "none" },
            onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
              void handleWebFile(e.target.files?.[0]);
            },
          }),
          React.createElement("input", {
            ref: galleryInputRef,
            type: "file",
            accept: "image/*",
            "aria-hidden": true,
            tabIndex: -1,
            style: { display: "none" },
            onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
              void handleWebFile(e.target.files?.[0]);
            },
          }),
        )}

      {scanCount !== null && (
        <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
          <T kind="small" style={{ color: C.faint }}>
            {scanCount} AI {scanCount === 1 ? "scan" : "scans"} today
          </T>
        </Row>
      )}
      {/* Photo | Describe | Barcode segmented toggle */}
      <View
        accessibilityRole="tablist"
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0 && w !== tabBarWidth) setTabBarWidth(w);
        }}
        style={{
          flexDirection: "row",
          position: "relative",
          backgroundColor: C.surface,
          borderWidth: 1,
          borderColor: C.line,
          borderRadius: 999,
          padding: 4,
          gap: 4,
        }}
      >
        {Platform.OS === "web" ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 4,
              bottom: 4,
              left: 4,
              width: "32.5%" as any,
              borderRadius: 999,
              backgroundColor: C.raised,
              borderWidth: 1,
              borderColor: C.line,
              ...(reduced
                ? {}
                : ({
                    transition: `transform 260ms ${motionSpringEase}`,
                  } as any)),
              transform: [{ translateX: `${modeIndex * 100}%` as any }],
            }}
          />
        ) : modeSlotW > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 4,
              bottom: 4,
              left: 4,
              width: modeSlotW,
              borderRadius: 999,
              backgroundColor: C.raised,
              borderWidth: 1,
              borderColor: C.line,
              transform: [
                { translateX: modePillX },
                { scaleX: modePillStretch },
              ],
            }}
          />
        ) : null}
        {(
          [
            { id: "photo", label: "Photo", Icon: Camera },
            { id: "describe", label: "Describe", Icon: Sparkles },
            { id: "barcode", label: "Barcode", Icon: ScanBarcode },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = mode === id;
          return (
            <Pressable
              key={id}
              testID={`scan-mode-${id}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => switchMode(id)}
              style={({ pressed }) => ({
                flex: 1,
                zIndex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                minHeight: 40,
                borderRadius: 999,
                backgroundColor:
                  Platform.OS !== "web" && modeSlotW === 0 && active
                    ? C.raised
                    : "transparent",
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Icon size={15} color={active ? C.ink : C.muted} />
              <T
                kind="small"
                style={{
                  color: active ? C.ink : C.muted,
                  fontFamily: active ? font.semibold : font.medium,
                  fontSize: 13.5,
                }}
              >
                {label}
              </T>
            </Pressable>
          );
        })}
      </View>

      {/* ==================== PHOTO MODE ==================== */}
      {mode === "photo" && !photo && !scanning && (
        <Panel style={{ gap: 14, alignItems: "center", paddingVertical: 22 }}>
          <View
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              backgroundColor: C.raised,
              borderWidth: 1,
              borderColor: C.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Camera size={23} color={C.ink} />
          </View>
          <View style={{ gap: 4, alignItems: "center" }}>
            <T kind="heading" style={{ textAlign: "center" }}>
              Snap your meal
            </T>
            <T
              kind="small"
              style={{ color: C.muted, textAlign: "center", maxWidth: 300 }}
            >
              Take a photo of your plate or a nutrition label and I’ll estimate
              calories, protein, carbs, and fat for you.
            </T>
          </View>
          <View style={{ width: "100%", gap: 10, marginTop: 4 }}>
            <Button
              primary
              fullWidth
              testID="scan-take-photo"
              icon={<Camera size={16} color={C.bg} />}
              label="Take photo"
              onPress={triggerCamera}
            />
            <Button
              fullWidth
              testID="scan-pick-gallery"
              icon={<ImageIcon size={16} color={C.ink} />}
              label="Choose from gallery"
              onPress={triggerGallery}
            />
          </View>
          <Button
            compact
            fullWidth
            variant="ghost"
            label="Enter meal manually instead"
            onPress={onManual}
          />
        </Panel>
      )}

      {mode === "photo" && !photo && scanning && (
        <Panel style={{ gap: 10, paddingVertical: 20 }}>
          <Row style={{ justifyContent: "flex-start", gap: 10 }}>
            <ActivityIndicator size="small" color={C.ink} />
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontFamily: font.semibold, fontSize: 14 }}>
                Preparing photo…
              </T>
              <T kind="small" style={{ color: C.muted }}>
                Optimizing image size for fast nutrition estimation
              </T>
            </View>
          </Row>
        </Panel>
      )}

      {mode === "photo" && photo && (
        <View
          style={{
            borderRadius: 18,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: C.line,
            backgroundColor: C.surface,
          }}
        >
          <Image
            source={{ uri: photo.previewUri }}
            resizeMode="cover"
            style={{
              width: "100%",
              height: scaledPreview ? 170 : 220,
              backgroundColor: "#141414",
            }}
            accessibilityLabel="Selected meal photo"
          />
          {scanning && (
            <Row
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                gap: 10,
                justifyContent: "flex-start",
              }}
            >
              <ActivityIndicator size="small" color={C.ink} />
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontFamily: font.semibold, fontSize: 14 }}>
                  Analyzing your meal…
                </T>
                <T kind="small" style={{ color: C.muted }}>
                  Estimating portion size, calories, and macros
                </T>
              </View>
            </Row>
          )}
          {!scanning && scaledPreview && (
            <Row
              style={{
                paddingHorizontal: 14,
                paddingVertical: 10,
                gap: 10,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: "flex-start", gap: 6 }}>
                  <Sparkles size={13} color={confidenceColor} />
                  <T
                    kind="small"
                    style={{
                      color: confidenceColor,
                      fontFamily: font.semibold,
                    }}
                  >
                    {baseEstimate?.confidence === "high"
                      ? "High confidence"
                      : baseEstimate?.confidence === "low"
                        ? "Rough estimate"
                        : "Estimated"}
                  </T>
                </Row>
                {!!baseEstimate?.servingDescription && (
                  <T kind="small" style={{ color: C.muted }}>
                    {baseEstimate.servingDescription}
                  </T>
                )}
              </View>
              <Button
                compact
                icon={<RotateCcw size={13} color={C.ink} />}
                label="Retake"
                onPress={triggerCamera}
              />
            </Row>
          )}
        </View>
      )}

      {/* ==================== DESCRIBE MODE ==================== */}
      {mode === "describe" && (
        <Panel style={{ gap: 12 }}>
          <Field
            label="What did you eat?"
            value={description}
            onChangeText={setDescription}
            placeholder="e.g. Chicken rice with extra chicken, 1 boiled egg, iced teh o kosong"
            multiline
            numberOfLines={3}
            maxLength={400}
            textAlignVertical="top"
            style={{ minHeight: 84, paddingTop: 12 }}
          />
          <T kind="small" style={{ color: C.faint }}>
            Tip: include rough sizes like “1 bowl”, “200g”, or “half rice” for a
            closer estimate.
          </T>
          <Button
            primary={!scaledPreview}
            fullWidth
            testID="describe-calculate"
            disabled={!description.trim() || scanning}
            icon={
              scanning ? (
                <ActivityIndicator
                  size="small"
                  color={!scaledPreview ? C.bg : C.ink}
                />
              ) : (
                <Sparkles
                  size={15}
                  color={!scaledPreview ? C.bg : C.ink}
                />
              )
            }
            label={
              scanning
                ? "Calculating your meal…"
                : scaledPreview
                  ? "Recalculate from description"
                  : "Calculate calories"
            }
            onPress={() => {
              if (description.trim()) void runDescribeScan(description.trim());
            }}
          />
          {!scaledPreview && !scanning && (
            <Button
              compact
              fullWidth
              variant="ghost"
              label="Enter meal manually instead"
              onPress={() => {
                Keyboard.dismiss();
                onManual();
              }}
            />
          )}
        </Panel>
      )}

      {/* Estimate status banner for Describe mode */}
      {mode === "describe" && !scanning && scaledPreview && (
        <Row
          style={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 14,
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.line,
            gap: 10,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Row style={{ justifyContent: "flex-start", gap: 6 }}>
              <Sparkles size={13} color={confidenceColor} />
              <T
                kind="small"
                style={{ color: confidenceColor, fontFamily: font.semibold }}
              >
                {baseEstimate?.confidence === "high"
                  ? "High confidence"
                  : baseEstimate?.confidence === "low"
                    ? "Rough estimate"
                    : "Estimated"}
              </T>
            </Row>
            {!!baseEstimate?.servingDescription && (
              <T kind="small" style={{ color: C.muted }}>
                {baseEstimate.servingDescription}
              </T>
            )}
          </View>
        </Row>
      )}

      {/* ==================== BARCODE MODE ==================== */}
      {mode === "barcode" && (
        <Panel style={{ gap: 12 }}>
          {Platform.OS !== "web" && !scaledPreview && scannerOpen && (
            !camPermission?.granted ? (
              <View style={{ gap: 10 }}>
                <T kind="small" style={{ color: C.muted }}>
                  Allow camera access to scan packaged food barcodes, or type the
                  barcode digits below.
                </T>
                <Button
                  primary
                  fullWidth
                  icon={<ScanBarcode size={15} color={C.bg} />}
                  label="Enable camera for barcode scan"
                  onPress={() => void requestCamPermission()}
                />
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                <View
                  style={{
                    height: 220,
                    borderRadius: 14,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor: C.line,
                    backgroundColor: "#000",
                  }}
                >
                  <CameraView
                    style={{ flex: 1 }}
                    facing="back"
                    barcodeScannerSettings={{
                      barcodeTypes: [
                        "ean13",
                        "ean8",
                        "upc_a",
                        "upc_e",
                        "code128",
                      ],
                    }}
                    onBarcodeScanned={({ data }) => {
                      if (
                        !scanning &&
                        data &&
                        lastBarcodeRef.current !== data
                      ) {
                        lastBarcodeRef.current = data;
                        void runBarcodeScan(data);
                      }
                    }}
                  />
                </View>
                <Row style={{ justifyContent: "space-between", gap: 8 }}>
                  <T kind="small" style={{ color: C.faint, flex: 1 }}>
                    Point camera at an EAN or UPC food barcode
                  </T>
                  <Button
                    compact
                    variant="ghost"
                    label="Hide camera"
                    onPress={() => setScannerOpen(false)}
                  />
                </Row>
              </View>
            )
          )}
          {Platform.OS !== "web" && !scaledPreview && !scannerOpen && (
            <Button
              compact
              icon={<ScanBarcode size={14} color={C.ink} />}
              label="Open camera scanner"
              onPress={() => {
                lastBarcodeRef.current = null;
                setScannerOpen(true);
              }}
            />
          )}
          <Field
            label="Barcode number (EAN / UPC)"
            value={barcodeInput}
            onChangeText={setBarcodeInput}
            keyboardType="number-pad"
            placeholder="e.g. 5449000000996"
            maxLength={20}
          />
          <Button
            primary={!scaledPreview}
            fullWidth
            testID="barcode-lookup"
            disabled={!barcodeInput.trim() || scanning}
            icon={
              scanning ? (
                <ActivityIndicator
                  size="small"
                  color={!scaledPreview ? C.bg : C.ink}
                />
              ) : (
                <ScanBarcode
                  size={15}
                  color={!scaledPreview ? C.bg : C.ink}
                />
              )
            }
            label={
              scanning
                ? "Looking up barcode…"
                : scaledPreview
                  ? "Look up another code"
                  : "Look up barcode"
            }
            onPress={() => {
              if (barcodeInput.trim()) void runBarcodeScan(barcodeInput.trim());
            }}
          />
          {!scaledPreview && !scanning && (
            <Button
              compact
              fullWidth
              variant="ghost"
              label="Enter meal manually instead"
              onPress={() => {
                Keyboard.dismiss();
                onManual();
              }}
            />
          )}
        </Panel>
      )}

      {/* Status banner for Barcode mode */}
      {mode === "barcode" && !scanning && scaledPreview && (
        <Row
          style={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 14,
            backgroundColor: C.surface,
            borderWidth: 1,
            borderColor: C.line,
            gap: 10,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Row style={{ justifyContent: "flex-start", gap: 6 }}>
              <ScanBarcode size={13} color={C.success} />
              <T
                kind="small"
                style={{ color: C.success, fontFamily: font.semibold }}
              >
                Open Food Facts match
              </T>
            </Row>
            {!!baseEstimate?.servingDescription && (
              <T kind="small" style={{ color: C.muted }}>
                {baseEstimate.servingDescription}
              </T>
            )}
          </View>
          {Platform.OS !== "web" && (
            <Button
              compact
              icon={<ScanBarcode size={13} color={C.ink} />}
              label="Scan another"
              onPress={() => {
                lastBarcodeRef.current = null;
                setBaseEstimate(null);
                setScanError("");
                setScannerOpen(true);
              }}
            />
          )}
        </Row>
      )}

      {/* Error / Non-food message */}
      {!!scanError && !scanning && (
        <Panel style={{ gap: 12 }}>
          <ErrorText message={scanError} />
          <View style={styles.wrap}>
            {mode === "photo" ? (
              <>
                <Button
                  primary
                  compact
                  icon={<Camera size={14} color={C.bg} />}
                  label="Try another photo"
                  onPress={triggerCamera}
                />
                <Button
                  compact
                  icon={<ImageIcon size={14} color={C.ink} />}
                  label="Gallery"
                  onPress={triggerGallery}
                />
              </>
            ) : mode === "barcode" ? (
              <>
                <Button
                  primary
                  compact
                  icon={<ScanBarcode size={14} color={C.bg} />}
                  label="Retry barcode"
                  disabled={!barcodeInput.trim()}
                  onPress={() => {
                    if (barcodeInput.trim())
                      void runBarcodeScan(barcodeInput.trim());
                  }}
                />
                {Platform.OS !== "web" && (
                  <Button
                    compact
                    label="Scan again"
                    onPress={() => {
                      lastBarcodeRef.current = null;
                      setScanError("");
                      setScannerOpen(true);
                    }}
                  />
                )}
              </>
            ) : (
              <Button
                primary
                compact
                icon={<Sparkles size={14} color={C.bg} />}
                label="Try again"
                disabled={!description.trim()}
                onPress={() => {
                  if (description.trim())
                    void runDescribeScan(description.trim());
                }}
              />
            )}
            <Button compact label="Enter manually" onPress={onManual} />
          </View>
        </Panel>
      )}

      {/* Shared editable result view */}
      {scaledPreview && !scanning && (
        <>
          <View style={{ gap: 8 }}>
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                Portion size
              </T>
              <T kind="small" style={{ color: C.muted }}>
                {portion === 1
                  ? mode === "photo"
                    ? "Full visible plate"
                    : mode === "barcode"
                      ? "Single package serving"
                      : "As described"
                  : `${portion}× serving`}
              </T>
            </Row>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {PORTION_MULTIPLIERS.map((m) => (
                <Button
                  key={m}
                  compact
                  selected={portion === m}
                  label={`${m}×`}
                  onPress={() => {
                    if (baseEstimate) applyEstimate(baseEstimate, m);
                  }}
                />
              ))}
            </ScrollView>
          </View>

          <Field
            label="Dish name"
            value={name}
            onChangeText={setName}
            placeholder="Meal name"
            maxLength={120}
          />

          <View style={styles.wrap}>
            {(["calories", "protein", "carbs", "fat"] as const).map((k) => (
              <Field
                grid
                key={k}
                label={
                  k === "calories"
                    ? "Calories (kcal)"
                    : `${k[0].toUpperCase() + k.slice(1)} (g)`
                }
                keyboardType="decimal-pad"
                value={values[k]}
                onChangeText={(v) => setValues((x) => ({ ...x, [k]: v }))}
              />
            ))}
          </View>

          {(scaledPreview.items.length > 0 ||
            !!scaledPreview.note ||
            scaledPreview.sodiumMg !== undefined) && (
            <Panel style={{ gap: 8, paddingVertical: 12 }}>
              <Row style={{ gap: 8, alignItems: "center" }}>
                <T
                  kind="small"
                  style={{
                    color: C.muted,
                    fontFamily: font.semibold,
                    flex: 1,
                  }}
                >
                  {mode === "photo" ? "What I spotted" : "Breakdown"}
                </T>
                {scaledPreview.sodiumMg !== undefined &&
                  scaledPreview.sodiumMg > 0 && (
                    <View
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                        borderRadius: 999,
                        backgroundColor: "rgba(255,255,255,0.06)",
                        borderWidth: 1,
                        borderColor: C.line,
                      }}
                    >
                      <T
                        kind="small"
                        style={{
                          color: C.muted,
                          fontSize: 11.5,
                          fontFamily: font.medium,
                        }}
                      >
                        ~{scaledPreview.sodiumMg.toLocaleString()} mg sodium
                      </T>
                    </View>
                  )}
              </Row>
              {scaledPreview.items.map((item, idx) => (
                <Row
                  key={`${item.name}-${idx}`}
                  style={{
                    paddingTop: idx > 0 ? 6 : 0,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: C.lineSubtle,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <T style={{ fontSize: 13.5 }}>{item.name}</T>
                    {!!item.portion && (
                      <T kind="small" style={{ color: C.faint }}>
                        {item.portion}
                      </T>
                    )}
                  </View>
                  <T
                    kind="small"
                    style={{ color: C.muted, fontFamily: font.semibold }}
                  >
                    {item.calories} kcal
                    {item.protein !== undefined ? ` · ${item.protein}g P` : ""}
                  </T>
                </Row>
              ))}
              {!!scaledPreview.note && (
                <T kind="small" style={{ color: C.faint, marginTop: 2 }}>
                  {scaledPreview.note}
                </T>
              )}
            </Panel>
          )}

          {scaledPreview.variation && (
            <Panel style={{ gap: 8, paddingVertical: 12 }}>
              <Row style={{ gap: 8, alignItems: "center" }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T
                    kind="small"
                    style={{ color: C.muted, fontFamily: font.semibold }}
                  >
                    Comparison · {scaledPreview.variation.label}
                  </T>
                  <T kind="small" style={{ color: C.faint, fontSize: 12 }}>
                    {scaledPreview.variation.calories} kcal ·{" "}
                    {scaledPreview.variation.protein}g P ·{" "}
                    {scaledPreview.variation.carbs}g C ·{" "}
                    {scaledPreview.variation.fat}g F
                    {scaledPreview.variation.sodiumMg > 0
                      ? ` · ${scaledPreview.variation.sodiumMg.toLocaleString()} mg Na`
                      : ""}
                  </T>
                </View>
                <Button
                  compact
                  variant="subtle"
                  label="Use this"
                  onPress={() => {
                    const v = scaledPreview.variation!;
                    if (baseEstimate) {
                      setBaseEstimate({
                        ...baseEstimate,
                        calories: v.calories,
                        protein: v.protein,
                        carbs: v.carbs,
                        fat: v.fat,
                        sodiumMg: v.sodiumMg,
                        servingDescription: v.label,
                        variation: undefined,
                      });
                    }
                    setPortion(1);
                    setValues({
                      calories: String(v.calories),
                      protein: String(v.protein),
                      carbs: String(v.carbs),
                      fat: String(v.fat),
                    });
                  }}
                />
              </Row>
            </Panel>
          )}

          {scaledPreview.tweaks &&
            scaledPreview.tweaks.length > 0 &&
            (() => {
              const liveProteinNum = Number(
                normalizeDecimalInput(values.protein),
              );
              const liveProtein = Number.isFinite(liveProteinNum)
                ? Math.max(0, Math.round(liveProteinNum))
                : scaledPreview.protein;
              return (
                <Panel style={{ gap: 6, paddingVertical: 12 }}>
                  <Row style={{ gap: 8, alignItems: "center" }}>
                    <T
                      kind="small"
                      style={{ color: C.muted, fontFamily: font.semibold, flex: 1 }}
                    >
                      Macro coaching
                    </T>
                    <T
                      kind="small"
                      style={{
                        color: liveProtein >= 30 ? C.success : C.warning,
                        fontFamily: font.semibold,
                        fontSize: 11.5,
                      }}
                    >
                      {liveProtein >= 30
                        ? "✓ Hits 30–40g protein target"
                        : `${Math.max(1, 30 - liveProtein)}g under 30g meal target`}
                    </T>
                  </Row>
                  {scaledPreview.tweaks.map((tweak, idx) => (
                    <T
                      key={idx}
                      kind="small"
                      style={{ color: C.ink, fontSize: 12.5, lineHeight: 18 }}
                    >
                      • {tweak}
                    </T>
                  ))}
                </Panel>
              );
            })()}

          {mode === "photo" && (
            <Row style={{ alignItems: "flex-end", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Refine with a note (optional)"
                  value={hint}
                  onChangeText={setHint}
                  placeholder="e.g. No sauce, 200g chicken"
                  maxLength={140}
                />
              </View>
              <Button
                compact
                label="Re-scan"
                disabled={!hint.trim() || scanning}
                onPress={() => {
                  if (photo && hint.trim())
                    void runPhotoScan(photo, hint.trim());
                }}
              />
            </Row>
          )}

          <T kind="small" style={{ color: C.muted }}>
            Meal slot
          </T>
          <Row style={{ flexWrap: "wrap", gap: 6 }}>
            {(["breakfast", "lunch", "dinner", "snack"] as const).map((s) => (
              <Button
                key={s}
                compact
                selected={slot === s}
                label={MEAL_SLOT_LABELS[s]}
                onPress={() => setSlot(s)}
              />
            ))}
          </Row>

          <T kind="small" style={{ color: C.muted }}>
            Meal date
          </T>
          <DateControl
            date={validDate(day) ? day : date}
            onChange={setDay}
          />

          <Button
            selected={saveDish}
            label={
              saveDish ? "Save to my dishes: on" : "Also save to my dishes"
            }
            onPress={() => setSaveDish((v) => !v)}
          />

          <ErrorText message={formError} />

          <Button
            primary
            fullWidth
            testID="scan-save-meal"
            label={busy ? "Saving…" : "Save meal"}
            disabled={busy}
            onPress={submit}
          />
        </>
      )}
    </View>
  );
}
