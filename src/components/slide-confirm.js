import { motion } from '../core/motion.js';
import { createSpring, stepSpring } from '../physics/spring.js';
import { define, emit, glassProps, mount } from './api.js';

export class GlazeSlideConfirm extends HTMLElement {
  static get observedAttributes() {
    return ['label', 'disabled'];
  }

  constructor() {
    super();
    this._p = createSpring(0, 18, 0.78);
    this._drag = false;
    this._done = false;
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this._label = document.createElement('span');
      this._label.className = 'glaze-slide-label';
      this._thumb = document.createElement('div');
      this._thumb.className = 'glaze-slide-thumb';
      this._thumb.setAttribute('aria-hidden', 'true');
      this.append(this._label, this._thumb);
      this.setAttribute('role', 'slider');
      this.setAttribute('aria-valuemin', '0');
      this.setAttribute('aria-valuemax', '100');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      this.addEventListener('pointerdown', (event) => this._down(event));
      this.addEventListener('keydown', (event) => this._key(event));
    }
    if (!this._trackGlass) {
      this._trackGlass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 999 }));
      this._thumbGlass = mount(this._thumb, () => {
        const props = glassProps(this._thumb, { material: 'clear', swell: false, pressable: true, radius: 999 });
        if (this._done) {
          props.tint = [0.09, 0.55, 0.36];
          props.tintAmount = 0.7;
        }
        return props;
      }, (dt) => this._tick(dt));
    }
    this._writeLabel();
    this._place();
  }

  disconnectedCallback() {
    this._trackGlass?.destroy();
    this._thumbGlass?.destroy();
    this._trackGlass = null;
    this._thumbGlass = null;
  }

  attributeChangedCallback() {
    this._writeLabel();
  }

  reset() {
    this._done = false;
    this._drag = false;
    this.classList.remove('is-done');
    this._writeLabel();
    this._thumbGlass?.touch();
  }

  _writeLabel() {
    if (!this._label) return;
    this._label.textContent = this._done
      ? (this.getAttribute('done-label') || 'Confirmed')
      : (this.getAttribute('label') || 'Slide to confirm');
  }

  _travel() {
    return Math.max(0, this.clientWidth - 64);
  }

  _place() {
    const travel = this._travel();
    this._thumb.style.transform = `translateX(${this._p.x * travel}px)`;
    this.setAttribute('aria-valuenow', String(Math.round(this._p.x * 100)));
    this._label.style.opacity = String(1 - this._p.x * 0.85);
  }

  _tick(dt) {
    if (this._drag) return false;
    const moving = stepSpring(this._p, this._done ? 1 : 0, dt, motion.reduced);
    this._place();
    return moving;
  }

  _down(event) {
    if (this.hasAttribute('disabled') || this._done) return;
    if (!event.target.closest('.glaze-slide-thumb') && event.target !== this) return;
    this._drag = true;
    this.setPointerCapture?.(event.pointerId);
    const move = (ev) => this._move(ev);
    const up = (ev) => {
      this._drag = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this._finish(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    this._move(event);
  }

  _move(event) {
    const rect = this.getBoundingClientRect();
    const travel = this._travel() || 1;
    const x = event.clientX - rect.left - 28;
    this._p.x = Math.min(1, Math.max(0, x / travel));
    this._p.v = 0;
    this._place();
    this._thumbGlass?.touch();
  }

  _finish() {
    if (this._p.x >= 0.92) {
      this._p.x = 1;
      this._p.v = 0;
      this._done = true;
      this.classList.add('is-done');
      this._writeLabel();
      this._place();
      this._thumbGlass?.touch();
      emit(this, 'glaze-confirm', {});
      if (this.hasAttribute('autoreset')) setTimeout(() => this.isConnected && this.reset(), 900);
    }
    this._thumbGlass?.touch();
  }

  _key(event) {
    if (this._done) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this._p.x = Math.min(1, this._p.x + 0.08);
      this._place();
      if (this._p.x >= 0.92) this._finish();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this._p.x = Math.max(0, this._p.x - 0.08);
      this._place();
    } else if (event.key === 'Home') {
      this._p.x = 0;
      this._place();
    } else if (event.key === 'End' || event.key === 'Enter') {
      event.preventDefault();
      this._p.x = 1;
      this._finish();
    }
  }
}

define('glaze-slide-confirm', GlazeSlideConfirm);
