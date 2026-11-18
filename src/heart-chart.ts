import type { HeartSample } from "./heart-rate-detail";

// Split at the chosen visual threshold, never connect missing-data gaps.
export function heartChartPaths(
  samples: HeartSample[],
  threshold: number,
  x: (time: number) => number,
  y: (bpm: number) => number,
) {
  let normal = "",
    highlighted = "";
  const segment = (a: HeartSample, b: HeartSample, high: boolean) => {
    const path = `M${x(a.time).toFixed(2)},${y(a.bpm).toFixed(2)}L${x(b.time).toFixed(2)},${y(b.bpm).toFixed(2)}`;
    if (high) highlighted += path;
    else normal += path;
  };
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i];
    if (b.time <= a.time || b.time - a.time > 120000) continue;
    const ah = a.bpm >= threshold,
      bh = b.bpm >= threshold;
    if (ah === bh) segment(a, b, ah);
    else {
      const crossing = {
        time:
          a.time + ((b.time - a.time) * (threshold - a.bpm)) / (b.bpm - a.bpm),
        bpm: threshold,
      };
      segment(a, crossing, ah);
      segment(crossing, b, bh);
    }
  }
  return { normal, highlighted };
}
