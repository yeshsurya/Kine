import type { AnimateOptions, KeyframeProps, TargetInput } from '../core/types';
import { animate, resolveTargets, set } from '../core/animate';
import { clamp, lerp } from '../core/units';

export interface InViewOptions {
  /** Only trigger once when entering the viewport. Default: true */
  once?: boolean;
  /** Intersection ratio threshold (0..1 or array). Default: 0.15 */
  threshold?: number | number[];
  /** IntersectionObserver rootMargin. Default: '0px 0px -40px 0px' */
  rootMargin?: string;
  /** Optional scroll container element */
  root?: Element | null;
  /** Callback when element leaves viewport (only relevant if once=false) */
  onLeave?: (element: HTMLElement) => void;
}

/**
 * Observe when elements enter (and optionally leave) the viewport.
 */
export function inView(
  target: TargetInput,
  onEnter: (element: HTMLElement, entry?: IntersectionObserverEntry) => void,
  options: InViewOptions = {}
): () => void {
  const elements = resolveTargets(target);
  if (elements.length === 0) return () => {};

  const { once = true, threshold = 0.15, rootMargin = '0px 0px -40px 0px', root = null, onLeave } = options;

  if (typeof IntersectionObserver === 'undefined') {
    elements.forEach((el) => onEnter(el));
    return () => {};
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (entry.isIntersecting) {
          onEnter(el, entry);
          if (once) {
            observer.unobserve(el);
          }
        } else if (!once && onLeave) {
          onLeave(el);
        }
      }
    },
    { threshold, rootMargin, root }
  );

  for (const el of elements) {
    observer.observe(el);
  }

  return () => observer.disconnect();
}

export type RevealPreset =
  | 'fade'
  | 'fade-up'
  | 'fade-down'
  | 'slide-left'
  | 'slide-right'
  | 'zoom'
  | 'blur';

const REVEAL_PRESETS: Record<RevealPreset, { from: KeyframeProps; to: KeyframeProps }> = {
  fade: {
    from: { opacity: 0 },
    to: { opacity: [0, 1] },
  },
  'fade-up': {
    from: { opacity: 0, y: 28 },
    to: { opacity: [0, 1], y: [28, 0] },
  },
  'fade-down': {
    from: { opacity: 0, y: -28 },
    to: { opacity: [0, 1], y: [-28, 0] },
  },
  'slide-left': {
    from: { opacity: 0, x: 36 },
    to: { opacity: [0, 1], x: [36, 0] },
  },
  'slide-right': {
    from: { opacity: 0, x: -36 },
    to: { opacity: [0, 1], x: [-36, 0] },
  },
  zoom: {
    from: { opacity: 0, scale: 0.9 },
    to: { opacity: [0, 1], scale: [0.9, 1] },
  },
  blur: {
    from: { opacity: 0, filter: 'blur(10px)', y: 12 },
    to: { opacity: [0, 1], filter: ['blur(10px)', 'blur(0px)'], y: [12, 0] },
  },
};

export interface RevealOptions extends AnimateOptions, InViewOptions {
  preset?: RevealPreset;
}

/**
 * Reveal elements smoothly when they scroll into view.
 */
export function reveal(target: TargetInput, options: RevealOptions = {}): () => void {
  const { preset = 'fade-up', once = true, threshold = 0.12, rootMargin, root, onLeave, ...animOptions } = options;
  const elements = resolveTargets(target);
  const spec = REVEAL_PRESETS[preset] ?? REVEAL_PRESETS['fade-up'];

  for (const el of elements) {
    set(el, spec.from);
  }

  return inView(
    elements,
    (el) => {
      animate(el, spec.to, {
        duration: 500,
        easing: 'easeOutCubic',
        ...animOptions,
      });
    },
    {
      once,
      threshold,
      rootMargin,
      root,
      onLeave: !once
        ? (el) => {
            set(el, spec.from);
            onLeave?.(el);
          }
        : undefined,
    }
  );
}

export interface ScrollProgressOptions {
  /** Scroll container (defaults to window) */
  container?: HTMLElement | Window;
  /** Optional element whose passage through the viewport defines [0..1] progress */
  target?: HTMLElement | null;
}

/**
 * Track normalized scroll progress [0..1] for the document or a specific target element.
 */
export function scrollProgress(
  onProgress: (progress: number, info: { scrollY: number; maxScroll: number }) => void,
  options: ScrollProgressOptions = {}
): () => void {
  if (typeof window === 'undefined') return () => {};
  const container = options.container ?? window;
  let rafPending = false;

  const compute = () => {
    rafPending = false;
    if (options.target) {
      const rect = options.target.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight || 1;
      const totalTravel = vh + rect.height;
      const progress = totalTravel > 0 ? clamp((vh - rect.top) / totalTravel, 0, 1) : 0;
      onProgress(progress, { scrollY: window.scrollY, maxScroll: totalTravel });
      return;
    }

    if (container === window) {
      const doc = document.documentElement;
      const scrollY = window.scrollY || doc.scrollTop || 0;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      const progress = maxScroll > 0 ? clamp(scrollY / maxScroll, 0, 1) : 0;
      onProgress(progress, { scrollY, maxScroll });
    } else {
      const el = container as HTMLElement;
      const scrollY = el.scrollTop;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const progress = maxScroll > 0 ? clamp(scrollY / maxScroll, 0, 1) : 0;
      onProgress(progress, { scrollY, maxScroll });
    }
  };

  const handleEvent = () => {
    if (!rafPending) {
      rafPending = true;
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(compute);
      } else {
        compute();
      }
    }
  };

  compute();
  container.addEventListener('scroll', handleEvent, { passive: true });
  window.addEventListener('resize', handleEvent, { passive: true });

  return () => {
    container.removeEventListener('scroll', handleEvent);
    window.removeEventListener('resize', handleEvent);
  };
}

export interface ParallaxOptions {
  /** Maximum pixel travel in either direction. Default: 60 */
  distance?: number;
  /** Axis to shift along. Default: 'y' */
  axis?: 'x' | 'y';
  /** Invert parallax direction. Default: false */
  invert?: boolean;
}

/**
 * Bind an element's translate offset to its scroll position through the viewport.
 */
export function parallax(target: TargetInput, options: ParallaxOptions = {}): () => void {
  const { distance = 60, axis = 'y', invert = false } = options;
  const elements = resolveTargets(target);
  const cleanups = elements.map((el) =>
    scrollProgress(
      (p) => {
        const offset = lerp(-distance, distance, invert ? 1 - p : p);
        set(el, { [axis]: offset });
      },
      { target: el }
    )
  );
  return () => cleanups.forEach((fn) => fn());
}
