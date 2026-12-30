import type { SpringConfig, SpringPreset } from './types';

export interface ResolvedSpring {
  stiffness: number;
  damping: number;
  mass: number;
  velocity: number;
  restDelta: number;
  restSpeed: number;
}

export const SPRING_PRESETS: Record<SpringPreset, Required<Pick<SpringConfig, 'stiffness' | 'damping' | 'mass'>>> = {
  default: { stiffness: 260, damping: 26, mass: 1 },
  snappy: { stiffness: 420, damping: 32, mass: 0.9 },
  gentle: { stiffness: 140, damping: 20, mass: 1 },
  bouncy: { stiffness: 300, damping: 14, mass: 1 },
  stiff: { stiffness: 520, damping: 40, mass: 1 },
  wobbly: { stiffness: 180, damping: 10, mass: 1 },
  molasses: { stiffness: 120, damping: 28, mass: 1.6 },
};

/**
 * Convert perceptual spring parameters (duration in ms, bounce in [-1, 1])
 * into physical stiffness and damping values.
 */
function perceptualToPhysical(durationMs: number, bounce = 0.2): { stiffness: number; damping: number } {
  const durationSec = Math.max(0.05, durationMs / 1000);
  const clampedBounce = Math.max(-0.95, Math.min(0.95, bounce));
  const dampingRatio = clampedBounce >= 0 ? 1 - clampedBounce : 1 / (1 + clampedBounce);
  const omega = (2 * Math.PI) / durationSec;
  const stiffness = omega * omega;
  const damping = 2 * dampingRatio * omega;
  return { stiffness, damping };
}

export function resolveSpringConfig(
  input?: boolean | SpringPreset | SpringConfig,
  initialVelocity = 0
): ResolvedSpring {
  let base = SPRING_PRESETS.default;
  let custom: SpringConfig = {};

  if (typeof input === 'string') {
    base = SPRING_PRESETS[input] ?? SPRING_PRESETS.default;
  } else if (typeof input === 'object' && input !== null) {
    custom = input;
  }

  let stiffness = custom.stiffness ?? base.stiffness;
  let damping = custom.damping ?? base.damping;
  const mass = Math.max(0.01, custom.mass ?? base.mass);

  if (custom.duration !== undefined && custom.stiffness === undefined && custom.damping === undefined) {
    const physical = perceptualToPhysical(custom.duration, custom.bounce ?? 0.2);
    stiffness = physical.stiffness * mass;
    damping = physical.damping * mass;
  }

  return {
    stiffness: Math.max(0.1, stiffness),
    damping: Math.max(0.1, damping),
    mass,
    velocity: custom.velocity ?? initialVelocity,
    restDelta: custom.restDelta ?? 0.01,
    restSpeed: custom.restSpeed ?? 0.01,
  };
}

export interface SpringSample {
  value: number;
  velocity: number;
  done: boolean;
}

export interface SpringSolver {
  evaluate(timeSeconds: number): SpringSample;
  readonly estimatedDurationMs: number;
  readonly config: ResolvedSpring;
}

/**
 * Analytical damped harmonic oscillator solver for exact frame-independent spring physics.
 */
export function createSpringSolver(
  from: number,
  to: number,
  input?: boolean | SpringPreset | SpringConfig,
  initialVelocity = 0
): SpringSolver {
  const config = resolveSpringConfig(input, initialVelocity);
  const { stiffness, damping, mass, velocity: v0, restDelta, restSpeed } = config;

  const x0 = from - to; // initial displacement relative to equilibrium
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  const evaluateRaw = (t: number): { value: number; velocity: number } => {
    if (t <= 0) {
      return { value: from, velocity: v0 };
    }
    if (Math.abs(x0) < 1e-9 && Math.abs(v0) < 1e-9) {
      return { value: to, velocity: 0 };
    }

    let displacement: number;
    let velocity: number;

    if (zeta < 1 - 1e-6) {
      // Underdamped
      const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * omega0 * t);
      const A = x0;
      const B = (v0 + zeta * omega0 * x0) / omegaD;
      const cos = Math.cos(omegaD * t);
      const sin = Math.sin(omegaD * t);

      displacement = decay * (A * cos + B * sin);
      velocity =
        decay *
        ((-zeta * omega0 * A + omegaD * B) * cos + (-zeta * omega0 * B - omegaD * A) * sin);
    } else if (Math.abs(zeta - 1) <= 1e-6) {
      // Critically damped
      const decay = Math.exp(-omega0 * t);
      const A = x0;
      const B = v0 + omega0 * x0;

      displacement = decay * (A + B * t);
      velocity = decay * (B - omega0 * (A + B * t));
    } else {
      // Overdamped
      const sqrtTerm = Math.sqrt(zeta * zeta - 1);
      const r1 = -omega0 * (zeta - sqrtTerm);
      const r2 = -omega0 * (zeta + sqrtTerm);
      const A = (v0 - r2 * x0) / (r1 - r2);
      const B = x0 - A;
      const e1 = Math.exp(r1 * t);
      const e2 = Math.exp(r2 * t);

      displacement = A * e1 + B * e2;
      velocity = A * r1 * e1 + B * r2 * e2;
    }

    return {
      value: to + displacement,
      velocity,
    };
  };

  // Estimate settling duration by scanning forward in small steps (capped at 10s)
  const scale = Math.max(1, Math.abs(to - from));
  const scaledDelta = restDelta * (scale > 10 ? 1 : scale);
  const scaledSpeed = restSpeed * (scale > 10 ? 1 : scale);

  let settleTimeSec = 0;
  const step = 1 / 60;
  const maxSec = 10;
  let consecutiveAtRest = 0;

  for (let t = step; t <= maxSec; t += step) {
    const { value, velocity } = evaluateRaw(t);
    const isAtRest = Math.abs(value - to) <= scaledDelta && Math.abs(velocity) <= scaledSpeed;
    if (isAtRest) {
      consecutiveAtRest++;
      if (consecutiveAtRest >= 3) {
        settleTimeSec = t - step * 2;
        break;
      }
    } else {
      consecutiveAtRest = 0;
    }
    settleTimeSec = t;
  }

  const estimatedDurationMs = Math.max(16, Math.round(settleTimeSec * 1000));

  return {
    config,
    estimatedDurationMs,
    evaluate(timeSeconds: number): SpringSample {
      if (timeSeconds >= settleTimeSec) {
        return { value: to, velocity: 0, done: true };
      }
      const { value, velocity } = evaluateRaw(timeSeconds);
      const done =
        timeSeconds > 0 &&
        Math.abs(value - to) <= scaledDelta &&
        Math.abs(velocity) <= scaledSpeed;
      return done ? { value: to, velocity: 0, done: true } : { value, velocity, done: false };
    },
  };
}

/**
 * Sample a spring curve into an array of values for inspection or CSS linear() generation.
 */
export function sampleSpring(
  from: number,
  to: number,
  config?: boolean | SpringPreset | SpringConfig,
  fps = 60
): number[] {
  const solver = createSpringSolver(from, to, config);
  const frames: number[] = [];
  const totalSec = solver.estimatedDurationMs / 1000;
  const dt = 1 / Math.max(1, fps);
  for (let t = 0; t <= totalSec; t += dt) {
    frames.push(solver.evaluate(t).value);
  }
  if (frames[frames.length - 1] !== to) {
    frames.push(to);
  }
  return frames;
}
