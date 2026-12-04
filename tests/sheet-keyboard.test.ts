import assert from "node:assert/strict";
import test from "node:test";
import { computeAndroidSheetBottomInset } from "../src/sheet-keyboard-core";

test("computeAndroidSheetBottomInset returns safeAreaBottom when keyboard is closed", () => {
  assert.equal(
    computeAndroidSheetBottomInset({
      keyboardHeight: 0,
      baselineHeight: 840,
      currentHeight: 840,
      safeAreaBottom: 16,
    }),
    16,
  );
  assert.equal(
    computeAndroidSheetBottomInset({
      keyboardHeight: -10,
      baselineHeight: 840,
      currentHeight: 840,
      safeAreaBottom: 24.4,
    }),
    24,
  );
});

test("computeAndroidSheetBottomInset lifts by full keyboard height when Android 15+ edge-to-edge modal does not shrink", () => {
  assert.equal(
    computeAndroidSheetBottomInset({
      keyboardHeight: 318,
      baselineHeight: 844,
      currentHeight: 844,
      safeAreaBottom: 16,
    }),
    318,
  );
});

test("computeAndroidSheetBottomInset avoids double-shrinking when older Android modal already adjustResized", () => {
  assert.equal(
    computeAndroidSheetBottomInset({
      keyboardHeight: 318,
      baselineHeight: 844,
      currentHeight: 526,
      safeAreaBottom: 16,
    }),
    0,
  );
});

test("computeAndroidSheetBottomInset compensates partial modal resize accurately", () => {
  assert.equal(
    computeAndroidSheetBottomInset({
      keyboardHeight: 320,
      baselineHeight: 844,
      currentHeight: 572,
      safeAreaBottom: 16,
    }),
    48,
  );
});

test("computeAndroidSheetBottomInset handles unmeasured baseline height safely", () => {
  assert.equal(
    computeAndroidSheetBottomInset({
      keyboardHeight: 300,
      baselineHeight: 0,
      currentHeight: 0,
      safeAreaBottom: 16,
    }),
    300,
  );
});
