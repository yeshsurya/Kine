import type { DynamicValue, EasingInput } from './types';
import { resolveEasing } from './easing';

export interface StaggerOptions {
  /** Base offset added to every item's delay (ms). Default: 0 */
  start?: number;
  /** Origin index or keyword for stagger propagation. Default: 'first' */
  from?: 'first' | 'last' | 'center' | 'edges' | number;
  /** Optional easing applied to the stagger distribution curve */
  easing?: EasingInput;
}

/**
 * Generate a dynamic delay function for staggering multiple animated targets.
 *
 * @example
 * animate('.card', { opacity: [0, 1], y: [24, 0] }, { delay: stagger(60, { from: 'center' }) });
 */
export function stagger(stepMs: number, options: StaggerOptions = {}): DynamicValue<number> {
  const { start = 0, from = 'first', easing } = options;
  const easeFn = easing ? resolveEasing(easing) : null;

  return (index: number, total: number): number => {
    if (total <= 1) return start;

    let distance: number;
    let maxDistance: number;

    if (from === 'first') {
      distance = index;
      maxDistance = total - 1;
    } else if (from === 'last') {
      distance = total - 1 - index;
      maxDistance = total - 1;
    } else if (from === 'center') {
      const center = (total - 1) / 2;
      distance = Math.abs(index - center);
      maxDistance = center;
    } else if (from === 'edges') {
      const center = (total - 1) / 2;
      distance = center - Math.abs(index - center);
      maxDistance = center;
    } else {
      const origin = Math.max(0, Math.min(total - 1, from));
      distance = Math.abs(index - origin);
      maxDistance = Math.max(origin, total - 1 - origin);
    }

    if (easeFn && maxDistance > 0) {
      const normalized = distance / maxDistance;
      return start + easeFn(normalized) * maxDistance * stepMs;
    }

    return start + distance * stepMs;
  };
}
