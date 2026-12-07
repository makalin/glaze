import { rove } from '../core/keys.js';
import { placePanel, trackOutside } from '../core/popup.js';
import { define, emit, glassProps, mount } from './api.js';

export class GlazeItem extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'menuitem');
    this.tabIndex = -1;
  }
}

export class GlazeDropdown extends HTMLElement {
  connectedCallback() {
    if (this._built) return;
    this._built = true;
    const items = [...this.querySelectorAll(':scope > glaze-item')];
    this._trigger = document.createElement('glaze-button');
    this._trigger.setAttribute('type', 'button');
    this._trigger.textContent = this.getAttribute('label') || 'Menu';
    this._panel = document.createElement('div');
    this._panel.className = 'glaze-pop';
    this._panel.hidden = true;
    this._panel.dataset.glazeOverlay = '';
    this._panel.setAttribute('role', 'menu');
    this._panel.append(...items);
    this.append(this._trigger, this._panel);
    this._glass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 16 }));
    this._open = false;
    this._trigger.addEventListener('click', () => this.toggle());
    this._trigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.open();
      }
    });
    this._panel.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const item = event.target.closest('glaze-item');
      if (!item) return;
      event.preventDefault();
      item.click();
    });
    this._panel.addEventListener('click', (event) => {
      const item = event.target.closest('glaze-item');
      if (!item || item.hasAttribute('disabled')) return;
      emit(this, 'glaze-select', { value: item.getAttribute('value') ?? item.textContent.trim() });
      this.close();
    });
    rove(this._panel, 'glaze-item', { axis: 'vertical' });
    this._stop = trackOutside(this, () => this._open, () => this.close());
  }

  disconnectedCallback() {
    this._stop?.();
    this._glass?.destroy();
    this._glass = null;
    this._built = false;
  }

  toggle() {
    if (this._open) this.close();
    else this.open();
  }

  open() {
    this._open = true;
    this._trigger.setAttribute('aria-expanded', 'true');
    placePanel(this._panel, this._trigger, { prefer: 'below', align: 'start' });
    this._glass?.touch();
    const first = this._panel.querySelector('glaze-item:not([disabled])');
    if (first) first.tabIndex = 0;
    first?.focus();
  }

  close() {
    if (!this._open && this._panel?.hidden) return;
    this._open = false;
    this._trigger?.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
    if (this._trigger && this.contains(document.activeElement)) this._trigger.focus();
  }
}

define('glaze-item', GlazeItem);
define('glaze-dropdown', GlazeDropdown);
