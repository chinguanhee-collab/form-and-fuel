import type { HeartSample } from "./heart-rate-detail";
// Non-overlapping minute averages. Empty minutes remain gaps, not invented values.
export function minuteHeartTrend(samples: HeartSample[]): HeartSample[][] {
  const groups: HeartSample[][] = [];
  let bucket = -1,
    sum = 0,
    count = 0,
    timeSum = 0,
    previous = -1;
  let run: HeartSample[] = [];
  const flush = () => {
    if (count) run.push({ time: timeSum / count, bpm: sum / count });
    sum = count = timeSum = 0;
  };
  for (const sample of samples) {
    const minute = Math.floor(sample.time / 60000);
    if (minute !== bucket) {
      flush();
      if (
        bucket >= 0 &&
        (minute - bucket > 1 || sample.time - previous > 120000)
      ) {
        if (run.length) groups.push(run);
        run = [];
      }
      bucket = minute;
    }
    sum += sample.bpm;
    count++;
    timeSum += sample.time;
    previous = sample.time;
  }
  flush();
  if (run.length) groups.push(run);
  return groups;
}

export function heartRangeBars(samples: HeartSample[], count = 36) {
  if (!samples.length) return [];
  const first = samples[0].time,
    last = samples[samples.length - 1].time;
  const width = Math.max(1, (last - first + 1) / count);
  const bins = new Map<
    number,
    {
      start: number;
      end: number;
      low: number;
      high: number;
      sum: number;
      count: number;
    }
  >();
  for (const point of samples) {
    const index = Math.min(count - 1, Math.floor((point.time - first) / width));
    const bin = bins.get(index) ?? {
      start: first + index * width,
      end: first + (index + 1) * width,
      low: 300,
      high: 1,
      sum: 0,
      count: 0,
    };
    bin.low = Math.min(bin.low, point.bpm);
    bin.high = Math.max(bin.high, point.bpm);
    bin.sum += point.bpm;
    bin.count++;
    bins.set(index, bin);
  }
  return [...bins.values()].map((bin) => ({
    ...bin,
    average: bin.sum / bin.count,
  }));
}
