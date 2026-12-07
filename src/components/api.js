import { parseColor } from '../core/color.js';
import { materials } from '../materials/presets.js';
import { bindGlass } from '../renderer/engine.js';

export function define(name, Ctor) {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(name)) customElements.define(name, Ctor);
}

export function num(el, name, fallback) {
  if (!el.hasAttribute(name)) return fallback;
  const value = Number(el.getAttribute(name));
  return Number.isFinite(value) ? value : fallback;
}

/** Read material attributes. `radius: null` means a pill. */
export function glassProps(el, defaults = {}) {
  const key = el.getAttribute('material') || defaults.material || 'clear';
  const preset = materials[key] || materials.clear;
  const tint = el.hasAttribute('tint') ? parseColor(el.getAttribute('tint'), preset.tint) : preset.tint.slice();
  const radius = el.hasAttribute('radius') ? num(el, 'radius', 0) : ('radius' in defaults ? defaults.radius : null);
  return {
    material: key,
    tint,
    tintAmount: num(el, 'tint-amount', defaults.tintAmount ?? preset.tintAmount),
    frost: num(el, 'frost', defaults.frost ?? preset.frost),
    refract: num(el, 'refract', defaults.refract ?? preset.refract),
    dispersion: num(el, 'dispersion', defaults.dispersion ?? preset.dispersion),
    specular: num(el, 'specular', defaults.specular ?? preset.specular),
    magnify: num(el, 'magnify', defaults.magnify ?? preset.magnify),
    saturation: num(el, 'saturation', defaults.saturation ?? preset.saturation),
    bevel: num(el, 'bevel', defaults.bevel ?? preset.bevel),
    shadow: num(el, 'shadow', defaults.shadow ?? preset.shadow),
    radius,
    swell: !el.hasAttribute('still') && defaults.swell !== false,
    pressable: !el.hasAttribute('disabled') && defaults.pressable !== false,
    droplet: defaults.droplet || null,
    glow: defaults.glow || 0,
  };
}

export function mount(el, read, tick) {
  return bindGlass(el, read, tick);
}

export function emit(el, name, detail) {
  const event = new CustomEvent(name, { bubbles: true, composed: true, cancelable: true, detail });
  el.dispatchEvent(event);
  return event;
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
