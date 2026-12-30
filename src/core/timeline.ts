import type {
  AnimateOptions,
  AnimationControls,
  AnimationState,
  KeyframeProps,
  TargetInput,
} from './types';
import { animate, subscribeTick } from './animate';
import { getConfig, shouldReduceMotion } from './config';
import { clamp } from './units';

export type TimelinePosition = number | string;

export interface TimelineOptions {
  autoplay?: boolean;
  repeat?: number;
  defaults?: Partial<AnimateOptions>;
  onUpdate?: (progress: number) => void;
  onComplete?: () => void;
}

interface TimelineEntry {
  kind: 'animation' | 'callback';
  startMs: number;
  durationMs: number;
  target?: TargetInput;
  props?: KeyframeProps;
  options?: AnimateOptions;
  controls?: AnimationControls;
  callback?: () => void;
  fired?: boolean;
}

export interface Timeline extends AnimationControls {
  add(
    target: TargetInput,
    props: KeyframeProps,
    options?: AnimateOptions,
    position?: TimelinePosition
  ): Timeline;
  call(fn: () => void, position?: TimelinePosition): Timeline;
  label(name: string, position?: TimelinePosition): Timeline;
  delay(ms: number): Timeline;
}

/**
 * Create a choreographed animation timeline supporting sequencing, overlapping,
 * relative offsets (`"+=100"`, `"-=150"`, `"<"`, `"<+50"`), and named labels.
 */
