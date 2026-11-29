import * as React from 'react';

/**
 * Shows a loading indicator only if loading lasts longer than `delay`, then keeps it at least
 * `minVisible` so it never blinks on and off.
 */
export function useDelayedVisibility(active: boolean, delay: number = 150, minVisible: number = 400): boolean {
  const [visible, setVisible] = React.useState(false);
  const shownAt = React.useRef(0);
  React.useEffect(() => {
    let t = 0;
    if (active && !visible) {
      t = window.setTimeout(() => {
        shownAt.current = Date.now();
        setVisible(true);
      }, delay);
    } else if (!active && visible) {
      const left = Math.max(0, minVisible - (Date.now() - shownAt.current));
      t = window.setTimeout(() => setVisible(false), left);
    }
    return () => window.clearTimeout(t);
  }, [active, visible, delay, minVisible]);
  return visible;
}

/** Ticks a number from its old value to the new one over 400 ms, cubic ease out. */
export function useTickingNumber(value: number, reduced: boolean, duration: number = 400): number {
  const [shown, setShown] = React.useState(value);
  const from = React.useRef(value);
  React.useEffect(() => {
    if (reduced || from.current === value) {
      from.current = value;
      setShown(value);
      return undefined;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number): void => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(start + (value - start) * eased);
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced, duration]);
  return shown;
}

export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}
