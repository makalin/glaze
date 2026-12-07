import { define, glassProps, mount } from './api.js';

export class GlazeToaster extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'region');
    this.setAttribute('aria-label', 'Notifications');
    this.setAttribute('aria-live', 'polite');
    this.dataset.glazeOverlay = '';
  }
}

export class GlazeToast extends HTMLElement {
  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this.setAttribute('role', 'status');
      this._glass = mount(this, () => {
        const kind = this.dataset.kind || 'info';
        const props = glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 18 });
        if (kind === 'success') {
          props.tint = [0.12, 0.55, 0.38];
          props.tintAmount = 0.28;
        } else if (kind === 'warning') {
          props.tint = [0.86, 0.62, 0.12];
          props.tintAmount = 0.28;
        } else if (kind === 'danger') {
          props.tint = [0.75, 0.22, 0.16];
          props.tintAmount = 0.3;
        }
        return props;
      });
      this.addEventListener('pointerdown', (event) => {
        if (event.target.closest('button')) return;
        this._startX = event.clientX;
        this.setPointerCapture?.(event.pointerId);
      });
      this.addEventListener('pointerup', (event) => {
        if (this._startX == null) return;
        if (event.clientX - this._startX > 90) this.dismiss();
        else this.style.transform = '';
        this._startX = null;
      });
      this.addEventListener('pointermove', (event) => {
        if (this._startX == null) return;
        const dx = Math.max(0, event.clientX - this._startX);
        this.style.transform = `translateX(${dx}px)`;
      });
    }
  }

  disconnectedCallback() {
    clearTimeout(this._timer);
    this._glass?.destroy();
    this._glass = null;
  }

  dismiss() {
    this.style.opacity = '0';
    this.style.transform = 'translateX(24px)';
    setTimeout(() => this.remove(), 180);
  }
}

export function toast(title, options = {}) {
  if (typeof document === 'undefined') return null;
  let host = document.querySelector('glaze-toaster');
  if (!host) {
    host = document.createElement('glaze-toaster');
    document.body.append(host);
  }
  const node = document.createElement('glaze-toast');
  node.dataset.kind = options.kind || 'info';
  const heading = document.createElement('strong');
  heading.textContent = String(title ?? '');
  node.append(heading);
  if (options.description) {
    const copy = document.createElement('p');
    copy.textContent = options.description;
    node.append(copy);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'glaze-toast-close';
  close.setAttribute('aria-label', 'Dismiss notification');
  close.textContent = 'Close';
  close.addEventListener('click', () => node.dismiss());
  node.append(close);
  host.append(node);
  const duration = options.duration ?? 4200;
  if (duration > 0) node._timer = setTimeout(() => node.isConnected && node.dismiss(), duration);
  return node;
}

define('glaze-toaster', GlazeToaster);
define('glaze-toast', GlazeToast);
