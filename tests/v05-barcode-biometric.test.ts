import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeBarcode,
  parseOpenFoodFactsProduct,
} from "../src/barcode-lookup";
import { decodeBackup, emptyState } from "../src/model";

test("normalizeBarcode validates 8 to 14 digit product barcodes", () => {
  assert.equal(normalizeBarcode("544-9000 000996"), "5449000000996");
  assert.equal(normalizeBarcode("01234567"), "01234567");
  assert.throws(
    () => normalizeBarcode("12345"),
    /valid 8 to 14 digit product barcode/,
  );
  assert.throws(
    () => normalizeBarcode("123456789012345"),
    /valid 8 to 14 digit product barcode/,
  );
});

test("parseOpenFoodFactsProduct parses per-serving nutrition and avoids duplicating brand", () => {
  const estimate = parseOpenFoodFactsProduct("5449000000996", {
    status: 1,
    product: {
      product_name: "Fairlife Core Power Vanilla",
      brands: "Fairlife",
      serving_size: "1 bottle (414 ml)",
      nutriments: {
        "energy-kcal_serving": 170,
        proteins_serving: 26,
        carbohydrates_serving: 8,
        fat_serving: 4.5,
        sodium_serving: 0.24,
      },
    },
  });
  assert.equal(estimate.isFood, true);
  assert.equal(estimate.confidence, "high");
  assert.equal(estimate.name, "Fairlife Core Power Vanilla");
  assert.equal(estimate.calories, 170);
  assert.equal(estimate.protein, 26);
  assert.equal(estimate.carbs, 8);
  assert.equal(estimate.fat, 5);
  assert.equal(estimate.sodiumMg, 240);
  assert.equal(estimate.servingDescription, "1 bottle (414 ml)");
});

test("parseOpenFoodFactsProduct scales 100g macros by serving_quantity and rejects missing data", () => {
  const scaled = parseOpenFoodFactsProduct("8888002001001", {
    status: 1,
    product: {
      product_name: "Rolled Oats",
      brands: "Quaker",
      serving_quantity: 40,
      nutriments: {
        "energy-kcal_100g": 375,
        proteins_100g: 12.5,
        carbohydrates_100g: 67.5,
        fat_100g: 7.5,
        sodium_100g: 0.02,
      },
    },
  });
  assert.equal(scaled.name, "Quaker Rolled Oats");
  assert.equal(scaled.calories, 150);
  assert.equal(scaled.protein, 5);
  assert.equal(scaled.carbs, 27);
  assert.equal(scaled.fat, 3);
  assert.equal(scaled.sodiumMg, 8);
  assert.equal(scaled.servingDescription, "40 g");

  assert.throws(
    () => parseOpenFoodFactsProduct("00000000", { status: 0 }),
    /No product found for barcode 00000000/,
  );
  assert.throws(
    () =>
      parseOpenFoodFactsProduct("00000001", {
        status: 1,
        product: { product_name: "Water", nutriments: {} },
      }),
    /lacks macro data/,
  );
});

test("decodeBackup validates biometricLock boolean preference", () => {
  const base = emptyState();
  const enabled = decodeBackup(
    JSON.stringify({
      ...base,
      preferences: { autoplayDemos: true, biometricLock: true },
    }),
  );
  assert.equal(enabled.preferences?.biometricLock, true);

  const disabled = decodeBackup(
    JSON.stringify({
      ...base,
      preferences: { autoplayDemos: true, biometricLock: false },
    }),
  );
  assert.equal(disabled.preferences?.biometricLock, false);

  assert.throws(
    () =>
      decodeBackup(
        JSON.stringify({
          ...base,
          preferences: { autoplayDemos: true, biometricLock: "yes" },
        }),
      ),
    /Unsupported or damaged app data/,
  );
});
