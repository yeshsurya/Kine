import { animate, set } from '../core/animate';

const DROPDOWN_STYLES = `
:host {
  --kine-dropdown-bg: #151923;
  --kine-dropdown-color: #f4f6fb;
  --kine-dropdown-border: rgba(255, 255, 255, 0.12);
  --kine-dropdown-radius: 12px;
  --kine-dropdown-min-width: 200px;
  position: relative;
  display: inline-block;
}
.menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: var(--kine-dropdown-min-width);
  background: var(--kine-dropdown-bg);
  color: var(--kine-dropdown-color);
  border: 1px solid var(--kine-dropdown-border);
  border-radius: var(--kine-dropdown-radius);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
  padding: 6px;
  z-index: 900;
  display: none;
  transform-origin: top left;
}
.menu[data-align="right"] {
  left: auto;
  right: 0;
  transform-origin: top right;
}
.menu[data-visible="true"] {
  display: block;
}
`;

/**
 * Animated SPA Dropdown / Popover Menu with spring entrance, outside-click close, and Escape handling.
 */
export class KineDropdownElement extends HTMLElement {
  private triggerWrap!: HTMLDivElement;
  private menuEl!: HTMLDivElement;
  private _open = false;

  static get observedAttributes() {
    return ['align', 'open'];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${DROPDOWN_STYLES}</style>
      <div class="trigger-wrap" part="trigger"><slot name="trigger"></slot></div>
      <div class="menu" part="menu" role="menu"><slot></slot></div>
    `;
    this.triggerWrap = shadow.querySelector('.trigger-wrap')!;
    this.menuEl = shadow.querySelector('.menu')!;

    this.triggerWrap.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    this.menuEl.addEventListener('click', (e) => {
      if (this.getAttribute('close-on-select') !== 'false') {
        const target = e.target as HTMLElement;
        if (target.closest('button, a, [role="menuitem"]')) {
          this.close();
        }
      }
    });
  }

  attributeChangedCallback(name: string, _old: string | null, val: string | null) {
    if (name === 'align') {
      this.menuEl.setAttribute('data-align', val ?? 'left');
    }
    if (name === 'open') {
      const shouldOpen = val !== null && val !== 'false';
      if (shouldOpen !== this._open) {
        if (shouldOpen) this.open();
        else this.close();
      }
    }
  }

  private onDocClick = (e: MouseEvent) => {
    if (!this._open) return;
    if (!e.composedPath().includes(this)) {
      this.close();
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this._open) {
      e.preventDefault();
      this.close();
    }
  };

  disconnectedCallback() {
    document.removeEventListener('click', this.onDocClick);
    document.removeEventListener('keydown', this.onKeyDown);
  }

  get isOpen(): boolean {
    return this._open;
  }

  async open(): Promise<void> {
    if (this._open) return;
    this._open = true;
    this.menuEl.setAttribute('data-visible', 'true');
    if (!this.hasAttribute('open')) this.setAttribute('open', '');

    document.addEventListener('click', this.onDocClick);
    document.addEventListener('keydown', this.onKeyDown);

    set(this.menuEl, { opacity: 0, scale: 0.94, y: -6 });
    await animate(this.menuEl, { opacity: [0, 1], scale: [0.94, 1], y: [-6, 0] }, { spring: 'snappy' });
    this.dispatchEvent(new CustomEvent('kine-open', { bubbles: true, composed: true }));
  }

  async close(): Promise<void> {
    if (!this._open) return;
    this._open = false;
    document.removeEventListener('click', this.onDocClick);
    document.removeEventListener('keydown', this.onKeyDown);

    await animate(this.menuEl, { opacity: [1, 0], scale: [1, 0.95], y: [0, -4] }, { duration: 140, easing: 'easeInCubic' });
    this.menuEl.removeAttribute('data-visible');
    if (this.hasAttribute('open')) this.removeAttribute('open');
    this.dispatchEvent(new CustomEvent('kine-close', { bubbles: true, composed: true }));
  }

  toggle(): Promise<void> {
    return this._open ? this.close() : this.open();
  }
}
