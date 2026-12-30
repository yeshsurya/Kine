import { animate, set } from '../core/animate';
import { stagger } from '../core/stagger';
import { inView, reveal, type RevealPreset } from '../scroll/index';

export class KineRevealElement extends HTMLElement {
  private cleanup: (() => void) | null = null;

  static get observedAttributes() {
    return ['preset', 'delay', 'duration', 'once', 'threshold'];
  }

  connectedCallback() {
    if (!this.style.display) {
      this.style.display = 'block';
    }
    this.setup();
  }

  disconnectedCallback() {
    this.cleanup?.();
    this.cleanup = null;
  }

  private setup() {
    this.cleanup?.();
    const preset = (this.getAttribute('preset') as RevealPreset) || 'fade-up';
    const delay = Number(this.getAttribute('delay') ?? 0);
    const duration = Number(this.getAttribute('duration') ?? 520);
    const once = this.getAttribute('once') !== 'false';
    const threshold = Number(this.getAttribute('threshold') ?? 0.12);

    this.cleanup = reveal(this, {
      preset,
      delay,
      duration,
      once,
      threshold,
      spring: this.hasAttribute('spring') ? (this.getAttribute('spring') as 'snappy') || 'snappy' : false,
    });
  }
}

export class KineStaggerElement extends HTMLElement {
  private cleanup: (() => void) | null = null;

  connectedCallback() {
    if (!this.style.display) {
      this.style.display = 'block';
    }
    const step = Number(this.getAttribute('step') ?? 70);
    const duration = Number(this.getAttribute('duration') ?? 420);
    const from = (this.getAttribute('from') as 'first' | 'last' | 'center' | 'edges') || 'first';
    const yOffset = Number(this.getAttribute('y') ?? 20);
    const once = this.getAttribute('once') !== 'false';

    const children = Array.from(this.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement
    );
    if (children.length === 0) return;

    for (const child of children) {
      set(child, { opacity: 0, y: yOffset });
    }

    this.cleanup = inView(
      this,
      () => {
        animate(
          children,
          { opacity: [0, 1], y: [yOffset, 0] },
          {
            duration,
            delay: stagger(step, { from }),
            easing: 'easeOutCubic',
          }
        );
      },
      { once, threshold: 0.1 }
    );
  }

  disconnectedCallback() {
    this.cleanup?.();
    this.cleanup = null;
  }
}
