import { define, emit, glassProps, mount } from './api.js';

export class GlazeAccordionItem extends HTMLElement {
  static get observedAttributes() {
    return ['open', 'summary'];
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const inner = document.createElement('div');
      inner.className = 'glaze-acc-inner';
      while (this.firstChild) inner.append(this.firstChild);
      const body = document.createElement('div');
      body.className = 'glaze-acc-body';
      body.append(inner);
      this._button = document.createElement('button');
      this._button.type = 'button';
      this._button.className = 'glaze-acc-summary';
      this._button.textContent = this.getAttribute('summary') || 'Section';
      this.append(this._button, body);
      this._glass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 18 }));
    }
    this._sync();
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
    this._built = false;
  }

  attributeChangedCallback() {
    this._sync();
    this._glass?.touch();
  }

  _sync() {
    if (!this._button) return;
    const open = this.hasAttribute('open');
    this._button.setAttribute('aria-expanded', open ? 'true' : 'false');
    this._button.textContent = this.getAttribute('summary') || 'Section';
  }
}

export class GlazeAccordion extends HTMLElement {
  connectedCallback() {
    if (this._built) return;
    this._built = true;
    this.addEventListener('click', (event) => {
      const item = event.target.closest('glaze-accordion-item');
      if (!item || !this.contains(item)) return;
      if (!event.target.closest('.glaze-acc-summary')) return;
      const willOpen = !item.hasAttribute('open');
      if (willOpen && !this.hasAttribute('multiple')) {
        for (const other of this.querySelectorAll('glaze-accordion-item[open]')) {
          if (other !== item) other.removeAttribute('open');
        }
      }
      item.toggleAttribute('open', willOpen);
      emit(this, 'glaze-toggle', { summary: item.getAttribute('summary') || '', open: willOpen });
    });
  }
}

define('glaze-accordion-item', GlazeAccordionItem);
define('glaze-accordion', GlazeAccordion);
