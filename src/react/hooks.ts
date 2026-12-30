import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, animateValue } from '../core/animate';
import type {
  AnimateOptions,
  AnimationControls,
  KeyframeProps,
  SpringConfig,
  SpringPreset,
} from '../core/types';
import { captureLayout, playFlip, type FlipOptions, type FlipSnapshot } from '../layout/flip';
import { inView, scrollProgress, type InViewOptions } from '../scroll/index';

/**
 * Imperatively run Kine animations against a scoped React ref with automatic cleanup.
 */
export function useAnimate<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const activeRef = useRef<AnimationControls | null>(null);

  const run = useCallback((props: KeyframeProps, options?: AnimateOptions): AnimationControls | null => {
    if (!ref.current) return null;
    const ctrl = animate(ref.current, props, options);
    activeRef.current = ctrl;
    return ctrl;
  }, []);

  useEffect(() => {
    return () => {
      activeRef.current?.cancel();
    };
  }, []);

  return [ref, run, activeRef] as const;
}

/**
 * Animate a reactive numeric state value with Kine spring physics.
 */
export function useSpring(
  target: number,
  spring: SpringPreset | SpringConfig = 'default'
): number {
  const [value, setValue] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const ctrl = animateValue(currentRef.current, target, {
      spring,
      onUpdate: (v) => {
        currentRef.current = v;
        setValue(v);
      },
    });
    return () => ctrl.cancel();
  }, [target, spring]);

  return value;
}

/**
 * Track whether an element has entered the viewport using Kine's `inView`.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(
  options: Omit<InViewOptions, 'onLeave'> = {}
) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return inView(
      el,
      () => setVisible(true),
      {
        ...options,
        onLeave: options.once === false ? () => setVisible(false) : undefined,
      }
    );
  }, [options.once, options.threshold, options.rootMargin]);

  return [ref, visible] as const;
}

/**
 * Subscribe to window or target element scroll progress [0..1].
 */
export function useScrollProgress<T extends HTMLElement = HTMLDivElement>(trackElement = false) {
  const ref = useRef<T | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    return scrollProgress(
      (p) => setProgress(p),
      trackElement ? { target: ref.current } : undefined
    );
  }, [trackElement]);

  return [ref, progress] as const;
}

/**
 * Automatically FLIP-animate direct children of a container ref whenever `deps` change.
 */
export function useFlip<T extends HTMLElement = HTMLDivElement>(
  deps: ReadonlyArray<unknown>,
  options?: FlipOptions
) {
  const containerRef = useRef<T | null>(null);
  const snapshotRef = useRef<FlipSnapshot | null>(null);

  const capture = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    snapshotRef.current = captureLayout(Array.from(el.children));
  }, []);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (snapshotRef.current) {
      playFlip(snapshotRef.current, Array.from(el.children), options);
    }
    snapshotRef.current = captureLayout(Array.from(el.children));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return [containerRef, capture] as const;
}
