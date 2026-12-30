<div align="center">

<a href="https://github.com/yeshsurya/Kine">
  <img src="./assets/banner.svg" alt="Kine — Physics-Driven Web Animation Framework & SPA Component Suite" width="100%" />
</a>

<br />

[![CI](https://github.com/yeshsurya/Kine/actions/workflows/ci.yml/badge.svg)](https://github.com/yeshsurya/Kine/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-10B981?style=flat)](#modular-architecture)
[![Bundle](https://img.shields.io/badge/Formats-ESM%20%2B%20CJS%20%2B%20DTS-6366F1?style=flat)](#modular-architecture)
[![A11y](https://img.shields.io/badge/A11y-Reduced%20Motion%20First-22D3EE?style=flat)](#accessibility-config)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat)](./LICENSE)

<p align="center">
  <strong>Analytical spring physics, choreographed timelines, FLIP layout engine, scroll &amp; gesture primitives, SPA view transitions, 12 drop-in Web Components, and React bindings — all in one zero-dependency TypeScript package.</strong>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> &nbsp;&middot;&nbsp;
  <a href="#modular-architecture">Modules</a> &nbsp;&middot;&nbsp;
  <a href="#interactive-recipes">Recipes</a> &nbsp;&middot;&nbsp;
  <a href="#spa-web-components">SPA Components</a> &nbsp;&middot;&nbsp;
  <a href="#react-bindings">React</a> &nbsp;&middot;&nbsp;
  <a href="#interactive-playground">Playground</a>
</p>

</div>

---

## ✨ Why Kine?

Modern SPAs need more than keyframes — they need **interruptible spring physics**, **smooth layout reflows when data changes**, **unmount transitions**, **optimistic list animations**, and **accessible animated UI components** that don't lock you into a single framework.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ Analytical Spring Physics</h3>
      Exact damped harmonic oscillator math (underdamped, critical, overdamped) with <strong>velocity-preserving interruption</strong> — retarget mid-flight with zero jank.
    </td>
    <td width="50%" valign="top">
      <h3>🧩 Built for Full-Stack SPAs</h3>
      Mount/unmount <code>Presence</code>, View Transitions API with automatic fallback, NProgress-style route loader, and <code>toast.promise()</code> for API mutations.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📐 FLIP Layout Engine</h3>
      Smoothly animate list reorders, kanban moves, filters, and shared-element morphs (<code>data-kine-id</code>) in one function call.
    </td>
    <td width="50%" valign="top">
      <h3>🌐 Framework-Agnostic + React</h3>
      12 Shadow DOM Web Components work anywhere (HTML, React, Vue, Svelte, Astro, HTMX) — plus native React hooks &amp; components under <code>kine/react</code>.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🎬 Scrubbable Timelines</h3>
      Fluent sequencing, overlaps (<code>"-=150"</code>, <code>"&lt;"</code>), named labels, <code>stagger()</code> from center/edges, play, pause, reverse, and direct progress seeking.
    </td>
    <td width="50%" valign="top">
      <h3>♿ Accessibility First</h3>
      Automatically respects <code>prefers-reduced-motion</code> across every tween, spring, timeline, FLIP transition, and UI component.
    </td>
  </tr>
</table>

---

<a id="modular-architecture"></a>
## 📦 Modular Architecture

Import only what you need — every subpath is tree-shakeable with full TypeScript definitions:

```mermaid
flowchart LR
    Core["kine<br/>Springs · Tweens · Timelines<br/>FLIP · Scroll · Gestures"]
    SPA["kine/spa<br/>Presence · Route Transitions<br/>Top Progress Bar"]
    WC["kine/components<br/>12 Shadow DOM Web Components<br/>+ toast() API"]
    React["kine/react<br/>Hooks & Motion Wrappers"]

    Core --> SPA
    Core --> WC
    SPA --> React
    Core --> React
```

| Entrypoint | Purpose | Key Exports |
| :--- | :--- | :--- |
| **`kine`** | Core animation, physics, layout, scroll & gesture engine | `animate`, `animateValue`, `timeline`, `stagger`, `flip`, `inView`, `reveal`, `scrollProgress`, `parallax`, `magnetic`, `tilt`, `draggable`, `ripple`, `easings`, `cubicBezier` |
| **`kine/spa`** | Full-stack SPA lifecycle & navigation motion | `animateEnter`, `animateExit`, `createPresence`, `transitionView`, `createRouteTransition`, `createRouteProgress` |
| **`kine/components`** | Drop-in, themeable Custom Elements (zero dependencies) | `<kine-modal>`, `<kine-drawer>`, `<kine-tabs>`, `<kine-accordion>`, `<kine-dropdown>`, `<kine-command>`, `<kine-toast-host>`, `toast`, `<kine-counter>`, `<kine-skeleton>`, `<kine-reveal>`, `<kine-stagger>` |
| **`kine/react`** | Optional React 18+ hooks & declarative wrappers | `useAnimate`, `useSpring`, `useInView`, `useScrollProgress`, `useFlip`, `<KineMotion>`, `<KinePresence>` |

---

<a id="quick-start"></a>
## 🚀 Quick Start

```bash
npm install kine
```

Or try the **interactive playground** straight from source:

```bash
git clone https://github.com/yeshsurya/Kine.git
cd Kine
npm install
npm run dev
```

### Your First 10 Lines of Kine

```ts
import { animate, stagger } from 'kine';
import { toast } from 'kine/components';

// 1. Staggered spring entrance — awaitable!
await animate('.feature-card', { opacity: [0, 1], y: [24, 0] }, {
  spring: 'snappy',
  delay: stagger(65, { from: 'center' }),
});

// 2. Promise-tracked toast for full-stack API calls
await toast.promise(fetch('/api/deploy', { method: 'POST' }), {
  loading: 'Deploying build...',
  success: 'Live on edge!',
  error: 'Deployment failed',
});
```

---

<a id="interactive-recipes"></a>
## 🎨 Interactive Recipes

### 1. Spring Physics & Mid-Flight Interruption

Kine tracks per-element, per-property velocity automatically. Triggering a new animation mid-flight hands over current position **and momentum** straight into the next spring:

```ts
import { animate } from 'kine';

// Built-in presets: 'default' | 'snappy' | 'gentle' | 'bouncy' | 'stiff' | 'wobbly' | 'molasses'
animate('.pill', { x: 240, scale: 1.05 }, { spring: 'bouncy' });

// Perceptual spring (duration + bounce) or physical stiffness/damping/mass
animate('.card', { y: 0, opacity: 1 }, {
  spring: { duration: 480, bounce: 0.25 },
});
```

<details>
<summary><strong>🎬 Choreographed Timelines &amp; Scrubbing</strong></summary>

```ts
import { timeline, stagger } from 'kine';

const intro = timeline({ defaults: { easing: 'easeOutExpo' } })
  .add('.nav', { y: [-24, 0], opacity: [0, 1] }, { duration: 360 })
  .add('.hero-title', { y: [28, 0], opacity: [0, 1] }, { duration: 460 }, '-=180')
  .label('cards')
  .add('.kpi-card', { y: [20, 0], opacity: [0, 1] }, {
    duration: 420,
    delay: stagger(70, { from: 'first' }),
  }, 'cards')
  .call(() => console.log('Hero sequence finished!'));

intro.play();       // Start playback
intro.pause();      // Pause anywhere
intro.reverse();    // Reverse smoothly
intro.seek(0.5, true); // Scrub directly to 50% progress
```

</details>

<details>
<summary><strong>📐 FLIP Layout Reflow &amp; Optimistic SPA Lists</strong></summary>

```ts
import { flip } from 'kine';
import { createPresence } from 'kine/spa';

// Reorder / shuffle / filter DOM nodes with spring physics
await flip('.kanban-card', () => {
  doneColumn.prepend(activeCard);
}, { spring: 'snappy' });

// Animated mount & unmount with automatic sibling FLIP reflow
const feed = createPresence(document.querySelector('#activity-feed')!, {
  preset: 'pop', // 'fade' | 'fade-up' | 'fade-down' | 'slide-left' | 'slide-right' | 'scale' | 'pop' | 'blur' | 'collapse'
});

await feed.mount(newCard, 'prepend');
await feed.unmount(deletedCard);
```

</details>

<details>
<summary><strong>🧭 SPA Route Transitions &amp; Top Progress Bar</strong></summary>

```ts
import { createRouteProgress, createRouteTransition } from 'kine/spa';

const progress = createRouteProgress({
  color: 'linear-gradient(90deg, #6366f1, #22d3ee)',
  height: 3,
});

const router = createRouteTransition(document.querySelector('#outlet')!, {
  preset: 'slide-left', // Uses native View Transitions API when enabled, with seamless Kine fallback
});

async function navigateTo(path: string) {
  progress.start();
  const html = await fetchRoute(path);
  await router.navigate(() => {
    document.querySelector('#outlet')!.innerHTML = html;
  });
  await progress.done();
}
```

</details>

<details>
<summary><strong>🖱️ Scroll Triggers &amp; Tactile Gestures</strong></summary>

```ts
import { inView, reveal, scrollProgress, parallax, magnetic, tilt, draggable, ripple } from 'kine';

// Scroll progress reading bar
scrollProgress((p) => {
  progressBar.style.transform = `scaleX(${p})`;
});

// Reveal on scroll + parallax layers
reveal('.section-card', { preset: 'fade-up', once: true });
parallax('.hero-orb', { distance: 48 });

// Interactive physics micro-interactions
magnetic(ctaButton, { strength: 0.35, spring: 'bouncy' });
tilt(pricingCard, { maxTilt: 10, scale: 1.02 }); // Exposes --kine-glare-x & --kine-glare-y
draggable(puckEl, { snapBack: true, spring: 'bouncy' });
ripple(actionButton, { color: '#818cf8' });
```

</details>

---

<a id="spa-web-components"></a>
## 🧩 SPA Web Components

Import `kine/components` once to auto-register all 12 custom elements. They encapsulate styles in Shadow DOM and expose **CSS custom properties** for effortless dark/light theming.

| Component | Description | Key Attributes / API |
| :--- | :--- | :--- |
| `<kine-modal>` | Spring dialog with backdrop blur, Escape close & focus restore | `open`, `close-on-backdrop`, `.open()`, `.close()`, `kine-open` / `kine-close` |
| `<kine-drawer>` | Slide-over sheet from any screen edge | `side="right \| left \| top \| bottom"`, `.open()`, `.close()` |
| `<kine-toast-host>` | Stacked notifications with FLIP reflow & hover pause | `position="bottom-right \| top-right \| top-center \| bottom-center"` + `toast()` / `toast.promise()` |
| `<kine-tabs>` | Accessible tablist with spring-sliding active pill & arrow keys | `active`, `slot="tab"`, `slot="panel"`, `.select(idx)`, `kine-tab-change` |
| `<kine-accordion>` | Smooth `height: auto` collapsible sections | `mode="single \| multiple"`, `<kine-accordion-item open>` |
| `<kine-dropdown>` | Spring-animated popover menu with outside-click dismiss | `align="left \| right"`, `slot="trigger"`, `.toggle()` |
| `<kine-command>` | `Ctrl+K` / `Cmd+K` fuzzy-filtered command palette | `items`, `placeholder`, `shortcut="false"`, `kine-command-select` |
| `<kine-counter>` | Viewport-triggered KPI / analytics counter | `to`, `from`, `prefix`, `suffix`, `decimals`, `duration`, `.replay()` |
| `<kine-skeleton>` | Shimmering async loading placeholder | `variant="rect \| circle \| text"`, `width`, `height`, `lines` |
| `<kine-reveal>` | Declarative scroll reveal wrapper | `preset="fade-up \| zoom \| blur \| ..."`, `delay`, `duration`, `once` |
| `<kine-stagger>` | Auto-staggers child elements when scrolled into view | `step`, `from="first \| last \| center \| edges"`, `duration` |

```html
<!-- Declarative HTML — works in React, Vue, Svelte, Astro, HTMX, or Vanilla JS -->
<kine-tabs>
  <button slot="tab">Overview</button>
  <button slot="tab">Deployments</button>
  <button slot="tab">API Keys</button>

  <div slot="panel">Live service health &amp; metrics.</div>
  <div slot="panel">3 production builds active.</div>
  <div slot="panel">Scoped token management.</div>
</kine-tabs>

<kine-accordion mode="single">
  <kine-accordion-item open>
    <span slot="title">Does Kine animate height: auto?</span>
    Yes — Kine measures natural dimensions cleanly with zero layout flicker.
  </kine-accordion-item>
</kine-accordion>

<kine-counter to="48920" prefix="$" duration="1200"></kine-counter>
<kine-command id="cmd"></kine-command>
```

### Theming via CSS Custom Properties

```css
kine-modal {
  --kine-modal-bg: #0f172a;
  --kine-modal-border: rgba(148, 163, 184, 0.2);
  --kine-modal-radius: 18px;
}

kine-tabs {
  --kine-tabs-indicator: rgba(99, 102, 241, 0.25);
  --kine-tabs-indicator-border: rgba(129, 140, 248, 0.6);
}

kine-toast-host {
  --kine-toast-bg: #111827;
}
```

---

<a id="react-bindings"></a>
## ⚛️ React Bindings

```tsx
import { useState } from 'react';
import { KineMotion, KinePresence, useFlip, useSpring } from 'kine/react';

export function Dashboard({ items }: { items: string[] }) {
  const [visible, setVisible] = useState(true);
  const [count, setCount] = useState(120);
  const animatedCount = useSpring(count, 'snappy');
  const [listRef] = useFlip([items], { spring: 'snappy' });

  return (
    <section>
      <KineMotion
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ spring: 'snappy' }}
      >
        <h2>Active Users: {Math.round(animatedCount)}</h2>
      </KineMotion>

      <KinePresence show={visible} preset="scale">
        <div ref={listRef}>
          {items.map((item) => (
            <div key={item}>{item}</div>
          ))}
        </div>
      </KinePresence>
    </section>
  );
}
```

---

<a id="accessibility-config"></a>
## ♿ Accessibility & Global Config

```ts
import { configure } from 'kine';

configure({
  reducedMotion: 'respect', // 'respect' | 'always' | 'never'
  defaultDuration: 350,
  defaultEasing: 'easeOutCubic',
  timeScale: 1,             // Set 0.25 for slow-motion motion debugging!
});
```

---

<a id="interactive-playground"></a>
## 🧪 Interactive Playground & Development

The repo ships with a full Vite playground in [`demo/`](./demo) showcasing every primitive and SPA component live:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Launch the interactive Vite showcase playground |
| `npm run test` | Run the Vitest + jsdom unit & component test suite |
| `npm run typecheck` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Bundle ESM, CJS, and `.d.ts` outputs via `tsup` |
| `npm run check` | Run typecheck, tests, and production build end-to-end |

---

<div align="center">

Built with precision &amp; physics by **[yeshsurya](https://github.com/yeshsurya)** &middot; Released under the **[MIT License](./LICENSE)**

</div>
