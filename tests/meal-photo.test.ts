import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeMealDescription,
  friendlyMealScanError,
  normalizeImageMime,
  parseMealScanResponse,
  scaleMealScan,
} from "../src/meal-photo-core";

test("parseMealScanResponse parses structured nutrition JSON and clamps values", () => {
  const raw = JSON.stringify({
    isFood: true,
    name: "  Grilled chicken rice bowl  ",
    calories: 642.4,
    protein: 48.6,
    carbs: 66.2,
    fat: 18.1,
    servingDescription: "1 medium bowl (~420g)",
    confidence: "high",
    items: [
      { name: "Grilled chicken breast", portion: "150g", calories: 248 },
      { name: "Steamed white rice", portion: "1.2 cups", calories: 264 },
      { name: "Sesame sauce & broccoli", portion: "1 serving", calories: 130 },
    ],
    note: "Includes ~1 tbsp sesame dressing.",
  });

  const result = parseMealScanResponse(raw);
  assert.equal(result.isFood, true);
  assert.equal(result.name, "Grilled chicken rice bowl");
  assert.equal(result.calories, 642);
  assert.equal(result.protein, 49);
  assert.equal(result.carbs, 66);
  assert.equal(result.fat, 18);
  assert.equal(result.confidence, "high");
  assert.equal(result.items.length, 3);
  assert.equal(result.items[0].calories, 248);
});

test("parseMealScanResponse handles fenced JSON and computes macro fallback calories", () => {
  const fenced = [
    "```json",
    JSON.stringify({
      isFood: true,
      name: "Greek yogurt bowl",
      calories: 0,
      protein: 25,
      carbs: 30,
      fat: 5,
      confidence: "unknown",
    }),
    "```",
  ].join("\n");

  const result = parseMealScanResponse(fenced);
  assert.equal(result.isFood, true);
  assert.equal(result.calories, 25 * 4 + 30 * 4 + 5 * 9);
  assert.equal(result.confidence, "medium");
});

test("parseMealScanResponse rejects non-food images cleanly", () => {
  const result = parseMealScanResponse(
    JSON.stringify({
      isFood: false,
      name: "Laptop",
      calories: 500,
      note: "That looks like a desk setup rather than food.",
    }),
  );
  assert.equal(result.isFood, false);
  assert.equal(result.calories, 0);
  assert.equal(result.items.length, 0);
  assert.match(result.note, /desk setup/i);
});

test("scaleMealScan scales total macros and breakdown items cleanly", () => {
  const base = parseMealScanResponse(
    JSON.stringify({
      isFood: true,
      name: "Salmon pasta",
      calories: 600,
      protein: 40,
      carbs: 60,
      fat: 20,
      items: [
        { name: "Salmon", portion: "140g", calories: 280 },
        { name: "Pasta", portion: "1.5 cups", calories: 320 },
      ],
    }),
  );
  const half = scaleMealScan(base, 0.5);
  assert.equal(half.calories, 300);
  assert.equal(half.protein, 20);
  assert.equal(half.carbs, 30);
  assert.equal(half.fat, 10);
  assert.equal(half.items[0].calories, 140);
  assert.equal(half.items[1].calories, 160);

  const larger = scaleMealScan(base, 1.5);
  assert.equal(larger.calories, 900);
  assert.equal(larger.protein, 60);
});

test("normalizeImageMime and friendlyMealScanError handle edge cases", () => {
  assert.equal(normalizeImageMime("image/jpg"), "image/jpeg");
  assert.equal(normalizeImageMime("image/png"), "image/png");
  assert.equal(normalizeImageMime("application/octet-stream"), "image/jpeg");
  assert.match(
    friendlyMealScanError(new Error("Failed to fetch")),
    /offline/i,
  );
  assert.match(
    friendlyMealScanError(new Error("429 RESOURCE_EXHAUSTED")),
    /busy right now/i,
  );
});

test("analyzeMealDescription rejects blank descriptions before network call", async () => {
  await assert.rejects(
    () => analyzeMealDescription({ description: "   " }),
    /Type what you ate/i,
  );
});
