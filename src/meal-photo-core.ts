import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  Schema,
} from "firebase/ai";
import { firebaseApp } from "./firebase-app";
import type { Profile, Targets } from "./model";

export type MealPhotoItem = {
  name: string;
  portion: string;
  calories: number;
  protein?: number;
};

export type MealScanVariation = {
  label: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sodiumMg: number;
};

export type MealScanConfidence = "high" | "medium" | "low";

export type MealPhotoEstimate = {
  isFood: boolean;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sodiumMg?: number;
  servingDescription: string;
  confidence: MealScanConfidence;
  items: MealPhotoItem[];
  variation?: MealScanVariation;
  tweaks?: string[];
  note: string;
};

export type MealScanUserContext = {
  profile?: Partial<Profile> | null;
  targets?: Partial<Targets> | null;
};

export const MEAL_SCAN_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
] as const;

const MODEL_TIMEOUT_MS = 16000;

export const PORTION_MULTIPLIERS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

const clampRound = (value: unknown, max: number): number => {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(max, Math.round(num));
};

const cleanText = (value: unknown, maxLen: number): string => {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
};

export function sniffBase64Mime(
  base64: string,
  fallback?: string | null,
): string {
  const trimmed = base64.trim();
  if (trimmed.startsWith("/9j/")) return "image/jpeg";
  if (trimmed.startsWith("iVBOR")) return "image/png";
  if (trimmed.startsWith("UklGR")) return "image/webp";
  return normalizeImageMime(fallback);
}

export function normalizeImageMime(mime?: string | null): string {
  const raw = (mime || "").toLowerCase().trim();
  if (raw === "image/jpg") return "image/jpeg";
  if (
    raw === "image/jpeg" ||
    raw === "image/png" ||
    raw === "image/webp" ||
    raw === "image/heic" ||
    raw === "image/heif"
  ) {
    return raw;
  }
  return "image/jpeg";
}

export function buildMacroEstimatorSystemInstruction(
  userContext?: MealScanUserContext,
): string {
  const targets = userContext?.targets;
  const profile = userContext?.profile;

  const dailyKcal =
    targets?.calories && targets.calories > 0 ? targets.calories : 2800;
  const dailyProtein =
    targets?.protein && targets.protein > 0 ? `${targets.protein} g` : "120–135 g";
  const dailyCarbs =
    targets?.carbs && targets.carbs > 0 ? `${targets.carbs} g` : "380–420 g";
  const dailyFat =
    targets?.fat && targets.fat > 0 ? `${targets.fat} g` : "65–75 g";

  const heightStr = profile?.heightCm ? `${profile.heightCm} cm` : "179 cm";
  const weightStr = profile?.weightKg ? `${profile.weightKg} kg` : "63 kg";
  const goalStr = profile?.goal?.trim() || "lean weight and strength gain";

  return [
    "You are the Macro and Calorie Estimator skill for a fitness & nutrition tracker, tailored for lean weight and strength gain.",
    `User Baseline & Targets: ${heightStr}, ${weightStr}, goal: ${goalStr}. Daily targets: ~${dailyKcal} kcal/day | ${dailyProtein} protein | ${dailyCarbs} carbs | ${dailyFat} fat. Per-meal protein benchmark: ~30–40 g complete protein per feeding to maximize muscle protein synthesis.`,
    "Regional Context: Default to Singapore hawker, zi char, cai fan, food court, and local chain restaurant portions and recipes unless stated otherwise.",
    "Estimation Steps:",
    "1. Identify individual food items, ingredients, cooking methods (fried, steamed, braised, boiled), and sauces/gravies. If portion sizes or weights are not specified, estimate realistic standard Singapore hawker, restaurant, or home servings. State key assumptions clearly in note (cooked vs. raw weights, gravy inclusion, drink ice/sugar levels).",
    "2. Estimate calories (kcal), protein (g), carbs (g), fat (g), and sodium (mg). Account realistically for high-density calorie & sodium sources: hawker/restaurant cooking oils, frying batter, coconut milk (santan), mayonnaise, sambal, and braising gravies (condiments/sauces often add 60–250 kcal and 200–600 mg sodium without adding visible volume).",
    "3. Provide one realistic comparison variation (e.g., without extra gravy, air-fried vs. deep-fried, less oil, or adding 2 boiled eggs / unsweetened soy milk) with its calories, protein, carbs, fat, and sodiumMg.",
    "4. Provide 1 to 2 short, practical tweaks evaluating how well the meal hits the ~30–40 g per-meal protein benchmark and fits the daily calorie and fat budget.",
    "Consistency rule: Total calories must align roughly with 4*protein + 4*carbs + 9*fat and the sum of item calories.",
  ].join("\n");
}

