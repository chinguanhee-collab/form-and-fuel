import {
  GoogleAIBackend,
  Schema,
  getAI,
  getGenerativeModel,
} from "firebase/ai";
import { firebaseApp } from "./firebase-app";
import {
  MEAL_SCAN_MODELS,
  type MealScanUserContext,
  buildMacroEstimatorSystemInstruction,
} from "./meal-photo-core";
import type { Macros } from "./model";

export type MealSuggestionSource = "hawker" | "quick" | "home";

export const MEAL_SUGGESTION_SOURCES: {
  id: MealSuggestionSource;
  label: string;
}[] = [
  { id: "hawker", label: "Hawker" },
  { id: "quick", label: "7-Eleven / Quick" },
  { id: "home", label: "Home / 5-min" },
];

export type MealSuggestion = {
  id: string;
  source: MealSuggestionSource;
  name: string;
  subtitle: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  reason?: string;
  ai?: boolean;
};

export type RemainingMacros = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

const FALLBACK_TARGET: Macros = {
  calories: 2800,
  protein: 130,
  carbs: 390,
  fat: 70,
};

const SOURCE_LABELS: Record<MealSuggestionSource, string> = {
  hawker: "Singapore hawker / cai fan / kopitiam",
  quick: "7-Eleven / convenience store / grab-and-go",
  home: "Home / 5-minute no-fuss kitchen prep",
};

const CURATED_MEAL_SUGGESTIONS: MealSuggestion[] = [
  // Hawker
  {
    id: "sg-hawker-chicken-rice",
    source: "hawker",
    name: "Steamed Chicken Rice + Egg",
    subtitle: "Breast meat · skinless · braised egg",
    calories: 560,
    protein: 36,
    carbs: 68,
    fat: 14,
    reason: "Lean hawker staple that closes a ~35 g protein gap cleanly.",
  },
  {
    id: "sg-hawker-sliced-fish-soup",
    source: "hawker",
    name: "Sliced Fish Soup + Rice",
    subtitle: "Clear broth · extra fish · 1 bowl white rice",
    calories: 510,
    protein: 35,
    carbs: 66,
    fat: 9,
    reason: "Very low-fat protein boost with easy-to-digest carbs.",
  },
  {
    id: "sg-hawker-thunder-tea",
    source: "hawker",
    name: "Yong Tau Foo Soup + Egg",
    subtitle: "Bee hoon · stuffed tofu · fish paste · braised egg",
    calories: 490,
    protein: 32,
    carbs: 56,
    fat: 13,
    reason: "High protein, controlled cooking oil, filling broth.",
  },
  {
    id: "sg-hawker-caifan-lean",
    source: "hawker",
    name: "Cai Fan: Steamed Fish + Egg",
    subtitle: "1 steamed fish · steamed egg · leafy greens · rice",
    calories: 580,
    protein: 34,
    carbs: 72,
    fat: 15,
    reason: "Balanced protein + glycogen refill from mixed rice.",
  },
  {
    id: "sg-hawker-ban-mian",
    source: "hawker",
    name: "Minced Pork Ban Mian + Egg",
    subtitle: "Clear soup · poached egg · ikan bilis on side",
    calories: 540,
    protein: 31,
    carbs: 64,
    fat: 16,
    reason: "Warm noodle bowl with solid protein and carbs.",
  },
  // 7-Eleven / Quick
  {
    id: "sg-quick-chicken-onigiri",
    source: "quick",
    name: "7-Eleven Chicken Breast + 2 Onigiri",
    subtitle: "Herb chicken breast pack · 2 tuna/salmon onigiri",
    calories: 480,
    protein: 36,
    carbs: 64,
    fat: 8,
    reason: "Zero-prep convenience combo hitting 36 g protein under 10 g fat.",
  },
  {
    id: "sg-quick-soy-bento",
    source: "quick",
    name: "High-Protein Soy + Egg Cup",
    subtitle: "Unisoy high-protein soy · 2 soft-boiled eggs · banana",
    calories: 360,
    protein: 27,
    carbs: 38,
    fat: 10,
    reason: "Fast snack pairing to top off daily protein and carbs.",
  },
  {
    id: "sg-quick-teriyaki-bento",
    source: "quick",
    name: "7-Eleven Teriyaki Chicken Bento",
    subtitle: "7-Select bento · add 1 tea egg",
    calories: 590,
    protein: 34,
    carbs: 76,
    fat: 15,
    reason: "Grab-and-go meal with predictable label macros.",
  },
  {
    id: "sg-quick-greek-yogurt-shake",
    source: "quick",
    name: "Protein Shake + Banana + Oats",
    subtitle: "Cold RTD protein bottle · fresh banana",
    calories: 320,
    protein: 30,
    carbs: 40,
    fat: 4,
    reason: "Lowest-fat way to hit your protein goal near bedtime.",
  },
  {
    id: "sg-quick-tuna-sandwich",
    source: "quick",
    name: "Tuna Egg Sandwich + Soy Milk",
    subtitle: "Wholemeal sandwich · less-sugar soy milk",
    calories: 460,
    protein: 31,
    carbs: 48,
    fat: 15,
    reason: "Portable desk meal with ~30 g protein.",
  },
  // Home / 5-min
  {
    id: "sg-home-tuna-rice-eggs",
    source: "home",
    name: "2 Boiled Eggs + Tuna Rice Bowl",
    subtitle: "2 eggs · 1 can tuna in water · 1 bowl microwave rice",
    calories: 520,
    protein: 40,
    carbs: 62,
    fat: 11,
    reason: "5-minute pantry bowl that nails the 40 g protein benchmark.",
  },
  {
    id: "sg-home-yogurt-whey-oats",
    source: "home",
    name: "Greek Yogurt + Whey + Berries",
    subtitle: "200 g Greek yogurt · 1 scoop whey · 30 g rolled oats",
    calories: 410,
    protein: 42,
    carbs: 44,
    fat: 6,
    reason: "Light, ultra-high protein bowl when fat budget is tight.",
  },
  {
    id: "sg-home-egg-toast-milk",
    source: "home",
    name: "3 Scrambled Eggs + 2 Toast",
    subtitle: "Wholemeal toast · 1 glass high-protein milk",
    calories: 470,
    protein: 32,
    carbs: 46,
    fat: 17,
    reason: "Quick skillet meal with steady protein and carbs.",
  },
  {
    id: "sg-home-whey-milk-oats",
    source: "home",
    name: "Overnight Oats + Whey Shake",
    subtitle: "60 g oats · 1 scoop whey · 250 ml milk · 1 tbsp PB",
    calories: 540,
    protein: 36,
    carbs: 64,
    fat: 14,
    reason: "Easy surplus booster when carbs and calories are still open.",
  },
  {
    id: "sg-home-tofu-egg-rice",
    source: "home",
    name: "Silken Tofu + Steamed Eggs + Rice",
    subtitle: "150 g tofu · 2 eggs · sesame soy drizzle · 1 bowl rice",
    calories: 490,
    protein: 29,
    carbs: 58,
    fat: 14,
    reason: "Gentle, high-protein late meal with familiar flavours.",
  },
];

