import { animate } from '../core/animate';
import { captureLayout, playFlip } from '../layout/flip';

export type ToastType = 'info' | 'success' | 'warning' | 'error' | 'loading';
export type ToastPosition = 'top-right' | 'top-center' | 'bottom-right' | 'bottom-center';

export interface ToastOptions {
  id?: string;
  title?: string;
  description?: string;
  type?: ToastType;
  /** Auto-dismiss duration in ms. Set 0 or Infinity for persistent. Default: 4000 */
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastRecord {
  id: string;
  el: HTMLDivElement;
  timer: ReturnType<typeof setTimeout> | null;
  remainingMs: number;
  startedAt: number;
  dismissing: boolean;
}

const TOAST_STYLES = `
:host {
  --kine-toast-z: 1100;
  --kine-toast-bg: #151923;
  --kine-toast-color: #f4f6fb;
  --kine-toast-border: rgba(255, 255, 255, 0.12);
  display: block;
}
.stack {
  position: fixed;
  z-index: var(--kine-toast-z);
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(360px, calc(100vw - 32px));
  pointer-events: none;
}
.stack[data-position="bottom-right"] { bottom: 20px; right: 20px; }
.stack[data-position="top-right"] { top: 20px; right: 20px; }
.stack[data-position="top-center"] { top: 20px; left: 50%; transform: translateX(-50%); }
.stack[data-position="bottom-center"] { bottom: 20px; left: 50%; transform: translateX(-50%); }

.toast {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: var(--kine-toast-bg);
  color: var(--kine-toast-color);
  border: 1px solid var(--kine-toast-border);
  border-radius: 12px;
  padding: 13px 14px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.38);
  font-family: system-ui, -apple-system, sans-serif;
  font-size: 14px;
  line-height: 1.4;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  margin-top: 5px;
  flex-shrink: 0;
  background: #6366f1;
}
.toast[data-type="success"] .dot { background: #10b981; box-shadow: 0 0 10px rgba(16, 185, 129, 0.55); }
.toast[data-type="error"] .dot { background: #ef4444; box-shadow: 0 0 10px rgba(239, 68, 68, 0.55); }
.toast[data-type="warning"] .dot { background: #f59e0b; box-shadow: 0 0 10px rgba(245, 158, 11, 0.55); }
.toast[data-type="info"] .dot { background: #38bdf8; box-shadow: 0 0 10px rgba(56, 189, 248, 0.55); }
.toast[data-type="loading"] .dot {
  background: transparent;
  border: 2px solid rgba(255,255,255,0.25);
  border-top-color: #818cf8;
  animation: kine-spin 700ms linear infinite;
}
@keyframes kine-spin { to { transform: rotate(360deg); } }
.content { flex: 1; min-width: 0; }
.title { font-weight: 600; }
.desc { opacity: 0.78; font-size: 13px; margin-top: 2px; }
.actions { display: flex; align-items: center; gap: 6px; margin-left: auto; }
.action-btn {
  background: rgba(99, 102, 241, 0.18);
  color: #a5b4fc;
  border: none;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.dismiss-btn {
  background: transparent;
  border: none;
  color: inherit;
  opacity: 0.55;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
  padding: 2px 4px;
}
.dismiss-btn:hover { opacity: 1; }
`;

let toastCounter = 0;

/**
 * Animated Toast Notification Host with FLIP stack reflow, hover pause, and promise support.
 */
export class KineToastHostElement extends HTMLElement {
  private stackEl!: HTMLDivElement;
  private records = new Map<string, ToastRecord>();

