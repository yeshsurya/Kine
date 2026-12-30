import type { AnimateOptions } from '../core/types';
import { shouldReduceMotion } from '../core/config';
import { animateEnter, animateExit, type TransitionPreset, type TransitionPresetName } from './presence';

export interface ViewTransitionOptions extends AnimateOptions {
  /** Fallback Kine preset when native View Transitions API isn't used or available. Default: 'fade-up' */
  preset?: TransitionPresetName | TransitionPreset;
  /** Prefer native `document.startViewTransition()` when available. Default: true */
  useNative?: boolean;
  /** Optional container element to animate during fallback transitions */
  container?: HTMLElement | null;
}

/**
 * Perform a smooth SPA route or view change. Uses the browser's View Transitions API
 * when supported, with an automatic Kine animation fallback for universal browser support.
 */
export async function transitionView(
  updateDom: () => void | Promise<void>,
  options: ViewTransitionOptions = {}
): Promise<void> {
  const { preset = 'fade-up', useNative = true, container = null, ...animOptions } = options;

  if (shouldReduceMotion(animOptions.reducedMotion)) {
    await updateDom();
    return;
  }

  const doc = typeof document !== 'undefined' ? document : null;

  if (useNative && doc && typeof doc.startViewTransition === 'function') {
    const vt = doc.startViewTransition(async () => {
      await updateDom();
    });
    await vt.finished;
    return;
  }

  if (container) {
    await animateExit(container, { preset, duration: 160, ...animOptions });
    await updateDom();
    await animateEnter(container, { preset, duration: 260, ...animOptions });
    return;
  }

  await updateDom();
}

export interface RouteTransitionController {
  navigate(renderNextView: () => void | Promise<void>, options?: Partial<ViewTransitionOptions>): Promise<void>;
}

/**
 * Create a reusable SPA route transition runner bound to a router outlet element.
 */
export function createRouteTransition(
  outlet: HTMLElement,
  defaultOptions: Omit<ViewTransitionOptions, 'container'> = {}
): RouteTransitionController {
  let active = false;

  return {
    async navigate(renderNextView, overrides = {}) {
      if (active) {
        await renderNextView();
        return;
      }
      active = true;
      try {
        await transitionView(renderNextView, {
          useNative: false,
          preset: 'fade-up',
          ...defaultOptions,
          ...overrides,
          container: outlet,
        });
      } finally {
        active = false;
      }
    },
  };
}
