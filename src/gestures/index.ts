import type { SpringConfig, SpringPreset } from '../core/types';
import { animate, set } from '../core/animate';
import { shouldReduceMotion } from '../core/config';
import { clamp } from '../core/units';

export interface MagneticOptions {
  /** Pull factor relative to cursor offset from element center (0..1). Default: 0.35 */
  strength?: number;
  /** Max pixel offset from origin. Default: 24 */
  maxOffset?: number;
  /** Spring preset/config for snap-back. Default: 'bouncy' */
  spring?: SpringPreset | SpringConfig;
}

/**
 * Make a button or interactive element magnetically attract toward the pointer and spring back on leave.
 */
export function magnetic(el: HTMLElement, options: MagneticOptions = {}): () => void {
  const { strength = 0.35, maxOffset = 24, spring = 'bouncy' } = options;

  const onMove = (e: PointerEvent) => {
    if (shouldReduceMotion()) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clamp((e.clientX - cx) * strength, -maxOffset, maxOffset);
    const dy = clamp((e.clientY - cy) * strength, -maxOffset, maxOffset);
    animate(el, { x: dx, y: dy }, { duration: 160, easing: 'easeOutQuad' });
  };

  const onLeave = () => {
    animate(el, { x: 0, y: 0 }, { spring });
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);

  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
  };
}

export interface TiltOptions {
  /** Maximum tilt angle in degrees. Default: 12 */
  maxTilt?: number;
  /** CSS perspective in px. Default: 900 */
  perspective?: number;
  /** Hover scale multiplier. Default: 1.02 */
  scale?: number;
  /** Spring preset for reset. Default: 'snappy' */
  spring?: SpringPreset | SpringConfig;
}

/**
 * Interactive 3D perspective tilt on pointer hover. Sets `--kine-glare-x` and `--kine-glare-y`
 * percentage CSS custom properties for optional specular highlights.
 */
export function tilt(el: HTMLElement, options: TiltOptions = {}): () => void {
  const { maxTilt = 12, perspective = 900, scale = 1.02, spring = 'snappy' } = options;

  const onMove = (e: PointerEvent) => {
    if (shouldReduceMotion()) return;
    const rect = el.getBoundingClientRect();
    const px = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const py = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);

    const rotateY = (px - 0.5) * 2 * maxTilt;
    const rotateX = (0.5 - py) * 2 * maxTilt;

    el.style.setProperty('--kine-glare-x', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--kine-glare-y', `${(py * 100).toFixed(1)}%`);

    animate(
      el,
      { perspective, rotateX, rotateY, scale },
      { duration: 140, easing: 'easeOutQuad' }
    );
  };

  const onLeave = () => {
    animate(
      el,
      { perspective, rotateX: 0, rotateY: 0, scale: 1 },
      { spring }
    );
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);

  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
  };
}

export interface DragBounds {
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
}

export interface DraggableOptions {
  /** Restrict movement axis. Default: 'both' */
  axis?: 'x' | 'y' | 'both';
  /** Optional drag bounds in px relative to origin */
  bounds?: DragBounds;
  /** Spring back to origin (0, 0) on release. Default: false */
  snapBack?: boolean;
  /** Spring preset for snapBack. Default: 'bouncy' */
  spring?: SpringPreset | SpringConfig;
  onDragStart?: (pos: { x: number; y: number }) => void;
  onDrag?: (pos: { x: number; y: number; vx: number; vy: number }) => void;
  onDragEnd?: (pos: { x: number; y: number; vx: number; vy: number }) => void;
}

/**
 * Physics-friendly pointer dragging with axis locking, bounds, velocity tracking, and spring snap-back.
 */