export function parseMealScanResponse(rawText: string): MealPhotoEstimate {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: Record<string, unknown>;
  try {
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    const candidate =
      start >= 0 && end > start ? unfenced.slice(start, end + 1) : unfenced;
    const obj = JSON.parse(candidate);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      throw new Error("Invalid response object.");
    }
    parsed = obj as Record<string, unknown>;
  } catch {
    throw new Error(
      "Could not read the nutrition estimate. Try a clearer photo of the meal.",
    );
  }

  const isFood = parsed.isFood !== false;
  const name = cleanText(parsed.name, 100);
  const protein = clampRound(parsed.protein, 1500);
  const carbs = clampRound(parsed.carbs, 1500);
  const fat = clampRound(parsed.fat, 1500);
  const macroKcal = Math.min(10000, protein * 4 + carbs * 4 + fat * 9);
  const rawCalories = clampRound(parsed.calories, 10000);
  const calories = rawCalories > 0 ? rawCalories : macroKcal;
  const rawSodium = clampRound(parsed.sodiumMg, 20000);

  const confRaw = cleanText(parsed.confidence, 16).toLowerCase();
  const confidence: MealScanConfidence =
    confRaw === "high" || confRaw === "medium" || confRaw === "low"
      ? confRaw
      : "medium";

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items: MealPhotoItem[] = rawItems
    .slice(0, 8)
    .map((entry): MealPhotoItem | null => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as Record<string, unknown>;
      const itemName = cleanText(item.name, 60);
      if (!itemName) return null;
      const itemProtein =
        item.protein !== undefined ? clampRound(item.protein, 500) : undefined;
      return {
        name: itemName,
        portion: cleanText(item.portion, 48),
        calories: clampRound(item.calories, 5000),
        ...(itemProtein !== undefined ? { protein: itemProtein } : {}),
      };
    })
    .filter((entry): entry is MealPhotoItem => entry !== null);

  let variation: MealScanVariation | undefined;
  if (parsed.variation && typeof parsed.variation === "object" && !Array.isArray(parsed.variation)) {
    const v = parsed.variation as Record<string, unknown>;
    const vLabel = cleanText(v.label, 80);
    if (vLabel) {
      const vProtein = clampRound(v.protein, 1500);
      const vCarbs = clampRound(v.carbs, 1500);
      const vFat = clampRound(v.fat, 1500);
      const vKcalRaw = clampRound(v.calories, 10000);
      const vKcal =
        vKcalRaw > 0
          ? vKcalRaw
          : Math.min(10000, vProtein * 4 + vCarbs * 4 + vFat * 9);
      variation = {
        label: vLabel,
        calories: vKcal,
        protein: vProtein,
        carbs: vCarbs,
        fat: vFat,
        sodiumMg: clampRound(v.sodiumMg, 20000),
      };
    }
  }

  const rawTweaks = Array.isArray(parsed.tweaks) ? parsed.tweaks : [];
  const tweaks = rawTweaks
    .slice(0, 3)
    .map((t) => cleanText(t, 160))
    .filter(Boolean);

  const servingDescription = cleanText(parsed.servingDescription, 100);
  const note = cleanText(parsed.note, 260);

  if (!isFood) {
    return {
      isFood: false,
      name: "",
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      servingDescription: "",
      confidence: "low",
      items: [],
      note:
        note ||
        "No food or drink was clearly visible in this photo. Try taking a closer shot of your meal.",
    };
  }

  return {
    isFood: true,
    name: name || "Scanned meal",
    calories,
    protein,
    carbs,
    fat,
    ...(rawSodium > 0 ? { sodiumMg: rawSodium } : {}),
    servingDescription,
    confidence,
    items,
    ...(variation ? { variation } : {}),
    ...(tweaks.length > 0 ? { tweaks } : {}),
    note,
  };
}

