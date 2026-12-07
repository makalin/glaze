import { motion } from '../core/motion.js';
import { rove } from '../core/keys.js';
import { createSpring, stepSpring } from '../physics/spring.js';
import { define, emit, glassProps, mount } from './api.js';

export class GlazeTab extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'tab');
    if (!this.hasAttribute('tabindex')) this.tabIndex = this.hasAttribute('selected') ? 0 : -1;
    if (!this._listening) {
      this._listening = true;
      this.addEventListener('click', () => this._owner()?.select(this));
    }
    this._sync();
  }

  _owner() {
    return this.closest('glaze-tabs');
  }

  _sync() {
    const on = this.hasAttribute('selected');
    this.setAttribute('aria-selected', on ? 'true' : 'false');
    this.tabIndex = on ? 0 : -1;
    const panel = this.getAttribute('panel');
    if (panel) this.setAttribute('aria-controls', panel);
  }
}

export class GlazePanel extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'tabpanel');
    this.tabIndex = 0;
  }
}

export class GlazeTabs extends HTMLElement {
  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const tabs = [...this.querySelectorAll(':scope > glaze-tab')];
      this._track = document.createElement('div');
      this._track.className = 'glaze-track';
      this._lens = document.createElement('div');
      this._lens.className = 'glaze-lens';
      this._lens.setAttribute('aria-hidden', 'true');
      this._track.append(this._lens, ...tabs);
      this.prepend(this._track);
      this._x = createSpring(0, 18, 0.72);
      this._y = createSpring(0, 18, 0.72);
      this._w = createSpring(0, 18, 0.72);
      this._h = createSpring(0, 18, 0.72);
      this._lensGlass = mount(this._lens, () => glassProps(this._lens, { material: 'clear', swell: false, pressable: false, radius: 999 }), (dt) => this._tick(dt));
      rove(this, 'glaze-tab', { axis: 'horizontal', select: true, onSelect: (tab) => this.select(tab) });
      if (!this.querySelector('glaze-tab[selected]')) this.querySelector('glaze-tab')?.setAttribute('selected', '');
    }
    this.select(this.querySelector('glaze-tab[selected]') || this.querySelector('glaze-tab'), false);
  }

  disconnectedCallback() {
    this._lensGlass?.destroy();
    this._lensGlass = null;
    this._built = false;
  }

  select(tab, notify = true) {
    if (!tab) return;
    for (const item of this.querySelectorAll('glaze-tab')) {
      item.toggleAttribute('selected', item === tab);
      item._sync?.();
    }
    for (const panel of this.querySelectorAll('glaze-panel')) {
      panel.hidden = panel.id !== tab.getAttribute('panel');
    }
    this._target = tab;
    this._lensGlass?.touch();
    if (notify) emit(this, 'glaze-change', { value: tab.getAttribute('panel') || tab.textContent.trim() });
  }

  _tick(dt) {
    const tab = this._target;
    if (!tab) return false;
    const parent = (this._track || this).getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    const reduced = motion.reduced;
    let moving = false;
    moving = stepSpring(this._x, rect.left - parent.left, dt, reduced) || moving;
    moving = stepSpring(this._y, rect.top - parent.top, dt, reduced) || moving;
    moving = stepSpring(this._w, rect.width, dt, reduced) || moving;
    moving = stepSpring(this._h, rect.height, dt, reduced) || moving;
    this._lens.style.transform = `translate(${this._x.x}px, ${this._y.x}px)`;
    this._lens.style.width = `${this._w.x}px`;
    this._lens.style.height = `${this._h.x}px`;
    return moving;
  }
}

define('glaze-tab', GlazeTab);
define('glaze-panel', GlazePanel);
define('glaze-tabs', GlazeTabs);
