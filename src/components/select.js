import { rove } from '../core/keys.js';
import { placePanel, trackOutside } from '../core/popup.js';
import { define, emit, glassProps, mount } from './api.js';

export class GlazeOption extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'option');
    this.tabIndex = -1;
  }
}

export class GlazeSelect extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['value', 'disabled', 'placeholder'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const options = [...this.querySelectorAll(':scope > glaze-option')];
      this._trigger = document.createElement('button');
      this._trigger.type = 'button';
      this._trigger.className = 'glaze-select-trigger';
      this._panel = document.createElement('div');
      this._panel.className = 'glaze-pop';
      this._panel.hidden = true;
      this._panel.dataset.glazeOverlay = '';
      this._panel.setAttribute('role', 'listbox');
      this._panel.append(...options);
      this.append(this._trigger, this._panel);
      this.setAttribute('role', 'combobox');
      this._trigger.addEventListener('click', () => (this._open ? this.close() : this.open()));
      this._panel.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        const option = event.target.closest('glaze-option');
        if (!option || option.hasAttribute('disabled')) return;
        event.preventDefault();
        this.value = option.getAttribute('value') ?? option.textContent.trim();
        this.close();
      });
      this._panel.addEventListener('click', (event) => {
        const option = event.target.closest('glaze-option');
        if (!option || option.hasAttribute('disabled')) return;
        this.value = option.getAttribute('value') ?? option.textContent.trim();
        this.close();
      });
      rove(this._panel, 'glaze-option', {
        axis: 'vertical',
        select: true,
        onSelect: (option) => {
          this.value = option.getAttribute('value') ?? option.textContent.trim();
          this.close();
        },
      });
      this._stop = trackOutside(this, () => this._open, () => this.close());
      this._glass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 14 }));
      this._panelGlass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 16 }));
      if (!this.hasAttribute('value')) {
        const selected = options.find((option) => option.hasAttribute('selected')) || options[0];
        if (selected) this.setAttribute('value', selected.getAttribute('value') ?? selected.textContent.trim());
      }
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._stop?.();
    this._glass?.destroy();
    this._panelGlass?.destroy();
    this._glass = null;
    this._panelGlass = null;
    this._built = false;
  }

  get value() {
    return this.getAttribute('value') ?? '';
  }

  set value(next) {
    const value = String(next);
    const changed = value !== this.getAttribute('value');
    this.setAttribute('value', value);
    this._sync(changed);
  }

  attributeChangedCallback() {
    this._sync(false);
  }

  _labelFor(value) {
    for (const option of this.querySelectorAll('glaze-option')) {
      const current = option.getAttribute('value') ?? option.textContent.trim();
      if (current === value) return option.textContent.trim();
    }
    return this.getAttribute('placeholder') || 'Select';
  }

  _sync(notify) {
    if (!this._built) return;
    const value = this.value;
    for (const option of this.querySelectorAll('glaze-option')) {
      const current = option.getAttribute('value') ?? option.textContent.trim();
      option.setAttribute('aria-selected', current === value ? 'true' : 'false');
    }
    this._trigger.textContent = this._labelFor(value);
    this._internals.setFormValue(value);
    this.setAttribute('aria-expanded', this._open ? 'true' : 'false');
    if (notify) emit(this, 'glaze-change', { value });
  }

  open() {
    if (this.hasAttribute('disabled')) return;
    this._open = true;
    this.setAttribute('aria-expanded', 'true');
    placePanel(this._panel, this, { prefer: 'below' });
    this._panelGlass?.touch();
    const current = this._panel.querySelector('[aria-selected="true"]') || this._panel.querySelector('glaze-option');
    if (current) current.tabIndex = 0;
    current?.focus();
  }

  close() {
    this._open = false;
    this.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
  }
}

define('glaze-option', GlazeOption);
define('glaze-select', GlazeSelect);
