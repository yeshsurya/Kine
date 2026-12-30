import { KineRevealElement, KineStaggerElement } from './reveal';
import { KineModalElement } from './modal';
import { KineDrawerElement } from './drawer';
import { KineToastHostElement, toast } from './toast';
import { KineTabsElement } from './tabs';
import { KineAccordionElement, KineAccordionItemElement } from './accordion';
import { KineDropdownElement } from './dropdown';
import { KineCounterElement } from './counter';
import { KineSkeletonElement } from './skeleton';
import { KineCommandElement } from './command';

const COMPONENT_REGISTRY: Record<string, CustomElementConstructor> = {
  'kine-reveal': KineRevealElement,
  'kine-stagger': KineStaggerElement,
  'kine-modal': KineModalElement,
  'kine-drawer': KineDrawerElement,
  'kine-toast-host': KineToastHostElement,
  'kine-tabs': KineTabsElement,
  'kine-accordion': KineAccordionElement,
  'kine-accordion-item': KineAccordionItemElement,
  'kine-dropdown': KineDropdownElement,
  'kine-counter': KineCounterElement,
  'kine-skeleton': KineSkeletonElement,
  'kine-command': KineCommandElement,
};

/**
 * Register all Kine Web Components in the browser's CustomElementRegistry.
 * Safe to call multiple times or in SSR environments.
 */
export function registerKineComponents(): void {
  if (typeof customElements === 'undefined') return;
  for (const [tag, ctor] of Object.entries(COMPONENT_REGISTRY)) {
    if (!customElements.get(tag)) {
      customElements.define(tag, ctor);
    }
  }
}

// Auto-register when imported in a browser context
registerKineComponents();

export {
  KineRevealElement,
  KineStaggerElement,
  KineModalElement,
  KineDrawerElement,
  KineToastHostElement,
  KineTabsElement,
  KineAccordionElement,
  KineAccordionItemElement,
  KineDropdownElement,
  KineCounterElement,
  KineSkeletonElement,
  KineCommandElement,
  toast,
};

export type { DrawerSide } from './drawer';
export type { ToastApi, ToastOptions, ToastPosition, ToastType } from './toast';
export type { CommandItem } from './command';
