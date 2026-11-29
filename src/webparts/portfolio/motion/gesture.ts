/** A release past 30% of the sheet's height, or faster than 900 px/s downward, dismisses it. */
export function shouldDismiss(y: number, height: number, velocity: number): boolean {
  return y > height * 0.3 || velocity > 900;
}

/** Above the open position the sheet resists like a rubber band, and stops at 40 px. */
export function rubberBand(y: number): number {
  return y >= 0 ? y : -Math.min(40, Math.pow(-y, 0.7));
}

/** Velocity in px/s from pointer samples [time ms, y px] over the last ~100 ms. */
export function releaseVelocity(samples: Array<[number, number]>): number {
  if (samples.length < 2) return 0;
  const a = samples[0];
  const b = samples[samples.length - 1];
  return b[0] - a[0] > 0 ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0;
}
