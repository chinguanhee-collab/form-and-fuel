import type { MealPhotoEstimate } from "./meal-photo-core";

export function normalizeBarcode(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 14) {
    throw Error("Enter a valid 8 to 14 digit product barcode.");
  }
  return digits;
}

const positiveFinite = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const clampRound = (val: number, max: number) =>
  Math.min(max, Math.max(0, Math.round(val)));

export function parseOpenFoodFactsProduct(
  code: string,
  payload: unknown,
): MealPhotoEstimate {
  if (!payload || typeof payload !== "object") {
    throw Error("Barcode lookup returned an unexpected response.");
  }
  const root = payload as Record<string, unknown>;
  const product = root.product;
  if (!product || typeof product !== "object" || root.status === 0) {
    throw Error(
      `No product found for barcode ${code}. Try taking a photo of the nutrition label or describing it.`,
    );
  }
  const p = product as Record<string, unknown>;
  const nutriments =
    p.nutriments && typeof p.nutriments === "object"
      ? (p.nutriments as Record<string, unknown>)
      : {};

  const kcalServ = positiveFinite(nutriments["energy-kcal_serving"]);
  const pServ = positiveFinite(nutriments.proteins_serving);
  const cServ = positiveFinite(nutriments.carbohydrates_serving);
  const fServ = positiveFinite(nutriments.fat_serving);
  const naServMg = (() => {
    const g = positiveFinite(nutriments.sodium_serving);
    return g !== null ? Math.round(g * 1000) : null;
  })();

  const kcal100 = positiveFinite(nutriments["energy-kcal_100g"]);
  const p100 = positiveFinite(nutriments.proteins_100g);
  const c100 = positiveFinite(nutriments.carbohydrates_100g);
  const f100 = positiveFinite(nutriments.fat_100g);
  const na100Mg = (() => {
    const g = positiveFinite(nutriments.sodium_100g);
    return g !== null ? Math.round(g * 1000) : null;
  })();

  const hasServing =
    kcalServ !== null && (kcalServ > 0 || (pServ ?? 0) + (cServ ?? 0) + (fServ ?? 0) > 0);
  const has100 =
    kcal100 !== null && (kcal100 > 0 || (p100 ?? 0) + (c100 ?? 0) + (f100 ?? 0) > 0);

  if (!hasServing && !has100) {
    throw Error(
      `Found this product, but its Open Food Facts entry lacks macro data. Snap the nutrition label instead.`,
    );
  }

  const servQtyRaw = positiveFinite(p.serving_quantity);
  const scale =
    !hasServing && servQtyRaw !== null && servQtyRaw >= 5 && servQtyRaw <= 1000
      ? servQtyRaw / 100
      : 1;

  const calories = clampRound(
    hasServing ? (kcalServ ?? 0) : (kcal100 ?? 0) * scale,
    5000,
  );
  const protein = clampRound(
    hasServing ? (pServ ?? 0) : (p100 ?? 0) * scale,
    500,
  );
  const carbs = clampRound(
    hasServing ? (cServ ?? 0) : (c100 ?? 0) * scale,
    500,
  );
  const fat = clampRound(
    hasServing ? (fServ ?? 0) : (f100 ?? 0) * scale,
    500,
  );
  const sodiumMg = clampRound(
    hasServing ? (naServMg ?? 0) : (na100Mg ?? 0) * scale,
    10000,
  );

  const rawName =
    typeof p.product_name === "string" ? p.product_name.trim() : "";
  const rawBrand = typeof p.brands === "string" ? p.brands.split(",")[0].trim() : "";
  const title =
    rawName && rawBrand && !rawName.toLowerCase().includes(rawBrand.toLowerCase())
      ? `${rawBrand} ${rawName}`.slice(0, 80)
      : (rawName || rawBrand || `Packaged product (${code})`).slice(0, 80);

  const servingText =
    typeof p.serving_size === "string" && p.serving_size.trim()
      ? p.serving_size.trim().slice(0, 60)
      : hasServing
        ? "1 serving"
        : scale !== 1 && servQtyRaw !== null
          ? `${servQtyRaw} g`
          : "100 g";

  return {
    isFood: true,
    name: title,
    calories,
    protein,
    carbs,
    fat,
    ...(sodiumMg > 0 ? { sodiumMg } : {}),
    servingDescription: servingText,
    confidence: "high",
    items: [
      {
        name: title,
        portion: servingText,
        calories,
        protein,
      },
    ],
    note: `Matched barcode ${code} via Open Food Facts.`,
  };
}

export async function lookupMealByBarcode(
  rawCode: string,
  signal?: AbortSignal,
): Promise<MealPhotoEstimate> {
  const code = normalizeBarcode(rawCode);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeout);
      throw Error("Cancelled");
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments`,
      { signal: controller.signal },
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw Error(
          `No product found for barcode ${code}. Snap the nutrition label instead.`,
        );
      }
      throw Error("Barcode lookup service is temporarily unavailable.");
    }
    const json: unknown = await res.json();
    return parseOpenFoodFactsProduct(code, json);
  } catch (err) {
    if (controller.signal.aborted && !signal?.aborted) {
      throw Error("Barcode lookup timed out. Check your connection and retry.");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
  }
}
