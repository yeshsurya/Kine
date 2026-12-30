import type { ScalarValue, TransformKey } from './types';
import { getDefaultUnit, parseUnitValue } from './units';

export const TRANSFORM_KEYS = new Set<string>([
  'x',
  'y',
  'z',
  'scale',
  'scaleX',
  'scaleY',
  'rotate',
  'rotateX',
  'rotateY',
  'rotateZ',
  'skewX',
  'skewY',
  'perspective',
]);

export function isTransformKey(key: string): key is TransformKey {
  return TRANSFORM_KEYS.has(key);
}

export interface TransformState {
  values: Partial<Record<TransformKey, string>>;
  numeric: Partial<Record<TransformKey, number>>;
  units: Partial<Record<TransformKey, string>>;
}

const elementTransforms = new WeakMap<Element, TransformState>();
const elementVelocities = new WeakMap<Element, Map<string, number>>();

export function getTransformState(el: Element): TransformState {
  let state = elementTransforms.get(el);
  if (!state) {
    state = { values: {}, numeric: {}, units: {} };
    elementTransforms.set(el, state);
  }
  return state;
}

export function getVelocity(el: Element, prop: string): number {
  return elementVelocities.get(el)?.get(prop) ?? 0;
}

export function setVelocity(el: Element, prop: string, velocity: number): void {
  let map = elementVelocities.get(el);
  if (!map) {
    map = new Map();
    elementVelocities.set(el, map);
  }
  map.set(prop, velocity);
}

export function getDefaultTransformNumeric(key: TransformKey): number {
  return key === 'scale' || key === 'scaleX' || key === 'scaleY' ? 1 : 0;
}

export function readCurrentTransform(el: Element, key: TransformKey): { value: number; unit: string } {
  const state = getTransformState(el);
  const defaultUnit = getDefaultUnit(key);
  if (state.numeric[key] !== undefined) {
    return {
      value: state.numeric[key]!,
      unit: state.units[key] ?? defaultUnit,
    };
  }
  return {
    value: getDefaultTransformNumeric(key),
    unit: defaultUnit,
  };
}

export function setTransformValue(el: HTMLElement | SVGElement, key: TransformKey, value: number, unit: string): void {
  const state = getTransformState(el);
  const formatted = `${Number(value.toFixed(4))}${unit}`;
  state.numeric[key] = value;
  state.units[key] = unit;
  state.values[key] = formatted;
  flushTransform(el, state);
}

export function flushTransform(el: HTMLElement | SVGElement, state: TransformState): void {
  const v = state.values;
  const parts: string[] = [];

  if (v.perspective !== undefined) {
    parts.push(`perspective(${v.perspective})`);
  }

  const hasX = v.x !== undefined;
  const hasY = v.y !== undefined;
  const hasZ = v.z !== undefined;
  if (hasX || hasY || hasZ) {
    const x = v.x ?? '0px';
    const y = v.y ?? '0px';
    const z = v.z ?? '0px';
    parts.push(hasZ ? `translate3d(${x}, ${y}, ${z})` : `translate3d(${x}, ${y}, 0px)`);
  }

  if (v.rotateX !== undefined) parts.push(`rotateX(${v.rotateX})`);
  if (v.rotateY !== undefined) parts.push(`rotateY(${v.rotateY})`);
  if (v.rotateZ !== undefined) parts.push(`rotateZ(${v.rotateZ})`);
  else if (v.rotate !== undefined) parts.push(`rotate(${v.rotate})`);

  if (v.skewX !== undefined) parts.push(`skewX(${v.skewX})`);
  if (v.skewY !== undefined) parts.push(`skewY(${v.skewY})`);

  if (v.scaleX !== undefined || v.scaleY !== undefined) {
    const sx = v.scaleX ?? v.scale ?? '1';
    const sy = v.scaleY ?? v.scale ?? '1';
    parts.push(`scale(${sx}, ${sy})`);
  } else if (v.scale !== undefined) {
    parts.push(`scale(${v.scale})`);
  }

  el.style.transform = parts.length > 0 ? parts.join(' ') : 'none';
}

export function camelToKebab(prop: string): string {
  if (prop.startsWith('--')) return prop;
  return prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

export function readCssProperty(el: HTMLElement | SVGElement, prop: string): string {
  const cssProp = camelToKebab(prop);
  const inline = el.style.getPropertyValue(cssProp);
  if (inline) return inline.trim();
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const computed = window.getComputedStyle(el).getPropertyValue(cssProp);
    if (computed) return computed.trim();
  }
  if (prop === 'opacity') return '1';
  return '0';
}

export function writeCssProperty(el: HTMLElement | SVGElement, prop: string, value: string): void {
  const cssProp = camelToKebab(prop);
  if (cssProp.startsWith('--')) {
    el.style.setProperty(cssProp, value);
  } else {
    el.style.setProperty(cssProp, value);
  }
}

/**
 * Measure target 'auto' dimension for height/width animations without visual flicker.
 */
export function measureAutoDimension(el: HTMLElement, prop: 'height' | 'width'): number {
  const prevValue = el.style[prop];
  const prevOverflow = el.style.overflow;
  el.style[prop] = 'auto';
  const measured = prop === 'height' ? el.scrollHeight || el.getBoundingClientRect().height : el.scrollWidth || el.getBoundingClientRect().width;
  el.style[prop] = prevValue;
  el.style.overflow = prevOverflow;
  return measured;
}

export function applyRawProperty(el: HTMLElement | SVGElement, prop: string, value: ScalarValue): void {
  if (isTransformKey(prop)) {
    const parsed = parseUnitValue(value, getDefaultUnit(prop));
    if (parsed) {
      setTransformValue(el, prop, parsed.value, parsed.unit);
    }
    return;
  }
  if (typeof value === 'number') {
    const unit = getDefaultUnit(prop);
    writeCssProperty(el, prop, `${value}${unit}`);
  } else {
    writeCssProperty(el, prop, value);
  }
}
