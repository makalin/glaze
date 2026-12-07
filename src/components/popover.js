import { placePanel, trackOutside } from '../core/popup.js';
import { define, glassProps, mount } from './api.js';

export class GlazePopover extends HTMLElement {
  connectedCallback() {
    if (this._built) return;
    this._built = true;
    const body = document.createElement('div');
    body.className = 'glaze-pop-body';
    while (this.firstChild) body.append(this.firstChild);
    this._trigger = document.createElement('glaze-button');
    this._trigger.setAttribute('type', 'button');
    this._trigger.textContent = this.getAttribute('label') || 'Details';
    this._panel = document.createElement('div');
    this._panel.className = 'glaze-pop';
    this._panel.hidden = true;
    this._panel.dataset.glazeOverlay = '';
    this._panel.setAttribute('role', 'dialog');
    this._panel.append(body);
    this.append(this._trigger, this._panel);
    this._glass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 18 }));
    this._open = false;
    this._trigger.addEventListener('click', () => this.toggle());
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
    this._panel.style.minWidth = '220px';
    this._glass?.touch();
  }

  close() {
    this._open = false;
    this._trigger?.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
  }
}

define('glaze-popover', GlazePopover);
