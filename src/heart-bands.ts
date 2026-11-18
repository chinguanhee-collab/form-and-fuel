import type { HeartSample } from "./heart-rate-detail";
export const bandColors = ["#91b8ea", "#e6bc72", "#f2777e", "#414141"];
export const bandNames = ["Low", "Medium", "High", "No data"];
export function heartBands(
  samples: HeartSample[],
  medium: number,
  high: number,
) {
  const spans: {
    start: number;
    end: number;
    from: number;
    to: number;
    band: number;
  }[] = [];
  const durations = [0, 0, 0, 0];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i],
      duration = b.time - a.time;
    if (duration <= 0) continue;
    if (duration > 120000) {
      spans.push({
        start: a.time,
        end: b.time,
        from: a.bpm,
        to: b.bpm,
        band: 3,
      });
      durations[3] += duration;
      continue;
    }
    const cuts = [0, 1];
    for (const edge of [medium, high]) {
      const fraction = (edge - a.bpm) / (b.bpm - a.bpm);
      if (fraction > 0 && fraction < 1) cuts.push(fraction);
    }
    cuts.sort((x, y) => x - y);
    for (let j = 1; j < cuts.length; j++) {
      const lo = cuts[j - 1],
        hi = cuts[j],
        bpm = a.bpm + ((b.bpm - a.bpm) * (lo + hi)) / 2;
      const band = bpm < medium ? 0 : bpm < high ? 1 : 2;
      spans.push({
        start: a.time + duration * lo,
        end: a.time + duration * hi,
        from: a.bpm + (b.bpm - a.bpm) * lo,
        to: a.bpm + (b.bpm - a.bpm) * hi,
        band,
      });
      durations[band] += duration * (hi - lo);
    }
  }
  return { spans, durations };
}
