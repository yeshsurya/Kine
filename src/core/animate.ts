import type {
  AnimatableValue,
  AnimateOptions,
  AnimationControls,
  AnimationState,
  DynamicValue,
  KeyframeProps,
  ScalarValue,
  TargetInput,
  ValueAnimateOptions,
} from './types';
import { getConfig, shouldReduceMotion } from './config';
import { resolveEasing } from './easing';
import { createSpringSolver, type SpringSolver } from './spring';
import {
  clamp,
  createStringInterpolator,
  getDefaultUnit,
  lerp,
  parseUnitValue,
} from './units';
import {
  applyRawProperty,
  getVelocity,
  isTransformKey,
  measureAutoDimension,
  readCssProperty,
  readCurrentTransform,
  setTransformValue,
  setVelocity,
  writeCssProperty,
} from './transforms';

// ---------------------------------------------------------------------------
// Global RAF Ticker
// ---------------------------------------------------------------------------

type TickCallback = (now: number) => void;

const activeTickers = new Set<TickCallback>();
let rafId: number | null = null;
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function scheduleNextFrame(): void {
  if (activeTickers.size === 0) return;
  if (typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(tickLoop);
  } else {
    fallbackTimer = setTimeout(() => tickLoop(nowMs()), 16);
  }
}

function tickLoop(timestamp: number): void {
  rafId = null;
  fallbackTimer = null;
  const callbacks = Array.from(activeTickers);
  for (const cb of callbacks) {
    if (activeTickers.has(cb)) {
      cb(timestamp);
    }
  }
  if (activeTickers.size > 0) {
    scheduleNextFrame();
  }
}

export function subscribeTick(cb: TickCallback): () => void {
  activeTickers.add(cb);
  if (rafId === null && fallbackTimer === null) {
    scheduleNextFrame();
  }
  return () => {
    activeTickers.delete(cb);
    if (activeTickers.size === 0) {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    }
  };
}

// ---------------------------------------------------------------------------
// Target resolution & interruption registry
// ---------------------------------------------------------------------------

export function resolveTargets(target: TargetInput): HTMLElement[] {
  if (!target) return [];
  if (typeof target === 'string') {
    if (typeof document === 'undefined') return [];
    return Array.from(document.querySelectorAll(target)).filter(
      (el): el is HTMLElement => el instanceof HTMLElement || el instanceof SVGElement
    );
  }
  if (typeof Element !== 'undefined' && target instanceof Element) {
    return [target as HTMLElement];
  }
  return Array.from(target as ArrayLike<Element>).filter(
    (el): el is HTMLElement => el instanceof HTMLElement || el instanceof SVGElement
  );
}

interface PropertyRunner {
  el: HTMLElement;
  prop: string;
  cancelProp: () => void;
}

const activeElementProps = new WeakMap<Element, Map<string, PropertyRunner>>();

function registerElementProp(el: HTMLElement, prop: string, runner: PropertyRunner): void {
  let map = activeElementProps.get(el);
  if (!map) {
    map = new Map();
    activeElementProps.set(el, map);
  }
  const prev = map.get(prop);
  if (prev && prev !== runner) {
    prev.cancelProp();
  }
  map.set(prop, runner);
}

function unregisterElementProp(el: HTMLElement, prop: string, runner: PropertyRunner): void {
  const map = activeElementProps.get(el);
  if (map?.get(prop) === runner) {
    map.delete(prop);
  }
}

/**
 * Stop all active Kine animations on the given target(s).
 */
export function stop(target: TargetInput): void {
  const elements = resolveTargets(target);
  for (const el of elements) {
    const map = activeElementProps.get(el);
    if (!map) continue;
    for (const runner of Array.from(map.values())) {
      runner.cancelProp();
    }
    map.clear();
  }
}

/**
 * Synchronously apply transform and CSS properties through Kine's transform state.
 */