function cleanMacro(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n);
}

export function remainingMacros(
  total: Macros,
  target?: Macros | null,
): RemainingMacros {
  const goal = target ?? FALLBACK_TARGET;
  return {
    calories: Math.max(0, Math.round(goal.calories - total.calories)),
    protein: Math.max(0, Math.round(goal.protein - total.protein)),
    carbs: Math.max(0, Math.round(goal.carbs - total.carbs)),
    fat: Math.max(0, Math.round(goal.fat - total.fat)),
  };
}

function scoreCandidate(
  item: MealSuggestion,
  remaining: RemainingMacros,
): number {
  const calDenom = Math.max(250, remaining.calories);
  const pDenom = Math.max(20, remaining.protein);
  const cDenom = Math.max(40, remaining.carbs);
  const fDenom = Math.max(15, remaining.fat);

  // Reward filling open gaps without blowing past calories or fat budget.
  const proteinFit =
    remaining.protein > 0
      ? Math.min(item.protein, remaining.protein) / pDenom
      : 0.25;
  const carbFit =
    remaining.carbs > 0 ? Math.min(item.carbs, remaining.carbs) / cDenom : 0.1;
  const calFit =
    remaining.calories > 0
      ? 1 - Math.abs(remaining.calories - item.calories) / (calDenom * 1.4)
      : 0;

  const calOvershoot = Math.max(0, item.calories - remaining.calories);
  const fatOvershoot = Math.max(0, item.fat - remaining.fat);
  const penalty =
    (calOvershoot / 250) * 1.1 + (fatOvershoot / Math.max(10, fDenom)) * 0.9;

  return proteinFit * 2.2 + carbFit * 0.9 + calFit - penalty;
}

export function pickLocalMealSuggestions(
  remaining: RemainingMacros,
  source: MealSuggestionSource | "all" = "hawker",
  offset = 0,
  excludeNames: string[] = [],
  limit = 3,
): MealSuggestion[] {
  const pool =
    source === "all"
      ? CURATED_MEAL_SUGGESTIONS
      : CURATED_MEAL_SUGGESTIONS.filter((item) => item.source === source);

  const normalizedExcluded = new Set(
    excludeNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
  );
  const freshPool = pool.filter(
    (item) => !normalizedExcluded.has(item.name.trim().toLowerCase()),
  );
  const activePool = freshPool.length >= limit ? freshPool : pool;

  const ranked = [...activePool].sort((a, b) => {
    const diff = scoreCandidate(b, remaining) - scoreCandidate(a, remaining);
    if (Math.abs(diff) > 0.001) return diff;
    return a.name.localeCompare(b.name);
  });

  if (ranked.length <= 1 || offset === 0) {
    return ranked.slice(0, limit);
  }

  const start = ((offset % ranked.length) + ranked.length) % ranked.length;
  const rotated: MealSuggestion[] = [];
  for (let i = 0; i < Math.min(limit, ranked.length); i++) {
    rotated.push(ranked[(start + i) % ranked.length]);
  }
  return rotated;
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const base = fenced ? fenced[1].trim() : trimmed;
  const objStart = base.indexOf("{");
  const objEnd = base.lastIndexOf("}");
  const arrStart = base.indexOf("[");
  const arrEnd = base.lastIndexOf("]");
  if (objStart >= 0 && objEnd > objStart && (arrStart < 0 || objStart < arrStart)) {
    return base.slice(objStart, objEnd + 1);
  }
  if (arrStart >= 0 && arrEnd > arrStart) {
    return base.slice(arrStart, arrEnd + 1);
  }
  return base;
}

