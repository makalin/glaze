import { define, glassProps, mount } from './api.js';

export class GlazeCard extends HTMLElement {
  static get observedAttributes() {
    return ['material', 'tint', 'radius', 'frost', 'refract', 'dispersion', 'specular', 'bevel', 'shadow', 'tint-amount'];
  }

  connectedCallback() {
    if (!this._glass) {
      this._glass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 22 }));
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

define('glaze-card', GlazeCard);
