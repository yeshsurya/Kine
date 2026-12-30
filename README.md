# Kine

> A lightweight, zero-dependency, physics-driven web animation framework and drop-in SPA component suite.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

**Kine** combines an analytical spring-physics & tween engine, scrubbable timelines, FLIP layout transitions, scroll & gesture primitives, SPA route/presence utilities, framework-agnostic Web Components, and React bindings — all tree-shakeable and built with `prefers-reduced-motion` accessibility first.

---

## Features

- **Core Motion Engine (`kine`)**
  - Analytical damped harmonic oscillator **spring physics** (`snappy`, `bouncy`, `gentle`, `stiff`, `wobbly`, `molasses`, or custom `{ stiffness, damping, mass }` / `{ duration, bounce }`) with **velocity-preserving mid-flight interruption**.
  - 27 built-in **easing curves**, CSS `cubicBezier()`, and `steps()`.
  - Independent CSS transform channels (`x`, `y`, `z`, `scale`, `rotate`, `rotateX/Y`, `skewX/Y`, `perspective`), color interpolation (`#hex`, `rgb`, `hsl`), structured CSS filters (`blur()`), and `height: 'auto'` animation.
  - Fluent **`timeline()`** choreographer with labels, relative overlaps (`"-=150"`, `"+=80"`, `"<"`), playback controls, and **`stagger()`** (`first`, `last`, `center`, `edges`, index).
  - **FLIP Layout Engine** (`flip()`, `captureLayout()`, `playFlip()`) for smooth list reorders, filters, and shared-element transitions (`data-kine-id`).
  - **Scroll & Viewport** (`inView()`, `reveal()`, `scrollProgress()`, `parallax()`).
  - **Gestures & Micro-Interactions** (`magnetic()`, `tilt()`, `draggable()`, `ripple()`).
- **Full-Stack SPA Utilities (`kine/spa`)**
  - **Presence & Optimistic Lists**: `animateEnter()`, `animateExit()`, and `createPresence()` for mount/unmount transitions with automatic sibling FLIP reflow.
  - **Route / View Transitions**: `transitionView()` (uses native View Transitions API with automatic Kine fallback) & `createRouteTransition()`.
  - **Route Progress Bar**: `createRouteProgress()` top-of-page NProgress-style loader.
- **Drop-in Web Components (`kine/components`)** — Works in Plain HTML, React, Vue, Svelte, Angular, Astro, HTMX:
  - `<kine-reveal>` & `<kine-stagger>`
  - `<kine-modal>` (spring dialog, backdrop blur, Escape close, focus restore)
  - `<kine-drawer>` (`left` / `right` / `top` / `bottom` slide-over sheets)
  - `<kine-toast-host>` + `toast()` / `toast.promise()` (FLIP stack reflow, hover pause)
  - `<kine-tabs>` (spring-animated sliding active pill + keyboard navigation)
  - `<kine-accordion>` & `<kine-accordion-item>` (smooth `height: auto` collapse)
  - `<kine-dropdown>` (spring popover menu with outside-click & Escape dismiss)
  - `<kine-counter>` (viewport-triggered KPI / analytics number counter)
  - `<kine-skeleton>` (shimmering loading states: `rect`, `circle`, `text`)
  - `<kine-command>` (`Cmd+K` / `Ctrl+K` fuzzy command palette)
- **React Bindings (`kine/react`)**
  - `useAnimate`, `useSpring`, `useInView`, `useScrollProgress`, `useFlip`
  - `<KineMotion>`, `<KinePresence>`

---

## Installation

```bash
npm install kine
```

Or clone and run the interactive playground locally:

```bash
git clone https://github.com/yeshsurya/Kine.git
cd Kine
npm install
npm run dev
```

---

## Quick Start

### 1. Core Animations & Spring Physics

