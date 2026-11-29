/** Fluent v9 motion tokens as numbers, for the Web Animations API. CSS uses var(--durationGentle) etc. */
export const DURATION = {
  ultraFast: 50,
  faster: 100,
  fast: 150,
  normal: 200,
  gentle: 250,
  slow: 300,
  slower: 400,
  ultraSlow: 500
};

export const CURVE = {
  decelerateMax: 'cubic-bezier(0.1,0.9,0.2,1)',
  decelerateMid: 'cubic-bezier(0,0,0,1)',
  accelerateMid: 'cubic-bezier(1,0,1,1)',
  accelerateMax: 'cubic-bezier(0.9,0.1,1,0.2)',
  easyEase: 'cubic-bezier(0.33,0,0.67,1)',
  easyEaseMax: 'cubic-bezier(0.8,0,0.2,1)'
};

export interface ISpringConfig {
  /** stiffness */
  k: number;
  /** damping */
  c: number;
  /** mass */
  m?: number;
}

export const SPRING = {
  /** press release, badge pop: about 350 ms, slight overshoot */
  snappy: { k: 700, c: 40 } as ISpringConfig,
  /** follow star */
  pop: { k: 520, c: 16 } as ISpringConfig,
  /** bottom sheet: near critical, no bounce */
  sheet: { k: 380, c: 38 } as ISpringConfig
};

/** Card entrance stagger, capped so a long list doesn't trickle in. */
export const STAGGER_MS = 24;
export const STAGGER_MAX = 8;
