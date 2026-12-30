import { animateValue } from '../core/animate';
import type { AnimationControls } from '../core/types';
import { inView } from '../scroll/index';

/**
 * Animated KPI / Analytics Number Counter for dashboards, pricing, and live metrics.
 *
 * @example
 * <kine-counter to="48920" prefix="$" duration="1200" decimals="0"></kine-counter>
 */
export class KineCounterElement extends HTMLElement {
  private cleanupInView: (() => void) | null = null;
  private activeAnim: AnimationControls | null = null;
  private currentVal = 0;

  static get observedAttributes() {
    return ['to', 'from', 'prefix', 'suffix', 'decimals', 'duration'];
  }

  connectedCallback() {
    const from = Number(this.getAttribute('from') ?? 0);
    this.currentVal = from;
    this.renderNumber(from);

    if (this.getAttribute('trigger') === 'manual') return;

    this.cleanupInView = inView(
      this,
      () => {
        this.replay();
      },
      { once: true, threshold: 0.2 }
    );
  }

  disconnectedCallback() {
    this.cleanupInView?.();
    this.activeAnim?.cancel();
  }

  attributeChangedCallback(name: string, oldVal: string | null, newVal: string | null) {
    if (name === 'to' && oldVal !== null && oldVal !== newVal && this.isConnected) {
      const nextTo = Number(newVal ?? 0);
      this.animateTo(this.currentVal, nextTo);
    }
  }

  replay(): void {
    const from = Number(this.getAttribute('from') ?? 0);
    const to = Number(this.getAttribute('to') ?? 0);
    this.animateTo(from, to);
  }

  private animateTo(from: number, to: number) {
    this.activeAnim?.cancel();
    const duration = Number(this.getAttribute('duration') ?? 1000);
    this.activeAnim = animateValue(from, to, {
      duration,
      easing: 'easeOutExpo',
      onUpdate: (val) => {
        this.currentVal = val;
        this.renderNumber(val);
      },
    });
  }

  private renderNumber(val: number) {
    const decimals = Math.max(0, Number(this.getAttribute('decimals') ?? 0));
    const prefix = this.getAttribute('prefix') ?? '';
    const suffix = this.getAttribute('suffix') ?? '';
    const locale = this.getAttribute('locale') ?? undefined;
    const formatted = val.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    this.textContent = `${prefix}${formatted}${suffix}`;
  }
}
