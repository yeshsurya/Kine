import { animate, set } from '../core/animate';

const ACCORDION_ITEM_STYLES = `
:host {
  --kine-accordion-border: rgba(255, 255, 255, 0.1);
  --kine-accordion-bg: rgba(255, 255, 255, 0.025);
  --kine-accordion-hover: rgba(255, 255, 255, 0.05);
  --kine-accordion-radius: 12px;
  display: block;
  border: 1px solid var(--kine-accordion-border);
  border-radius: var(--kine-accordion-radius);
  background: var(--kine-accordion-bg);
  overflow: hidden;
}
.trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 18px;
  background: transparent;
  border: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: background 150ms ease;
}
.trigger:hover {
  background: var(--kine-accordion-hover);
}
.chevron {
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  opacity: 0.7;
}
.panel {
  overflow: hidden;
  height: 0;
}
.inner {
  padding: 0 18px 16px 18px;
  opacity: 0.85;
  line-height: 1.6;
}
`;

/**
 * Smooth height-animated collapsible section (solves CSS height:auto animation cleanly).
 */
export class KineAccordionItemElement extends HTMLElement {
  private triggerBtn!: HTMLButtonElement;
  private panelEl!: HTMLDivElement;
  private chevronEl!: HTMLSpanElement;
  private _open = false;

  static get observedAttributes() {
    return ['open'];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${ACCORDION_ITEM_STYLES}</style>
      <button class="trigger" part="trigger" type="button" aria-expanded="false">
        <slot name="title">Section</slot>
        <span class="chevron" part="chevron" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </span>
      </button>
      <div class="panel" part="panel">
        <div class="inner" part="content"><slot></slot></div>
      </div>
    `;
    this.triggerBtn = shadow.querySelector('.trigger')!;
    this.panelEl = shadow.querySelector('.panel')!;
    this.chevronEl = shadow.querySelector('.chevron')!;

    this.triggerBtn.addEventListener('click', () => this.toggle());
  }

  connectedCallback() {
    if (this.hasAttribute('open')) {
      this._open = true;
      this.panelEl.style.height = 'auto';
      this.triggerBtn.setAttribute('aria-expanded', 'true');
      set(this.chevronEl, { rotate: 180 });
    }
  }

  attributeChangedCallback(name: string, _oldVal: string | null, newVal: string | null) {
    if (name === 'open') {
      const shouldOpen = newVal !== null && newVal !== 'false';
      if (shouldOpen !== this._open) {
        if (shouldOpen) this.expand();
        else this.collapse();
      }
    }
  }

  get isOpen(): boolean {
    return this._open;
  }

  async expand(): Promise<void> {
    if (this._open) return;
    this._open = true;
    this.triggerBtn.setAttribute('aria-expanded', 'true');
    if (!this.hasAttribute('open')) this.setAttribute('open', '');

    this.dispatchEvent(new CustomEvent('kine-accordion-open', { bubbles: true, composed: true }));

    await Promise.all([
      animate(this.panelEl, { height: [this.panelEl.offsetHeight, 'auto'], opacity: [0.4, 1] }, { duration: 280, easing: 'easeOutCubic' }),
      animate(this.chevronEl, { rotate: 180 }, { spring: 'snappy' }),
    ]);
  }

  async collapse(): Promise<void> {
    if (!this._open) return;
    this._open = false;
    this.triggerBtn.setAttribute('aria-expanded', 'false');
    if (this.hasAttribute('open')) this.removeAttribute('open');

    const startHeight = this.panelEl.scrollHeight || this.panelEl.offsetHeight;
    await Promise.all([
      animate(this.panelEl, { height: [startHeight, 0], opacity: [1, 0.3] }, { duration: 220, easing: 'easeInOutCubic' }),
      animate(this.chevronEl, { rotate: 0 }, { spring: 'snappy' }),
    ]);
  }

  toggle(): Promise<void> {
    return this._open ? this.collapse() : this.expand();
  }
}

/**
 * Container coordinating multiple `<kine-accordion-item>` children.
 * Supports `mode="single"` (default, auto-closes siblings) or `mode="multiple"`.
 */
export class KineAccordionElement extends HTMLElement {
  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { display: flex; flex-direction: column; gap: 10px; }
      </style>
      <slot></slot>
    `;
    this.addEventListener('kine-accordion-open', (e) => {
      if (this.getAttribute('mode') === 'multiple') return;
      const target = e.target as KineAccordionItemElement;
      const items = this.querySelectorAll('kine-accordion-item');
      items.forEach((item) => {
        if (item !== target && item instanceof KineAccordionItemElement && item.isOpen) {
          item.collapse();
        }
      });
    });
  }
}
