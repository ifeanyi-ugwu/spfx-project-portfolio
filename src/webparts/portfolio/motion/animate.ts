import { CURVE, DURATION, SPRING } from './tokens';
import { cssSpring } from './spring';

// eslint-disable-next-line @rushstack/no-new-null -- React refs hold null before mount
type Target = Element | null;

const snappy = cssSpring('snappy', SPRING.snappy);
const popCurve = cssSpring('pop', SPRING.pop);

/** CSS custom properties for the root, so .module.scss files can use the springs. */
export const SPRING_VARS: Record<string, string> = {
  '--springSnappy': snappy.easing,
  '--springSnappyDuration': `${snappy.ms}ms`,
  '--springPop': popCurve.easing,
  '--springPopDuration': `${popCurve.ms}ms`
};

function canAnimate(el: Target): el is HTMLElement {
  return !!el && typeof (el as HTMLElement).animate === 'function';
}

/** Scale pop on the snappy spring (badge change). */
export function pop(el: Target, reduced: boolean, from: number = 0.88): void {
  if (!canAnimate(el) || reduced) return;
  el.animate([{ transform: `scale(${from})` }, { transform: 'scale(1)' }], { duration: snappy.ms, easing: snappy.easing });
}

/** Follow star: scale 0.6 → 1 with overshoot plus a fading ring. */
export function popStar(icon: Target, ring: Target, reduced: boolean): void {
  if (reduced) return;
  if (canAnimate(icon)) icon.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1)' }], { duration: popCurve.ms, easing: popCurve.easing });
  if (canAnimate(ring)) {
    ring.animate([{ opacity: 0.55, transform: 'scale(.6)' }, { opacity: 0, transform: 'scale(1.5)' }], {
      duration: DURATION.slower,
      easing: CURVE.decelerateMid
    });
  }
}

/** Error rollback: 3px shake, 5 keyframes, 300 ms linear. Reduced motion dims instead. */
export function shake(el: Target, reduced: boolean): void {
  if (!canAnimate(el)) return;
  if (reduced) {
    el.animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], { duration: DURATION.slow });
    return;
  }
  el.animate(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(3px)' },
      { transform: 'translateX(-2px)' },
      { transform: 'translateX(1px)' },
      { transform: 'translateX(0)' }
    ],
    { duration: DURATION.slow, easing: 'linear' }
  );
}

/** Arrive: fade and rise 8 px, decelerate. */
export function enter(el: Target, reduced: boolean, delay: number = 0): void {
  if (!canAnimate(el)) return;
  if (reduced) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION.faster, delay, fill: 'backwards' });
    return;
  }
  el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], {
    duration: DURATION.gentle,
    delay,
    easing: CURVE.decelerateMid,
    fill: 'backwards'
  });
}
