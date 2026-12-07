import { define, emit, glassProps, mount } from './api.js';

export class GlazeRange extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['value', 'min', 'max', 'step', 'disabled'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this._thumb = document.createElement('div');
      this._thumb.className = 'glaze-range-thumb';
      this.append(this._thumb);
      this.setAttribute('role', 'slider');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      this.addEventListener('pointerdown', (event) => this._fromPointer(event, true));
      window.addEventListener('pointermove', (event) => {
        if (this._dragging) this._fromPointer(event, false);
      });
      window.addEventListener('pointerup', () => {
        this._dragging = false;
      });
      this.addEventListener('keydown', (event) => this._key(event));
    }
    if (!this._trackGlass) {
      this._trackGlass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 999 }));
      this._thumbGlass = mount(this._thumb, () => glassProps(this._thumb, { material: 'clear', swell: true, pressable: true, radius: 999 }));
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._trackGlass?.destroy();
    this._thumbGlass?.destroy();
    this._trackGlass = null;
    this._thumbGlass = null;
  }

  attributeChangedCallback(name, oldValue, value) {
    if (oldValue === value) return;
    this._sync(name === 'value' && oldValue !== null && this._built);
  }

  get value() {
    return String(this._clamp(this.getAttribute('value')));
  }

  set value(next) {
    this.setAttribute('value', String(this._clamp(next)));
  }

  _bounds() {
    const min = Number(this.getAttribute('min') ?? 0);
    const max = Number(this.getAttribute('max') ?? 100);
    const step = Number(this.getAttribute('step') ?? 1) || 1;
    return { min, max, step };
  }

  _clamp(input) {
    const { min, max, step } = this._bounds();
    let value = Number(input);
    if (!Number.isFinite(value)) value = min;
    value = Math.round((value - min) / step) * step + min;
    return Math.min(max, Math.max(min, value));
  }

  _sync(notify) {
    if (!this._built) return;
    const { min, max } = this._bounds();
    const value = this._clamp(this.getAttribute('value') ?? min);
    const span = max - min || 1;
    this.style.setProperty('--x', `${((value - min) / span) * 100}%`);
    this.setAttribute('aria-valuemin', String(min));
    this.setAttribute('aria-valuemax', String(max));
    this.setAttribute('aria-valuenow', String(value));
    if (this.getAttribute('label')) this.setAttribute('aria-label', this.getAttribute('label'));
    this._internals.setFormValue(String(value));
    if (notify) emit(this, 'glaze-change', { value });
  }

  _fromPointer(event, start) {
    if (this.hasAttribute('disabled')) return;
    if (start) {
      this._dragging = true;
      this.setPointerCapture?.(event.pointerId);
      this.focus();
    }
    const rect = this.getBoundingClientRect();
    const { min, max } = this._bounds();
    const t = rect.width ? (event.clientX - rect.left) / rect.width : 0;
    this.value = min + Math.min(1, Math.max(0, t)) * (max - min);
  }

  _key(event) {
    const { min, max, step } = this._bounds();
    const current = Number(this.value);
    let next = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - step;
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    else return;
    event.preventDefault();
    this.value = next;
  }
}

define('glaze-range', GlazeRange);