export function scaleMealScan(
  base: MealPhotoEstimate,
  multiplier: number,
): MealPhotoEstimate {
  const safeMult =
    Number.isFinite(multiplier) && multiplier > 0
      ? Math.min(5, Math.max(0.25, multiplier))
      : 1;
  return {
    ...base,
    calories: clampRound(base.calories * safeMult, 10000),
    protein: clampRound(base.protein * safeMult, 1500),
    carbs: clampRound(base.carbs * safeMult, 1500),
    fat: clampRound(base.fat * safeMult, 1500),
    ...(base.sodiumMg !== undefined
      ? { sodiumMg: clampRound(base.sodiumMg * safeMult, 20000) }
      : {}),
    items: base.items.map((item) => ({
      ...item,
      calories: clampRound(item.calories * safeMult, 5000),
      ...(item.protein !== undefined
        ? { protein: clampRound(item.protein * safeMult, 500) }
        : {}),
    })),
    ...(base.variation
      ? {
          variation: {
            ...base.variation,
            calories: clampRound(base.variation.calories * safeMult, 10000),
            protein: clampRound(base.variation.protein * safeMult, 1500),
            carbs: clampRound(base.variation.carbs * safeMult, 1500),
            fat: clampRound(base.variation.fat * safeMult, 1500),
            sodiumMg: clampRound(base.variation.sodiumMg * safeMult, 20000),
          },
        }
      : {}),
  };
}

export function friendlyMealScanError(
  error: unknown,
  mode: "photo" | "describe" = "photo",
): string {
  const isDescribe = mode === "describe";
  const noun = isDescribe ? "meal analyzer" : "photo scanner";
  const action = isDescribe
    ? "analyze a meal description"
    : "scan a food photo";
  const message =
    error instanceof Error ? error.message : String(error ?? "");
  const lower = message.toLowerCase();
  if (lower.includes("timed out") || lower.includes("timeout")) {
    return isDescribe
      ? "Meal calculation took too long. Check your connection and try again, or enter manually."
      : "Photo upload timed out on your connection. Try again on Wi-Fi or enter the meal manually.";
  }
  if (
    lower.includes("offline") ||
    lower.includes("network") ||
    lower.includes("failed to fetch")
  ) {
    return `You appear to be offline. Reconnect to ${action}, or enter the meal manually.`;
  }
  if (
    lower.includes("quota") ||
    lower.includes("429") ||
    lower.includes("resource_exhausted")
  ) {
    return `The ${noun} is busy right now. Wait a moment and try again, or enter the meal manually.`;
  }
  if (
    lower.includes("api-not-enabled") ||
    lower.includes("permission_denied")
  ) {
    return "AI meal estimation isn't enabled on this Firebase project yet. Enter the meal manually for now.";
  }
  if (lower.includes("blocked") || lower.includes("safety")) {
    return isDescribe
      ? "That description couldn't be analyzed. Reword your meal slightly or enter manually."
      : "That photo couldn't be analyzed. Try a clearer photo of just the meal.";
  }
  if (message.includes("Could not read the nutrition estimate")) {
    return message;
  }
  return isDescribe
    ? "Couldn't calculate that meal right now. Try again or enter the meal manually."
    : "Couldn't analyze that photo right now. Try again or enter the meal manually.";
}

