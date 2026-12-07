import { rove } from '../core/keys.js';
import { define, emit, glassProps, mount } from './api.js';

export class GlazeRadio extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'radio');
    if (!this._built) {
      this._built = true;
      const label = document.createElement('span');
      label.className = 'glaze-label';
      while (this.firstChild) label.append(this.firstChild);
      this._box = document.createElement('span');
      this._box.className = 'glaze-radio-face';
      this._box.innerHTML = '<span class="glaze-dot"></span>';
      this.append(this._box, label);
    }
    if (!this._glass) {
      this._glass = mount(this._box, () => glassProps(this._box, { material: 'clear', swell: false, pressable: true, radius: 999 }));
    }
    this._paint();
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  _paint() {
    const on = this.getAttribute('aria-checked') === 'true';
    this.tabIndex = on || this.tabIndex === 0 ? this.tabIndex : -1;
    this._glass?.touch();
  }
}

export class GlazeRadioGroup extends HTMLElement {
  static formAssociated = true;

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this.setAttribute('role', 'radiogroup');
      this.addEventListener('click', (event) => {
        const radio = event.target.closest('glaze-radio');
        if (!radio || !this.contains(radio) || radio.hasAttribute('disabled')) return;
        this.value = radio.getAttribute('value') ?? '';
      });
      rove(this, 'glaze-radio', {
        axis: 'vertical',
        select: true,
        onSelect: (radio) => {
          this.value = radio.getAttribute('value') ?? '';
        },
      });
      if (!this.hasAttribute('value')) {
        const preset = this.querySelector('glaze-radio[checked]');
        if (preset) this.setAttribute('value', preset.getAttribute('value') ?? '');
      }
    }
    this._sync(false);
  }

  get value() {
    return this.getAttribute('value') ?? '';
  }

  set value(next) {
    const value = String(next);
    const changed = this.getAttribute('value') !== value;
    this.setAttribute('value', value);
    this._sync(changed);
  }

  _sync(notify) {
    const value = this.value;
    const radios = [...this.querySelectorAll('glaze-radio')];
    let tabbed = false;
    for (const radio of radios) {
      const on = (radio.getAttribute('value') ?? '') === value && value !== '';
      radio.setAttribute('aria-checked', on ? 'true' : 'false');
      radio.tabIndex = on ? 0 : -1;
      if (on) tabbed = true;
      radio._paint?.();
    }
    if (!tabbed && radios[0]) radios[0].tabIndex = 0;
    this._internals.setFormValue(value);
    if (notify) emit(this, 'glaze-change', { value });
  }
}

define('glaze-radio', GlazeRadio);
define('glaze-radio-group', GlazeRadioGroup);