export function timeline(options: TimelineOptions = {}): Timeline {
  const entries: TimelineEntry[] = [];
  const labels = new Map<string, number>();
  const repeat = options.repeat ?? 0;
  const autoplay = options.autoplay ?? false;

  let cursorMs = 0;
  let lastStartMs = 0;
  let state: AnimationState = 'idle';
  let currentTime = 0;
  let lastTick = 0;
  let playbackRate = 1;
  let completedIters = 0;
  let unsubscribe: (() => void) | null = null;
  let compiled = false;

  let resolveFinished!: () => void;
  const finished = new Promise<void>((res) => {
    resolveFinished = res;
  });

  const resolvePosition = (pos?: TimelinePosition): number => {
    if (pos === undefined) return cursorMs;
    if (typeof pos === 'number') return Math.max(0, pos);

    const trimmed = pos.trim();
    if (trimmed.startsWith('+=')) {
      return Math.max(0, cursorMs + parseFloat(trimmed.slice(2)));
    }
    if (trimmed.startsWith('-=')) {
      return Math.max(0, cursorMs - parseFloat(trimmed.slice(2)));
    }
    if (trimmed === '<') {
      return lastStartMs;
    }
    if (trimmed.startsWith('<')) {
      const offset = parseFloat(trimmed.slice(1));
      return Math.max(0, lastStartMs + (Number.isFinite(offset) ? offset : 0));
    }

    // Check label or label+=offset / label-=offset
    const labelMatch = /^([a-zA-Z0-9_-]+)(?:([+-]=?)([\d.]+))?$/.exec(trimmed);
    if (labelMatch && labels.has(labelMatch[1])) {
      const base = labels.get(labelMatch[1])!;
      if (!labelMatch[2]) return base;
      const delta = parseFloat(labelMatch[3]);
      return Math.max(0, labelMatch[2].startsWith('-') ? base - delta : base + delta);
    }

    const numeric = parseFloat(trimmed);
    return Number.isFinite(numeric) ? Math.max(0, numeric) : cursorMs;
  };

  const getTotalDuration = (): number => {
    if (entries.length === 0) return 0;
    return Math.max(cursorMs, ...entries.map((e) => e.startMs + e.durationMs));
  };

  const ensureCompiled = () => {
    if (compiled) return;
    compiled = true;
    for (const entry of entries) {
      if (entry.kind === 'animation' && !entry.controls) {
        const merged: AnimateOptions = {
          ...options.defaults,
          ...entry.options,
          autoplay: false,
          reducedMotion: 'never', // timeline handles reducedMotion globally
        };
        entry.controls = animate(entry.target, entry.props!, merged);
        entry.durationMs = entry.controls.duration;
      }
    }
  };

  const renderAt = (timeMs: number) => {
    ensureCompiled();
    for (const entry of entries) {
      if (entry.kind === 'callback' && entry.callback) {
        if (timeMs >= entry.startMs && !entry.fired) {
          entry.fired = true;
          entry.callback();
        }
        continue;
      }
      if (!entry.controls) continue;
      if (timeMs >= entry.startMs) {
        const localMs = Math.min(entry.durationMs, timeMs - entry.startMs);
        entry.controls.seek(localMs, false);
      } else if (playbackRate < 0) {
        entry.controls.seek(0, false);
      }
    }
    const dur = getTotalDuration();
    options.onUpdate?.(dur > 0 ? clamp(timeMs / dur, 0, 1) : 1);
  };

  const stopTicker = () => {
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  const onTick = (now: number) => {
    if (state !== 'running') return;
    const dt = Math.min(100, Math.max(0, now - lastTick)) * getConfig().timeScale;
    lastTick = now;
    currentTime += dt * playbackRate;

    const totalDur = getTotalDuration();
    renderAt(clamp(currentTime, 0, totalDur));

    const reachedEnd =
      (playbackRate > 0 && currentTime >= totalDur) ||
      (playbackRate < 0 && currentTime <= 0);

    if (reachedEnd) {
      if (repeat === Infinity || completedIters < repeat) {
        completedIters++;
        currentTime = playbackRate > 0 ? 0 : totalDur;
        for (const entry of entries) entry.fired = false;
        return;
      }
      stopTicker();
      currentTime = playbackRate > 0 ? totalDur : 0;
      if (playbackRate > 0) {
        for (const entry of entries) {
          entry.controls?.finish();
        }
      }
      state = 'finished';
      options.onComplete?.();
      resolveFinished();
    }
  };

  const startTicker = () => {
    if (state === 'running') return;
    ensureCompiled();
    if (shouldReduceMotion()) {
      tl.finish();
      return;
    }
    if (state === 'finished' && playbackRate > 0) {
      currentTime = 0;
      completedIters = 0;
      for (const e of entries) e.fired = false;
    }
    state = 'running';
    lastTick = nowMs();
    unsubscribe = subscribeTick(onTick);
  };

  const tl: Timeline = {
    add(target, props, animOptions = {}, position) {
      const startMs = resolvePosition(position);
      const merged: AnimateOptions = {
        ...options.defaults,
        ...animOptions,
        autoplay: false,
      };
      const estDur = typeof merged.duration === 'number' ? merged.duration : getConfig().defaultDuration;
      const entry: TimelineEntry = {
        kind: 'animation',
        startMs,
        durationMs: estDur,
        target,
        props,
        options: merged,
      };
      entries.push(entry);
      lastStartMs = startMs;
      cursorMs = Math.max(cursorMs, startMs + estDur);
      compiled = false;
      return tl;
    },
    call(fn, position) {
      const startMs = resolvePosition(position);
      entries.push({
        kind: 'callback',
        startMs,
        durationMs: 0,
        callback: fn,
        fired: false,
      });
      return tl;
    },
    label(name, position) {
      labels.set(name, resolvePosition(position));
      return tl;
    },
    delay(ms) {
      cursorMs += Math.max(0, ms);
      return tl;
    },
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
      if (state === 'finished' && playbackRate < 0) {
        currentTime = getTotalDuration();
      }
      if (state !== 'running') startTicker();
    },
    cancel() {
      stopTicker();
      for (const e of entries) e.controls?.cancel();
      state = 'cancelled';
      resolveFinished();
    },
    finish() {
      ensureCompiled();
      stopTicker();
      const totalDur = getTotalDuration();
      currentTime = totalDur;
      for (const entry of entries) {
        if (entry.kind === 'callback' && entry.callback && !entry.fired) {
          entry.fired = true;
          entry.callback();
        } else {
          entry.controls?.finish();
        }
      }
      state = 'finished';
      options.onUpdate?.(1);
      options.onComplete?.();
      resolveFinished();
    },
    seek(value, asProgress = false) {
      ensureCompiled();
      const totalDur = getTotalDuration();
      currentTime = asProgress ? clamp(value, 0, 1) * totalDur : clamp(value, 0, totalDur);
      renderAt(currentTime);
    },
    get state() {
      return state;
    },
    get duration() {
      return getTotalDuration();
    },
    get currentTime() {
      return currentTime;
    },
    get progress() {
      const dur = getTotalDuration();
      return dur > 0 ? clamp(currentTime / dur, 0, 1) : 1;
    },
    finished,
    then: finished.then.bind(finished),
  };

  if (autoplay) {
    queueMicrotask(() => {
      if (state === 'idle') tl.play();
    });
  }

  return tl;
}
