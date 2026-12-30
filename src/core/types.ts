export type EasingFunction = (t: number) => number;

export type EasingName =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'easeInQuad'
  | 'easeOutQuad'
  | 'easeInOutQuad'
  | 'easeInCubic'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeInQuart'
  | 'easeOutQuart'
  | 'easeInOutQuart'
  | 'easeInQuint'
  | 'easeOutQuint'
  | 'easeInOutQuint'
  | 'easeInExpo'
  | 'easeOutExpo'
  | 'easeInOutExpo'
  | 'easeInCirc'
  | 'easeOutCirc'
  | 'easeInOutCirc'
  | 'easeInBack'
  | 'easeOutBack'
  | 'easeInOutBack'
  | 'easeOutElastic'
  | 'easeOutBounce';

export type CubicBezierTuple = [number, number, number, number];
export type EasingInput = EasingName | EasingFunction | CubicBezierTuple;

export type SpringPreset =
  | 'default'
  | 'snappy'
  | 'gentle'
  | 'bouncy'
  | 'stiff'
  | 'wobbly'
  | 'molasses';

export interface SpringConfig {
  /** Spring stiffness (tension). Higher = faster. Default: 260 */
  stiffness?: number;
  /** Friction / damping. Higher = less oscillation. Default: 26 */
  damping?: number;
  /** Object mass. Higher = more inertia. Default: 1 */
  mass?: number;
  /** Initial velocity in units per second. Default: 0 */
  velocity?: number;
  /** Precision threshold for displacement. Default: 0.01 */
  restDelta?: number;
  /** Precision threshold for velocity. Default: 0.01 */
  restSpeed?: number;
  /** Optional perceptual duration (ms) paired with bounce (0..1) */
  duration?: number;
  /** Optional perceptual bounce factor (0 = no overshoot, 0.5 = bouncy) */
  bounce?: number;
}

export type TransformKey =
  | 'x'
  | 'y'
  | 'z'
  | 'scale'
  | 'scaleX'
  | 'scaleY'
  | 'rotate'
  | 'rotateX'
  | 'rotateY'
  | 'rotateZ'
  | 'skewX'
  | 'skewY'
  | 'perspective';

export type ScalarValue = number | string;
export type AnimatableValue = ScalarValue | ScalarValue[];

export type KeyframeProps = Partial<Record<TransformKey, AnimatableValue>> & {
  [cssProp: string]: AnimatableValue | undefined;
};

export type TargetInput =
  | Element
  | string
  | NodeListOf<Element>
  | HTMLCollectionOf<Element>
  | ArrayLike<Element>
  | null
  | undefined;

export type DynamicValue<T> = T | ((index: number, total: number, element: HTMLElement) => T);

export type ReducedMotionMode = 'respect' | 'always' | 'never';

export type PlaybackDirection = 'normal' | 'reverse' | 'alternate' | 'alternate-reverse';

export type AnimationState = 'idle' | 'running' | 'paused' | 'finished' | 'cancelled';

export interface AnimateOptions {
  /** Duration in milliseconds (ignored when spring physics is used without perceptual duration). Default: 350 */
  duration?: DynamicValue<number>;
  /** Start delay in milliseconds. Supports stagger() function. Default: 0 */
  delay?: DynamicValue<number>;
  /** Easing name, cubic-bezier tuple, or custom function. Default: 'easeOutCubic' */
  easing?: EasingInput;
  /** Enable spring physics via boolean, preset name, or custom config */
  spring?: boolean | SpringPreset | SpringConfig;
  /** Additional repetitions (0 = play once, Infinity = loop forever). Default: 0 */
  repeat?: number;
  /** Playback direction across iterations. Default: 'normal' */
  direction?: PlaybackDirection;
  /** Automatically start playing. Default: true */
  autoplay?: boolean;
  /** Override global prefers-reduced-motion behavior */
  reducedMotion?: ReducedMotionMode;
  /** Called when playback begins (after delay) */
  onStart?: () => void;
  /** Called on every animation frame with normalized progress [0..1] */
  onUpdate?: (progress: number) => void;
  /** Called when animation completes naturally */
  onComplete?: () => void;
  /** Called when animation is cancelled */
  onCancel?: () => void;
}

export interface ValueAnimateOptions {
  duration?: number;
  delay?: number;
  easing?: EasingInput;
  spring?: boolean | SpringPreset | SpringConfig;
  repeat?: number;
  direction?: PlaybackDirection;
  autoplay?: boolean;
  reducedMotion?: ReducedMotionMode;
  onStart?: () => void;
  onUpdate: (value: number, progress: number) => void;
  onComplete?: () => void;
  onCancel?: () => void;
}

export interface AnimationControls extends PromiseLike<void> {
  play(): void;
  pause(): void;
  reverse(): void;
  cancel(): void;
  finish(): void;
  /** Seek to time in milliseconds, or normalized progress [0..1] when asProgress=true */
  seek(value: number, asProgress?: boolean): void;
  readonly state: AnimationState;
  readonly duration: number;
  readonly currentTime: number;
  readonly progress: number;
  readonly finished: Promise<void>;
}

export interface KineGlobalConfig {
  reducedMotion: ReducedMotionMode;
  defaultDuration: number;
  defaultEasing: EasingInput;
  timeScale: number;
}