const mealResponseSchema = Schema.object({
  properties: {
    isFood: Schema.boolean({
      description:
        "True if the input contains food, a meal, snack, or caloric drink; false otherwise.",
    }),
    name: Schema.string({
      description:
        "Short, natural meal name suitable for a food log (e.g. 'Steamed chicken rice & egg').",
    }),
    calories: Schema.integer({
      description: "Estimated total calories (kcal) for the full serving.",
    }),
    protein: Schema.integer({
      description: "Estimated total protein in grams.",
    }),
    carbs: Schema.integer({
      description: "Estimated total carbohydrates in grams.",
    }),
    fat: Schema.integer({
      description: "Estimated total fat in grams.",
    }),
    sodiumMg: Schema.integer({
      description: "Estimated total sodium in milligrams (mg).",
    }),
    servingDescription: Schema.string({
      description:
        "Brief portion summary noting cooked/raw or Singapore hawker serving context.",
    }),
    confidence: Schema.string({
      description: "One of: high, medium, low.",
    }),
    items: Schema.array({
      description:
        "Individual food/sauce components with portion, cooking method, calories, and protein.",
      items: Schema.object({
        properties: {
          name: Schema.string(),
          portion: Schema.string(),
          calories: Schema.integer(),
          protein: Schema.integer(),
        },
      }),
    }),
    variation: Schema.object({
      description:
        "One realistic comparison variation (e.g. without extra gravy, air-fried, or +2 boiled eggs).",
      properties: {
        label: Schema.string(),
        calories: Schema.integer(),
        protein: Schema.integer(),
        carbs: Schema.integer(),
        fat: Schema.integer(),
        sodiumMg: Schema.integer(),
      },
    }),
    tweaks: Schema.array({
      description:
        "1 to 2 actionable tweaks evaluating the ~30-40g per-meal protein target and daily calorie/fat budget.",
      items: Schema.string(),
    }),
    note: Schema.string({
      description:
        "Key assumptions (cooked vs. raw weights, cooking oil, gravy, sambal, or drink sugar/ice level).",
    }),
  },
});

const PHOTO_PROMPT = [
  "Analyze this meal photo following your Macro and Calorie Estimator instructions.",
  "If the photo shows packaged food or a nutrition label, read the label carefully.",
  "If there is no food or drink in the image, set isFood=false and explain briefly in note.",
  "Keep the meal name concise (2-6 words), include hidden oil/gravy/sauce calories and sodium, provide one realistic variation comparison, and give 1-2 practical macro tweaks.",
].join(" ");

const DESCRIBE_PROMPT = [
  "Calculate realistic calories, protein, carbs, fat, and sodium from the user's written meal description following your Macro and Calorie Estimator instructions.",
  "Respect explicit weights, counts, and modifiers (e.g. '200g cooked', 'half rice', 'extra chicken', 'kosong', 'less oil', 'no gravy').",
  "Default to standard Singapore hawker, cai fan, zi char, food court, or local chain servings when unspecified, and state assumptions clearly in note.",
  "If the text does not describe any food, snack, or drink, set isFood=false and explain briefly in note.",
  "Keep the meal name concise (2-6 words), break each component into items, provide one realistic variation comparison, and give 1-2 practical macro tweaks.",
].join(" ");

let cachedAi: ReturnType<typeof getAI> | null = null;
function getAiClient() {
  if (!cachedAi) {
    cachedAi = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  }
  return cachedAi;
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  return (error as { name?: string }).name === "AbortError";
}

function shouldTryNextModel(error: unknown): boolean {
  const msg = (
    error instanceof Error ? error.message : String(error ?? "")
  ).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("500") ||
    msg.includes("429") ||
    msg.includes("404") ||
    msg.includes("high demand") ||
    msg.includes("deadline") ||
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("unavailable") ||
    msg.includes("overloaded") ||
    msg.includes("could not read the nutrition estimate")
  );
}

