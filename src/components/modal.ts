import { animate, set } from '../core/animate';

const MODAL_STYLES = `
:host {
  --kine-modal-bg: #11131a;
  --kine-modal-color: #f4f6fb;
  --kine-modal-border: rgba(255, 255, 255, 0.12);
  --kine-modal-radius: 16px;
  --kine-modal-width: min(520px, calc(100vw - 32px));
  --kine-modal-backdrop: rgba(4, 6, 14, 0.68);
  --kine-modal-z: 1000;
  display: contents;
}
.root {
  position: fixed;
  inset: 0;
  z-index: var(--kine-modal-z);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.root[data-visible="true"] {
  display: flex;
}
.backdrop {
  position: fixed;
  inset: 0;
  background: var(--kine-modal-backdrop);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}
.dialog {
  position: relative;
  z-index: 1;
  width: var(--kine-modal-width);
  max-height: calc(100vh - 48px);
  overflow: auto;
  background: var(--kine-modal-bg);
  color: var(--kine-modal-color);
  border: 1px solid var(--kine-modal-border);
  border-radius: var(--kine-modal-radius);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
  padding: 24px;
  box-sizing: border-box;
  outline: none;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.close-btn {
  background: transparent;
  border: 1px solid var(--kine-modal-border);
  color: inherit;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  line-height: 1;
  opacity: 0.75;
  transition: opacity 150ms ease, background 150ms ease;
}
.close-btn:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.08);
}
`;

/**
 * Accessible SPA Modal Dialog with spring entrance/exit, backdrop blur, Escape close, and focus restoration.
 */
export class KineModalElement extends HTMLElement {
  private rootEl!: HTMLDivElement;
  private backdropEl!: HTMLDivElement;
  private dialogEl!: HTMLDivElement;
  private _open = false;
  private previousFocus: HTMLElement | null = null;

  static get observedAttributes() {
    return ['open'];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${MODAL_STYLES}</style>
      <div class="root" part="root" aria-hidden="true">
        <div class="backdrop" part="backdrop"></div>
        <div class="dialog" part="dialog" role="dialog" aria-modal="true" tabindex="-1">
          <div class="header" part="header">
            <slot name="header"></slot>
            <button class="close-btn" part="close" type="button" aria-label="Close modal">&times;</button>
          </div>
          <div class="body" part="body"><slot></slot></div>
          <div class="footer" part="footer"><slot name="footer"></slot></div>
        </div>
      </div>
    `;
    this.rootEl = shadow.querySelector('.root')!;
    this.backdropEl = shadow.querySelector('.backdrop')!;
    this.dialogEl = shadow.querySelector('.dialog')!;

    this.backdropEl.addEventListener('click', () => {
      if (this.getAttribute('close-on-backdrop') !== 'false') {
        this.close();
      }
    });
    shadow.querySelector('.close-btn')!.addEventListener('click', () => this.close());
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this._open && this.getAttribute('close-on-esc') !== 'false') {
      e.preventDefault();
      this.close();
    }
  };

  attributeChangedCallback(name: string, _oldVal: string | null, newVal: string | null) {
    if (name === 'open') {
      const shouldOpen = newVal !== null && newVal !== 'false';
      if (shouldOpen && !this._open) this.open();
      else if (!shouldOpen && this._open) this.close();
    }
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.onKeyDown);
  }

  get isOpen(): boolean {
    return this._open;
  }

  async open(): Promise<void> {
    if (this._open) return;
    this._open = true;
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (!this.hasAttribute('open')) {
      this.setAttribute('open', '');
    }

    this.rootEl.setAttribute('data-visible', 'true');
    this.rootEl.setAttribute('aria-hidden', 'false');
    document.addEventListener('keydown', this.onKeyDown);

    set(this.backdropEl, { opacity: 0 });
    set(this.dialogEl, { opacity: 0, scale: 0.92, y: 16 });

    this.dispatchEvent(new CustomEvent('kine-open', { bubbles: true, composed: true }));

    await Promise.all([
      animate(this.backdropEl, { opacity: [0, 1] }, { duration: 200, easing: 'easeOutCubic' }),
      animate(this.dialogEl, { opacity: [0, 1], scale: [0.92, 1], y: [16, 0] }, { spring: 'snappy' }),
    ]);

    this.dialogEl.focus();
  }

  async close(): Promise<void> {
    if (!this._open) return;
    this._open = false;
    document.removeEventListener('keydown', this.onKeyDown);

    await Promise.all([
      animate(this.backdropEl, { opacity: [1, 0] }, { duration: 170, easing: 'easeInCubic' }),
      animate(this.dialogEl, { opacity: [1, 0], scale: [1, 0.94], y: [0, 10] }, { duration: 170, easing: 'easeInCubic' }),
    ]);

    this.rootEl.removeAttribute('data-visible');
    this.rootEl.setAttribute('aria-hidden', 'true');
    if (this.hasAttribute('open')) {
      this.removeAttribute('open');
    }
    this.previousFocus?.focus?.();
    this.dispatchEvent(new CustomEvent('kine-close', { bubbles: true, composed: true }));
  }

  toggle(): Promise<void> {
    return this._open ? this.close() : this.open();
  }
}
