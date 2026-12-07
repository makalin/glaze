import { define, emit, glassProps, mount } from './api.js';

let titleId = 0;

export class GlazeDialog extends HTMLElement {
  static get observedAttributes() {
    return ['open'];
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this._panel = document.createElement('div');
      this._panel.className = 'glaze-dialog-panel';
      this._panel.setAttribute('role', 'document');
      const scrim = document.createElement('div');
      scrim.className = 'glaze-scrim';
      scrim.dataset.glazeSkip = '';
      while (this.firstChild) this._panel.append(this.firstChild);
      this.append(scrim, this._panel);
      this.setAttribute('role', 'dialog');
      this.setAttribute('aria-modal', 'true');
      const heading = this._panel.querySelector('h1, h2, h3');
      if (heading) {
        heading.id = heading.id || `glaze-dialog-title-${++titleId}`;
        this.setAttribute('aria-labelledby', heading.id);
      }
      this._glass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 24, frost: 0.9, tintAmount: 0.82 }));
      scrim.addEventListener('click', () => {
        if (!this.hasAttribute('static')) this.close();
      });
      this.addEventListener('click', (event) => {
        if (event.target.closest('[data-close]')) this.close();
      });
      this.addEventListener('keydown', (event) => this._keys(event));
      this._inerted = [];
    }
    this._apply(this.hasAttribute('open'));
  }

  disconnectedCallback() {
    this._release();
    this._glass?.destroy();
    this._glass = null;
    this._built = false;
  }

  attributeChangedCallback() {
    if (this._built) this._apply(this.hasAttribute('open'));
  }

  show() {
    this.setAttribute('open', '');
  }

  close() {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    emit(this, 'glaze-close', {});
  }

  _apply(open) {
    this.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) {
      this._previous = document.activeElement;
      this._lock();
      this._glass?.touch();
      const target = this.querySelector('[autofocus], glaze-button, button, input, a[href]');
      queueMicrotask(() => target?.focus());
    } else {
      this._release();
      if (this._previous instanceof HTMLElement && this._previous.isConnected) this._previous.focus();
    }
  }

  _lock() {
    this._release();
    for (const child of document.body.children) {
      if (child === this || child.tagName === 'SCRIPT' || child.tagName === 'LINK') continue;
      if (!child.inert) {
        child.inert = true;
        this._inerted.push(child);
      }
    }
    document.documentElement.classList.add('glaze-scroll-lock');
  }

  _release() {
    for (const child of this._inerted || []) child.inert = false;
    this._inerted = [];
    document.documentElement.classList.remove('glaze-scroll-lock');
  }

  _keys(event) {
    if (!this.hasAttribute('open')) return;
    if (event.key === 'Escape' && !this.hasAttribute('static')) {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = [...this.querySelectorAll('a[href], button, input, textarea, select, [tabindex]')].filter((el) => {
      if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
      if (el.tabIndex < 0) return false;
      return el.getClientRects().length > 0;
    });
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

define('glaze-dialog', GlazeDialog);
