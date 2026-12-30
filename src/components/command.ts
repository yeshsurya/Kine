import { animate, set } from '../core/animate';

export interface CommandItem {
  id: string;
  label: string;
  group?: string;
  shortcut?: string;
  keywords?: string[];
  onSelect?: () => void;
}

const COMMAND_STYLES = `
:host {
  --kine-cmd-bg: #11141d;
  --kine-cmd-color: #f4f6fb;
  --kine-cmd-border: rgba(255, 255, 255, 0.12);
  --kine-cmd-accent: rgba(99, 102, 241, 0.22);
  --kine-cmd-z: 1050;
  display: contents;
}
.root {
  position: fixed;
  inset: 0;
  z-index: var(--kine-cmd-z);
  display: none;
  align-items: flex-start;
  justify-content: center;
  padding-top: min(16vh, 120px);
  padding-inline: 16px;
}
.root[data-visible="true"] {
  display: flex;
}
.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(4, 6, 14, 0.65);
  backdrop-filter: blur(6px);
}
.palette {
  position: relative;
  z-index: 1;
  width: min(560px, 100%);
  background: var(--kine-cmd-bg);
  color: var(--kine-cmd-color);
  border: 1px solid var(--kine-cmd-border);
  border-radius: 16px;
  box-shadow: 0 28px 72px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  font-family: system-ui, -apple-system, sans-serif;
}
.input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--kine-cmd-border);
}
.input-row input {
  flex: 1;
  background: transparent;
  border: none;
  color: inherit;
  font-size: 15px;
  outline: none;
}
.kbd-hint {
  font-size: 11px;
  opacity: 0.55;
  padding: 2px 6px;
  border: 1px solid var(--kine-cmd-border);
  border-radius: 5px;
}
.list {
  max-height: 320px;
  overflow: auto;
  padding: 8px;
}
.group-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.5;
  padding: 8px 10px 4px;
}
.item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 14px;
  cursor: pointer;
  text-align: left;
}
.item[data-active="true"],
.item:hover {
  background: var(--kine-cmd-accent);
}
.empty {
  padding: 28px 16px;
  text-align: center;
  opacity: 0.55;
  font-size: 14px;
}
`;

/**
 * Animated SPA Command Palette (`Cmd+K` / `Ctrl+K`) with fuzzy filtering,
 * keyboard navigation, and spring modal motion.
 */