export function set(target: TargetInput, props: KeyframeProps): void {
  const elements = resolveTargets(target);
  for (const el of elements) {
    for (const [prop, raw] of Object.entries(props)) {
      if (raw === undefined) continue;
      const val = Array.isArray(raw) ? raw[raw.length - 1] : raw;
      applyRawProperty(el, prop, val);
    }
  }
}

// ---------------------------------------------------------------------------
// Property track compiler
// ---------------------------------------------------------------------------

interface CompiledTrack {
  el: HTMLElement;
  prop: string;
  durationMs: number;
  delayMs: number;
  isSpring: boolean;
  isAutoEnd?: 'height' | 'width';
  cancelled: boolean;
  applyAt(elapsedMs: number, easedProgress: number, directionSign: 1 | -1): void;
  applyFinal(): void;
}

function resolveDynamic<T>(val: DynamicValue<T> | undefined, fallback: T, index: number, total: number, el: HTMLElement): T {
  if (val === undefined) return fallback;
  return typeof val === 'function' ? (val as (i: number, t: number, e: HTMLElement) => T)(index, total, el) : val;
}

function readStartValue(el: HTMLElement, prop: string, targetSample: ScalarValue): ScalarValue {
  if (isTransformKey(prop)) {
    const current = readCurrentTransform(el, prop);
    const parsedTarget = parseUnitValue(targetSample, current.unit);
    return `${current.value}${parsedTarget?.unit ?? current.unit}`;
  }
  if ((prop === 'height' || prop === 'width') && el.style[prop] === '') {
    const rect = el.getBoundingClientRect();
    const dim = prop === 'height' ? rect.height : rect.width;
    return `${dim}px`;
  }
  return readCssProperty(el, prop);
}

