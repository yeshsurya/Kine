const SKELETON_STYLES = `
:host {
  --kine-skeleton-base: rgba(255, 255, 255, 0.07);
  --kine-skeleton-highlight: rgba(255, 255, 255, 0.16);
  --kine-skeleton-radius: 8px;
  display: block;
}
.group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.bone {
  position: relative;
  overflow: hidden;
  background: var(--kine-skeleton-base);
  border-radius: var(--kine-skeleton-radius);
}
.bone::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--kine-skeleton-highlight) 50%,
    transparent 100%
  );
  animation: kine-shimmer 1.5s infinite cubic-bezier(0.4, 0, 0.2, 1);
}
@media (prefers-reduced-motion: reduce) {
  .bone::after { animation: none; }
}
@keyframes kine-shimmer {
  100% { transform: translateX(100%); }
}
`;

/**
 * Animated shimmer loading skeleton for SPA async data states (`variant="rect|circle|text"`).
 */
export class KineSkeletonElement extends HTMLElement {
  private containerEl!: HTMLDivElement;

  static get observedAttributes() {
    return ['variant', 'width', 'height', 'lines'];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${SKELETON_STYLES}</style><div class="group" part="group" aria-busy="true" aria-label="Loading"></div>`;
    this.containerEl = shadow.querySelector('.group')!;
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  private render() {
    const variant = this.getAttribute('variant') ?? 'rect';
    const width = this.getAttribute('width') ?? (variant === 'circle' ? '44px' : '100%');
    const height =
      this.getAttribute('height') ??
      (variant === 'circle' ? width : variant === 'text' ? '14px' : '80px');
    const lines = variant === 'text' ? Math.max(1, Number(this.getAttribute('lines') ?? 3)) : 1;

    this.containerEl.innerHTML = '';
    for (let i = 0; i < lines; i++) {
      const bone = document.createElement('div');
      bone.className = 'bone';
      bone.style.height = height;
      bone.style.width = variant === 'text' && lines > 1 && i === lines - 1 ? '68%' : width;
      if (variant === 'circle') {
        bone.style.borderRadius = '9999px';
      }
      this.containerEl.appendChild(bone);
    }
  }
}