export function parseMealSuggestionsResponse(
  rawText: string,
  defaultSource: MealSuggestionSource = "hawker",
): MealSuggestion[] {
  const cleaned = stripJsonFences(rawText);
  if (!cleaned) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { suggestions?: unknown }).suggestions)
      ? (parsed as { suggestions: unknown[] }).suggestions
      : [];

  const validSources: MealSuggestionSource[] = ["hawker", "quick", "home"];
  const results: MealSuggestion[] = [];

  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!name) continue;

    const calories = Math.min(10000, cleanMacro(item.calories, -1));
    const protein = Math.min(1500, cleanMacro(item.protein, -1));
    const carbs = Math.min(1500, cleanMacro(item.carbs, -1));
    const fat = Math.min(1500, cleanMacro(item.fat, -1));
    if (calories <= 0 || protein < 0 || carbs < 0 || fat < 0) continue;

    const rawSource =
      typeof item.source === "string" ? item.source.trim().toLowerCase() : "";
    const source = validSources.includes(rawSource as MealSuggestionSource)
      ? (rawSource as MealSuggestionSource)
      : defaultSource;

    const subtitle =
      typeof item.subtitle === "string" && item.subtitle.trim()
        ? item.subtitle.trim()
        : SOURCE_LABELS[source];
    const reason =
      typeof item.reason === "string" && item.reason.trim()
        ? item.reason.trim()
        : undefined;

    results.push({
      id: `ai-${source}-${i}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}`,
      source,
      name: name.slice(0, 48),
      subtitle: subtitle.slice(0, 64),
      calories,
      protein,
      carbs,
      fat,
      reason,
      ai: true,
    });
  }

  return results.slice(0, 3);
}

const mealSuggestionsSchema = Schema.object({
  properties: {
    suggestions: Schema.array({
      items: Schema.object({
        properties: {
          name: Schema.string(),
          subtitle: Schema.string(),
          calories: Schema.integer(),
          protein: Schema.integer(),
          carbs: Schema.integer(),
          fat: Schema.integer(),
          reason: Schema.string(),
        },
      }),
    }),
  },
});

export async function suggestNextMealsWithAI(params: {
  total: Macros;
  target?: Macros | null;
  source: MealSuggestionSource;
  userContext?: MealScanUserContext;
  existingMealNames?: string[];
  offset?: number;
}): Promise<{ suggestions: MealSuggestion[]; fromAI: boolean }> {
  const remaining = remainingMacros(params.total, params.target);
  const existing = (params.existingMealNames ?? []).filter(Boolean);

  const prompt = [
    `Suggest 3 realistic ${SOURCE_LABELS[params.source]} meal options to eat next today.`,
    `Remaining daily nutrition gap: ${remaining.calories} kcal, ${remaining.protein} g protein, ${remaining.carbs} g carbs, ${remaining.fat} g fat.`,
    `Today logged so far: ${Math.round(params.total.calories)} kcal, ${Math.round(params.total.protein)} g protein, ${Math.round(params.total.carbs)} g carbs, ${Math.round(params.total.fat)} g fat.`,
    existing.length > 0
      ? `Avoid repeating meals already logged today: ${existing.join(", ")}.`
      : "",
    "Keep names short (<= 38 chars) and subtitle concise portion/cooking notes (<= 52 chars). Return JSON matching the schema.",
  ]
    .filter(Boolean)
    .join("\n");

  const systemInstruction = buildMacroEstimatorSystemInstruction(
    params.userContext,
  );

  try {
    const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
    for (const modelName of MEAL_SCAN_MODELS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const model = getGenerativeModel(ai, {
          model: modelName,
          systemInstruction,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: mealSuggestionsSchema,
            temperature: 0.7,
          },
        });
        const response = await model.generateContent(prompt, {
          signal: controller.signal,
          timeout: 12000,
        });
        const text = response.response.text();
        const parsed = parseMealSuggestionsResponse(text, params.source);
        if (parsed.length > 0) {
          return { suggestions: parsed, fromAI: true };
        }
      } catch {
        // Try next fallback model in MEAL_SCAN_MODELS
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    // Fall back to curated Singapore suggestions when offline or unauthenticated
  }

  return {
    suggestions: pickLocalMealSuggestions(
      remaining,
      params.source,
      params.offset ?? 0,
      existing,
      3,
    ),
    fromAI: false,
  };
}
