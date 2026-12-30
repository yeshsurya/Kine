import { animate, set } from '../core/animate';

export type DrawerSide = 'right' | 'left' | 'top' | 'bottom';

const DRAWER_STYLES = `
:host {
  --kine-drawer-bg: #11131a;
  --kine-drawer-color: #f4f6fb;
  --kine-drawer-border: rgba(255, 255, 255, 0.12);
  --kine-drawer-size: min(400px, 90vw);
  --kine-drawer-backdrop: rgba(4, 6, 14, 0.65);
  --kine-drawer-z: 1000;
  display: contents;
}
.root {
  position: fixed;
  inset: 0;
  z-index: var(--kine-drawer-z);
  display: none;
}
.root[data-visible="true"] {
  display: block;
}
.backdrop {
  position: fixed;
  inset: 0;
  background: var(--kine-drawer-backdrop);
  backdrop-filter: blur(5px);
}
.panel {
  position: fixed;
  background: var(--kine-drawer-bg);
  color: var(--kine-drawer-color);
  border: 1px solid var(--kine-drawer-border);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
  padding: 24px;
  box-sizing: border-box;
  overflow: auto;
  outline: none;
}
.panel[data-side="right"] {
  top: 0; right: 0; bottom: 0; width: var(--kine-drawer-size);
  border-right: none;
}
.panel[data-side="left"] {
  top: 0; left: 0; bottom: 0; width: var(--kine-drawer-size);
  border-left: none;
}
.panel[data-side="top"] {
  top: 0; left: 0; right: 0; height: min(360px, 80vh);
  border-top: none;
}
.panel[data-side="bottom"] {
  bottom: 0; left: 0; right: 0; height: min(360px, 80vh);
  border-bottom: none;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.close-btn {
  background: transparent;
  border: 1px solid var(--kine-drawer-border);
  color: inherit;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 18px;
}
.close-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}
`;

/**
 * Slide-over SPA Drawer / Sheet component supporting left, right, top, and bottom sides with spring motion.
 */
export class KineDrawerElement extends HTMLElement {
  private rootEl!: HTMLDivElement;
  private backdropEl!: HTMLDivElement;
  private panelEl!: HTMLDivElement;
  private _open = false;

  static get observedAttributes() {
    return ['open', 'side'];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${DRAWER_STYLES}</style>
      <div class="root" part="root" aria-hidden="true">
        <div class="backdrop" part="backdrop"></div>
        <aside class="panel" part="panel" data-side="right" role="dialog" aria-modal="true" tabindex="-1">
          <div class="header" part="header">
            <slot name="header"></slot>
            <button class="close-btn" part="close" type="button" aria-label="Close drawer">&times;</button>
          </div>
          <slot></slot>
        </aside>
      </div>
    `;
    this.rootEl = shadow.querySelector('.root')!;
    this.backdropEl = shadow.querySelector('.backdrop')!;
    this.panelEl = shadow.querySelector('.panel')!;

    this.backdropEl.addEventListener('click', () => this.close());
    shadow.querySelector('.close-btn')!.addEventListener('click', () => this.close());
  }

  private get side(): DrawerSide {
    const attr = this.getAttribute('side') as DrawerSide | null;
    return attr && ['right', 'left', 'top', 'bottom'].includes(attr) ? attr : 'right';
  }

  private getHiddenOffset(): { x?: string; y?: string } {
    switch (this.side) {
      case 'left':
        return { x: '-100%' };
      case 'top':
        return { y: '-100%' };
      case 'bottom':
        return { y: '100%' };
      case 'right':
      default:
        return { x: '100%' };
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this._open) {
      e.preventDefault();
      this.close();
    }
  };

  attributeChangedCallback(name: string, _oldVal: string | null, newVal: string | null) {
    if (name === 'side') {
      this.panelEl.setAttribute('data-side', this.side);
    }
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
    this.panelEl.setAttribute('data-side', this.side);
    if (!this.hasAttribute('open')) this.setAttribute('open', '');

    this.rootEl.setAttribute('data-visible', 'true');
    this.rootEl.setAttribute('aria-hidden', 'false');
    document.addEventListener('keydown', this.onKeyDown);

    const hidden = this.getHiddenOffset();
    const targetProps = hidden.x ? { x: [hidden.x, '0%'] } : { y: [hidden.y!, '0%'] };

    set(this.backdropEl, { opacity: 0 });
    set(this.panelEl, hidden);

    this.dispatchEvent(new CustomEvent('kine-open', { bubbles: true, composed: true }));

    await Promise.all([
      animate(this.backdropEl, { opacity: [0, 1] }, { duration: 220, easing: 'easeOutCubic' }),
      animate(this.panelEl, targetProps, { spring: 'snappy' }),
    ]);

    this.panelEl.focus();
  }

  async close(): Promise<void> {
    if (!this._open) return;
    this._open = false;
    document.removeEventListener('keydown', this.onKeyDown);

    const hidden = this.getHiddenOffset();
    const exitProps = hidden.x ? { x: ['0%', hidden.x] } : { y: ['0%', hidden.y!] };

    await Promise.all([
      animate(this.backdropEl, { opacity: [1, 0] }, { duration: 200, easing: 'easeInCubic' }),
      animate(this.panelEl, exitProps, { duration: 220, easing: 'easeInCubic' }),
    ]);

    this.rootEl.removeAttribute('data-visible');
    this.rootEl.setAttribute('aria-hidden', 'true');
    if (this.hasAttribute('open')) this.removeAttribute('open');
    this.dispatchEvent(new CustomEvent('kine-close', { bubbles: true, composed: true }));
  }

  toggle(): Promise<void> {
    return this._open ? this.close() : this.open();
  }
}