function compileTrack(
  el: HTMLElement,
  prop: string,
  rawValue: AnimatableValue,
  index: number,
  total: number,
  options: AnimateOptions
): CompiledTrack {
  const config = getConfig();
  const delayMs = Math.max(0, resolveDynamic(options.delay, 0, index, total, el));
  const requestedDuration = Math.max(0, resolveDynamic(options.duration, config.defaultDuration, index, total, el));

  let keyframes: ScalarValue[];
  if (Array.isArray(rawValue)) {
    keyframes = rawValue.length === 1 ? [readStartValue(el, prop, rawValue[0]), rawValue[0]] : [...rawValue];
  } else {
    keyframes = [readStartValue(el, prop, rawValue), rawValue];
  }

  let isAutoEnd: 'height' | 'width' | undefined;
  if ((prop === 'height' || prop === 'width') && keyframes[keyframes.length - 1] === 'auto') {
    isAutoEnd = prop;
    const measured = measureAutoDimension(el, prop);
    keyframes[keyframes.length - 1] = `${measured}px`;
  }
  if ((prop === 'height' || prop === 'width') && keyframes[0] === 'auto') {
    const measured = measureAutoDimension(el, prop);
    keyframes[0] = `${measured}px`;
  }

  const defaultUnit = getDefaultUnit(prop);
  const parsedFrames = keyframes.map((kf) => parseUnitValue(kf, defaultUnit));
  const allNumeric = parsedFrames.every((p): p is NonNullable<typeof p> => p !== null);

  // Spring mode (only applies to 2-keyframe numeric tracks)
  if (options.spring && allNumeric && parsedFrames.length === 2) {
    const fromVal = parsedFrames[0].value;
    const toVal = parsedFrames[1].value;
    const unit = parsedFrames[1].unit || parsedFrames[0].unit || defaultUnit;
    const initialVelocity = getVelocity(el, prop);
    const solver: SpringSolver = createSpringSolver(fromVal, toVal, options.spring, initialVelocity);

    const write = (val: number, vel: number) => {
      setVelocity(el, prop, vel);
      if (isTransformKey(prop)) {
        setTransformValue(el, prop, val, unit);
      } else {
        writeCssProperty(el, prop, `${Number(val.toFixed(4))}${unit}`);
      }
    };

    return {
      el,
      prop,
      durationMs: solver.estimatedDurationMs,
      delayMs,
      isSpring: true,
      isAutoEnd,
      cancelled: false,
      applyAt(elapsedMs: number) {
        const sample = solver.evaluate(Math.max(0, elapsedMs) / 1000);
        write(sample.value, sample.velocity);
      },
      applyFinal() {
        write(toVal, 0);
        if (isAutoEnd) {
          el.style[isAutoEnd] = 'auto';
        }
      },
    };
  }

  // Numeric multi-keyframe tween
  if (allNumeric) {
    const values = parsedFrames.map((p) => p.value);
    const unit = parsedFrames[parsedFrames.length - 1].unit || parsedFrames[0].unit || defaultUnit;
    const segments = values.length - 1;
    let lastVal = values[0];
    let lastTime = 0;

    const write = (val: number, elapsedMs: number) => {
      const dt = (elapsedMs - lastTime) / 1000;
      if (dt > 0.001) {
        setVelocity(el, prop, (val - lastVal) / dt);
      }
      lastVal = val;
      lastTime = elapsedMs;
      if (isTransformKey(prop)) {
        setTransformValue(el, prop, val, unit);
      } else {
        writeCssProperty(el, prop, `${Number(val.toFixed(4))}${unit}`);
      }
    };

    return {
      el,
      prop,
      durationMs: requestedDuration,
      delayMs,
      isSpring: false,
      isAutoEnd,
      cancelled: false,
      applyAt(elapsedMs: number, easedProgress: number) {
        const scaled = clamp(easedProgress, -2, 3) * segments;
        const segIndex = Math.max(0, Math.min(segments - 1, Math.floor(Math.max(0, Math.min(segments, scaled)))));
        const localT = scaled - segIndex;
        const val = lerp(values[segIndex], values[segIndex + 1], localT);
        write(val, elapsedMs);
      },
      applyFinal() {
        write(values[values.length - 1], requestedDuration);
        setVelocity(el, prop, 0);
        if (isAutoEnd) {
          el.style[isAutoEnd] = 'auto';
        }
      },
    };
  }

  // Color or structured CSS string interpolation
  const strFrames = keyframes.map((k) => String(k));
  const segmentInterps: Array<(t: number) => string> = [];
  for (let i = 0; i < strFrames.length - 1; i++) {
    const interp = createStringInterpolator(strFrames[i], strFrames[i + 1]);
    segmentInterps.push(interp ?? ((t) => (t < 0.5 ? strFrames[i] : strFrames[i + 1])));
  }

  return {
    el,
    prop,
    durationMs: requestedDuration,
    delayMs,
    isSpring: false,
    isAutoEnd,
    cancelled: false,
    applyAt(_elapsedMs: number, easedProgress: number) {
      const segments = segmentInterps.length;
      const clamped = clamp(easedProgress, 0, 1);
      const scaled = clamped * segments;
      const segIndex = Math.min(segments - 1, Math.floor(scaled));
      const localT = scaled - segIndex;
      writeCssProperty(el, prop, segmentInterps[segIndex](localT));
    },
    applyFinal() {
      writeCssProperty(el, prop, strFrames[strFrames.length - 1]);
      if (isAutoEnd) {
        el.style[isAutoEnd] = 'auto';
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Core Control Factory
// ---------------------------------------------------------------------------

function createNoopControls(): AnimationControls {
  const finished = Promise.resolve();
  return {
    play() {},
    pause() {},
    reverse() {},
    cancel() {},
    finish() {},
    seek() {},
    state: 'finished',
    duration: 0,
    currentTime: 0,
    progress: 1,
    finished,
    then: finished.then.bind(finished),
  };
}

/**
 * Animate one or more DOM elements using easing curves or spring physics.
 */
export function animate(
  target: TargetInput,
  props: KeyframeProps,
  options: AnimateOptions = {}
): AnimationControls {
  const elements = resolveTargets(target);
  if (elements.length === 0) {
    return createNoopControls();
  }

  const config = getConfig();
  const easeFn = resolveEasing(options.easing ?? config.defaultEasing);
  const repeat = options.repeat ?? 0;
  const direction = options.direction ?? 'normal';
  const autoplay = options.autoplay ?? true;
  const reduced = shouldReduceMotion(options.reducedMotion);

  const tracks: CompiledTrack[] = [];
  const runners: PropertyRunner[] = [];

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    for (const [prop, raw] of Object.entries(props)) {
      if (raw === undefined) continue;
      const track = compileTrack(el, prop, raw, i, elements.length, options);
      const runner: PropertyRunner = {
        el,
        prop,
        cancelProp: () => {
          track.cancelled = true;
        },
      };
      registerElementProp(el, prop, runner);
      tracks.push(track);
      runners.push(runner);
    }
  }

  if (tracks.length === 0) {
    return createNoopControls();
  }

  // Instant resolution when reduced motion is active
  if (reduced) {
    options.onStart?.();
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].applyFinal();
      unregisterElementProp(tracks[i].el, tracks[i].prop, runners[i]);
    }
    options.onUpdate?.(1);
    options.onComplete?.();
    return createNoopControls();
  }

  const singleIterDuration = Math.max(
    1,
    ...tracks.map((t) => t.delayMs + t.durationMs)
  );
  const totalIterations = repeat === Infinity ? Infinity : Math.max(1, repeat + 1);
  const totalDuration = totalIterations === Infinity ? Infinity : singleIterDuration * totalIterations;

  let state: AnimationState = 'idle';
  let currentTime = 0;
  let lastTick = 0;
  let playbackRate = 1;
  let started = false;
  let unsubscribe: (() => void) | null = null;

  let resolveFinished!: () => void;
  const finished = new Promise<void>((res) => {
    resolveFinished = res;
  });

  const cleanupRunners = () => {
    for (let i = 0; i < tracks.length; i++) {
      unregisterElementProp(tracks[i].el, tracks[i].prop, runners[i]);
    }
  };

  const renderAtTime = (timeMs: number) => {
    const safeTime = Math.max(0, timeMs);
    const iterIndex = Math.floor(safeTime / singleIterDuration);
    const cappedIter = totalIterations === Infinity ? iterIndex : Math.min(totalIterations - 1, iterIndex);
    let localTime = safeTime - cappedIter * singleIterDuration;
    if (totalIterations !== Infinity && safeTime >= totalDuration) {
      localTime = singleIterDuration;
    }

    const isReverseIter =
      direction === 'reverse' ||
      (direction === 'alternate' && cappedIter % 2 === 1) ||
      (direction === 'alternate-reverse' && cappedIter % 2 === 0);

    const effectiveTime = isReverseIter ? singleIterDuration - localTime : localTime;
    const overallProgress = clamp(effectiveTime / singleIterDuration, 0, 1);

    let allCancelled = true;
    for (const track of tracks) {
      if (track.cancelled) continue;
      allCancelled = false;
      const trackElapsed = effectiveTime - track.delayMs;
      if (trackElapsed < 0) continue;

      if (track.isSpring) {
        track.applyAt(trackElapsed, clamp(trackElapsed / Math.max(1, track.durationMs), 0, 1), isReverseIter ? -1 : 1);
      } else {
        const rawP = track.durationMs <= 0 ? 1 : clamp(trackElapsed / track.durationMs, 0, 1);
        track.applyAt(trackElapsed, easeFn(rawP), isReverseIter ? -1 : 1);
      }
    }

    options.onUpdate?.(overallProgress);
    return allCancelled;
  };

  const onTick = (now: number) => {
    if (state !== 'running') return;
    const dt = Math.min(100, Math.max(0, now - lastTick)) * getConfig().timeScale;
    lastTick = now;
    currentTime += dt * playbackRate;

    if (!started) {
      started = true;
      options.onStart?.();
    }

    const allCancelled = renderAtTime(currentTime);
    if (allCancelled) {
      stopTicker();
      state = 'cancelled';
      cleanupRunners();
      options.onCancel?.();
      resolveFinished();
      return;
    }

    const reachedEnd =
      (playbackRate > 0 && totalDuration !== Infinity && currentTime >= totalDuration) ||
      (playbackRate < 0 && currentTime <= 0);

    if (reachedEnd) {
      stopTicker();
      currentTime = playbackRate > 0 ? totalDuration : 0;
      if (playbackRate > 0) {
        for (const track of tracks) {
          if (!track.cancelled) track.applyFinal();
        }
      } else {
        renderAtTime(0);
      }
      state = 'finished';
      cleanupRunners();
      options.onComplete?.();
      resolveFinished();
    }
  };

  const stopTicker = () => {
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  const startTicker = () => {
    if (state === 'running') return;
    if (state === 'finished' && playbackRate > 0 && totalDuration !== Infinity && currentTime >= totalDuration) {
      currentTime = 0;
    }
    state = 'running';
    lastTick = nowMs();
    unsubscribe = subscribeTick(onTick);
  };

  const controls: AnimationControls = {
    play() {
      if (state === 'cancelled') return;
      startTicker();
    },
    pause() {
      if (state !== 'running') return;
      stopTicker();
      state = 'paused';
    },
    reverse() {
      playbackRate = -playbackRate;
      if (state === 'finished') {
        if (playbackRate < 0 && totalDuration !== Infinity) {
          currentTime = totalDuration;
        }
      }
      if (state !== 'running') {
        startTicker();
      }
    },
    cancel() {
      if (state === 'cancelled' || state === 'finished') return;
      stopTicker();
      for (const t of tracks) t.cancelled = true;
      state = 'cancelled';
      cleanupRunners();
      options.onCancel?.();
      resolveFinished();
    },
    finish() {
      if (state === 'finished' || state === 'cancelled') return;
      stopTicker();
      currentTime = totalDuration === Infinity ? singleIterDuration : totalDuration;
      for (const t of tracks) {
        if (!t.cancelled) t.applyFinal();
      }
      state = 'finished';
      cleanupRunners();
      options.onUpdate?.(1);
      options.onComplete?.();
      resolveFinished();
    },
    seek(value: number, asProgress = false) {
      const targetMs = asProgress
        ? clamp(value, 0, 1) * singleIterDuration
        : Math.max(0, value);
      currentTime = targetMs;
      renderAtTime(currentTime);
    },
    get state() {
      return state;
    },
    get duration() {
      return singleIterDuration;
    },
    get currentTime() {
      return currentTime;
    },
    get progress() {
      return singleIterDuration > 0 ? clamp((currentTime % singleIterDuration) / singleIterDuration, 0, 1) : 1;
    },
    finished,
    then: finished.then.bind(finished),
  };

  if (autoplay) {
    startTicker();
  }

  return controls;
}

/**
 * Animate a standalone numeric value (useful for counters, scroll positions, canvas, WebGL, or reactive state).
 */
export function animateValue(
  from: number,
  to: number,
  options: ValueAnimateOptions
): AnimationControls {
  const config = getConfig();
  const delayMs = Math.max(0, options.delay ?? 0);
  const repeat = options.repeat ?? 0;
  const direction = options.direction ?? 'normal';
  const autoplay = options.autoplay ?? true;
  const reduced = shouldReduceMotion(options.reducedMotion);

  if (reduced) {
    options.onStart?.();
    options.onUpdate(to, 1);
    options.onComplete?.();
    return createNoopControls();
  }

  const springSolver = options.spring ? createSpringSolver(from, to, options.spring) : null;
  const easeFn = resolveEasing(options.easing ?? config.defaultEasing);
  const activeDuration = springSolver ? springSolver.estimatedDurationMs : Math.max(0, options.duration ?? config.defaultDuration);
  const singleIterDuration = Math.max(1, delayMs + activeDuration);
  const totalIterations = repeat === Infinity ? Infinity : Math.max(1, repeat + 1);
  const totalDuration = totalIterations === Infinity ? Infinity : singleIterDuration * totalIterations;

  let state: AnimationState = 'idle';
  let currentTime = 0;
  let lastTick = 0;
  let playbackRate = 1;
  let started = false;
  let unsubscribe: (() => void) | null = null;

  let resolveFinished!: () => void;
  const finished = new Promise<void>((res) => {
    resolveFinished = res;
  });

  const renderAt = (timeMs: number) => {
    const safeTime = Math.max(0, timeMs);
    const iter = Math.floor(safeTime / singleIterDuration);
    const cappedIter = totalIterations === Infinity ? iter : Math.min(totalIterations - 1, iter);
    let localTime = safeTime - cappedIter * singleIterDuration;
    if (totalIterations !== Infinity && safeTime >= totalDuration) {
      localTime = singleIterDuration;
    }

    const isReverse =
      direction === 'reverse' ||
      (direction === 'alternate' && cappedIter % 2 === 1) ||
      (direction === 'alternate-reverse' && cappedIter % 2 === 0);

    const effective = isReverse ? singleIterDuration - localTime : localTime;
    const elapsed = effective - delayMs;
    if (elapsed < 0) return;

    const rawP = activeDuration <= 0 ? 1 : clamp(elapsed / activeDuration, 0, 1);
    if (springSolver) {
      const sample = springSolver.evaluate(elapsed / 1000);
      options.onUpdate(sample.value, rawP);
    } else {
      const val = lerp(from, to, easeFn(rawP));
      options.onUpdate(val, rawP);
    }
  };

  const stopTicker = () => {
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  const onTick = (now: number) => {
    if (state !== 'running') return;
    const dt = Math.min(100, Math.max(0, now - lastTick)) * getConfig().timeScale;
    lastTick = now;
    currentTime += dt * playbackRate;

    if (!started) {
      started = true;
      options.onStart?.();
    }

    renderAt(currentTime);

    const done =
      (playbackRate > 0 && totalDuration !== Infinity && currentTime >= totalDuration) ||
      (playbackRate < 0 && currentTime <= 0);

    if (done) {
      stopTicker();
      currentTime = playbackRate > 0 ? totalDuration : 0;
      options.onUpdate(playbackRate > 0 ? to : from, playbackRate > 0 ? 1 : 0);
      state = 'finished';
      options.onComplete?.();
      resolveFinished();
    }
  };

  const startTicker = () => {
    if (state === 'running') return;
    state = 'running';
    lastTick = nowMs();
    unsubscribe = subscribeTick(onTick);
  };

  const controls: AnimationControls = {
    play() {
      if (state === 'cancelled') return;
      startTicker();
    },
    pause() {
      if (state !== 'running') return;
      stopTicker();
      state = 'paused';
    },
    reverse() {
      playbackRate = -playbackRate;
      if (state !== 'running') startTicker();
    },
    cancel() {
      if (state === 'cancelled' || state === 'finished') return;
      stopTicker();
      state = 'cancelled';
      options.onCancel?.();
      resolveFinished();
    },
    finish() {
      if (state === 'finished' || state === 'cancelled') return;
      stopTicker();
      currentTime = totalDuration === Infinity ? singleIterDuration : totalDuration;
      options.onUpdate(to, 1);
      state = 'finished';
      options.onComplete?.();
      resolveFinished();
    },
    seek(value: number, asProgress = false) {
      currentTime = asProgress ? clamp(value, 0, 1) * singleIterDuration : Math.max(0, value);
      renderAt(currentTime);
    },
    get state() {
      return state;
    },
    get duration() {
      return singleIterDuration;
    },
    get currentTime() {
      return currentTime;
    },
    get progress() {
      return singleIterDuration > 0 ? clamp(currentTime / singleIterDuration, 0, 1) : 1;
    },
    finished,
    then: finished.then.bind(finished),
  };

  if (autoplay) {
    startTicker();
  }

  return controls;
}
