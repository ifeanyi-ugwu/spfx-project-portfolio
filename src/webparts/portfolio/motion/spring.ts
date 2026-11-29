import { ISpringConfig } from './tokens';

export interface ISpringCurve {
  /** How long the spring takes to settle, in ms. */
  ms: number;
  /** A CSS linear() easing that traces the spring. */
  easing: string;
  /** The sampled positions, 0 → 1 (may overshoot). */
  points: Array<[number, number]>;
}

/**
 * Simulates a damped spring from 0 to 1 and bakes it into a CSS linear() curve,
 * so CSS transitions and the JS-driven sheet share one physics model.
 */
export function springCurve({ k, c, m = 1 }: ISpringConfig, fps: number = 60): ISpringCurve {
  let x = 0;
  let v = 0;
  let t = 0;
  const dt = 1 / 1000;
  const points: Array<[number, number]> = [[0, 0]];
  let next = 1 / fps;
  while (t < 2) {
    const a = (-k * (x - 1) - c * v) / m;
    v += a * dt;
    x += v * dt;
    t += dt;
    if (t >= next) {
      points.push([t, x]);
      next += 1 / fps;
    }
    if (t > 0.05 && Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.01) break;
  }
  points.push([t, 1]);
  const easing = 'linear(' + points.map(([tt, xx]) => `${xx.toFixed(3)} ${((tt / t) * 100).toFixed(1)}%`).join(', ') + ')';
  return { ms: Math.round(t * 1000), easing, points };
}

const FALLBACK: Record<string, string> = {
  snappy: 'cubic-bezier(.34,1.3,.64,1)',
  pop: 'cubic-bezier(.34,1.8,.64,1)'
};

export function supportsLinearEasing(): boolean {
  try {
    return typeof CSS !== 'undefined' && !!CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)');
  } catch {
    return false;
  }
}

/** Spring curve for CSS, with a cubic-bezier overshoot where linear() isn't supported. */
export function cssSpring(name: 'snappy' | 'pop', config: ISpringConfig): { ms: number; easing: string } {
  const curve = springCurve(config);
  return { ms: curve.ms, easing: supportsLinearEasing() ? curve.easing : FALLBACK[name] };
}

export interface IRunSpringArgs extends ISpringConfig {
  from: number;
  to: number;
  /** Starting velocity in units per second (a finger's release speed). */
  velocity?: number;
  onUpdate: (x: number) => void;
  onDone?: () => void;
}

/** Runs a spring live with requestAnimationFrame, carrying the release velocity. Returns cancel. */
export function runSpring({ from, to, velocity = 0, k, c, m = 1, onUpdate, onDone }: IRunSpringArgs): () => void {
  let x = from;
  let vel = velocity;
  let last = performance.now();
  let raf = 0;
  const step = (now: number): void => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    for (let i = 0; i < 4; i++) {
      const a = (-k * (x - to) - c * vel) / m;
      vel += (a * dt) / 4;
      x += (vel * dt) / 4;
    }
    if (Math.abs(x - to) < 0.5 && Math.abs(vel) < 8) {
      onUpdate(to);
      if (onDone) onDone();
      return;
    }
    onUpdate(x);
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