```ts
import { animate, stagger, timeline } from 'kine';

// Spring physics with velocity-preserving interruption
await animate('.hero-card', { y: [24, 0], opacity: [0, 1] }, { spring: 'snappy' });

// Staggered entrance from center
animate('.grid-item', { opacity: [0, 1], scale: [0.92, 1] }, {
  duration: 420,
  delay: stagger(60, { from: 'center' }),
  easing: 'easeOutExpo',
});

// Choreographed timeline with overlap offsets
const tl = timeline()
  .add('.header', { opacity: [0, 1], y: [-16, 0] }, { duration: 320 })
  .add('.content', { opacity: [0, 1], y: [20, 0] }, { duration: 380 }, '-=140')
  .label('cta')
  .add('.cta-btn', { scale: [0.88, 1], opacity: [0, 1] }, { spring: 'bouncy' }, 'cta');

tl.play();
```

### 2. FLIP Layout & SPA Presence Lists

```ts
import { flip } from 'kine';
import { createPresence, createRouteProgress, createRouteTransition } from 'kine/spa';

// Reorder DOM nodes with spring FLIP animation
await flip('.kanban-card', () => {
  column.prepend(activeCard);
}, { spring: 'snappy' });

// Optimistic SPA list with enter/exit + sibling FLIP reflow
const list = createPresence(document.querySelector('#task-list')!, { preset: 'fade-up' });
await list.mount(newCard, 'prepend');
await list.unmount(oldCard);

// Top-of-page route progress loader
const progress = createRouteProgress();
progress.start();
await fetchData();
await progress.done();

// Router outlet transitions
const router = createRouteTransition(document.querySelector('#outlet')!, { preset: 'slide-left' });
await router.navigate(() => renderPage('/analytics'));
```

### 3. Drop-in SPA Web Components

```ts
import 'kine/components';
import { toast } from 'kine/components';

// Promise-tracked toast for full-stack API mutations
await toast.promise(fetch('/api/deploy', { method: 'POST' }), {
  loading: 'Deploying release...',
  success: 'Deployment live!',
  error: 'Deployment failed',
});
```

```html
<kine-tabs>
  <button slot="tab">Overview</button>
  <button slot="tab">Metrics</button>
  <div slot="panel">Overview content</div>
  <div slot="panel">Metrics content</div>
</kine-tabs>

<kine-modal id="confirm-modal">
  <strong slot="header">Delete workspace?</strong>
  <p>This action cannot be undone.</p>
</kine-modal>

<kine-counter to="48920" prefix="$" duration="1200"></kine-counter>
<kine-command id="cmd-palette"></kine-command>
```

### 4. React Usage

```tsx
import { useState } from 'react';
import { KineMotion, KinePresence, useFlip } from 'kine/react';

export function TaskPanel({ items }: { items: string[] }) {
  const [open, setOpen] = useState(true);
  const [listRef] = useFlip([items], { spring: 'snappy' });

  return (
    <>
      <KineMotion initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ spring: 'snappy' }}>
        <h2>Tasks</h2>
      </KineMotion>

      <KinePresence show={open} preset="scale">
        <div ref={listRef}>
          {items.map((item) => <div key={item}>{item}</div>)}
        </div>
      </KinePresence>
    </>
  );
}
```

---

## Global Configuration & Accessibility

```ts
import { configure } from 'kine';

configure({
  reducedMotion: 'respect', // 'respect' | 'always' | 'never'
  defaultDuration: 350,
  defaultEasing: 'easeOutCubic',
  timeScale: 1, // Set 0.25 for slow-motion debugging
});
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the interactive Vite showcase playground |
| `npm run build` | Build ESM, CJS, and `.d.ts` bundles via `tsup` |
| `npm run test` | Run unit & DOM tests with Vitest |
| `npm run typecheck` | Run TypeScript strict type-checking |
| `npm run check` | Run typecheck, tests, and production build |

## License

MIT &copy; [yeshsurya](https://github.com/yeshsurya)
