import {
  animate,
  draggable,
  flip,
  magnetic,
  ripple,
  scrollProgress,
  stagger,
  tilt,
  timeline,
  type SpringPreset,
} from 'kine';
import { createPresence, createRouteProgress, createRouteTransition } from 'kine/spa';
import {
  toast,
  type KineCommandElement,
  type KineDrawerElement,
  type KineModalElement,
} from 'kine/components';

// 1. Scroll reading progress bar
const scrollBar = document.getElementById('scroll-bar')!;
scrollProgress((p) => {
  scrollBar.style.transform = `scaleX(${p})`;
});

// 2. Top SPA route loader
const routeProgress = createRouteProgress();
document.getElementById('hero-cta')?.addEventListener('click', () => {
  routeProgress.start();
  setTimeout(() => routeProgress.done(), 900);
});

// 3. Magnetic + ripple hero buttons
document.querySelectorAll<HTMLElement>('.magnetic-target').forEach((btn) => {
  magnetic(btn, { strength: 0.3, maxOffset: 16 });
  ripple(btn);
});

// 4. Spring playground + draggable puck
const puck = document.getElementById('spring-puck')!;
draggable(puck, { snapBack: true, spring: 'bouncy' });

let puckSide = 1;
document.querySelectorAll<HTMLButtonElement>('#spring-presets button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = (btn.dataset.preset as SpringPreset) || 'snappy';
    puckSide *= -1;
    animate(puck, { x: puckSide * 90, rotate: puckSide * 18 }, { spring: preset });
  });
});

// 5. Scrubbable timeline
const scrubber = document.getElementById('tl-scrubber') as HTMLInputElement;
const tl = timeline({
  onUpdate: (p) => {
    scrubber.value = String(Math.round(p * 100));
  },
}).add(
  '.tl-bar',
  { x: [0, 180], scaleX: [1, 2.2], opacity: [0.45, 1] },
  { duration: 600, delay: stagger(80), easing: 'easeOutExpo' }
);

document.getElementById('tl-play')?.addEventListener('click', () => tl.play());
document.getElementById('tl-reverse')?.addEventListener('click', () => tl.reverse());
scrubber.addEventListener('input', () => {
  tl.pause();
  tl.seek(Number(scrubber.value) / 100, true);
});

// 6. FLIP grid + Presence list
const flipGrid = document.getElementById('flip-grid')!;
const presence = createPresence(flipGrid, { preset: 'pop' });
let taskCounter = 6;
const initialTasks = [
  { id: 1, title: 'Auth API', tag: 'Backend' },
  { id: 2, title: 'Spring Modal', tag: 'UI' },
  { id: 3, title: 'FLIP Reflow', tag: 'Motion' },
  { id: 4, title: 'Edge Cache', tag: 'Infra' },
  { id: 5, title: 'Cmd+K Palette', tag: 'SPA' },
  { id: 6, title: 'Toast Queue', tag: 'UX' },
];

function createTaskCard(id: number, title: string, tag: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'flip-item';
  el.dataset.kineId = `task-${id}`;
  el.innerHTML = `<span class="flip-badge">${tag}</span><strong>${title}</strong><span class="muted">#${id}</span>`;
  return el;
}

initialTasks.forEach((t) => flipGrid.appendChild(createTaskCard(t.id, t.title, t.tag)));

document.getElementById('flip-shuffle')?.addEventListener('click', () => {
  flip('.flip-item', () => {
    const nodes = Array.from(flipGrid.children);
    for (let i = nodes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nodes[i], nodes[j]] = [nodes[j], nodes[i]];
    }
    nodes.forEach((n) => flipGrid.appendChild(n));
  });
});

document.getElementById('flip-add')?.addEventListener('click', () => {
  const id = ++taskCounter;
  const tags = ['API', 'SPA', 'Motion', 'Edge', 'DB'];
  const el = createTaskCard(id, `Optimistic Item`, tags[id % tags.length]);
  presence.mount(el, 'prepend');
});

document.getElementById('flip-remove')?.addEventListener('click', () => {
  const first = flipGrid.firstElementChild as HTMLElement | null;
  if (first) presence.unmount(first);
});

// 7. SPA Route Transitions
const outlet = document.getElementById('route-outlet')!;
const router = createRouteTransition(outlet, { preset: 'slide-left' });
const routes: Record<string, string> = {
  dashboard: '<strong>Dashboard Route</strong><p class="muted" style="margin:6px 0 0">Live telemetry, active workers, and deployment health.</p>',
  analytics: '<strong>Analytics Route</strong><p class="muted" style="margin:6px 0 0">Conversion funnels, Web Vitals, and cohort retention.</p>',
  settings: '<strong>Settings Route</strong><p class="muted" style="margin:6px 0 0">SSO providers, webhooks, and billing alerts.</p>',
};
outlet.innerHTML = routes.dashboard;

