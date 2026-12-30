import { animate, set } from '../core/animate';

const TABS_STYLES = `
:host {
  --kine-tabs-bg: rgba(255, 255, 255, 0.04);
  --kine-tabs-border: rgba(255, 255, 255, 0.1);
  --kine-tabs-indicator: rgba(99, 102, 241, 0.25);
  --kine-tabs-indicator-border: rgba(129, 140, 248, 0.55);
  --kine-tabs-radius: 10px;
  display: block;
}
.tablist-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--kine-tabs-bg);
  border: 1px solid var(--kine-tabs-border);
  border-radius: var(--kine-tabs-radius);
}
.indicator {
  position: absolute;
  top: 4px;
  left: 0;
  height: calc(100% - 8px);
  border-radius: calc(var(--kine-tabs-radius) - 3px);
  background: var(--kine-tabs-indicator);
  border: 1px solid var(--kine-tabs-indicator-border);
  box-sizing: border-box;
  pointer-events: none;
  z-index: 0;
}
::slotted([slot="tab"]) {
  position: relative;
  z-index: 1;
}
.panels {
  margin-top: 16px;
}
`;

/**
 * Accessible SPA Tabs component featuring a spring-animated sliding active pill
 * and smooth tab panel enter transitions.
 */
export class KineTabsElement extends HTMLElement {
  private indicatorEl!: HTMLDivElement;
  private tabSlot!: HTMLSlotElement;
  private panelSlot!: HTMLSlotElement;
  private activeIndex = 0;
  private initialized = false;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${TABS_STYLES}</style>
      <div class="tablist-wrap" part="tablist" role="tablist">
        <div class="indicator" part="indicator"></div>
        <slot name="tab"></slot>
      </div>
      <div class="panels" part="panels">
        <slot name="panel"></slot>
      </div>
    `;
    this.indicatorEl = shadow.querySelector('.indicator')!;
    this.tabSlot = shadow.querySelector('slot[name="tab"]')!;
    this.panelSlot = shadow.querySelector('slot[name="panel"]')!;

    this.tabSlot.addEventListener('slotchange', () => this.syncTabs());
    this.panelSlot.addEventListener('slotchange', () => this.syncTabs());
  }

  connectedCallback() {
    const initial = Number(this.getAttribute('active') ?? 0);
    if (Number.isFinite(initial)) this.activeIndex = Math.max(0, initial);
    this.syncTabs();
    window.addEventListener('resize', this.onResize);
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.onResize);
  }

  private onResize = () => {
    this.positionIndicator(false);
  };

  private getTabs(): HTMLElement[] {
    return this.tabSlot
      .assignedElements({ flatten: true })
      .filter((el): el is HTMLElement => el instanceof HTMLElement);
  }

  private getPanels(): HTMLElement[] {
    return this.panelSlot
      .assignedElements({ flatten: true })
      .filter((el): el is HTMLElement => el instanceof HTMLElement);
  }

  private syncTabs() {
    const tabs = this.getTabs();
    const panels = this.getPanels();
    if (tabs.length === 0) return;

    tabs.forEach((tab, idx) => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(idx === this.activeIndex));
      tab.setAttribute('tabindex', idx === this.activeIndex ? '0' : '-1');
      if (!tab.dataset.kineBound) {
        tab.dataset.kineBound = '1';
        tab.addEventListener('click', () => this.select(idx));
        tab.addEventListener('keydown', (e: KeyboardEvent) => {
          const all = this.getTabs();
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            const next = (this.activeIndex + 1) % all.length;
            this.select(next);
            all[next]?.focus();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            const prev = (this.activeIndex - 1 + all.length) % all.length;
            this.select(prev);
            all[prev]?.focus();
          }
        });
      }
    });

    panels.forEach((panel, idx) => {
      panel.setAttribute('role', 'tabpanel');
      panel.style.display = idx === this.activeIndex ? '' : 'none';
    });

    this.positionIndicator(this.initialized);
    this.initialized = true;
  }

  select(index: number) {
    const tabs = this.getTabs();
    const panels = this.getPanels();
    if (index < 0 || index >= tabs.length) return;
    const prev = this.activeIndex;
    this.activeIndex = index;

    tabs.forEach((tab, idx) => {
      tab.setAttribute('aria-selected', String(idx === index));
      tab.setAttribute('tabindex', idx === index ? '0' : '-1');
      tab.toggleAttribute('data-active', idx === index);
    });

    panels.forEach((panel, idx) => {
      if (idx === index) {
        panel.style.display = '';
        if (prev !== index) {
          const dir = index > prev ? 14 : -14;
          animate(panel, { opacity: [0, 1], x: [dir, 0] }, { duration: 240, easing: 'easeOutCubic' });
        }
      } else {
        panel.style.display = 'none';
      }
    });

    this.positionIndicator(true);
    this.dispatchEvent(
      new CustomEvent('kine-tab-change', {
        detail: { index, previousIndex: prev },
        bubbles: true,
        composed: true,
      })
    );
  }

  private positionIndicator(animated: boolean) {
    const tabs = this.getTabs();
    const activeTab = tabs[this.activeIndex];
    if (!activeTab) return;

    const left = activeTab.offsetLeft;
    const width = activeTab.offsetWidth;
    if (width === 0) return;

    if (animated) {
      animate(this.indicatorEl, { x: left, width }, { spring: 'snappy' });
    } else {
      set(this.indicatorEl, { x: left, width });
    }
  }
}