export function draggable(el: HTMLElement, options: DraggableOptions = {}): () => void {
  const { axis = 'both', bounds, snapBack = false, spring = 'bouncy', onDragStart, onDrag, onDragEnd } = options;

  let dragging = false;
  let pointerId: number | null = null;
  let startClientX = 0;
  let startClientY = 0;
  let originX = 0;
  let originY = 0;
  let currentX = 0;
  let currentY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastTime = 0;
  let vx = 0;
  let vy = 0;

  const prevTouchAction = el.style.touchAction;
  el.style.touchAction = 'none';
  el.style.cursor = 'grab';

  const applyBounds = (x: number, y: number): [number, number] => {
    let bx = axis === 'y' ? 0 : x;
    let by = axis === 'x' ? 0 : y;
    if (bounds) {
      if (bounds.minX !== undefined) bx = Math.max(bounds.minX, bx);
      if (bounds.maxX !== undefined) bx = Math.min(bounds.maxX, bx);
      if (bounds.minY !== undefined) by = Math.max(bounds.minY, by);
      if (bounds.maxY !== undefined) by = Math.min(bounds.maxY, by);
    }
    return [bx, by];
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    dragging = true;
    pointerId = e.pointerId;
    startClientX = e.clientX;
    startClientY = e.clientY;
    originX = currentX;
    originY = currentY;
    lastX = currentX;
    lastY = currentY;
    lastTime = performance.now();
    vx = 0;
    vy = 0;
    el.style.cursor = 'grabbing';
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture not supported
    }
    onDragStart?.({ x: currentX, y: currentY });
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const [nx, ny] = applyBounds(
      originX + (e.clientX - startClientX),
      originY + (e.clientY - startClientY)
    );
    const now = performance.now();
    const dt = Math.max(1, now - lastTime) / 1000;
    vx = (nx - lastX) / dt;
    vy = (ny - lastY) / dt;
    lastX = nx;
    lastY = ny;
    lastTime = now;
    currentX = nx;
    currentY = ny;

    set(el, { x: currentX, y: currentY });
    onDrag?.({ x: currentX, y: currentY, vx, vy });
  };

  const finishDrag = (e: PointerEvent) => {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    el.style.cursor = 'grab';
    try {
      el.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    onDragEnd?.({ x: currentX, y: currentY, vx, vy });

    if (snapBack) {
      currentX = 0;
      currentY = 0;
      animate(el, { x: 0, y: 0 }, { spring });
    }
  };

  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', finishDrag);
  el.addEventListener('pointercancel', finishDrag);

  return () => {
    el.style.touchAction = prevTouchAction;
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointermove', onPointerMove);
    el.removeEventListener('pointerup', finishDrag);
    el.removeEventListener('pointercancel', finishDrag);
  };
}

export interface RippleOptions {
  /** Ripple fill color. Default: 'currentColor' */
  color?: string;
  /** Initial opacity. Default: 0.22 */
  opacity?: number;
  /** Expansion duration in ms. Default: 480 */
  duration?: number;
}

/**
 * Attach a tactile pointer ripple effect to any button or clickable surface.
 */
export function ripple(el: HTMLElement, options: RippleOptions = {}): () => void {
  const { color = 'currentColor', opacity = 0.22, duration = 480 } = options;

  const ensureRelative = () => {
    const pos = typeof window !== 'undefined' ? window.getComputedStyle(el).position : '';
    if (!pos || pos === 'static') {
      el.style.position = 'relative';
    }
    el.style.overflow = 'hidden';
  };

  const onDown = (e: PointerEvent) => {
    if (shouldReduceMotion()) return;
    ensureRelative();

    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;

    const dot = document.createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    Object.assign(dot.style, {
      position: 'absolute',
      left: `${x}px`,
      top: `${y}px`,
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: '9999px',
      backgroundColor: color,
      pointerEvents: 'none',
      opacity: String(opacity),
    });

    el.appendChild(dot);

    animate(
      dot,
      { scale: [0, 1], opacity: [opacity, 0] },
      {
        duration,
        easing: 'easeOutQuart',
        onComplete: () => dot.remove(),
      }
    );
  };

  el.addEventListener('pointerdown', onDown);
  return () => el.removeEventListener('pointerdown', onDown);
}