document.querySelectorAll<HTMLButtonElement>('.route-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.route ?? 'dashboard';
    router.navigate(() => {
      outlet.innerHTML = routes[key] ?? routes.dashboard;
    });
  });
});

// 8. Modal, Drawer, Dropdown, Toasts, Skeleton
const modal = document.getElementById('demo-modal') as KineModalElement;
const drawer = document.getElementById('demo-drawer') as KineDrawerElement;

document.getElementById('hero-modal')?.addEventListener('click', () => modal.open());
document.getElementById('modal-cancel')?.addEventListener('click', () => modal.close());
document.getElementById('modal-confirm')?.addEventListener('click', () => {
  modal.close();
  toast.success('Deployment triggered', 'Production build #418 is rolling out.');
});

document.getElementById('open-drawer-right')?.addEventListener('click', () => {
  drawer.setAttribute('side', 'right');
  drawer.open();
});
document.getElementById('open-drawer-bottom')?.addEventListener('click', () => {
  drawer.setAttribute('side', 'bottom');
  drawer.open();
});

document.querySelectorAll<HTMLButtonElement>('.menu-item').forEach((item) => {
  item.addEventListener('click', () => {
    toast.info(`Selected: ${item.textContent}`);
  });
});

const simulateMutation = () =>
  toast.promise(
    new Promise<string>((resolve) => setTimeout(() => resolve('Synced 42 records'), 1100)),
    {
      loading: 'Saving changes to API...',
      success: (msg) => msg,
      error: 'Sync failed',
    }
  );

document.getElementById('hero-toast')?.addEventListener('click', simulateMutation);
document.getElementById('toast-promise')?.addEventListener('click', simulateMutation);
document.getElementById('toast-success')?.addEventListener('click', () =>
  toast.success('Changes saved', 'Your workspace settings are live.')
);
document.getElementById('toast-error')?.addEventListener('click', () =>
  toast.error('Rate limit exceeded', 'Retry automatically in 15 seconds.')
);

let showingSkeleton = true;
const skeletonBox = document.getElementById('skeleton-box')!;
const skeletonMarkup = skeletonBox.innerHTML;
document.getElementById('toggle-skeleton')?.addEventListener('click', () => {
  showingSkeleton = !showingSkeleton;
  if (showingSkeleton) {
    skeletonBox.innerHTML = skeletonMarkup;
  } else {
    skeletonBox.innerHTML = `
      <div style="padding:12px;border-radius:10px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.3)">
        <strong>Hydrated User Profile</strong>
        <p class="muted" style="margin:4px 0 0">Loaded smoothly from API with zero layout shift.</p>
      </div>`;
    animate(skeletonBox.firstElementChild, { opacity: [0, 1], y: [8, 0] }, { duration: 240 });
  }
});

// 9. Command Palette (Ctrl+K / Cmd+K)
const cmd = document.getElementById('demo-command') as KineCommandElement;
cmd.items = [
  { id: 'modal', label: 'Open Spring Modal', group: 'Components', shortcut: 'M', onSelect: () => modal.open() },
  { id: 'drawer', label: 'Open Slide-Over Drawer', group: 'Components', shortcut: 'D', onSelect: () => drawer.open() },
  { id: 'toast', label: 'Run Async Promise Toast', group: 'SPA Actions', shortcut: 'T', onSelect: () => simulateMutation() },
  { id: 'progress', label: 'Trigger Top Route Progress Bar', group: 'SPA Actions', onSelect: () => { routeProgress.start(); setTimeout(() => routeProgress.done(), 800); } },
  { id: 'physics', label: 'Jump to Spring Physics', group: 'Navigation', onSelect: () => document.getElementById('physics')?.scrollIntoView({ behavior: 'smooth' }) },
  { id: 'flip', label: 'Jump to FLIP Layout Grid', group: 'Navigation', onSelect: () => document.getElementById('flip')?.scrollIntoView({ behavior: 'smooth' }) },
];
document.getElementById('open-cmd-btn')?.addEventListener('click', () => cmd.open());

// 10. 3D Tilt & Ripple cards
document.querySelectorAll<HTMLElement>('.tilt-card').forEach((card) => {
  tilt(card, { maxTilt: 10, scale: 1.02 });
  ripple(card, { color: '#818cf8', opacity: 0.25 });
});
