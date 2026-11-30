import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File as ExpoFile } from "expo-file-system";
import { Camera, ImageIcon, RotateCcw, Sparkles } from "./icons";
import { useStore } from "./store";
import { Meal, uid, validDate } from "./model";
import { parseEditorNumber as parseNumber } from "./editor-core";
import {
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
  onClose,
  onManual,
  onDirtyChange,
}: {
  date: string;
  onClose: () => void;
  onManual: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { state, dispatch } = useStore();
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [baseEstimate, setBaseEstimate] = useState<MealPhotoEstimate | null>(
    null,
  );
  const [portion, setPortion] = useState<number>(1);
  const [hint, setHint] = useState("");
  const [name, setName] = useState("");
  const [day, setDay] = useState(date);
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
  const saving = useRef(false);
  const scanSeq = useRef(0);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onDirtyChange?.(!!baseEstimate?.isFood);
    return () => onDirtyChange?.(false);
  }, [baseEstimate, onDirtyChange]);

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

  async function runScan(captured: CapturedPhoto, extraHint?: string) {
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
      });
      if (scanSeq.current !== seq) return;
      setBaseEstimate(estimate);
      if (estimate.isFood) {
        applyEstimate(estimate, 1);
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
      if (scanSeq.current === seq) setScanning(false);
    }
  }

  async function handleWebFile(file?: globalThis.File | null) {
    if (!file) return;
    setScanError("");
    setScanning(true);
    try {
      const prepared = await prepareWebImage(file);
      await runScan(prepared);
    } catch (err) {
      setScanning(false);
      setScanError(
        err instanceof Error
          ? err.message
          : "Could not open that photo. Please try another image.",
      );
    }
  }

  async function handleNativePick() {
    setScanError("");
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: "image/*",
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      setScanning(true);
      const mimeType = normalizeImageMime(asset.mimeType);
      const base64 = await new ExpoFile(asset.uri).base64();
      await runScan({
        previewUri: asset.uri,
        base64,
        mimeType,
      });
    } catch (err) {
      setScanning(false);
      setScanError(
        err instanceof Error
          ? err.message
          : "Could not open that photo. Please try another image.",
      );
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
    void handleNativePick();
  }

  function triggerGallery() {
    if (Platform.OS === "web") {
      if (galleryInputRef.current) {
        galleryInputRef.current.value = "";
        galleryInputRef.current.click();
      }
      return;
    }
    void handleNativePick();
  }

  function submit() {
    if (saving.current) return;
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

      {/* Initial empty state — take or pick a photo */}
      {!photo && !scanning && (
        <Panel style={{ gap: 14, alignItems: "center", paddingVertical: 24 }}>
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
            <Camera size={24} color={C.ink} />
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
              label={Platform.OS === "web" ? "Take photo" : "Choose food photo"}
              onPress={triggerCamera}
            />
            {Platform.OS === "web" && (
              <Button
                fullWidth
                testID="scan-pick-gallery"
                icon={<ImageIcon size={16} color={C.ink} />}
                label="Choose from gallery"
                onPress={triggerGallery}
              />
            )}
          </View>
          <Button
            compact
            variant="ghost"
            label="Enter meal manually instead"
            onPress={onManual}
          />
        </Panel>
      )}

      {/* Photo preview + Scanning indicator */}
      {photo && (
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

      {/* Error / Non-food message */}
      {!!scanError && !scanning && (
        <Panel style={{ gap: 12 }}>
          <ErrorText message={scanError} />
          <View style={styles.wrap}>
            <Button
              primary
              compact
              icon={<Camera size={14} color={C.bg} />}
              label="Try another photo"
              onPress={triggerCamera}
            />
            {Platform.OS === "web" && (
              <Button
                compact
                icon={<ImageIcon size={14} color={C.ink} />}
                label="Gallery"
                onPress={triggerGallery}
              />
            )}
            <Button compact label="Enter manually" onPress={onManual} />
          </View>
        </Panel>
      )}

      {/* Result editor */}
      {scaledPreview && !scanning && (
        <>
          {/* Quick portion multiplier chips */}
          <View style={{ gap: 8 }}>
            <Row>
              <T kind="small" style={{ color: C.muted }}>
                Portion size
              </T>
              <T kind="small" style={{ color: C.muted }}>
                {portion === 1 ? "Full visible plate" : `${portion}× visible`}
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

          {/* Detected item breakdown */}
          {(scaledPreview.items.length > 0 || !!scaledPreview.note) && (
            <Panel style={{ gap: 8, paddingVertical: 12 }}>
              <T
                kind="small"
                style={{ color: C.muted, fontFamily: font.semibold }}
              >
                What I spotted
              </T>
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

          {/* Optional refine hint */}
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
                if (photo && hint.trim()) void runScan(photo, hint.trim());
              }}
            />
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
