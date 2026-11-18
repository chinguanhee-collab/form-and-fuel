/** A display-capped clock. Fractional frame time is retained, never discarded. */
export function movementClock(
  startedAt: number,
  elapsed = 0,
  speed = 1,
  fps = 60,
) {
  let previous = startedAt,
    accumulator = 0,
    position = elapsed;
  const interval = 1000 / fps;
  return (now: number) => {
    const delta = Math.max(0, now - previous);
    previous = now;
    accumulator += delta;
    position = (position + delta * speed) % 4000;
    if (accumulator + 0.001 < interval) return null;
    accumulator = Math.max(
      0,
      accumulator - interval * Math.floor((accumulator + 0.001) / interval),
    );
    return {
      elapsed: position,
      phase: (1 - Math.cos((position * Math.PI) / 2000)) / 2,
    };
  };
}