async function generateWithAbort(
  model: ReturnType<typeof getGenerativeModel>,
  input: Parameters<ReturnType<typeof getGenerativeModel>["generateContent"]>[0],
  outerSignal?: AbortSignal,
) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, MODEL_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      outerSignal.addEventListener("abort", onOuterAbort, { once: true });
    }
  }
  try {
    return await model.generateContent(input, {
      signal: controller.signal,
      timeout: MODEL_TIMEOUT_MS,
    });
  } catch (err) {
    if (timedOut) {
      throw new Error("Request timed out.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
    outerSignal?.removeEventListener("abort", onOuterAbort);
  }
}

export async function analyzeMealPhoto({
  base64,
  mimeType,
  hint,
  userContext,
  signal,
}: {
  base64: string;
  mimeType: string;
  hint?: string;
  userContext?: MealScanUserContext;
  signal?: AbortSignal;
}): Promise<MealPhotoEstimate> {
  if (!base64.trim()) {
    throw new Error("No photo data received. Please select a photo again.");
  }
  const ai = getAiClient();
  const systemInstruction = buildMacroEstimatorSystemInstruction(userContext);
  const prompt = hint?.trim()
    ? `${PHOTO_PROMPT} User context for this meal: ${hint.trim().slice(0, 160)}`
    : PHOTO_PROMPT;
  const imagePart = {
    inlineData: {
      data: base64,
      mimeType: sniffBase64Mime(base64, mimeType),
    },
  };

  let lastError: unknown = null;
  for (const modelName of MEAL_SCAN_MODELS) {
    if (signal?.aborted) break;
    try {
      const model = getGenerativeModel(ai, {
        model: modelName,
        systemInstruction,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1536,
          responseMimeType: "application/json",
          responseSchema: mealResponseSchema,
        },
      });
      const result = await generateWithAbort(model, [prompt, imagePart], signal);
      const text = result.response.text();
      return parseMealScanResponse(text);
    } catch (error) {
      lastError = error;
      if (signal?.aborted || isAbortError(error)) {
        break;
      }
      if (!shouldTryNextModel(error)) {
        break;
      }
    }
  }

  throw new Error(friendlyMealScanError(lastError, "photo"));
}

export async function analyzeMealDescription({
  description,
  hint,
  userContext,
  signal,
}: {
  description: string;
  hint?: string;
  userContext?: MealScanUserContext;
  signal?: AbortSignal;
}): Promise<MealPhotoEstimate> {
  const cleaned = description.replace(/\s+/g, " ").trim();
  if (cleaned.length < 2) {
    throw new Error(
      "Type what you ate first (e.g. 'chicken rice and iced tea').",
    );
  }
  const ai = getAiClient();
  const systemInstruction = buildMacroEstimatorSystemInstruction(userContext);
  const promptParts = [
    DESCRIBE_PROMPT,
    `Meal description: ${cleaned.slice(0, 400)}`,
  ];
  if (hint?.trim()) {
    promptParts.push(`Additional adjustment: ${hint.trim().slice(0, 160)}`);
  }
  const prompt = promptParts.join("\n\n");

  let lastError: unknown = null;
  for (const modelName of MEAL_SCAN_MODELS) {
    if (signal?.aborted) break;
    try {
      const model = getGenerativeModel(ai, {
        model: modelName,
        systemInstruction,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1536,
          responseMimeType: "application/json",
          responseSchema: mealResponseSchema,
        },
      });
      const result = await generateWithAbort(model, prompt, signal);
      const text = result.response.text();
      return parseMealScanResponse(text);
    } catch (error) {
      lastError = error;
      if (signal?.aborted || isAbortError(error)) {
        break;
      }
      if (!shouldTryNextModel(error)) {
        break;
      }
    }
  }

  throw new Error(friendlyMealScanError(lastError, "describe"));
}
