import { motion } from '../core/motion.js';
import { define, glassProps, mount } from './api.js';

export class GlazeDock extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'toolbar');
    if (!this._listening) {
      this._listening = true;
      this.addEventListener('pointermove', (event) => this._magnify(event));
      this.addEventListener('pointerleave', () => this._reset());
    }
    if (!this._glass) {
      this._glass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 28 }));
    }
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  _items() {
    return [...this.children].filter((node) => node instanceof HTMLElement && !node.classList.contains('glaze-surface'));
  }

  _magnify(event) {
    if (motion.reduced) return;
    for (const item of this._items()) {
      const rect = item.getBoundingClientRect();
      const dist = Math.hypot(event.clientX - (rect.left + rect.width / 2), event.clientY - (rect.top + rect.height / 2));
      const influence = Math.max(0, 1 - dist / 128);
      item.style.transform = `scale(${1 + influence * 0.55})`;
    }
  }

  _reset() {
    for (const item of this._items()) item.style.transform = '';
  }
}

define('glaze-dock', GlazeDock);
