import { placePanel, trackOutside } from '../core/popup.js';
import { define, emit, glassProps, mount } from './api.js';

export class GlazeSearch extends HTMLElement {
  static formAssociated = true;

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const options = [...this.querySelectorAll(':scope > glaze-option')];
      this._input = document.createElement('input');
      this._input.type = 'search';
      this._input.className = 'glaze-field';
      this._input.placeholder = this.getAttribute('placeholder') || 'Search';
      this._input.setAttribute('role', 'combobox');
      this._input.setAttribute('aria-autocomplete', 'list');
      this._input.setAttribute('aria-expanded', 'false');
      this._panel = document.createElement('div');
      this._panel.className = 'glaze-pop';
      this._panel.hidden = true;
      this._panel.dataset.glazeOverlay = '';
      this._panel.setAttribute('role', 'listbox');
      this._panel.append(...options);
      this.append(this._input, this._panel);
      this._glass = mount(this, () => glassProps(this, { material: 'clear', swell: false, pressable: false, radius: 999 }));
      this._panelGlass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 16 }));
      this._open = false;
      this._input.addEventListener('input', () => this._onInput());
      this._input.addEventListener('focus', () => this._show());
      this._input.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') this.close();
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          this._show();
          this._panel.querySelector('glaze-option:not([hidden])')?.focus();
        }
      });
      this._panel.addEventListener('click', (event) => {
        const option = event.target.closest('glaze-option');
        if (!option) return;
        this._input.value = option.textContent.trim();
        this._internals.setFormValue(this._input.value);
        emit(this, 'glaze-select', { value: option.getAttribute('value') ?? this._input.value });
        this.close();
      });
      this._stop = trackOutside(this, () => this._open, () => this.close());
    }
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
    return this._input?.value ?? '';
  }

  set value(next) {
    if (this._input) this._input.value = String(next);
    this._internals.setFormValue(String(next));
  }

  close() {
    this._open = false;
    this._input?.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
  }

  _onInput() {
    this._internals.setFormValue(this._input.value);
    emit(this, 'glaze-change', { value: this._input.value });
    this._filter();
    this._show();
  }

  _filter() {
    const query = this._input.value.trim().toLowerCase();
    let shown = 0;
    for (const option of this._panel.querySelectorAll('glaze-option')) {
      const match = !query || option.textContent.toLowerCase().includes(query);
      option.hidden = !match;
      if (match) shown += 1;
    }
    return shown;
  }

  _show() {
    const shown = this._filter();
    this._open = shown > 0;
    this._input.setAttribute('aria-expanded', this._open ? 'true' : 'false');
    if (!this._open) {
      this._panel.hidden = true;
      return;
    }
    placePanel(this._panel, this, { prefer: 'below' });
    this._panelGlass?.touch();
  }
}

define('glaze-search', GlazeSearch);
