import { animate } from '../core/animate';
import { clamp } from '../core/units';

export interface RouteProgressOptions {
  /** Bar color (CSS color or gradient). Default: 'linear-gradient(90deg, #6366f1, #22d3ee)' */
  color?: string;
  /** Bar height in px. Default: 3 */
  height?: number;
  /** z-index for the fixed bar. Default: 9999 */
  zIndex?: number;
  /** Auto-increment interval in ms while loading. Default: 260 */
  trickleSpeed?: number;
  /** Host container (defaults to document.body) */
  parent?: HTMLElement;
}

export interface RouteProgressController {
  start(): void;
  set(progress: number): void;
  inc(amount?: number): void;
  done(): Promise<void>;
  destroy(): void;
  readonly value: number;
  readonly active: boolean;
}

/**
 * Top-of-viewport SPA route / network loading progress bar (NProgress-style, zero dependencies).
 */
export function createRouteProgress(options: RouteProgressOptions = {}): RouteProgressController {
  const {
    color = 'linear-gradient(90deg, #6366f1, #22d3ee)',
    height = 3,
    zIndex = 9999,
    trickleSpeed = 260,
  } = options;

  let bar: HTMLDivElement | null = null;
  let value = 0;
  let active = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const ensureBar = (): HTMLDivElement | null => {
    if (typeof document === 'undefined') return null;
    if (bar && bar.isConnected) return bar;
    const parent = options.parent ?? document.body;
    if (!parent) return null;

    bar = document.createElement('div');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('data-kine-progress', '');
    Object.assign(bar.style, {
      position: options.parent ? 'absolute' : 'fixed',
      top: '0',
      left: '0',
      width: '100%',
      height: `${height}px`,
      background: color,
      transformOrigin: '0 50%',
      transform: 'scaleX(0)',
      opacity: '0',
      pointerEvents: 'none',
      zIndex: String(zIndex),
      boxShadow: '0 0 10px rgba(99, 102, 241, 0.5)',
    });
    parent.appendChild(bar);
    return bar;
  };

  const stopTrickle = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const setProgress = (next: number) => {
    const el = ensureBar();
    value = clamp(next, 0, 1);
    if (!el) return;
    el.setAttribute('aria-valuenow', String(Math.round(value * 100)));
    animate(el, { scaleX: value, opacity: 1 }, { duration: 180, easing: 'easeOutCubic' });
  };

  return {
    start() {
      active = true;
      setProgress(Math.max(0.08, value));
      stopTrickle();
      timer = setInterval(() => {
        if (!active) return;
        const step = value < 0.25 ? 0.1 : value < 0.65 ? 0.04 : value < 0.85 ? 0.015 : 0.005;
        if (value < 0.94) {
          setProgress(Math.min(0.94, value + step));
        }
      }, trickleSpeed);
    },
    set(n: number) {
      active = n < 1;
      setProgress(n);
    },
    inc(amount?: number) {
      const delta = amount ?? (1 - value) * 0.18;
      setProgress(Math.min(0.95, value + delta));
    },
    async done() {
      stopTrickle();
      active = false;
      const el = ensureBar();
      if (!el) return;
      value = 1;
      el.setAttribute('aria-valuenow', '100');
      await animate(el, { scaleX: 1, opacity: 1 }, { duration: 160, easing: 'easeOutQuad' });
      await animate(el, { opacity: 0 }, { duration: 220, easing: 'easeOutCubic' });
      value = 0;
      el.style.transform = 'scaleX(0)';
    },
    destroy() {
      stopTrickle();
      active = false;
      bar?.remove();
      bar = null;
    },
    get value() {
      return value;
    },
    get active() {
      return active;
    },
  };
}
