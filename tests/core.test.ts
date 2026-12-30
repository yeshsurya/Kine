import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  animate,
  animateValue,
  configure,
  createSpringSolver,
  cubicBezier,
  easings,
  interpolateColor,
  parseColor,
  sampleSpring,
  set,
  stagger,
  steps,
  timeline,
} from '../src/index';

describe('Easings & Color Utilities', () => {
  it('evaluates standard easings at boundaries [0, 1]', () => {
    for (const [name, fn] of Object.entries(easings)) {
      expect(fn(0), `${name}(0)`).toBeCloseTo(0, 4);
      expect(fn(1), `${name}(1)`).toBeCloseTo(1, 4);
    }
  });

  it('evaluates cubicBezier accurately', () => {
    const ease = cubicBezier(0.25, 0.1, 0.25, 1);
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeGreaterThan(0.5);
  });

  it('evaluates steps() easing', () => {
    const s = steps(4, 'end');
    expect(s(0)).toBe(0);
    expect(s(0.3)).toBe(0.25);
    expect(s(0.6)).toBe(0.5);
    expect(s(1)).toBe(1);
  });

  it('parses and interpolates hex, rgb, and hsl colors', () => {
    const red = parseColor('#ff0000')!;
    const blue = parseColor('rgb(0, 0, 255)')!;
    expect(red).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(blue).toEqual({ r: 0, g: 0, b: 255, a: 1 });
    expect(interpolateColor(red, blue, 0.5)).toBe('rgb(128, 0, 128)');

    const greenHsl = parseColor('hsl(120, 100%, 50%)')!;
    expect(greenHsl.g).toBe(255);
    expect(greenHsl.r).toBe(0);
  });
});

describe('Spring Physics Solver', () => {
  it('settles accurately to target across underdamped, critical, and overdamped regimes', () => {
    const under = createSpringSolver(0, 100, { stiffness: 300, damping: 12, mass: 1 });
    const critical = createSpringSolver(0, 100, { stiffness: 100, damping: 20, mass: 1 });
    const over = createSpringSolver(0, 100, { stiffness: 100, damping: 40, mass: 1 });

    // Underdamped should overshoot > 100 before settling
    const underFrames = sampleSpring(0, 100, { stiffness: 300, damping: 12, mass: 1 });
    expect(Math.max(...underFrames)).toBeGreaterThan(100);
    expect(underFrames[underFrames.length - 1]).toBe(100);

    // Critically damped and overdamped settle cleanly
    expect(critical.evaluate(critical.estimatedDurationMs / 1000).value).toBeCloseTo(100, 1);
    expect(over.evaluate(over.estimatedDurationMs / 1000).value).toBeCloseTo(100, 1);
    expect(under.evaluate(0).value).toBe(0);
  });

  it('supports perceptual duration + bounce configuration', () => {
    const solver = createSpringSolver(0, 50, { duration: 400, bounce: 0.3 });
    expect(solver.estimatedDurationMs).toBeGreaterThan(100);
    expect(solver.evaluate(solver.estimatedDurationMs / 1000).done).toBe(true);
  });
});

describe('Stagger Helper', () => {
  it('computes delays from first, last, center, and edges', () => {
    const el = document.createElement('div');
    const fromFirst = stagger(50, { from: 'first' }) as (i: number, t: number, e: HTMLElement) => number;
    expect([0, 1, 2, 3].map((i) => fromFirst(i, 4, el))).toEqual([0, 50, 100, 150]);

    const fromLast = stagger(50, { from: 'last' }) as (i: number, t: number, e: HTMLElement) => number;
    expect([0, 1, 2, 3].map((i) => fromLast(i, 4, el))).toEqual([150, 100, 50, 0]);

    const fromCenter = stagger(100, { from: 'center' }) as (i: number, t: number, e: HTMLElement) => number;
    expect([0, 1, 2].map((i) => fromCenter(i, 3, el))).toEqual([100, 0, 100]);
  });
});

describe('Core animate(), animateValue(), and timeline()', () => {
  beforeEach(() => {
    configure({ reducedMotion: 'never', defaultDuration: 300, timeScale: 1 });
    document.body.innerHTML = '';
  });

  it('animates DOM transforms and styles with seek() and finish()', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);

    const onComplete = vi.fn();
    const ctrl = animate(
      el,
      { x: [0, 100], opacity: [0, 1], backgroundColor: ['#000000', '#ffffff'] },
      { duration: 200, easing: 'linear', autoplay: false, onComplete }
    );

    ctrl.seek(0.5, true);
    expect(el.style.transform).toContain('translate3d(50px, 0px, 0px)');
    expect(Number(el.style.opacity)).toBeCloseTo(0.5, 2);

    ctrl.finish();
    await ctrl;
    expect(el.style.transform).toContain('translate3d(100px, 0px, 0px)');
    expect(el.style.opacity).toBe('1');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(ctrl.state).toBe('finished');
  });

  it('resolves instantly when reducedMotion is always', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);

    const ctrl = animate(el, { y: [40, 0], opacity: [0, 1] }, { reducedMotion: 'always' });
    await ctrl;
    expect(el.style.opacity).toBe('1');
    expect(el.style.transform).toContain('translate3d(0px, 0px, 0px)');
  });

  it('animates standalone numeric values with animateValue()', async () => {
    const samples: number[] = [];
    const ctrl = animateValue(10, 110, {
      duration: 200,
      easing: 'linear',
      autoplay: false,
      onUpdate: (v) => samples.push(v),
    });

    ctrl.seek(0.5, true);
    expect(samples[samples.length - 1]).toBeCloseTo(60, 2);
    ctrl.finish();
    await ctrl;
    expect(samples[samples.length - 1]).toBe(110);
  });

  it('choreographs timelines with overlaps, labels, and callbacks', async () => {
    const a = document.createElement('div');
    const b = document.createElement('div');
    document.body.append(a, b);
    set(a, { x: 0 });
    set(b, { x: 0 });

    const marker = vi.fn();
    const tl = timeline()
      .add(a, { x: [0, 100] }, { duration: 200, easing: 'linear' })
      .label('mid', 100)
      .add(b, { x: [0, 200] }, { duration: 200, easing: 'linear' }, 'mid')
      .call(marker, 150);

    expect(tl.duration).toBe(300);

    tl.seek(150, false);
    expect(a.style.transform).toContain('75px');
    expect(b.style.transform).toContain('50px');
    expect(marker).toHaveBeenCalledTimes(1);

    tl.finish();
    await tl;
    expect(a.style.transform).toContain('100px');
    expect(b.style.transform).toContain('200px');
  });
});
