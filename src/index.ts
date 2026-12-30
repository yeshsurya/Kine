// Core Engine
export { animate, animateValue, set, stop } from './core/animate';
export { timeline, type Timeline, type TimelineOptions, type TimelinePosition } from './core/timeline';
export { stagger, type StaggerOptions } from './core/stagger';
export { easings, cubicBezier, steps, resolveEasing } from './core/easing';
export {
  SPRING_PRESETS,
  createSpringSolver,
  resolveSpringConfig,
  sampleSpring,
  type ResolvedSpring,
  type SpringSample,
  type SpringSolver,
} from './core/spring';
export { configure, getConfig, prefersReducedMotion, shouldReduceMotion } from './core/config';
export { clamp, lerp, parseColor, formatColor, interpolateColor } from './core/units';

// Layout FLIP
export {
  flip,
  captureLayout,
  playFlip,
  type FlipOptions,
  type FlipRect,
  type FlipSnapshot,
} from './layout/flip';

// Scroll & Viewport
export {
  inView,
  reveal,
  scrollProgress,
  parallax,
  type InViewOptions,
  type RevealOptions,
  type RevealPreset,
  type ScrollProgressOptions,
  type ParallaxOptions,
} from './scroll/index';

// Gestures & Micro-interactions
export {
  magnetic,
  tilt,
  draggable,
  ripple,
  type MagneticOptions,
  type TiltOptions,
  type DraggableOptions,
  type DragBounds,
  type RippleOptions,
} from './gestures/index';

// Types
export type {
  AnimateOptions,
  AnimationControls,
  AnimationState,
  AnimatableValue,
  CubicBezierTuple,
  DynamicValue,
  EasingFunction,
  EasingInput,
  EasingName,
  KeyframeProps,
  KineGlobalConfig,
  PlaybackDirection,
  ReducedMotionMode,
  ScalarValue,
  SpringConfig,
  SpringPreset,
  TargetInput,
  TransformKey,
  ValueAnimateOptions,
} from './core/types';
