import assert from "node:assert/strict";
import test from "node:test";
import {
  parseMealSuggestionsResponse,
  pickLocalMealSuggestions,
  remainingMacros,
} from "../src/meal-suggestions-core";

test("remainingMacros calculates non-negative gaps against targets and defaults", () => {
  const gap = remainingMacros(
    { calories: 2180, protein: 92, carbs: 308, fat: 52 },
    { calories: 2800, protein: 130, carbs: 380, fat: 70 },
  );
  assert.deepEqual(gap, {
    calories: 620,
    protein: 38,
    carbs: 72,
    fat: 18,
  });

  const overGap = remainingMacros(
    { calories: 3100, protein: 150, carbs: 410, fat: 80 },
    { calories: 2800, protein: 130, carbs: 380, fat: 70 },
  );
  assert.deepEqual(overGap, {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });

  const fallbackGap = remainingMacros(
    { calories: 1000, protein: 50, carbs: 100, fat: 20 },
    null,
  );
  assert.equal(fallbackGap.calories, 1800);
  assert.equal(fallbackGap.protein, 80);
});

test("pickLocalMealSuggestions filters by source, excludes logged meals, and rotates on offset", () => {
  const remaining = { calories: 620, protein: 38, carbs: 72, fat: 18 };
  const hawker = pickLocalMealSuggestions(remaining, "hawker", 0, [], 3);
  assert.equal(hawker.length, 3);
  assert.ok(hawker.every((item) => item.source === "hawker"));

  const quick = pickLocalMealSuggestions(remaining, "quick", 0, [], 3);
  assert.equal(quick.length, 3);
  assert.ok(quick.every((item) => item.source === "quick"));

  const excluded = pickLocalMealSuggestions(
    remaining,
    "hawker",
    0,
    [hawker[0].name],
    3,
  );
  assert.equal(excluded.length, 3);
  assert.ok(excluded.every((item) => item.name !== hawker[0].name));

  const rotated = pickLocalMealSuggestions(remaining, "home", 1, [], 3);
  const first = pickLocalMealSuggestions(remaining, "home", 0, [], 3);
  assert.notEqual(rotated[0].id, first[0].id);
});

test("parseMealSuggestionsResponse handles fenced JSON and drops invalid items", () => {
  const raw = [
    "```json",
    JSON.stringify({
      suggestions: [
        {
          name: "Steamed Chicken Rice + Egg",
          subtitle: "Skinless breast, light sauce",
          calories: 560.4,
          protein: 36.2,
          carbs: 67.8,
          fat: 14.1,
          reason: "Strong protein match",
        },
        {
          name: "",
          calories: 300,
          protein: 20,
          carbs: 30,
          fat: 5,
        },
        {
          name: "Zero cal invalid",
          calories: 0,
          protein: 10,
          carbs: 10,
          fat: 1,
        },
      ],
    }),
    "```",
  ].join("\n");

  const parsed = parseMealSuggestionsResponse(raw, "hawker");
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, "Steamed Chicken Rice + Egg");
  assert.equal(parsed[0].calories, 560);
  assert.equal(parsed[0].protein, 36);
  assert.equal(parsed[0].source, "hawker");
  assert.equal(parsed[0].ai, true);
});
