import type { KineGlobalConfig, ReducedMotionMode } from './types';

const globalConfig: KineGlobalConfig = {
  reducedMotion: 'respect',
  defaultDuration: 350,
  defaultEasing: 'easeOutCubic',
  timeScale: 1,
};

export function configure(partial: Partial<KineGlobalConfig>): Readonly<KineGlobalConfig> {
  if (partial.reducedMotion !== undefined) {
    globalConfig.reducedMotion = partial.reducedMotion;
  }
  if (partial.defaultDuration !== undefined && partial.defaultDuration >= 0) {
    globalConfig.defaultDuration = partial.defaultDuration;
  }
  if (partial.defaultEasing !== undefined) {
    globalConfig.defaultEasing = partial.defaultEasing;
  }
  if (partial.timeScale !== undefined && partial.timeScale > 0) {
    globalConfig.timeScale = partial.timeScale;
  }
  return getConfig();
}

export function getConfig(): Readonly<KineGlobalConfig> {
  return { ...globalConfig };
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function shouldReduceMotion(override?: ReducedMotionMode): boolean {
  const mode = override ?? globalConfig.reducedMotion;
  if (mode === 'always') return true;
  if (mode === 'never') return false;
  return prefersReducedMotion();
}
