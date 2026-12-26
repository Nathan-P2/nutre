/**
 * Nutre Motion Tokens — WWDC23 Spring Physics & Emil Kowalski UI Curves
 *
 * Spring parameters derived from Apple WWDC23 Session 10158:
 *   stiffness = (2π / duration)^2
 *   damping   = 4π(1 - bounce) / duration
 */

export const SPRINGS = {
  /** Tactile buttons, checkboxes, water quick-tap, toast pop (d=0.22s, b=0.10) */
  snappy: { type: 'spring' as const, stiffness: 520, damping: 36, mass: 1 },

  /** Tab pill layoutId, segmented controls, filter chips (d=0.28s, b=0.12) */
  tabMorph: { type: 'spring' as const, stiffness: 450, damping: 34, mass: 1 },

  /** Critically damped layout shifts & view settles (d=0.32s, b=0) */
  smooth: { type: 'spring' as const, stiffness: 380, damping: 39, mass: 1 },

  /** Gesture-driven bottom sheets & drawers (d=0.38s, b=0 — zero wobble) */
  sheet: { type: 'spring' as const, stiffness: 320, damping: 34, mass: 1 },

  /** Rare macro-celebration / ring completion pop (d=0.40s, b=0.25) */
  bouncy: { type: 'spring' as const, stiffness: 280, damping: 22, mass: 1 },
} as const;

export const EASE = {
  /** Primary UI entrance / state curve (Emil Kowalski Out Quint) */
  outQuint: [0.23, 1, 0.32, 1] as const,
  /** Snappy precision settle (Out Expo) */
  outExpo: [0.19, 1, 0.22, 1] as const,
  /** Native iOS Sheet / Vaul drawer exit curve */
  iosSheet: [0.32, 0.72, 0, 1] as const,
  /** Symmetric repositioning curve */
  inOutCubic: [0.645, 0.045, 0.355, 1] as const,
} as const;

export const TIMINGS = {
  press: 0.14,
  micro: 0.18,
  tabSwitch: 0.18,
  transition: 0.26,
  sheet: 0.38,
  progress: 0.48,
  toastMs: 4000,
  reducedMs: 120,
} as const;

export const SHEET_DISMISS_RATIO = 0.25;
export const SHEET_DISMISS_VELOCITY = 400;
export const TOAST_DISMISS_PX = 45;
export const TOAST_DISMISS_VELOCITY = 110;

/**
 * WWDC18 Session 803 momentum landing-point projection.
 * decelerationRate: 0.998 (normal) or 0.99 (fast).
 */
export function projectVelocity(
  velocityPxPerSec: number,
  decelerationRate = 0.998
): number {
  if (!Number.isFinite(velocityPxPerSec) || decelerationRate >= 1 || decelerationRate <= 0) {
    return 0;
  }
  return (velocityPxPerSec / 1000) * (decelerationRate / (1 - decelerationRate));
}

/**
 * WWDC18 / iOS UIScrollView non-linear rubber-band resistance equation.
 * Standard iOS constant c = 0.55.
 */
export function rubberBand(offset: number, dimension: number, c = 0.55): number {
  if (!Number.isFinite(offset) || !Number.isFinite(dimension) || dimension <= 0) {
    return 0;
  }
  const abs = Math.abs(offset);
  const damped = (1 - 1 / ((abs * c) / dimension + 1)) * dimension;
  return Math.sign(offset) * damped;
}

/**
 * Restrained list entry stagger capped at 7 items (above the fold)
 * so long lists never take seconds to finish revealing.
 */
export function staggerDelay(
  index: number,
  stepSeconds = 0.035,
  maxItems = 7
): number {
  return Math.min(Math.max(0, index), maxItems) * stepSeconds;
}
