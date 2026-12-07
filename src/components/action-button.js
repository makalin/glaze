/*
 * <glaze-action-button> — a button for one async action, whose arrow is a separate glass droplet.
 *
 *   idle      [ Deploy ]  ( → )      the arrow floats apart as a droplet
 *   working   [ Deploying     ◌ ]    merged; a spinner turns where the arrow was
 *   done      [ Deployed      ✓ ]    still merged; a check draws itself in and the glass swells once
 *
 * Press it and the droplet melts into the body. If the action throws, the droplet splits off
 * again and `error-label` takes the label's place until the next press. `reset-after` (ms)
 * splits it off again after a success; by default it stays merged until `reset()`.
 *
 * Behaviour and proportions follow GlassActionButton of Liquid Glass UI
 * (github.com/bilalgursen/liquid-glass, MIT).
 */
import { motion } from '../core/motion.js';
import { onActivate } from '../core/keys.js';
import { createSpring, stepSpring } from '../physics/spring.js';
import { define, emit, glassProps, mount, wait } from './api.js';

// The droplet is as tall as the button. Apart, the body keeps `apart` px free at its end
// (droplet + gap); merged, just the icon's slot (`merged`).
const SIZES = {
  sm: { h: 32, pad: 16, font: 13, apart: 52, merged: 30, icon: 14 },
  md: { h: 40, pad: 20, font: 14, apart: 65, merged: 36, icon: 16 },
  lg: { h: 48, pad: 24, font: 15, apart: 78, merged: 42, icon: 18 },
};
/** The gap between the body and the droplet, × the button's height. */
const DROPLET_GAP = 0.25;
/** Merged, the icon sits this many px in from where the droplet's centre was. */
const MERGED_SHIFT = 3;
/** Each letter takes 0.25s and starts 0.01s after the one before it. */
const LETTER = { duration: 0.25, gap: 0.01 };
/** The check has drawn itself this far in (s); the glass stays swollen this much longer. */
const CHECK = 0.54;
const SUCCESS_WAIT = 0.6;
const DONE_TINT = [0.1, 0.56, 0.35];

