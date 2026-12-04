/**
 * Computes the extra bottom padding needed inside an Android Modal backdrop
 * so bottom-anchored and scrollable sheets lift cleanly above the soft
 * keyboard without double-shrinking if Android already resized the window.
 */
export function computeAndroidSheetBottomInset({
  keyboardHeight,
  baselineHeight,
  currentHeight,
  safeAreaBottom,
}: {
  keyboardHeight: number;
  baselineHeight: number;
  currentHeight: number;
  safeAreaBottom: number;
}): number {
  const safeBottom = Math.max(0, Math.round(safeAreaBottom));
  const kb = Math.max(0, Math.round(keyboardHeight));
  if (kb <= 0) {
    return safeBottom;
  }
  const windowShrink =
    baselineHeight > 0 && currentHeight > 0
      ? Math.max(0, Math.round(baselineHeight - currentHeight))
      : 0;
  return Math.max(0, kb - windowShrink);
}
