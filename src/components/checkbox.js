import { onActivate } from '../core/keys.js';
import { define, emit, glassProps, mount } from './api.js';

const MARK = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.2 8.3 6.4 11.4 12.8 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export class GlazeCheckbox extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['checked', 'disabled'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const label = document.createElement('span');
      label.className = 'glaze-label';
      while (this.firstChild) label.append(this.firstChild);
      this._box = document.createElement('span');
      this._box.className = 'glaze-check';
      this._box.innerHTML = MARK;
      this.append(this._box, label);
      this.setAttribute('role', 'checkbox');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      onActivate(this, () => this._toggle());
      this.addEventListener('click', () => this._toggle());
    }
    if (!this._glass) {
      this._glass = mount(this._box, () => glassProps(this._box, { material: 'clear', swell: false, pressable: true, radius: 7 }));
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  attributeChangedCallback(name, oldValue, value) {
    if (oldValue === value) return;
    this._sync(name === 'checked' && this._built && oldValue !== null);
  }

  get checked() {
    return this.hasAttribute('checked');
  }

  set checked(value) {
    this.toggleAttribute('checked', Boolean(value));
  }

  _toggle() {
    if (this.hasAttribute('disabled')) return;
    this.checked = !this.checked;
  }

  _sync(notify) {
    if (!this._built) return;
    const on = this.checked;
    this.setAttribute('aria-checked', on ? 'true' : 'false');
    this._internals.setFormValue(on ? (this.getAttribute('value') ?? 'on') : null);
    this._glass?.touch();
    if (notify) emit(this, 'glaze-change', { checked: on });
  }
}

define('glaze-checkbox', GlazeCheckbox);
