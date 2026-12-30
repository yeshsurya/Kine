import type { AnimateOptions, KeyframeProps } from '../core/types';
import { animate } from '../core/animate';
import { captureLayout, playFlip } from '../layout/flip';

export type TransitionPresetName =
  | 'fade'
  | 'fade-up'
  | 'fade-down'
  | 'slide-left'
  | 'slide-right'
  | 'scale'
  | 'pop'
  | 'blur'
  | 'collapse';

export interface TransitionPreset {
  enter: KeyframeProps;
  exit: KeyframeProps;
  options?: AnimateOptions;
}

export const TRANSITION_PRESETS: Record<TransitionPresetName, TransitionPreset> = {
  fade: {
    enter: { opacity: [0, 1] },
    exit: { opacity: [1, 0] },
    options: { duration: 220, easing: 'easeOutCubic' },
  },
  'fade-up': {
    enter: { opacity: [0, 1], y: [18, 0] },
    exit: { opacity: [1, 0], y: [0, -12] },
    options: { duration: 260, easing: 'easeOutCubic' },
  },
  'fade-down': {
    enter: { opacity: [0, 1], y: [-18, 0] },
    exit: { opacity: [1, 0], y: [0, 12] },
    options: { duration: 260, easing: 'easeOutCubic' },
  },
  'slide-left': {
    enter: { opacity: [0, 1], x: [32, 0] },
    exit: { opacity: [1, 0], x: [0, -32] },
    options: { duration: 280, easing: 'easeOutQuart' },
  },
  'slide-right': {
    enter: { opacity: [0, 1], x: [-32, 0] },
    exit: { opacity: [1, 0], x: [0, 32] },
    options: { duration: 280, easing: 'easeOutQuart' },
  },
  scale: {
    enter: { opacity: [0, 1], scale: [0.92, 1] },
    exit: { opacity: [1, 0], scale: [1, 0.94] },
    options: { spring: 'snappy' },
  },
  pop: {
    enter: { opacity: [0, 1], scale: [0.82, 1] },
    exit: { opacity: [1, 0], scale: [1, 0.86] },
    options: { spring: 'bouncy' },
  },
  blur: {
    enter: { opacity: [0, 1], filter: ['blur(8px)', 'blur(0px)'] },
    exit: { opacity: [1, 0], filter: ['blur(0px)', 'blur(8px)'] },
    options: { duration: 260, easing: 'easeOutCubic' },
  },
  collapse: {
    enter: { opacity: [0, 1], height: [0, 'auto'] },
    exit: { opacity: [1, 0], height: ['auto', 0] },
    options: { duration: 260, easing: 'easeOutCubic' },
  },
};

export interface PresenceAnimateOptions extends AnimateOptions {
  preset?: TransitionPresetName | TransitionPreset;
}

function resolvePreset(preset: TransitionPresetName | TransitionPreset = 'fade-up'): TransitionPreset {
  return typeof preset === 'string' ? TRANSITION_PRESETS[preset] ?? TRANSITION_PRESETS['fade-up'] : preset;
}

/**
 * Animate an element entering the DOM.
 */
export async function animateEnter(
  el: HTMLElement,
  options: PresenceAnimateOptions = {}
): Promise<void> {
  const { preset = 'fade-up', ...rest } = options;
  const spec = resolvePreset(preset);
  if (el.style.display === 'none') {
    el.style.display = '';
  }
  await animate(el, spec.enter, { ...spec.options, ...rest });
}

export interface ExitOptions extends PresenceAnimateOptions {
  /** Remove the element from the DOM after exit completes. Default: false */
  remove?: boolean;
  /** Set display='none' after exit completes (ignored if remove=true). Default: false */
  hide?: boolean;
}

/**
 * Animate an element exiting before removing or hiding it (solves SPA unmount transitions).
 */
export async function animateExit(
  el: HTMLElement,
  options: ExitOptions = {}
): Promise<void> {
  const { preset = 'fade-up', remove = false, hide = false, ...rest } = options;
  const spec = resolvePreset(preset);
  const exitOpts: AnimateOptions = {
    ...spec.options,
    spring: rest.spring ?? false, // Exit animations are typically crisp tweens unless spring explicitly requested
    duration: rest.duration ?? 200,
    easing: rest.easing ?? 'easeInCubic',
    ...rest,
  };
  await animate(el, spec.exit, exitOpts);
  if (remove) {
    el.remove();
  } else if (hide) {
    el.style.display = 'none';
  }
}

export interface PresenceController {
  /** Insert child element with enter animation and FLIP-reflow siblings */
  mount(el: HTMLElement, position?: 'append' | 'prepend', options?: PresenceAnimateOptions): Promise<void>;
  /** Animate child out, remove from DOM, and FLIP-reflow remaining siblings */
  unmount(el: HTMLElement, options?: PresenceAnimateOptions): Promise<void>;
}

/**
 * Manage animated list/container mounting & unmounting with automatic sibling FLIP reflow.
 * Ideal for optimistic SPA lists, activity feeds, kanban cards, and dynamic filters.
 */
export function createPresence(
  container: HTMLElement,
  defaultOptions: PresenceAnimateOptions = {}
): PresenceController {
  return {
    async mount(el, position = 'append', options = {}) {
      const siblings = Array.from(container.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement
      );
      const snapshot = captureLayout(siblings);

      if (position === 'prepend' && container.firstChild) {
        container.insertBefore(el, container.firstChild);
      } else {
        container.appendChild(el);
      }

      playFlip(snapshot, siblings, { spring: 'snappy' });
      await animateEnter(el, { ...defaultOptions, ...options });
    },

    async unmount(el, options = {}) {
      if (!el.isConnected || el.parentElement !== container) return;

      const siblings = Array.from(container.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && c !== el
      );
      const snapshot = captureLayout(siblings);

      await animateExit(el, { ...defaultOptions, ...options, remove: true });
      playFlip(snapshot, siblings, { spring: 'snappy' });
    },
  };
}
