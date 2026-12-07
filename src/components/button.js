import { onActivate } from '../core/keys.js';
import { define, glassProps, mount } from './api.js';

export class GlazeButton extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['disabled', 'material', 'tint', 'radius', 'frost', 'refract', 'still'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    this._ensureLabel();
    if (!this._listening) {
      this._listening = true;
      this.setAttribute('role', 'button');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      onActivate(this, () => this.click());
      this.addEventListener('click', (event) => {
        if (this.hasAttribute('disabled')) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        const type = this.getAttribute('type') || (this._internals.form ? 'submit' : 'button');
        if (type === 'submit') this._internals.form?.requestSubmit();
        if (type === 'reset') this._internals.form?.reset();
      });
    }
    this._syncDisabled();
    if (this.parentElement?.tagName === 'GLAZE-BUTTON-GROUP') {
      this._glass?.destroy();
      this._glass = null;
      this.classList.add('is-grouped');
      this.classList.remove('glaze-host', 'glaze-rel');
      return;
    }
    this.classList.remove('is-grouped');
    if (!this._glass) this._glass = mount(this, () => glassProps(this, { pressable: true, swell: true }));
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  attributeChangedCallback() {
    this._syncDisabled();
    this._glass?.touch();
  }

  _ensureLabel() {
    if (this.querySelector(':scope > .glaze-label')) return;
    const label = document.createElement('span');
    label.className = 'glaze-label';
    const nodes = [...this.childNodes].filter((node) => !(node instanceof Element && node.classList.contains('glaze-surface')));
    label.append(...nodes);
    this.append(label);
  }

  _syncDisabled() {
    const off = this.hasAttribute('disabled');
    this._internals.ariaDisabled = off ? 'true' : 'false';
    this.toggleAttribute('aria-disabled', off);
    if (off) this._internals.setFormValue(null);
  }
}

define('glaze-button', GlazeButton);