export class KineCommandElement extends HTMLElement {
  private rootEl!: HTMLDivElement;
  private backdropEl!: HTMLDivElement;
  private paletteEl!: HTMLDivElement;
  private inputEl!: HTMLInputElement;
  private listEl!: HTMLDivElement;
  private _items: CommandItem[] = [];
  private filtered: CommandItem[] = [];
  private activeIdx = 0;
  private _open = false;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${COMMAND_STYLES}</style>
      <div class="root" part="root" aria-hidden="true">
        <div class="backdrop" part="backdrop"></div>
        <div class="palette" part="palette" role="dialog" aria-modal="true" aria-label="Command palette">
          <div class="input-row">
            <input type="text" placeholder="Type a command or search..." aria-label="Search commands" />
            <span class="kbd-hint">ESC</span>
          </div>
          <div class="list" role="listbox"></div>
        </div>
      </div>
    `;
    this.rootEl = shadow.querySelector('.root')!;
    this.backdropEl = shadow.querySelector('.backdrop')!;
    this.paletteEl = shadow.querySelector('.palette')!;
    this.inputEl = shadow.querySelector('input')!;
    this.listEl = shadow.querySelector('.list')!;

    this.backdropEl.addEventListener('click', () => this.close());
    this.inputEl.addEventListener('input', () => {
      this.activeIdx = 0;
      this.filterAndRender();
    });
    this.inputEl.addEventListener('keydown', (e) => this.onInputKeyDown(e));
  }

  connectedCallback() {
    if (this.getAttribute('shortcut') !== 'false') {
      document.addEventListener('keydown', this.onGlobalKeyDown);
    }
    const placeholder = this.getAttribute('placeholder');
    if (placeholder) this.inputEl.placeholder = placeholder;
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.onGlobalKeyDown);
  }

  set items(list: CommandItem[]) {
    this._items = list;
    this.filterAndRender();
  }

  get items(): CommandItem[] {
    return this._items;
  }

  get isOpen(): boolean {
    return this._open;
  }

  private onGlobalKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.toggle();
    } else if (e.key === 'Escape' && this._open) {
      e.preventDefault();
      this.close();
    }
  };

  private onInputKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.filtered.length > 0) {
        this.activeIdx = (this.activeIdx + 1) % this.filtered.length;
        this.renderList();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.filtered.length > 0) {
        this.activeIdx = (this.activeIdx - 1 + this.filtered.length) % this.filtered.length;
        this.renderList();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = this.filtered[this.activeIdx];
      if (chosen) this.selectItem(chosen);
    }
  }

  private selectItem(item: CommandItem) {
    this.close();
    item.onSelect?.();
    this.dispatchEvent(
      new CustomEvent('kine-command-select', {
        detail: item,
        bubbles: true,
        composed: true,
      })
    );
  }

  private filterAndRender() {
    const q = this.inputEl.value.trim().toLowerCase();
    this.filtered = !q
      ? [...this._items]
      : this._items.filter((item) => {
          const hay = [item.label, item.group ?? '', ...(item.keywords ?? [])].join(' ').toLowerCase();
          return hay.includes(q);
        });
    this.activeIdx = Math.min(this.activeIdx, Math.max(0, this.filtered.length - 1));
    this.renderList();
  }

  private renderList() {
    this.listEl.innerHTML = '';
    if (this.filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'No matching commands.';
      this.listEl.appendChild(empty);
      return;
    }

    let lastGroup = '';
    this.filtered.forEach((item, idx) => {
      if (item.group && item.group !== lastGroup) {
        lastGroup = item.group;
        const heading = document.createElement('div');
        heading.className = 'group-label';
        heading.textContent = item.group;
        this.listEl.appendChild(heading);
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('data-active', String(idx === this.activeIdx));
      btn.innerHTML = `<span>${item.label}</span>${item.shortcut ? `<span class="kbd-hint">${item.shortcut}</span>` : ''}`;
      btn.addEventListener('pointerenter', () => {
        this.activeIdx = idx;
        this.listEl.querySelectorAll('.item').forEach((el, i) => {
          el.setAttribute('data-active', String(i === idx));
        });
      });
      btn.addEventListener('click', () => this.selectItem(item));
      this.listEl.appendChild(btn);
    });
  }

  async open(): Promise<void> {
    if (this._open) return;
    this._open = true;
    this.inputEl.value = '';
    this.activeIdx = 0;
    this.filterAndRender();

    this.rootEl.setAttribute('data-visible', 'true');
    this.rootEl.setAttribute('aria-hidden', 'false');

    set(this.backdropEl, { opacity: 0 });
    set(this.paletteEl, { opacity: 0, scale: 0.94, y: -12 });

    await Promise.all([
      animate(this.backdropEl, { opacity: [0, 1] }, { duration: 180, easing: 'easeOutCubic' }),
      animate(this.paletteEl, { opacity: [0, 1], scale: [0.94, 1], y: [-12, 0] }, { spring: 'snappy' }),
    ]);
    this.inputEl.focus();
  }

  async close(): Promise<void> {
    if (!this._open) return;
    this._open = false;
    await Promise.all([
      animate(this.backdropEl, { opacity: [1, 0] }, { duration: 150, easing: 'easeInCubic' }),
      animate(this.paletteEl, { opacity: [1, 0], scale: [1, 0.96], y: [0, -8] }, { duration: 150, easing: 'easeInCubic' }),
    ]);
    this.rootEl.removeAttribute('data-visible');
    this.rootEl.setAttribute('aria-hidden', 'true');
  }

  toggle(): Promise<void> {
    return this._open ? this.close() : this.open();
  }
}
