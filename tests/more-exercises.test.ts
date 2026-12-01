import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { moreExercises } from "../src/data/more-exercises";
import {
  exerciseById,
  exercises,
  findExercises,
  isBodyweightExercise,
  muscles,
} from "../src/library";

test("all 12 newly added exercises exist, are searchable by user terms, and are grouped under their muscle parts", () => {
  const expectedIds = Object.keys(moreExercises);
  assert.equal(expectedIds.length, 12);

  for (const id of expectedIds) {
    const ex = exerciseById[id];
    assert.ok(ex, `${id} should be registered in exerciseById`);
    assert.ok(ex.muscles.length > 0, `${id} should have at least one muscle group`);
    for (const groupKey of ex.muscles) {
      const group = muscles[groupKey as keyof typeof muscles];
      assert.ok(group, `${id} references unknown muscle group ${groupKey}`);
      const linked = group.parts.some((p) => p.moves.includes(id));
      assert.ok(
        linked,
        `${id} should appear in at least one part of muscles.${groupKey}`,
      );
    }
  }

  const queries: Array<[string, string]> = [
    ["crucifix", "crucifix"],
    ["crunch reach through", "crunchReachThrough"],
    ["bicycles", "bicycleCrunch"],
    ["switching mountain climbers", "switchingMountainClimber"],
    ["reach ups", "reachUps"],
    ["plank knees to elbow", "plankKneeToElbow"],
    ["plank in and out", "plankInAndOut"],
    ["russian twist", "russianTwist"],
    ["dips", "parallelBarDip"],
    ["incline dumbbell fly", "inclineDbFly"],
    ["bulgarian split squat", "bulgarianSplitSquat"],
    ["barbell deadlift", "barbellDeadlift"],
  ];

  for (const [query, expectedId] of queries) {
    const hits = findExercises(query);
    assert.ok(
      hits.some((e) => e.id === expectedId),
      `Query "${query}" should match ${expectedId}`,
    );
  }
});

test("every exercise in the entire library has a picture asset registered and present on disk", () => {
  const picturesPath = path.resolve(__dirname, "../src/exercise-pictures.ts");
  const source = fs.readFileSync(picturesPath, "utf8");

  const direct = new Map<string, string>();
  for (const match of source.matchAll(
    /^\s*([a-zA-Z0-9_]+):\s*require\("([^"]+)"\)/gm,
  )) {
    direct.set(match[1], match[2]);
  }

  const fallback = new Map<string, string>();
  const fbBlock = source.match(/pictureFallback[^=]*=\s*\{([\s\S]*?)\};/)?.[1] ?? "";
  for (const match of fbBlock.matchAll(/^\s*([a-zA-Z0-9_]+):\s*"([^"]+)"/gm)) {
    fallback.set(match[1], match[2]);
  }

  for (const ex of exercises) {
    const assetRel =
      direct.get(ex.id) ??
      (fallback.has(ex.id) ? direct.get(fallback.get(ex.id)!) : undefined);
    assert.ok(assetRel, `${ex.id} (${ex.name}) is missing a picture in exercise-pictures.ts`);
    const absAsset = path.resolve(path.dirname(picturesPath), assetRel);
    assert.ok(fs.existsSync(absAsset), `Picture file missing for ${ex.id}: ${absAsset}`);
    assert.ok(fs.statSync(absAsset).size > 2000, `Picture file too small for ${ex.id}`);
  }
});

test("bodyweight detection classifies newly added exercises accurately", () => {
  for (const id of [
    "crucifix",
    "crunchReachThrough",
    "bicycleCrunch",
    "switchingMountainClimber",
    "reachUps",
    "plankKneeToElbow",
    "plankInAndOut",
    "russianTwist",
    "parallelBarDip",
    "bulgarianSplitSquat",
  ]) {
    assert.equal(isBodyweightExercise(id), true, `${id} should be bodyweight-capable`);
  }
  assert.equal(isBodyweightExercise("inclineDbFly"), false);
  assert.equal(isBodyweightExercise("barbellDeadlift"), false);
});
