import { beforeEach, describe, expect, it } from 'vitest';
import { configure, flip } from '../src/index';
import {
  animateEnter,
  animateExit,
  createPresence,
  createRouteProgress,
  createRouteTransition,
} from '../src/spa/index';
import {
  registerKineComponents,
  toast,
  type KineAccordionItemElement,
  type KineCommandElement,
  type KineDrawerElement,
  type KineDropdownElement,
  type KineModalElement,
  type KineTabsElement,
} from '../src/components/index';

describe('SPA Utilities & FLIP', () => {
  beforeEach(() => {
    // Use instant resolution for deterministic fast unit tests of async lifecycles
    configure({ reducedMotion: 'always' });
    document.body.innerHTML = '';
    registerKineComponents();
  });

  it('animates element enter and removes on exit', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);

    await animateEnter(el, { preset: 'fade-up' });
    expect(el.style.opacity).toBe('1');

    await animateExit(el, { preset: 'fade-up', remove: true });
    expect(el.isConnected).toBe(false);
  });

  it('mounts and unmounts list items via createPresence()', async () => {
    const list = document.createElement('div');
    document.body.appendChild(list);
    const presence = createPresence(list);

    const item1 = document.createElement('div');
    const item2 = document.createElement('div');
    await presence.mount(item1);
    await presence.mount(item2, 'prepend');

    expect(list.firstElementChild).toBe(item2);
    expect(list.children.length).toBe(2);

    await presence.unmount(item2);
    expect(list.children.length).toBe(1);
    expect(list.firstElementChild).toBe(item1);
  });

  it('runs FLIP mutation cleanly', async () => {
    const wrap = document.createElement('div');
    const a = document.createElement('div');
    const b = document.createElement('div');
    a.className = 'card';
    b.className = 'card';
    wrap.append(a, b);
    document.body.appendChild(wrap);

    await flip('.card', () => {
      wrap.appendChild(a);
    });
    expect(wrap.lastElementChild).toBe(a);
  });

  it('transitions SPA route outlet content', async () => {
    const outlet = document.createElement('main');
    outlet.textContent = 'Home';
    document.body.appendChild(outlet);

    const router = createRouteTransition(outlet, { preset: 'fade' });
    await router.navigate(() => {
      outlet.textContent = 'Dashboard';
    });
    expect(outlet.textContent).toBe('Dashboard');
  });

  it('controls top route progress bar lifecycle', async () => {
    const progress = createRouteProgress();
    progress.start();
    expect(progress.active).toBe(true);
    expect(document.querySelector('[data-kine-progress]')).not.toBeNull();

    progress.set(0.6);
    expect(progress.value).toBe(0.6);

    await progress.done();
    expect(progress.active).toBe(false);
    progress.destroy();
    expect(document.querySelector('[data-kine-progress]')).toBeNull();
  });
});

describe('Kine Web Components', () => {
  beforeEach(() => {
    configure({ reducedMotion: 'always' });
    document.body.innerHTML = '';
    registerKineComponents();
  });

  it('opens and closes <kine-modal> and <kine-drawer>', async () => {
    const modal = document.createElement('kine-modal') as KineModalElement;
    document.body.appendChild(modal);
    expect(modal.isOpen).toBe(false);
    await modal.open();
    expect(modal.isOpen).toBe(true);
    await modal.close();
    expect(modal.isOpen).toBe(false);

    const drawer = document.createElement('kine-drawer') as KineDrawerElement;
    drawer.setAttribute('side', 'left');
    document.body.appendChild(drawer);
    await drawer.open();
    expect(drawer.isOpen).toBe(true);
    await drawer.close();
    expect(drawer.isOpen).toBe(false);
  });

  it('tracks async promises with toast.promise()', async () => {
    const result = await toast.promise(Promise.resolve('OK'), {
      loading: 'Loading...',
      success: (v) => `Done: ${v}`,
      error: 'Failed',
    });
    expect(result).toBe('OK');
    const host = document.querySelector('kine-toast-host');
    expect(host).not.toBeNull();
    expect(host?.shadowRoot?.textContent).toContain('Done: OK');
    toast.dismiss();
  });

  it('switches panels in <kine-tabs> and collapses <kine-accordion-item>', async () => {
    document.body.innerHTML = `
      <kine-tabs id="t">
        <button slot="tab">One</button>
        <button slot="tab">Two</button>
        <div slot="panel">Panel 1</div>
        <div slot="panel">Panel 2</div>
      </kine-tabs>
      <kine-accordion>
        <kine-accordion-item id="acc"><span slot="title">Q1</span>Answer</kine-accordion-item>
      </kine-accordion>
    `;

    const tabs = document.getElementById('t') as KineTabsElement;
    tabs.select(1);
    const tabBtns = tabs.querySelectorAll('[slot="tab"]');
    expect(tabBtns[1].getAttribute('aria-selected')).toBe('true');

    const acc = document.getElementById('acc') as KineAccordionItemElement;
    await acc.expand();
    expect(acc.isOpen).toBe(true);
    await acc.collapse();
    expect(acc.isOpen).toBe(false);
  });

  it('toggles <kine-dropdown> and filters <kine-command> items', async () => {
    const dd = document.createElement('kine-dropdown') as KineDropdownElement;
    document.body.appendChild(dd);
    await dd.open();
    expect(dd.isOpen).toBe(true);
    await dd.close();
    expect(dd.isOpen).toBe(false);

    const cmd = document.createElement('kine-command') as KineCommandElement;
    document.body.appendChild(cmd);
    let selected = '';
    cmd.items = [
      { id: '1', label: 'Deploy App', onSelect: () => { selected = 'deploy'; } },
      { id: '2', label: 'Open Billing', onSelect: () => { selected = 'billing'; } },
    ];
    await cmd.open();
    expect(cmd.isOpen).toBe(true);
    const input = cmd.shadowRoot!.querySelector('input')!;
    input.value = 'billing';
    input.dispatchEvent(new Event('input'));
    const options = cmd.shadowRoot!.querySelectorAll('.item');
    expect(options.length).toBe(1);
    (options[0] as HTMLButtonElement).click();
    expect(selected).toBe('billing');
    expect(cmd.isOpen).toBe(false);
  });
});
