import type { EasingFunction, EasingInput, EasingName } from './types';

const NEWTON_ITERATIONS = 4;
const NEWTON_MIN_SLOPE = 0.001;
const SUBDIVISION_PRECISION = 1e-7;
const SUBDIVISION_MAX_ITERATIONS = 10;

function calcA(a1: number, a2: number): number {
  return 1 - 3 * a2 + 3 * a1;
}
function calcB(a1: number, a2: number): number {
  return 3 * a2 - 6 * a1;
}
function calcC(a1: number): number {
  return 3 * a1;
}

function calcBezier(t: number, a1: number, a2: number): number {
  return ((calcA(a1, a2) * t + calcB(a1, a2)) * t + calcC(a1)) * t;
}

function getSlope(t: number, a1: number, a2: number): number {
  return 3 * calcA(a1, a2) * t * t + 2 * calcB(a1, a2) * t + calcC(a1);
}

/**
 * Create a CSS-compatible cubic-bezier easing function.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): EasingFunction {
  if (x1 === y1 && x2 === y2) {
    return (t) => t;
  }

  const getTForX = (x: number): number => {
    let guessT = x;
    for (let i = 0; i < NEWTON_ITERATIONS; i++) {
      const slope = getSlope(guessT, x1, x2);
      if (slope === 0) return guessT;
      const currentX = calcBezier(guessT, x1, x2) - x;
      if (Math.abs(slope) < NEWTON_MIN_SLOPE) break;
      guessT -= currentX / slope;
    }

    // Check accuracy; fallback to binary subdivision if needed
    const err = Math.abs(calcBezier(guessT, x1, x2) - x);
    if (err <= SUBDIVISION_PRECISION && guessT >= 0 && guessT <= 1) {
      return guessT;
    }

    let a = 0;
    let b = 1;
    let t = x;
    for (let i = 0; i < SUBDIVISION_MAX_ITERATIONS; i++) {
      t = a + (b - a) * 0.5;
      const currentX = calcBezier(t, x1, x2) - x;
      if (Math.abs(currentX) < SUBDIVISION_PRECISION) break;
      if (currentX > 0) {
        b = t;
      } else {
        a = t;
      }
    }
    return t;
  };

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return calcBezier(getTForX(t), y1, y2);
  };
}

/**
 * Stepped easing function (like CSS steps()).
 */
export function steps(count: number, direction: 'start' | 'end' = 'end'): EasingFunction {
  const n = Math.max(1, Math.floor(count));
  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const raw = direction === 'start' ? Math.ceil(t * n) : Math.floor(t * n);
    return Math.min(1, Math.max(0, raw / n));
  };
}

const c1 = 1.70158;
const c2 = c1 * 1.525;
const c3 = c1 + 1;
const c4 = (2 * Math.PI) / 3;

export const easings: Record<EasingName, EasingFunction> = {
  linear: (t) => t,

  easeIn: cubicBezier(0.42, 0, 1, 1),
  easeOut: cubicBezier(0, 0, 0.58, 1),
  easeInOut: cubicBezier(0.42, 0, 0.58, 1),

  easeInQuad: (t) => t * t,
  easeOutQuad: (t) => 1 - (1 - t) * (1 - t),
  easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),

  easeInCubic: (t) => t * t * t,
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),

  easeInQuart: (t) => t * t * t * t,
  easeOutQuart: (t) => 1 - Math.pow(1 - t, 4),
  easeInOutQuart: (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),

  easeInQuint: (t) => t * t * t * t * t,
  easeOutQuint: (t) => 1 - Math.pow(1 - t, 5),
  easeInOutQuint: (t) => (t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2),

  easeInExpo: (t) => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)),
  easeOutExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  easeInOutExpo: (t) =>
    t === 0
      ? 0
      : t === 1
        ? 1
        : t < 0.5
          ? Math.pow(2, 20 * t - 10) / 2
          : (2 - Math.pow(2, -20 * t + 10)) / 2,

  easeInCirc: (t) => 1 - Math.sqrt(Math.max(0, 1 - t * t)),
  easeOutCirc: (t) => Math.sqrt(Math.max(0, 1 - Math.pow(t - 1, 2))),
  easeInOutCirc: (t) =>
    t < 0.5
      ? (1 - Math.sqrt(Math.max(0, 1 - Math.pow(2 * t, 2)))) / 2
      : (Math.sqrt(Math.max(0, 1 - Math.pow(-2 * t + 2, 2))) + 1) / 2,

  easeInBack: (t) => c3 * t * t * t - c1 * t * t,
  easeOutBack: (t) => 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2),
  easeInOutBack: (t) =>
    t < 0.5
      ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
      : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2,

  easeOutElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },

  easeOutBounce: (t) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) {
      return n1 * t * t;
    } else if (t < 2 / d1) {
      const u = t - 1.5 / d1;
      return n1 * u * u + 0.75;
    } else if (t < 2.5 / d1) {
      const u = t - 2.25 / d1;
      return n1 * u * u + 0.9375;
    } else {
      const u = t - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
  },
};

export function resolveEasing(input?: EasingInput): EasingFunction {
  if (!input) return easings.easeOutCubic;
  if (typeof input === 'function') return input;
  if (Array.isArray(input)) {
    return cubicBezier(input[0], input[1], input[2], input[3]);
  }
  return easings[input] ?? easings.easeOutCubic;
}
