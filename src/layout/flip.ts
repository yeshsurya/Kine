import type { AnimateOptions, AnimationControls, TargetInput } from '../core/types';
import { animate, resolveTargets, set } from '../core/animate';
import { shouldReduceMotion } from '../core/config';

export interface FlipRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FlipSnapshot {
  elements: Map<HTMLElement, FlipRect>;
  byId: Map<string, FlipRect>;
}

export interface FlipOptions extends AnimateOptions {
  /** Whether to also animate scale differences when width/height changes. Default: true */
  scale?: boolean;
  /** Attribute used for shared-element morphing across distinct DOM nodes. Default: 'data-kine-id' */
  idAttribute?: string;
  /** Threshold in px below which delta is ignored. Default: 0.5 */
  threshold?: number;
}

function readRect(el: HTMLElement): FlipRect {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

/**
 * Capture the current layout positions and dimensions of target elements (First).
 */
export function captureLayout(
  target: TargetInput,
  idAttribute = 'data-kine-id'
): FlipSnapshot {
  const elements = new Map<HTMLElement, FlipRect>();
  const byId = new Map<string, FlipRect>();

  for (const el of resolveTargets(target)) {
    const rect = readRect(el);
    elements.set(el, rect);
    const id = el.getAttribute(idAttribute);
    if (id) {
      byId.set(id, rect);
    }
  }

  return { elements, byId };
}

/**
 * Invert and animate elements from a previously captured snapshot to their current layout (Last, Invert, Play).
 */
export function playFlip(
  snapshot: FlipSnapshot,
  target?: TargetInput,
  options: FlipOptions = {}
): AnimationControls[] {
  const {
    scale = true,
    idAttribute = 'data-kine-id',
    threshold = 0.5,
    ...animOptions
  } = options;

  if (shouldReduceMotion(animOptions.reducedMotion)) {
    return [];
  }

  const elements = target ? resolveTargets(target) : Array.from(snapshot.elements.keys());
  const controls: AnimationControls[] = [];

  for (const el of elements) {
    if (!el.isConnected) continue;

    let first = snapshot.elements.get(el);
    if (!first) {
      const id = el.getAttribute(idAttribute);
      if (id) first = snapshot.byId.get(id);
    }
    if (!first) continue;

    const last = readRect(el);
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const sx = scale && last.width > 0 ? first.width / last.width : 1;
    const sy = scale && last.height > 0 ? first.height / last.height : 1;

    const moved = Math.abs(dx) >= threshold || Math.abs(dy) >= threshold;
    const resized = scale && (Math.abs(sx - 1) > 0.005 || Math.abs(sy - 1) > 0.005);

    if (!moved && !resized) continue;

    const prevOrigin = el.style.transformOrigin;
    if (resized) {
      el.style.transformOrigin = '0 0';
    }

    const fromProps: Record<string, number> = { x: dx, y: dy };
    const animProps: Record<string, [number, number]> = {
      x: [dx, 0],
      y: [dy, 0],
    };

    if (resized) {
      fromProps.scaleX = sx;
      fromProps.scaleY = sy;
      animProps.scaleX = [sx, 1];
      animProps.scaleY = [sy, 1];
    }

    set(el, fromProps);

    const ctrl = animate(el, animProps, {
      spring: animOptions.spring ?? 'snappy',
      ...animOptions,
      onComplete: () => {
        if (resized) {
          el.style.transformOrigin = prevOrigin;
        }
        animOptions.onComplete?.();
      },
    });
    controls.push(ctrl);
  }

  return controls;
}

/**
 * Convenience FLIP helper: captures layout, runs your DOM mutation callback,
 * then smoothly animates every affected element into its new position and size.
 *
 * @example
 * await flip('.grid-item', () => {
 *   container.appendChild(firstCard);
 * }, { spring: 'snappy' });
 */
export async function flip(
  target: TargetInput,
  mutateDom: () => void | Promise<void>,
  options: FlipOptions = {}
): Promise<void> {
  const idAttr = options.idAttribute ?? 'data-kine-id';
  const snapshot = captureLayout(target, idAttr);
  await mutateDom();
  const ctrls = playFlip(snapshot, target, options);
  await Promise.all(ctrls.map((c) => c.finished));
}
