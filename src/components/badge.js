import { define, glassProps, mount } from './api.js';

export class GlazeBadge extends HTMLElement {
  static get observedAttributes() {
    return ['material', 'tint', 'flow'];
  }

  connectedCallback() {
    if (this.hasAttribute('flow') && !this.querySelector('.glaze-flow')) {
      const text = (this.textContent || '').trim();
      this.replaceChildren();
      // A window one label wide; the track inside holds two copies and slides by one.
      const view = document.createElement('span');
      view.className = 'glaze-flow-view';
      const track = document.createElement('span');
      track.className = 'glaze-flow';
      const a = document.createElement('span');
      const b = document.createElement('span');
      a.textContent = text;
      b.textContent = text;
      b.setAttribute('aria-hidden', 'true');
      track.append(a, b);
      view.append(track);
      this.append(view);
      requestAnimationFrame(() => {
        view.style.width = `${a.getBoundingClientRect().width - parseFloat(getComputedStyle(a).paddingRight || '0')}px`;
      });
    }
    if (!this._glass) {
      this._glass = mount(this, () => glassProps(this, { material: 'tinted', swell: false, pressable: false, radius: 999 }));
    }
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  attributeChangedCallback() {
    this._glass?.touch();
  }
}

define('glaze-badge', GlazeBadge);
