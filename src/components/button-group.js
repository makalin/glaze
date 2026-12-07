import { rove } from '../core/keys.js';
import { define, glassProps, mount } from './api.js';

export class GlazeButtonGroup extends HTMLElement {
  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this.setAttribute('role', 'toolbar');
      const vertical = this.getAttribute('orientation') === 'vertical';
      rove(this, ':scope > glaze-button', { axis: vertical ? 'vertical' : 'horizontal' });
    }
    if (!this._glass) {
      this._glass = mount(this, () => glassProps(this, { material: this.getAttribute('material') || 'clear', pressable: true, swell: true, radius: 999 }));
    }
    const buttons = [...this.querySelectorAll(':scope > glaze-button')];
    buttons.forEach((button, index) => {
      button.tabIndex = index === 0 ? 0 : -1;
    });
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }
}

define('glaze-button-group', GlazeButtonGroup);
