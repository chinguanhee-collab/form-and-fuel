import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  Schema,
} from "firebase/ai";
import { firebaseApp } from "./firebase-app";

export type MealPhotoItem = {
  name: string;
  portion: string;
  calories: number;
};

export type MealScanConfidence = "high" | "medium" | "low";

export type MealPhotoEstimate = {
  isFood: boolean;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingDescription: string;
  confidence: MealScanConfidence;
  items: MealPhotoItem[];
  note: string;
};

export const MEAL_SCAN_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
] as const;

const MODEL_TIMEOUT_MS = 14000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Request timed out.")),
      ms,
    );
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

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

  const confRaw = cleanText(parsed.confidence, 16).toLowerCase();
  const confidence: MealScanConfidence =
    confRaw === "high" || confRaw === "medium" || confRaw === "low"
      ? confRaw
      : "medium";

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items: MealPhotoItem[] = rawItems
    .slice(0, 8)
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as Record<string, unknown>;
      const itemName = cleanText(item.name, 60);
      if (!itemName) return null;
      return {
        name: itemName,
        portion: cleanText(item.portion, 40),
        calories: clampRound(item.calories, 5000),
      };
    })
    .filter((entry): entry is MealPhotoItem => entry !== null);

  const servingDescription = cleanText(parsed.servingDescription, 80);
  const note = cleanText(parsed.note, 180);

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
    servingDescription,
    confidence,
    items,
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
    items: base.items.map((item) => ({
      ...item,
      calories: clampRound(item.calories * safeMult, 5000),
    })),
  };
}

export function friendlyMealScanError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : String(error ?? "");
  const lower = message.toLowerCase();
  if (lower.includes("offline") || lower.includes("network") || lower.includes("failed to fetch")) {
    return "You appear to be offline. Reconnect to scan a food photo, or enter the meal manually.";
  }
  if (lower.includes("quota") || lower.includes("429") || lower.includes("resource_exhausted")) {
    return "Photo scanner is busy right now. Wait a moment and try again, or enter the meal manually.";
  }
  if (lower.includes("api-not-enabled") || lower.includes("permission_denied")) {
    return "Photo scanner isn't enabled on this Firebase project yet. Enter the meal manually for now.";
  }
  if (lower.includes("blocked") || lower.includes("safety")) {
    return "That photo couldn't be analyzed. Try a clearer photo of just the meal.";
  }
  if (message.includes("Could not read the nutrition estimate")) {
    return message;
  }
  return "Couldn't analyze that photo right now. Try again or enter the meal manually.";
}

const mealResponseSchema = Schema.object({
  properties: {
    isFood: Schema.boolean({
      description:
        "True if the photo contains food, a meal, snack, or caloric drink; false otherwise.",
    }),
    name: Schema.string({
      description:
        "Short, natural meal name suitable for a food log (e.g. 'Grilled chicken rice bowl').",
    }),
    calories: Schema.integer({
      description: "Estimated total calories (kcal) for the visible serving.",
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
    servingDescription: Schema.string({
      description:
        "Brief visible portion summary (e.g. '1 medium bowl (~420g)').",
    }),
    confidence: Schema.string({
      description: "One of: high, medium, low.",
    }),
    items: Schema.array({
      description: "Visible individual food components with portion and kcal.",
      items: Schema.object({
        properties: {
          name: Schema.string(),
          portion: Schema.string(),
          calories: Schema.integer(),
        },
      }),
    }),
    note: Schema.string({
      description:
        "One short helpful assumption note (e.g. cooking oil, sauce, or why not food).",
    }),
  },
});

const BASE_PROMPT = [
  "You are a practical nutritionist analyzing a meal photo for a fitness tracker.",
  "Estimate realistic calories (kcal), protein (g), carbs (g), and fat (g) for the ENTIRE visible serving shown in the image.",
  "If the photo shows packaged food or a nutrition label, read the label carefully.",
  "If there is no food or drink in the image, set isFood=false and explain briefly in note.",
  "Keep the meal name concise (2-6 words). Account reasonably for visible sauces or cooking oils, and mention key assumptions briefly in note.",
  "Make sure total calories are consistent with the macros (roughly 4*protein + 4*carbs + 9*fat) and the sum of item calories.",
].join(" ");

const DESCRIBE_PROMPT = [
  "You are a practical nutritionist calculating calories and macros from a user's written meal description for a fitness tracker.",
  "Estimate realistic calories (kcal), protein (g), carbs (g), and fat (g) for ALL food and drinks mentioned.",
  "Respect any explicit weights, counts, or modifiers (like '200g', 'half rice', 'extra chicken', 'no sugar', 'less oil'). When sizes are not specified, assume standard everyday serving sizes (including common Asian and Western dishes) and mention key assumptions briefly in note.",
  "If the text does not describe any food, snack, or drink, set isFood=false and explain briefly in note.",
  "Keep the meal name concise (2-6 words). Break each food/drink component into items with portion and calories.",
  "Make sure total calories are consistent with the macros (roughly 4*protein + 4*carbs + 9*fat) and the sum of item calories.",
].join(" ");

let cachedAi: ReturnType<typeof getAI> | null = null;
function getAiClient() {
  if (!cachedAi) {
    cachedAi = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  }
  return cachedAi;
}

function shouldTryNextModel(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error ?? "")).toLowerCase();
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
    msg.includes("overloaded")
  );
}

export async function analyzeMealPhoto({
  base64,
  mimeType,
  hint,
}: {
  base64: string;
  mimeType: string;
  hint?: string;
}): Promise<MealPhotoEstimate> {
  if (!base64.trim()) {
    throw new Error("No photo data received. Please select a photo again.");
  }
  const ai = getAiClient();
  const prompt = hint?.trim()
    ? `${BASE_PROMPT} User context for this meal: ${hint.trim().slice(0, 160)}`
    : BASE_PROMPT;
  const imagePart = {
    inlineData: {
      data: base64,
      mimeType: normalizeImageMime(mimeType),
    },
  };

  let lastError: unknown = null;
  for (const modelName of MEAL_SCAN_MODELS) {
    try {
      const model = getGenerativeModel(ai, {
        model: modelName,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1024,
          responseMimeType: "application/json",
          responseSchema: mealResponseSchema,
        },
      });
      const result = await withTimeout(
        model.generateContent([prompt, imagePart]),
        MODEL_TIMEOUT_MS,
      );
      const text = result.response.text();
      return parseMealScanResponse(text);
    } catch (error) {
      lastError = error;
      if (!shouldTryNextModel(error)) {
        break;
      }
    }
  }

  throw new Error(friendlyMealScanError(lastError));
}

export async function analyzeMealDescription({
  description,
  hint,
}: {
  description: string;
  hint?: string;
}): Promise<MealPhotoEstimate> {
  const cleaned = description.replace(/\s+/g, " ").trim();
  if (cleaned.length < 2) {
    throw new Error("Type what you ate first (e.g. 'chicken rice and iced tea').");
  }
  const ai = getAiClient();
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
    try {
      const model = getGenerativeModel(ai, {
        model: modelName,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1024,
          responseMimeType: "application/json",
          responseSchema: mealResponseSchema,
        },
      });
      const result = await withTimeout(
        model.generateContent(prompt),
        MODEL_TIMEOUT_MS,
      );
      const text = result.response.text();
      return parseMealScanResponse(text);
    } catch (error) {
      lastError = error;
      if (!shouldTryNextModel(error)) {
        break;
      }
    }
  }

  throw new Error(friendlyMealScanError(lastError));
}