const SVG = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const ICONS = {
  arrow: `<svg ${SVG} stroke-width="2"><path d="M4 12h14"/><path d="m11 5 7 7-7 7"/></svg>`,
  spinner: `<svg ${SVG} stroke-width="2.5" class="glaze-spin"><path d="M21 12a9 9 0 1 1-6.22-8.56"/></svg>`,
  check: `<svg ${SVG} stroke-width="2.5"><path class="glaze-draw" pathLength="1" d="M4.5 12.75l6 6 9-13.5"/></svg>`,
  error: `<svg ${SVG} stroke-width="2.5"><path d="M12 7v6"/><path d="M12 17h.01"/></svg>`,
};

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export class GlazeActionButton extends HTMLElement {
  static get observedAttributes() {
    return ['disabled', 'material', 'tint', 'size'];
  }

  constructor() {
    super();
    this._phase = 'idle';
    this._failed = false;
    this._touched = false;
    this._run_id = 0;
    this._merge = createSpring(0, 15, 0.58);
    this._bulge = createSpring(0, 13, 0.5);
    this._done = createSpring(0, 10, 0.9);
    this._flash = 0;
    this._swellUntil = 0;
    this.action = null;
  }

  get phase() {
    return this._phase;
  }

  connectedCallback() {
    if (!this._built) this._build();
    this._layout(false);
    if (!this._glass) {
      this._glass = mount(this, () => this._props(), (dt) => this._tick(dt));
    }
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  attributeChangedCallback(name) {
    if (name === 'size' && this._built) this._layout(false);
    if (name === 'disabled') this.setAttribute('aria-disabled', String(this.hasAttribute('disabled')));
    this._glass?.touch();
  }

  _build() {
    this._built = true;
    this._idleLabel = (this.textContent || 'Run').trim();
    this.replaceChildren();

    this._label = document.createElement('span');
    this._label.className = 'glaze-ab-label';
    this._label.setAttribute('aria-hidden', 'true');
    this._sizer = document.createElement('span');
    this._sizer.className = 'glaze-ab-sizer';
    this._text = document.createElement('span');
    this._text.className = 'glaze-ab-text';
    this._label.append(this._sizer, this._text);

    this._spacer = document.createElement('span');
    this._spacer.className = 'glaze-ab-spacer';
    this._spacer.setAttribute('aria-hidden', 'true');

    this._divider = document.createElement('span');
    this._divider.className = 'glaze-ab-divider';
    this._divider.setAttribute('aria-hidden', 'true');

    this._drop = document.createElement('span');
    this._drop.className = 'glaze-ab-drop';
    this._drop.setAttribute('aria-hidden', 'true');

    this._name = document.createElement('span');
    this._name.className = 'glaze-sr';
    this._name.textContent = this._idleLabel;
    this._status = document.createElement('span');
    this._status.className = 'glaze-sr';
    this._status.setAttribute('role', 'status');

    this.append(this._label, this._spacer, this._divider, this._drop, this._name, this._status);
    this.setAttribute('role', 'button');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    onActivate(this, () => this.click());
    this.addEventListener('click', () => this._run());
    this._paint();
  }

  get _size() {
    return SIZES[this.getAttribute('size')] || SIZES.md;
  }

  /** Sizes, the label's width and the droplet's room. `animate: false` snaps. */
  _layout(animate = true) {
    const s = this._size;
    this.style.setProperty('--glaze-ab-h', `${s.h}px`);
    this.style.setProperty('--glaze-ab-pad', `${s.pad}px`);
    this.style.setProperty('--glaze-ab-font', `${s.font}px`);
    this.style.setProperty('--glaze-ab-merged', `${s.merged}px`);
    this.style.setProperty('--glaze-ab-icon', `${s.icon}px`);
    this.toggleAttribute('data-snap', !animate);
    this._spacer.style.width = `${this._phase === 'idle' ? s.apart - s.merged : 0}px`;
    this._drop.style.translate = this._phase === 'idle' ? '' : `${-MERGED_SHIFT}px`;
    this._label.style.width = `${this._sizer.offsetWidth}px`;
    if (!animate) requestAnimationFrame(() => this.removeAttribute('data-snap'));
  }

  _labelText() {
    if (this._phase === 'working') return this.getAttribute('working-label') || this.getAttribute('pending-label') || this._idleLabel;
    if (this._phase === 'done') return this.getAttribute('done-label') || this.getAttribute('success-label') || this._idleLabel;
    if (this._failed) return this.getAttribute('error-label') || this._idleLabel;
    return this._idleLabel;
  }

  /** The label changes letter by letter, each out of a blur and the dark; the icon swaps with it. */
  _paint() {
    const text = this._labelText();
    this._sizer.textContent = text;
    const word = document.createElement('span');
    for (const [i, char] of Array.from(text).entries()) {
      const letter = document.createElement('span');
      letter.textContent = char;
      if (this._touched) {
        letter.className = 'glaze-letter';
        letter.style.setProperty('--glaze-c', i);
      }
      word.append(letter);
    }
    this._text.replaceChildren(word);

    const icon = this._phase === 'working' ? 'spinner' : this._phase === 'done' ? 'check' : this._failed ? 'error' : 'arrow';
    const custom = this._phase === 'idle' && !this._failed ? this.getAttribute('icon') : null;
    const holder = document.createElement('span');
    holder.className = this._touched ? 'glaze-ab-icon glaze-in' : 'glaze-ab-icon';
    holder.innerHTML = custom ? '' : ICONS[icon];
    if (custom) holder.textContent = custom;
    this._drop.replaceChildren(holder);

    this.dataset.phase = this._phase;
    this.toggleAttribute('data-failed', this._failed);
    this.toggleAttribute('aria-busy', this._phase === 'working');
    this._status.textContent = this._phase === 'idle' && !this._failed ? '' : text;
    if (this._built && this.isConnected) this._layout(true);
    this._glass?.touch();
  }

  _props() {
    const s = this._size;
    const props = glassProps(this, { material: 'tinted', pressable: this._phase === 'idle', swell: this._phase === 'idle' });
    const rect = this.getBoundingClientRect();
    const h = rect.height || s.h;
    const w = rect.width || h * 3;
    const t = this._merge.x;
    const apart = Math.max(0, 1 - t);
    // Apart, the body ends a droplet and a gap before the host's end.
    props.pull = h * (1 + DROPLET_GAP) * apart;
    // The droplet sits at the host's end; merged, it is inside the body's round end.
    const c = Math.max(0, Math.min(1, t));
    const bump = 4 * c * (1 - c);
    props.droplet = {
      x: w / 2 - h / 2 - MERGED_SHIFT * c,
      y: 0,
      // Merged, it settles just inside the body's round end, so the melt adds nothing there.
      r: (h / 2) * (1 - 0.1 * c),
      // The bridge is soft only on the way, so the droplet melts in (and buds off) on a neck.
      k: h * (0.08 + 0.5 * bump),
    };
    props.bulge = Math.max(0, this._bulge.x);
    props.glow = this._flash;
    const done = this._done.x;
    if (done > 0.001) {
      props.tint = mix(props.tint, DONE_TINT, done);
      props.tintAmount = Math.max(props.tintAmount, 0.9 * done + props.tintAmount * (1 - done));
    }
    return props;
  }

  _tick(dt) {
    const reduced = motion.reduced;
    const merged = this._phase !== 'idle';
    let moving = stepSpring(this._merge, merged ? 1 : 0, dt, reduced);
    const swell = performance.now() < this._swellUntil;
    moving = stepSpring(this._bulge, swell ? 0.07 : 0, dt, reduced) || moving;
    moving = stepSpring(this._done, this._phase === 'done' ? 1 : 0, dt, reduced) || moving;
    if (this._flash > 0.002) {
      this._flash *= Math.exp(-dt * 4.5);
      moving = true;
    } else this._flash = 0;
    // The label and icon stretch with the swell.
    const bend = 1 + Math.max(0, this._bulge.x) * 0.6;
    this.style.setProperty('--glaze-bend', bend.toFixed(4));
    return moving || swell;
  }

  /** Back to idle: the droplet splits off again. A running action's result is dropped. */
  reset() {
    this._run_id += 1;
    this._failed = false;
    if (this._phase === 'idle') return;
    this._phase = 'idle';
    this._paint();
  }

  async _run() {
    if (this._phase !== 'idle' || this.hasAttribute('disabled')) return;
    if (emit(this, 'glaze-action', { phase: 'idle' }).defaultPrevented) return;
    const id = ++this._run_id;
    const current = () => this.isConnected && id === this._run_id;
    this._touched = true;
    this._failed = false;
    this._phase = 'working';
    this._paint();
    try {
      if (typeof this.action === 'function') await this.action();
      else await wait(Number(this.getAttribute('demo')) || 1400);
    } catch (error) {
      if (current()) {
        this._phase = 'idle';
        this._failed = true;
        this._paint();
      }
      emit(this, 'glaze-error', { error });
      return;
    }
    if (!current()) return;
    this._phase = 'done';
    this._paint();
    // The glass swells once and flashes at its centre, until the label and the check are in.
    const letters = LETTER.duration + LETTER.gap * Math.max(0, Array.from(this._labelText()).length - 1);
    this._swellUntil = performance.now() + (Math.max(letters, CHECK) * 0.5) * 1000;
    this._flash = 0.9;
    this._glass?.touch();
    emit(this, 'glaze-done', {});
    const after = Number(this.getAttribute('reset-after') ?? this.getAttribute('done-for') ?? 0);
    if (after > 0) {
      await wait(Math.max(after, (Math.max(letters, CHECK) + SUCCESS_WAIT) * 1000));
      if (current() && this._phase === 'done') {
        this._phase = 'idle';
        this._paint();
      }
    }
  }
}

define('glaze-action-button', GlazeActionButton);
