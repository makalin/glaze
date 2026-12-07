import { motion } from '../core/motion.js';
import { onActivate } from '../core/keys.js';
import { createSpring, stepSpring } from '../physics/spring.js';
import { define, emit, glassProps, mount } from './api.js';

export class GlazeSwitch extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['checked', 'disabled'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
    this._x = createSpring(0, 22, 0.62);
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const label = document.createElement('span');
      label.className = 'glaze-label';
      while (this.firstChild) label.append(this.firstChild);
      this._track = document.createElement('span');
      this._track.className = 'glaze-switch-track';
      this._knob = document.createElement('span');
      this._knob.className = 'glaze-knob';
      this._track.append(this._knob);
      this.append(this._track, label);
      this.setAttribute('role', 'switch');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      onActivate(this, () => this._toggle());
      this.addEventListener('click', () => this._toggle());
    }
    if (!this._trackGlass) {
      this._trackGlass = mount(this._track, () => {
        const props = glassProps(this._track, { material: 'frosted', swell: false, pressable: false, radius: 999 });
        if (this.checked) {
          props.tint = [0.2, 0.48, 0.95];
          props.tintAmount = 0.62;
          props.frost = 0.4;
          props.refract = 14;
        }
        return props;
      }, (dt) => this._tick(dt));
      this._knobGlass = mount(this._knob, () => glassProps(this._knob, {
        material: this.checked ? 'clear' : 'frosted',
        swell: false,
        pressable: false,
        radius: 999,
      }));
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._trackGlass?.destroy();
    this._knobGlass?.destroy();
    this._trackGlass = null;
    this._knobGlass = null;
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
    this._trackGlass?.touch();
    this._knobGlass?.touch();
    if (notify) emit(this, 'glaze-change', { checked: on });
  }

  _tick(dt) {
    const moving = stepSpring(this._x, this.checked ? 20 : 0, dt, motion.reduced);
    this._knob.style.transform = `translateX(${this._x.x}px)`;
    return moving;
  }
}

define('glaze-switch', GlazeSwitch);
