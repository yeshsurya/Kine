import type { ScalarValue, TransformKey } from './types';

export interface ParsedUnit {
  value: number;
  unit: string;
}

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

export const TRANSFORM_DEFAULT_UNITS: Record<TransformKey, string> = {
  x: 'px',
  y: 'px',
  z: 'px',
  scale: '',
  scaleX: '',
  scaleY: '',
  rotate: 'deg',
  rotateX: 'deg',
  rotateY: 'deg',
  rotateZ: 'deg',
  skewX: 'deg',
  skewY: 'deg',
  perspective: 'px',
};

const UNITLESS_CSS_PROPS = new Set([
  'opacity',
  'zIndex',
  'z-index',
  'fontWeight',
  'font-weight',
  'lineHeight',
  'line-height',
  'flexGrow',
  'flex-grow',
  'flexShrink',
  'flex-shrink',
  'order',
  'scale',
  'scaleX',
  'scaleY',
  'fillOpacity',
  'strokeOpacity',
]);

const NAMED_COLORS: Record<string, RGBA> = {
  transparent: { r: 0, g: 0, b: 0, a: 0 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  white: { r: 255, g: 255, b: 255, a: 1 },
  red: { r: 255, g: 0, b: 0, a: 1 },
  green: { r: 0, g: 128, b: 0, a: 1 },
  blue: { r: 0, g: 0, b: 255, a: 1 },
  yellow: { r: 255, g: 255, b: 0, a: 1 },
  cyan: { r: 0, g: 255, b: 255, a: 1 },
  magenta: { r: 255, g: 0, b: 255, a: 1 },
  orange: { r: 255, g: 165, b: 0, a: 1 },
  purple: { r: 128, g: 0, b: 128, a: 1 },
  gray: { r: 128, g: 128, b: 128, a: 1 },
  grey: { r: 128, g: 128, b: 128, a: 1 },
};

const NUMBER_UNIT_REGEX = /^(-?\d*\.?\d+(?:e[-+]?\d+)?)([a-z%]*)$/i;

export function getDefaultUnit(prop: string): string {
  if (prop in TRANSFORM_DEFAULT_UNITS) {
    return TRANSFORM_DEFAULT_UNITS[prop as TransformKey];
  }
  if (UNITLESS_CSS_PROPS.has(prop) || prop.startsWith('--')) {
    return '';
  }
  return 'px';
}

export function parseUnitValue(input: ScalarValue, fallbackUnit = ''): ParsedUnit | null {
  if (typeof input === 'number') {
    return Number.isFinite(input) ? { value: input, unit: fallbackUnit } : null;
  }
  const trimmed = input.trim();
  const match = NUMBER_UNIT_REGEX.exec(trimmed);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (!Number.isFinite(value)) return null;
  return { value, unit: match[2] || fallbackUnit };
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = (((h % 360) + 360) % 360) / 360;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));
  if (sat === 0) {
    const v = Math.round(lig * 255);
    return [v, v, v];
  }
  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hue + 1 / 3) * 255),
    Math.round(hue2rgb(hue) * 255),
    Math.round(hue2rgb(hue - 1 / 3) * 255),
  ];
}

export function parseColor(input: string): RGBA | null {
  const str = input.trim().toLowerCase();
  if (str in NAMED_COLORS) {
    return { ...NAMED_COLORS[str] };
  }

  // Hex: #rgb, #rgba, #rrggbb, #rrggbbaa
  if (str.startsWith('#')) {
    const hex = str.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      if ([r, g, b, a].some(Number.isNaN)) return null;
      return { r, g, b, a };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].some(Number.isNaN)) return null;
      return { r, g, b, a };
    }
    return null;
  }

  // rgb() / rgba()
  const rgbMatch = /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
    str
  );
  if (rgbMatch) {
    const parseChannel = (v: string) =>
      v.endsWith('%') ? Math.round((parseFloat(v) / 100) * 255) : parseFloat(v);
    const parseAlpha = (v?: string) => {
      if (!v) return 1;
      return v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v);
    };
    return {
      r: parseChannel(rgbMatch[1]),
      g: parseChannel(rgbMatch[2]),
      b: parseChannel(rgbMatch[3]),
      a: parseAlpha(rgbMatch[4]),
    };
  }

  // hsl() / hsla()
  const hslMatch = /^hsla?\(\s*(-?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
    str
  );
  if (hslMatch) {
    const [r, g, b] = hslToRgb(
      parseFloat(hslMatch[1]),
      parseFloat(hslMatch[2]) / 100,
      parseFloat(hslMatch[3]) / 100
    );
    const aStr = hslMatch[4];
    const a = aStr ? (aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr)) : 1;
    return { r, g, b, a };
  }

  return null;
}

export function formatColor(c: RGBA): string {
  const r = Math.max(0, Math.min(255, Math.round(c.r)));
  const g = Math.max(0, Math.min(255, Math.round(c.g)));
  const b = Math.max(0, Math.min(255, Math.round(c.b)));
  const a = Math.max(0, Math.min(1, Number(c.a.toFixed(4))));
  if (a >= 1) {
    return `rgb(${r}, ${g}, ${b})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function interpolateColor(from: RGBA, to: RGBA, t: number): string {
  return formatColor({
    r: lerp(from.r, to.r, t),
    g: lerp(from.g, to.g, t),
    b: lerp(from.b, to.b, t),
    a: lerp(from.a, to.a, t),
  });
}

const EMBEDDED_NUMBER_REGEX = /-?\d*\.?\d+/g;

/**
 * Interpolate complex CSS strings that share structure (e.g. `blur(0px)` -> `blur(12px)`).
 */
export function createStringInterpolator(from: string, to: string): ((t: number) => string) | null {
  const fromColor = parseColor(from);
  const toColor = parseColor(to);
  if (fromColor && toColor) {
    return (t) => interpolateColor(fromColor, toColor, t);
  }

  const fromNums = from.match(EMBEDDED_NUMBER_REGEX)?.map(Number);
  const toNums = to.match(EMBEDDED_NUMBER_REGEX)?.map(Number);
  const fromTemplate = from.replace(EMBEDDED_NUMBER_REGEX, '__N__');
  const toTemplate = to.replace(EMBEDDED_NUMBER_REGEX, '__N__');

  if (fromNums && toNums && fromNums.length === toNums.length && fromTemplate === toTemplate) {
    const parts = fromTemplate.split('__N__');
    return (t: number) => {
      let out = parts[0];
      for (let i = 0; i < fromNums.length; i++) {
        const val = lerp(fromNums[i], toNums[i], t);
        out += Number(val.toFixed(4)) + parts[i + 1];
      }
      return out;
    };
  }

  return null;
}