  static get observedAttributes() {
    return ['position'];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>${TOAST_STYLES}</style>
      <div class="stack" part="stack" data-position="bottom-right" role="region" aria-live="polite" aria-label="Notifications"></div>
    `;
    this.stackEl = shadow.querySelector('.stack')!;
  }

  attributeChangedCallback(name: string, _old: string | null, val: string | null) {
    if (name === 'position' && val) {
      this.stackEl.setAttribute('data-position', val);
    }
  }

  show(messageOrOptions: string | ToastOptions): string {
    const opts: ToastOptions =
      typeof messageOrOptions === 'string' ? { title: messageOrOptions } : messageOrOptions;
    const id = opts.id ?? `kine-toast-${++toastCounter}`;

    if (this.records.has(id)) {
      this.update(id, opts);
      return id;
    }

    const existing = Array.from(this.stackEl.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement
    );
    const snapshot = captureLayout(existing);

    const el = document.createElement('div');
    el.className = 'toast';
    el.dataset.type = opts.type ?? 'info';
    el.setAttribute('role', opts.type === 'error' ? 'alert' : 'status');

    this.renderToastContent(el, id, opts);

    const position = this.getAttribute('position') ?? 'bottom-right';
    if (position.startsWith('top') && this.stackEl.firstChild) {
      this.stackEl.insertBefore(el, this.stackEl.firstChild);
    } else {
      this.stackEl.appendChild(el);
    }

    playFlip(snapshot, existing, { spring: 'snappy' });

    const yFrom = position.startsWith('top') ? -20 : 20;
    animate(el, { opacity: [0, 1], y: [yFrom, 0], scale: [0.94, 1] }, { spring: 'snappy' });

    const duration = opts.duration ?? (opts.type === 'loading' ? Infinity : 4000);
    const record: ToastRecord = {
      id,
      el,
      timer: null,
      remainingMs: duration,
      startedAt: Date.now(),
      dismissing: false,
    };

    const scheduleDismiss = () => {
      if (record.remainingMs > 0 && Number.isFinite(record.remainingMs)) {
        record.startedAt = Date.now();
        record.timer = setTimeout(() => this.dismiss(id), record.remainingMs);
      }
    };

    el.addEventListener('pointerenter', () => {
      if (record.timer) {
        clearTimeout(record.timer);
        record.timer = null;
        record.remainingMs = Math.max(400, record.remainingMs - (Date.now() - record.startedAt));
      }
    });
    el.addEventListener('pointerleave', () => {
      if (!record.dismissing) scheduleDismiss();
    });

    this.records.set(id, record);
    scheduleDismiss();
    return id;
  }

  update(id: string, opts: ToastOptions): void {
    const record = this.records.get(id);
    if (!record) return;
    if (record.timer) {
      clearTimeout(record.timer);
      record.timer = null;
    }
    record.el.dataset.type = opts.type ?? record.el.dataset.type ?? 'info';
    this.renderToastContent(record.el, id, opts);

    const nextDuration = opts.duration ?? (opts.type === 'loading' ? Infinity : 3500);
    record.remainingMs = nextDuration;
    if (Number.isFinite(nextDuration) && nextDuration > 0) {
      record.startedAt = Date.now();
      record.timer = setTimeout(() => this.dismiss(id), nextDuration);
    }
  }

  async dismiss(id: string): Promise<void> {
    const record = this.records.get(id);
    if (!record || record.dismissing) return;
    record.dismissing = true;
    if (record.timer) clearTimeout(record.timer);

    const siblings = Array.from(this.stackEl.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c !== record.el
    );
    const snapshot = captureLayout(siblings);

    await animate(record.el, { opacity: [1, 0], x: [0, 28], scale: [1, 0.94] }, { duration: 180, easing: 'easeInCubic' });
    record.el.remove();
    this.records.delete(id);

    playFlip(snapshot, siblings, { spring: 'snappy' });
  }

  dismissAll(): void {
    for (const id of Array.from(this.records.keys())) {
      this.dismiss(id);
    }
  }

  private renderToastContent(el: HTMLDivElement, id: string, opts: ToastOptions) {
    el.innerHTML = '';
    const dot = document.createElement('span');
    dot.className = 'dot';
    el.appendChild(dot);

    const content = document.createElement('div');
    content.className = 'content';
    if (opts.title) {
      const title = document.createElement('div');
      title.className = 'title';
      title.textContent = opts.title;
      content.appendChild(title);
    }
    if (opts.description) {
      const desc = document.createElement('div');
      desc.className = 'desc';
      desc.textContent = opts.description;
      content.appendChild(desc);
    }
    el.appendChild(content);

    const actions = document.createElement('div');
    actions.className = 'actions';
    if (opts.action) {
      const btn = document.createElement('button');
      btn.className = 'action-btn';
      btn.type = 'button';
      btn.textContent = opts.action.label;
      btn.addEventListener('click', () => {
        opts.action?.onClick();
        this.dismiss(id);
      });
      actions.appendChild(btn);
    }
    const closeBtn = document.createElement('button');
    closeBtn.className = 'dismiss-btn';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Dismiss');
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', () => this.dismiss(id));
    actions.appendChild(closeBtn);
    el.appendChild(actions);
  }
}

function getOrCreateToastHost(): KineToastHostElement | null {
  if (typeof document === 'undefined') return null;
  if (typeof customElements !== 'undefined' && !customElements.get('kine-toast-host')) {
    customElements.define('kine-toast-host', KineToastHostElement);
  }
  let host = document.querySelector('kine-toast-host') as KineToastHostElement | null;
  if (!host) {
    host = document.createElement('kine-toast-host') as KineToastHostElement;
    document.body.appendChild(host);
  }
  return host;
}

export interface ToastApi {
  (messageOrOptions: string | ToastOptions): string;
  success(title: string, description?: string): string;
  error(title: string, description?: string): string;
  warning(title: string, description?: string): string;
  info(title: string, description?: string): string;
  loading(title: string, description?: string): string;
  dismiss(id?: string): void;
  promise<T>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: string | ((data: T) => string);
      error: string | ((err: unknown) => string);
    }
  ): Promise<T>;
}

/**
 * Ergonomic SPA toast notification API with automatic host mounting and Promise tracking.
 */
export const toast: ToastApi = Object.assign(
  (messageOrOptions: string | ToastOptions): string => {
    const host = getOrCreateToastHost();
    return host ? host.show(messageOrOptions) : '';
  },
  {
    success(title: string, description?: string) {
      return toast({ title, description, type: 'success' });
    },
    error(title: string, description?: string) {
      return toast({ title, description, type: 'error' });
    },
    warning(title: string, description?: string) {
      return toast({ title, description, type: 'warning' });
    },
    info(title: string, description?: string) {
      return toast({ title, description, type: 'info' });
    },
    loading(title: string, description?: string) {
      return toast({ title, description, type: 'loading', duration: Infinity });
    },
    dismiss(id?: string) {
      const host = getOrCreateToastHost();
      if (!host) return;
      if (id) host.dismiss(id);
      else host.dismissAll();
    },
    async promise<T>(
      promise: Promise<T>,
      messages: {
        loading: string;
        success: string | ((data: T) => string);
        error: string | ((err: unknown) => string);
      }
    ): Promise<T> {
      const host = getOrCreateToastHost();
      const id = host ? host.show({ title: messages.loading, type: 'loading', duration: Infinity }) : '';
      try {
        const result = await promise;
        const successText = typeof messages.success === 'function' ? messages.success(result) : messages.success;
        host?.update(id, { title: successText, type: 'success', duration: 3500 });
        return result;
      } catch (err) {
        const errorText = typeof messages.error === 'function' ? messages.error(err) : messages.error;
        host?.update(id, { title: errorText, type: 'error', duration: 4500 });
        throw err;
      }
    },
  }
);
