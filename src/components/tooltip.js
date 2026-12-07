import { placePanel } from '../core/popup.js';
import { define, glassProps, mount } from './api.js';

let tooltipId = 0;

export class GlazeTooltip extends HTMLElement {
  connectedCallback() {
    if (this._built) return;
    this._built = true;
    this._panel = document.createElement('div');
    this._panel.className = 'glaze-pop glaze-tip';
    this._panel.hidden = true;
    this._panel.dataset.glazeOverlay = '';
    this._panel.id = `glaze-tip-${++tooltipId}`;
    this._panel.setAttribute('role', 'tooltip');
    this._panel.textContent = this.getAttribute('text') || '';
    this.append(this._panel);
    this._glass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 12 }));
    const target = this.querySelector(':scope > :not(.glaze-pop):not(.glaze-surface)');
    if (target && !target.getAttribute('aria-describedby')) target.setAttribute('aria-describedby', this._panel.id);
    this.addEventListener('pointerenter', () => this._schedule());
    this.addEventListener('pointerleave', () => this._hide());
    this.addEventListener('focusin', () => this._show());
    this.addEventListener('focusout', () => this._hide());
  }

  disconnectedCallback() {
    clearTimeout(this._timer);
    this._glass?.destroy();
    this._glass = null;
    this._built = false;
  }

  static get observedAttributes() {
    return ['text'];
  }

  attributeChangedCallback() {
    if (this._panel) this._panel.textContent = this.getAttribute('text') || '';
  }

  _schedule() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this._show(), 280);
  }

  _show() {
    clearTimeout(this._timer);
    if (!this._panel) return;
    this._panel.textContent = this.getAttribute('text') || '';
    const anchor = this.querySelector(':scope > :not(.glaze-pop):not(.glaze-surface)') || this;
    placePanel(this._panel, anchor, { prefer: 'above', align: 'center' });
    this._panel.style.minWidth = '0';
    this._glass?.touch();
  }

  _hide() {
    clearTimeout(this._timer);
    if (this._panel) this._panel.hidden = true;
  }
}

define('glaze-tooltip', GlazeTooltip);
