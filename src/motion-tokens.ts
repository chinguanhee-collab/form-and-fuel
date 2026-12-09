export const motionTiming = {
  press: 100,
  hover: 150,
  page: 235,
  stage: 200,
  dialogIn: 320,
  dialogOut: 140,
  data: 240,
} as const;
export const motionEase = "cubic-bezier(0.2,0.8,0.2,1)";
export const motionSpringEase = "cubic-bezier(0.34,1.4,0.64,1)";
export const motionElasticEase = "cubic-bezier(0.34,1.56,0.64,1)";

export const TAB_ORDER = [
  "Today",
  "Training",
  "Muscle",
  "Nutrition",
  "Progress",
] as const;

let lastTabIndex = 0;
const tabDirections: Record<string, -1 | 0 | 1> = {};

export function recordTabTransition(nextTab: string): -1 | 0 | 1 {
  const nextIndex = TAB_ORDER.indexOf(nextTab as (typeof TAB_ORDER)[number]);
  if (nextIndex === -1) return 0;
  const dir: -1 | 0 | 1 =
    nextIndex > lastTabIndex ? 1 : nextIndex < lastTabIndex ? -1 : 0;
  lastTabIndex = nextIndex;
  tabDirections[nextTab] = dir;
  return dir;
}

export function getTabDirection(tab: string): -1 | 0 | 1 {
  return tabDirections[tab] ?? 0;
}

export function resetTabDirectionForTest() {
  lastTabIndex = 0;
  for (const key of Object.keys(tabDirections)) delete tabDirections[key];
}

export type SparkleVector = {
  dx: number;
  dy: number;
  color: string;
};

const SPARKLE_COLORS = [
  "#8dcfa5",
  "#f2777e",
  "#f3c379",
  "#a69cf2",
  "#f5f5f3",
] as const;

/** Deterministic radial particle vectors for celebratory completion bursts. */
export function sparkleBurstVectors(count = 10): SparkleVector[] {
  const n = Math.max(1, Math.round(count));
  const out: SparkleVector[] = [];
  for (let i = 0; i < n; i++) {
    const angle = (Math.PI * 2 * i) / n + (i % 2 === 0 ? 0.14 : -0.14);
    const radius = 26 + ((i * 11) % 20);
    out.push({
      dx: Math.round(Math.cos(angle) * radius * 10) / 10,
      dy: Math.round(Math.sin(angle) * radius * 10) / 10,
      color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
    });
  }
  return out;
}
