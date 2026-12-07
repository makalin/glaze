import { define, glassProps, mount } from './api.js';

export class GlazeNavbar extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'navigation');
    if (!this._glass) {
      this._glass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 999 }));
    }
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }
}

define('glaze-navbar', GlazeNavbar);
