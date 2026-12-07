/* GLAZE 0.1.0 — bundled ES module. Source of truth is src/. MIT. */
/* src/physics/spring.js */
/** Analytic damped harmonic oscillator. Returns true while it is still moving. */

function createSpring(value = 0, omega = 18, zeta = 0.72) {
  return { x: value, v: 0, omega, zeta };
}

function stepSpring(spring, target, dt, reduced = false) {
  if (!Number.isFinite(target)) target = spring.x;
  if (reduced || !(dt > 0)) {
    spring.x = target;
    spring.v = 0;
    return false;
  }

  const { omega, zeta } = spring;
  const d = spring.x - target;

  if (zeta >= 0.999) {
    const b = spring.v + omega * d;
    const e = Math.exp(-omega * dt);
    spring.x = target + (d + b * dt) * e;
    spring.v = (spring.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(Math.max(0, 1 - zeta * zeta));
    const b = (spring.v + zeta * omega * d) / (wd || 1);
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    spring.x = target + x;
    spring.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }

  const scale = Math.max(1, Math.abs(target));
  if (Math.abs(spring.x - target) < 0.0008 * scale && Math.abs(spring.v) < 0.02) {
    spring.x = target;
    spring.v = 0;
    return false;
  }
  return true;
}

/* src/core/color.js */
/** Parse #rgb, #rrggbb, rgb(), and rgba() into 0–1 channels. */

function parseColor(value, fallback = [1, 1, 1]) {
  const safe = () => fallback.slice();
  if (!value) return safe();
  const v = String(value).trim();
  if (v === 'transparent') return [0, 0, 0];

  let m = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(v);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255,
    ];
  }

  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(v);
  if (m) return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
  return safe();
}

function isVisibleColor(color) {
  if (!color || color === 'transparent') return false;
  return !/rgba?\([^)]*,\s*0(?:\.0+)?\s*\)/.test(color);
}

/* src/core/motion.js */
const motion = {
  reduced: false,
  listen() {
    if (this._listening || typeof window === 'undefined' || !window.matchMedia) return;
    this._listening = true;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      this.reduced = !!mq.matches;
      document.documentElement.classList.toggle('glaze-reduced', this.reduced);
    };
    apply();
    mq.addEventListener?.('change', apply);
  },
};

/* src/core/keys.js */
function onActivate(el, fn) {
  el.addEventListener('keydown', (event) => {
    if (event.target !== el) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    fn(event);
  });
}

/** Arrow keys move focus between items. `select` also activates the newly focused item. */
function rove(container, selector, { axis = 'horizontal', loop = true, select = false, onSelect } = {}) {
  container.addEventListener('keydown', (event) => {
    const horizontal = axis === 'both' || axis === 'horizontal';
    const vertical = axis === 'both' || axis === 'vertical';
    const next = (event.key === 'ArrowRight' && horizontal) || (event.key === 'ArrowDown' && vertical);
    const prev = (event.key === 'ArrowLeft' && horizontal) || (event.key === 'ArrowUp' && vertical);
    if (!next && !prev && event.key !== 'Home' && event.key !== 'End') return;

    const items = [...container.querySelectorAll(selector)].filter(
      (item) => !item.hidden && !item.hasAttribute('disabled') && item.getAttribute('aria-disabled') !== 'true',
    );
    if (!items.length) return;
    const current = document.activeElement?.closest?.(selector);
    let index = items.indexOf(current);
    if (index < 0 && !next && !prev) return;
    if (index < 0) index = 0;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = items.length - 1;
    else if (next) index += 1;
    else index -= 1;

    if (loop) index = (index + items.length) % items.length;
    else index = Math.max(0, Math.min(items.length - 1, index));

    event.preventDefault();
    items.forEach((item, i) => {
      item.tabIndex = i === index ? 0 : -1;
    });
    items[index].focus();
    if (select) onSelect?.(items[index]);
  });
}

/* src/core/popup.js */
function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function placePanel(panel, anchor, { prefer = 'below', align = 'start', gap = 8 } = {}) {
  panel.hidden = false;
  panel.style.position = 'fixed';
  panel.style.zIndex = '40';
  const a = anchor.getBoundingClientRect();
  const width = Math.max(panel.offsetWidth, 0);
  const height = panel.offsetHeight;
  let top = prefer === 'above' ? a.top - height - gap : a.bottom + gap;
  if (prefer === 'above' && top < 8) top = a.bottom + gap;
  if (prefer !== 'above' && top + height > window.innerHeight - 8) top = Math.max(8, a.top - height - gap);
  let left = align === 'center' ? a.left + a.width / 2 - width / 2 : align === 'end' ? a.right - width : a.left;
  left = clamp(left, 8, Math.max(8, window.innerWidth - width - 8));
  top = clamp(top, 8, Math.max(8, window.innerHeight - height - 8));
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
  if (align !== 'center') panel.style.minWidth = `${Math.max(a.width, 160)}px`;
}

function trackOutside(root, isOpen, close) {
  const onPointer = (event) => {
    if (!isOpen()) return;
    if (root.contains(event.target)) return;
    close();
  };
  const onKey = (event) => {
    if (isOpen() && event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('pointerdown', onPointer);
    document.removeEventListener('keydown', onKey);
  };
}

/* src/materials/presets.js */
/**
 * Glass looks. Lengths are CSS pixels; tint channels are 0–1; amounts are 0–1.
 *
 * tintAmount  how much the tint covers what is seen through (clear) or how solid the colour is (tinted)
 * frost       blur of what is seen through (0 = sharp, 1 = about 12px)
 * refract     how far the rim bends what is behind it
 * dispersion  colour split along the bend
 * specular    strength of the rim light, inner shading and top reflection
 * bevel       depth of the rim (null = from the size, as a button's)
 * shadow      drop shadow strength
 */
const materials = {
  clear: {
    tint: [1, 1, 1],
    tintAmount: 0.32,
    frost: 0,
    refract: 15,
    magnify: 0.06,
    dispersion: 0.35,
    saturation: 1.15,
    specular: 1,
    bevel: null,
    shadow: 0.12,
  },
  frosted: {
    tint: [1, 1, 1],
    tintAmount: 0.58,
    frost: 0.32,
    refract: 12,
    magnify: 0,
    dispersion: 0,
    saturation: 1.5,
    specular: 0.8,
    bevel: null,
    shadow: 0.1,
  },
  tinted: {
    tint: [0.15, 0.39, 0.92],
    tintAmount: 0.9,
    frost: 0,
    refract: 13,
    magnify: 0,
    dispersion: 0.25,
    saturation: 1.1,
    specular: 1,
    bevel: null,
    shadow: 0.14,
  },
};

/* src/shaders/glass.js */
/*
 * The glass shader.
 *
 * The optics and the light are a port of the fragment shader of Liquid Glass UI
 * (github.com/bilalgursen/liquid-glass, MIT): bevel height field, rim bend with a
 * corner-safe field, magnified middle, colour split, golden-spiral frost, top
 * reflection, inner shading bands, studio rim light, fresnel, caustic, a two-layer
 * drop shadow, the light of a press and its flash. Cohesion between glasses, the
 * mirrored surroundings and the frost pre-pass were left out.
 *
 * Lengths are in design units: one unit is uUnit device px, and a button is about
 * 120 units tall, so the constants below read the same at every size.
 */

const VERTEX = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT = `#version 300 es
precision highp float;

uniform sampler2D uBack;
uniform vec2 uSize;          // canvas, device px
uniform float uUnit;         // device px per design unit
uniform float uDevicePx;     // one device px in design units
uniform vec2 uCenter;        // canvas centre, design units
uniform vec2 uHalf;          // body half size, design units
uniform float uBodyX;        // body centre, from the canvas centre
uniform float uRadius;
uniform float uFieldRadius;  // corners the bend follows (never sharper than the bend is deep)
uniform float uBand;
uniform vec4 uDrop;          // droplet: x, y (from the centre), radius, bridge softness
uniform float uBevel;
uniform float uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift;
uniform float uFrostBlur;    // frost sigma, design units (0 = sharp)
uniform float uFrostCover;   // how much the tint covers what is seen through
uniform float uTinted;       // 1 = glass in its own colour
uniform float uEdgeClear;
uniform vec3 uColor;
uniform float uSaturation, uBendCurve, uEdgeBand;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset;
uniform vec4 uGlow;          // x, y, reach, amount
uniform vec4 uLight;         // x, y, radius, how white
out vec4 outColor;

vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  return textureLod(uBack, st, max(lod, 0.0)).rgb;
}
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
float withDrop(vec2 p, float body) {
  if (uDrop.z <= 0.0) return body;
  return melt(length(p - uDrop.xy) - uDrop.z, body, max(uDrop.w, 1e-3));
}
float body(vec2 p) { return roundRect(p - vec2(uBodyX, 0.0), uHalf, uRadius); }
float shape(vec2 p) { return withDrop(p, body(p)); }
float field(vec2 p) { return withDrop(p, roundRect(p - vec2(uBodyX, 0.0), uHalf, uFieldRadius)); }

float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);
  float bevel = uBevel;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;

  // Drop shadow: tight + ambient, kept near the glass, faded before the canvas edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  float outside = smoothstep(-4.0, 14.0, dist);
  float near = 1.0 - smoothstep(-6.0, uShadowSoft, shape(local - vec2(0.0, uShadowOffset)));
  float far = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, shape(local - vec2(0.0, uShadowOffset * 1.6)));
  float border = min(min(px.x, px.y), min(uSize.x - px.x, uSize.y - px.y));
  float sh = clamp((near + far) * uShadow * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  float aa = max(fwidth(dist), 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  if (mask <= 0.0) {
    outColor = outsideCol;
    return;
  }

  // A droplet melted into the body takes none of the body's light: its face stays flat.
  float lit = 1.0;
  if (uDrop.z > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, body(local)) * 0.65;

  float e = 1.25;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * uEdgeBand, -dist);

  // Directions follow the field: corners at least as round as the bend is deep, so the bend
  // and the shading never break along the diagonals of a large card.
  float fd = field(local);
  vec2 dir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
  float bendEdge = uBand > 0.0 ? 1.0 - smoothstep(0.0, uBand, -fd) : edge;

  // Refraction: magnify the middle, bend inwards at the rim, split the colours slightly.
  vec2 magnified = vec2(uBodyX, 0.0) + (local - vec2(uBodyX, 0.0)) / (uMag * h + 1.0);
  vec2 bend = -dir * uRefract * pow(bendEdge, uBendCurve);
  float split = uDisp * 0.35;
  float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + uBlurShift, 0.0);
  vec2 at = uCenter + magnified;
  vec3 seen = uFrostBlur > 0.0 ? frosted(at + bend, uFrostBlur) : bent(at, bend, split, lod);
  if (uSaturation != 1.0) seen = max(mix(vec3(dot(seen, vec3(0.2126, 0.7152, 0.0722))), seen, uSaturation), 0.0);

  vec3 glass;
  if (uTinted > 0.5) {
    // Glass in its own colour, thinning towards the rim, where what is behind shows through.
    glass = mix(seen, uColor, clamp(uFrostCover, 0.0, 1.0) * (1.0 - edge * uEdgeClear));
  } else {
    glass = seen;
  }

  // Top reflection.
  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  glass *= dim(1.0 - vec3(1.0, 1.0, 0.72) * top);

  // Clear glass: the tint laid over what is seen through.
  if (uTinted < 0.5) glass = mix(glass, uColor, clamp(uFrostCover, 0.0, 1.0));

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  // Rim light and fresnel, lit from a studio: strong on the right, softer on the left.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, 1.0);
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(local.y / 30.0) * (local.y / 30.0));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55 + up * up * 0.35;
  glass += vec3(1.0) * (rimLine * studio * uRim + fresnel * right * uFresnel * step(0.001, uRim)) * lit;

  // The flash of a press: light let in at one point, lifting the glass evenly.
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    float glowAt = uGlow.w * exp(-dot(gd, gd));
    float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
    glass *= pow(glassL, 1.0 / (1.0 + glowAt)) / glassL;
  }
  // The light of a press: white, strongest where it landed.
  if (uLight.w > 0.0) {
    float white = uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0);
    glass = mix(glass, vec3(1.0), min(white, 1.0));
  }

  // Caustic: warm light gathering inside the bottom edge.
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  outColor = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask);
}
`;

/* src/renderer/snapshot.js */
const cache = {
  canvas: null,
  ctx: null,
  dirty: true,
  builtAt: 0,
  dpr: 1,
  w: 0,
  h: 0,
  generation: 0,
};

const skipTags = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'BR', 'WBR']);

function invalidateSnapshot() {
  cache.dirty = true;
}

function deviceRatio() {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, 1.75);
}

function radiusOf(style, w, h) {
  const raw = parseFloat(style.borderTopLeftRadius);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(raw, w / 2, h / 2));
}

function trace(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function paintFill(ctx, style, x, y, w, h) {
  const image = style.backgroundImage;
  if (image && image !== 'none' && image.includes('gradient')) {
    const colors = [...image.matchAll(/#(?:[\da-f]{3,8})\b|rgba?\([^)]+\)/gi)].map((match) => match[0]);
    if (colors.length >= 2) {
      const vertical = /to bottom|to top/.test(image);
      const gradient = vertical
        ? ctx.createLinearGradient(x, y, x, y + h)
        : ctx.createLinearGradient(x, y, x + w, y);
      if (/to top|to left/.test(image)) colors.reverse();
      colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color));
      ctx.fillStyle = gradient;
      return true;
    }
  }
  if (isVisibleColor(style.backgroundColor)) {
    ctx.fillStyle = style.backgroundColor;
    return true;
  }
  return false;
}

function ignored(el) {
  if (el.classList?.contains('glaze-surface')) return true;
  if (el.id === 'glaze-debug-snapshot') return true;
  if (el.closest?.('[data-glaze-skip], .glaze-host, [data-glaze-overlay]')) return true;
  return false;
}

function paintText(ctx, el, style, x, y, w, h) {
  let text = '';
  if (el instanceof HTMLInputElement) {
    if (el.type === 'password' || el.type === 'hidden') return;
    text = el.value;
    if (!text) return;
  } else if (el.childElementCount === 0) {
    text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
  } else return;

  ctx.save();
  trace(ctx, x, y, w, h, radiusOf(style, w, h));
  ctx.clip();
  ctx.fillStyle = style.color || '#1c1916';
  ctx.font = style.font || '14px sans-serif';
  ctx.textBaseline = 'middle';
  const padL = parseFloat(style.paddingLeft) || 0;
  ctx.fillText(text, x + padL + 1, y + h / 2, Math.max(0, w - padL - 8));
  ctx.restore();
}

function build(dpr) {
  const w = Math.max(1, Math.ceil(window.innerWidth * dpr));
  const h = Math.max(1, Math.ceil(window.innerHeight * dpr));
  if (!cache.canvas) {
    cache.canvas = document.createElement('canvas');
    cache.ctx = cache.canvas.getContext('2d', { alpha: false, willReadFrequently: false });
  }
  if (cache.w !== w || cache.h !== h) {
    cache.canvas.width = w;
    cache.canvas.height = h;
    cache.w = w;
    cache.h = h;
  }
  const ctx = cache.ctx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bodyBg = getComputedStyle(document.body).backgroundColor;
  const rootBg = getComputedStyle(document.documentElement).backgroundColor;
  ctx.fillStyle = isVisibleColor(bodyBg) ? bodyBg : isVisibleColor(rootBg) ? rootBg : '#efeae3';
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

  const nodes = document.body.querySelectorAll('*');
  for (const el of nodes) {
    if (!(el instanceof HTMLElement) || skipTags.has(el.tagName)) continue;
    if (el.hidden) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    if (ignored(el)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) continue;
    if (el === document.body || el === document.documentElement) continue;

    const previous = ctx.globalAlpha;
    const opacity = Number(style.opacity);
    if (opacity > 0 && opacity < 1) ctx.globalAlpha = opacity;

    if (paintFill(ctx, style, rect.left, rect.top, rect.width, rect.height)) {
      ctx.beginPath();
      trace(ctx, rect.left, rect.top, rect.width, rect.height, radiusOf(style, rect.width, rect.height));
      ctx.fill();
    }
    if (el instanceof HTMLImageElement && el.complete && el.naturalWidth && el.currentSrc) {
      try {
        ctx.drawImage(el, rect.left, rect.top, rect.width, rect.height);
      } catch {
        /* A tainted image stays out of the texture. */
      }
    }
    if (el.hasAttribute('data-glaze-paint')) paintText(ctx, el, style, rect.left, rect.top, rect.width, rect.height);
    ctx.globalAlpha = previous;
  }

  cache.dirty = false;
  cache.builtAt = performance.now();
  cache.dpr = dpr;
  cache.generation += 1;

  if (new URLSearchParams(location.search).has('debug')) showDebug();
}

function showDebug() {
  let node = document.getElementById('glaze-debug-snapshot');
  if (!node) {
    node = document.createElement('canvas');
    node.id = 'glaze-debug-snapshot';
    node.style.cssText = 'position:fixed;left:8px;bottom:8px;width:240px;height:140px;z-index:80;border:1px solid #fff;pointer-events:none';
    node.dataset.glazeSkip = '';
    document.body.appendChild(node);
  }
  node.width = cache.canvas.width;
  node.height = cache.canvas.height;
  node.getContext('2d').drawImage(cache.canvas, 0, 0);
}

function snapshotGeneration() {
  return cache.generation;
}

function snapshotPending() {
  return cache.dirty || !cache.canvas;
}

function ensureSnapshot(force = false) {
  const dpr = deviceRatio();
  const now = performance.now();
  if (!cache.canvas || cache.dpr !== dpr) {
    build(dpr);
    return cache;
  }
  if (!force && !cache.dirty) return cache;
  if (!force && now - cache.builtAt < 70) return cache;
  build(dpr);
  return cache;
}

/** Copy the viewport picture under `rect` (CSS pixels, viewport space) into `target`. */
function sampleRegion(rect, target) {
  const snap = ensureSnapshot(false);
  const dpr = snap.dpr;
  const canvas = target || document.createElement('canvas');
  const width = Math.max(1, Math.ceil(rect.width * dpr));
  const height = Math.max(1, Math.ceil(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(snap.canvas, rect.left * dpr, rect.top * dpr, rect.width * dpr, rect.height * dpr, 0, 0, width, height);
  return canvas;
}

/* src/renderer/engine.js */
const surfaces = new Set();
const UNIFORMS = [
  'uBack', 'uSize', 'uUnit', 'uDevicePx', 'uCenter', 'uHalf', 'uBodyX', 'uRadius', 'uFieldRadius', 'uBand', 'uDrop', 'uBevel',
  'uRefract', 'uMag', 'uDisp', 'uBlurCenter', 'uBlurEdge', 'uBlurShift', 'uFrostBlur', 'uFrostCover', 'uTinted', 'uEdgeClear',
  'uColor', 'uSaturation', 'uBendCurve', 'uEdgeBand', 'uRim', 'uCaustic', 'uInner', 'uTopRefl', 'uTopBase', 'uFresnel',
  'uShadow', 'uShadowSoft', 'uShadowOffset', 'uGlow', 'uLight',
];
/** A button is about this many design units tall; the shader's constants are written in them. */
const DESIGN_HEIGHT = 120;
/** Glass taller than this keeps the rim, light and shadow of glass this tall. */
const UNIT_CAP = 64;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
let gl = null;
let program = null;
let uniforms = null;
let quad = null;
let running = false;
let last = 0;
let booted = false;
let quality = 1;

const engine = {
  ok: false,
  get quality() {
    return quality > 0.5 ? 'high' : 'low';
  },
  setQuality(level) {
    quality = level === 'low' ? 0 : 1;
    for (const surface of surfaces) surface.dirty = true;
    wake();
  },
  refresh() {
    if (typeof document === 'undefined') return;
    boot();
    if (!engine.ok) return;
    invalidateSnapshot();
    for (const surface of surfaces) surface.dirty = true;
    wake();
  },
};

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function boot() {
  if (booted || typeof document === 'undefined') return;
  booted = true;
  motion.listen();
  const canvas = document.createElement('canvas');
  gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) {
    document.documentElement.classList.add('glaze-no-webgl');
    return;
  }
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vertex || !fragment) {
    document.documentElement.classList.add('glaze-no-webgl');
    return;
  }
  program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'aPos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    document.documentElement.classList.add('glaze-no-webgl');
    return;
  }
  uniforms = {};
  for (const name of UNIFORMS) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  engine.ok = true;
  document.documentElement.classList.add('glaze-webgl');

  const refresh = () => engine.refresh();
  window.addEventListener('scroll', refresh, { passive: true, capture: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  document.fonts?.ready?.then(refresh);
  if (document.body) {
    new MutationObserver((records) => {
      const meaningful = records.some((record) => {
        if (record.type === 'characterData') return true;
        const nodes = [...record.addedNodes, ...record.removedNodes];
        return nodes.some((node) => !(node instanceof HTMLElement) || !node.classList.contains('glaze-surface'));
      });
      if (meaningful) refresh();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
}

function wake() {
  if (running || typeof requestAnimationFrame !== 'function') return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function onScreen(host) {
  const rect = host.getBoundingClientRect();
  return rect.width > 1 && rect.height > 1 && rect.bottom > -80 && rect.top < window.innerHeight + 80 && rect.right > -80 && rect.left < window.innerWidth + 80;
}

function disabled(surface) {
  return surface.host.hasAttribute('disabled') || surface.host.getAttribute('aria-disabled') === 'true';
}

function animate(surface, dt) {
  let opts = {};
  try {
    opts = surface.read?.() || {};
  } catch (error) {
    console.error(error);
  }
  surface.opts = opts;
  const off = disabled(surface);
  const hover = surface.hover && opts.swell && !off;
  const press = surface.pressed && opts.pressable && !off;
  const reduced = motion.reduced;
  // Hover swells the glass a little, a press a little more; width and height bounce out of phase.
  const sx = stepSpring(surface.sx, press ? 1.08 : hover ? 1.04 : 1, dt, reduced);
  const sy = stepSpring(surface.sy, press ? 1.08 : hover ? 1.04 : 1, dt, reduced);
  const pressMove = stepSpring(surface.press, press ? 1 : 0, dt, reduced);
  // The flash of a press: up fast, held a moment, then let go slowly.
  const target = press || performance.now() < surface.flashUntil ? 1 : 0;
  const f = surface.flash;
  if (reduced) surface.flash = target;
  else surface.flash = target > f ? f + (1 - f) * Math.min(1, dt * 40) : f - f * Math.min(1, dt * 5.5);
  const flashing = Math.abs(surface.flash - target) > 0.002;
  if (!flashing) surface.flash = target;
  return sx || sy || pressMove || flashing || target > 0;
}

function paint(surface) {
  if (!engine.ok) return;
  const opts = surface.opts || {};
  const { host, canvas } = surface;
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const dpr = deviceRatio();
  const bw = Math.max(1, Math.round(rect.width * dpr));
  const bh = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }

  const generation = snapshotGeneration();
  const sizeChanged = surface.lastW !== bw || surface.lastH !== bh;
  if (!surface.backing || surface.generation !== generation || sizeChanged) {
    surface.backing = sampleRegion(rect, surface.backing);
    surface.generation = snapshotGeneration();
    surface.lastW = bw;
    surface.lastH = bh;
    surface.resampled = true;
  }

  const glCanvas = gl.canvas;
  if (glCanvas.width !== bw || glCanvas.height !== bh) {
    glCanvas.width = bw;
    glCanvas.height = bh;
  }
  gl.viewport(0, 0, bw, bh);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  if (!surface.tex) {
    surface.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, surface.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    surface.resampled = true;
  } else {
    gl.bindTexture(gl.TEXTURE_2D, surface.tex);
  }
  if (surface.resampled) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, surface.backing);
    gl.generateMipmap(gl.TEXTURE_2D);
    surface.resampled = false;
  }
  const u = uniforms;
  gl.uniform1i(u.uBack, 0);

  const hostRect = host.getBoundingClientRect();
  const w = Math.max(2, hostRect.width);
  const h = Math.max(2, hostRect.height);
  // One design unit in CSS px: a button's height is DESIGN_HEIGHT units.
  const unit = Math.max(12, Math.min(h, UNIT_CAP)) / DESIGN_HEIGHT;
  // The swell, capped to a few px each way so wide glass does not balloon.
  // `pull` takes that many px off the body's right end (room for a droplet apart); `bulge` swells it once.
  const pull = Math.max(0, Math.min(opts.pull || 0, w - h));
  const bulge = opts.bulge || 0;
  const bw0 = w - pull;
  const growX = Math.min(bw0 * (surface.sx.x - 1), 7) + bw0 * bulge * 0.6;
  const growY = Math.min(h * (surface.sy.x - 1), 5) + h * bulge;
  const hx = (bw0 / 2 + growX / 2) / unit;
  const hy = (h / 2 + growY / 2) / unit;
  const radiusCss = opts.radius == null ? Math.min(bw0, h) / 2 : opts.radius;
  const pill = radiusCss >= Math.min(bw0, h) / 2 - 0.5;
  const radius = Math.max(0, Math.min((pill ? Math.min(bw0, h) / 2 + Math.min(growX, growY) / 2 : radiusCss) / unit, hx - 0.5, hy - 0.5));
  const auto = Math.min((0.42 * Math.min(h, bw0)) / unit, pill ? Infinity : radius * 1.2);
  const bevel = Math.max(2, opts.bevel != null ? opts.bevel / unit : auto);
  const band = pill || opts.droplet ? 0 : bevel * 0.35;
  const fieldRadius = Math.min(Math.max(radius, band), Math.max(0, Math.min(hx, hy) - 0.5));
  const strength = Math.max(0, opts.specular ?? 1);
  const tint = opts.tint || [1, 1, 1];
  const frostPx = Math.max(0, opts.frost ?? 0) * 12;

  gl.uniform2f(u.uSize, bw, bh);
  gl.uniform1f(u.uUnit, unit * dpr);
  gl.uniform1f(u.uDevicePx, 1 / (unit * dpr));
  gl.uniform2f(u.uCenter, bw / dpr / 2 / unit, bh / dpr / 2 / unit);
  gl.uniform2f(u.uHalf, Math.max(hx, 0.5), Math.max(hy, 0.5));
  gl.uniform1f(u.uBodyX, -pull / 2 / unit);
  gl.uniform1f(u.uRadius, radius);
  gl.uniform1f(u.uFieldRadius, fieldRadius);
  gl.uniform1f(u.uBand, band);
  const drop = opts.droplet;
  if (drop && drop.r > 0.3) gl.uniform4f(u.uDrop, drop.x / unit, (drop.y || 0) / unit, drop.r / unit, Math.max(drop.k ?? 12, 0.5) / unit);
  else gl.uniform4f(u.uDrop, 0, 0, 0, 0);
  gl.uniform1f(u.uBevel, bevel);
  gl.uniform1f(u.uRefract, Math.max(0, opts.refract ?? 0) / unit);
  gl.uniform1f(u.uMag, Math.max(0, opts.magnify ?? 0));
  gl.uniform1f(u.uDisp, Math.max(0, opts.dispersion ?? 0));
  gl.uniform1f(u.uBlurCenter, quality > 0.5 ? 0.35 : 0.8);
  gl.uniform1f(u.uBlurEdge, 2.2);
  gl.uniform1f(u.uBlurShift, Math.log2(Math.max((unit * dpr) / 2.27, 1e-3)));
  gl.uniform1f(u.uFrostBlur, frostPx > 0.4 ? (quality > 0.5 ? frostPx : frostPx * 0.6) / unit : 0);
  gl.uniform1f(u.uFrostCover, clamp(opts.tintAmount ?? 0));
  gl.uniform1f(u.uTinted, opts.material === 'tinted' ? 1 : 0);
  gl.uniform1f(u.uEdgeClear, 0.2);
  gl.uniform3f(u.uColor, tint[0], tint[1], tint[2]);
  gl.uniform1f(u.uSaturation, Math.max(0, opts.saturation ?? 1));
  gl.uniform1f(u.uBendCurve, 1.6);
  gl.uniform1f(u.uEdgeBand, 0.35);
  gl.uniform1f(u.uRim, 0.55 * strength);
  gl.uniform1f(u.uCaustic, 0.08 * strength);
  gl.uniform1f(u.uInner, 0.1 * strength);
  gl.uniform1f(u.uTopRefl, 0.3 * strength);
  gl.uniform1f(u.uTopBase, 0.02 * strength);
  gl.uniform1f(u.uFresnel, 0.02);
  gl.uniform1f(u.uShadow, Math.max(0, opts.shadow ?? 0.12) * (0.75 + 0.25 * surface.press.x));
  gl.uniform1f(u.uShadowSoft, 34);
  gl.uniform1f(u.uShadowOffset, 22);
  const flash = Math.max(surface.flash, opts.glow || 0);
  gl.uniform4f(u.uGlow, (surface.glowX || 0) / unit, (surface.glowY || 0) / unit, (1.65 * Math.min(h, UNIT_CAP)) / unit, flash * 2.6);
  const lightR = clamp(0.9 * Math.max(w, h), 36, 180) / unit;
  gl.uniform4f(u.uLight, (surface.glowX || 0) / unit, (surface.glowY || 0) / unit, lightR, 0.3 * surface.press.x);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  const ctx = surface.ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, bw, bh);
  ctx.drawImage(glCanvas, 0, 0);

  const key = String(Math.round(radiusCss));
  if (host.dataset.glazeRadius !== key) {
    host.dataset.glazeRadius = key;
    host.style.borderRadius = `${radiusCss}px`;
  }
}

function frame(now) {
  const dt = Math.min(0.034, Math.max(0, (now - last) / 1000));
  last = now;
  let again = false;
  const draw = [];
  for (const surface of surfaces) {
    if (!surface.host.isConnected) continue;
    const ticked = !!surface.tick?.(dt);
    const moved = animate(surface, dt) || ticked;
    if (moved) again = true;
    if ((moved || surface.dirty) && onScreen(surface.host)) draw.push(surface);
  }
  if (draw.length) {
    ensureSnapshot(false);
    for (const surface of draw) {
      paint(surface);
      surface.dirty = false;
    }
  }
  if (snapshotPending()) again = true;
  if (again) requestAnimationFrame(frame);
  else running = false;
}

function bindGlass(host, read, tick) {
  boot();
  const canvas = document.createElement('canvas');
  canvas.className = 'glaze-surface';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  host.classList.add('glaze-host');
  if (getComputedStyle(host).position === 'static') host.classList.add('glaze-rel');

  const surface = {
    host,
    canvas,
    ctx: canvas.getContext('2d', { alpha: true }),
    read,
    tick,
    backing: null,
    tex: null,
    dirty: true,
    hover: false,
    pressed: false,
    glowX: 0,
    glowY: 0,
    generation: -1,
    lastW: 0,
    lastH: 0,
    resampled: true,
    sx: createSpring(1, 17, 0.42),
    sy: createSpring(1, 12, 0.34),
    press: createSpring(0, 16, 0.6),
    flash: 0,
    flashUntil: 0,
    opts: null,
  };
  surfaces.add(surface);

  const enter = () => {
    surface.hover = true;
    wake();
  };
  const leave = () => {
    surface.hover = false;
    surface.pressed = false;
    wake();
  };
  const down = (event) => {
    if (event.button != null && event.button !== 0) return;
    const rect = host.getBoundingClientRect();
    surface.glowX = event.clientX - (rect.left + rect.width / 2);
    surface.glowY = event.clientY - (rect.top + rect.height / 2);
    surface.pressed = true;
    surface.hover = true;
    surface.flashUntil = performance.now() + 200;
    wake();
  };
  const up = () => {
    if (!surface.pressed) return;
    surface.pressed = false;
    wake();
  };
  host.addEventListener('pointerenter', enter);
  host.addEventListener('pointerleave', leave);
  host.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  const ro = new ResizeObserver(() => {
    surface.dirty = true;
    invalidateSnapshot();
    wake();
  });
  ro.observe(host);
  const io = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      surface.dirty = true;
      wake();
    }
  });
  io.observe(host);
  wake();

  return {
    touch() {
      surface.dirty = true;
      wake();
    },
    destroy() {
      host.removeEventListener('pointerenter', enter);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      ro.disconnect();
      io.disconnect();
      if (surface.tex && gl) gl.deleteTexture(surface.tex);
      canvas.remove();
      surfaces.delete(surface);
    },
  };
}

/* src/components/api.js */
function define(name, Ctor) {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(name)) customElements.define(name, Ctor);
}

function num(el, name, fallback) {
  if (!el.hasAttribute(name)) return fallback;
  const value = Number(el.getAttribute(name));
  return Number.isFinite(value) ? value : fallback;
}

/** Read material attributes. `radius: null` means a pill. */
function glassProps(el, defaults = {}) {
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

function mount(el, read, tick) {
  return bindGlass(el, read, tick);
}

function emit(el, name, detail) {
  const event = new CustomEvent(name, { bubbles: true, composed: true, cancelable: true, detail });
  el.dispatchEvent(event);
  return event;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* src/components/button.js */
class GlazeButton extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['disabled', 'material', 'tint', 'radius', 'frost', 'refract', 'still'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    this._ensureLabel();
    if (!this._listening) {
      this._listening = true;
      this.setAttribute('role', 'button');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      onActivate(this, () => this.click());
      this.addEventListener('click', (event) => {
        if (this.hasAttribute('disabled')) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        const type = this.getAttribute('type') || (this._internals.form ? 'submit' : 'button');
        if (type === 'submit') this._internals.form?.requestSubmit();
        if (type === 'reset') this._internals.form?.reset();
      });
    }
    this._syncDisabled();
    if (this.parentElement?.tagName === 'GLAZE-BUTTON-GROUP') {
      this._glass?.destroy();
      this._glass = null;
      this.classList.add('is-grouped');
      this.classList.remove('glaze-host', 'glaze-rel');
      return;
    }
    this.classList.remove('is-grouped');
    if (!this._glass) this._glass = mount(this, () => glassProps(this, { pressable: true, swell: true }));
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  attributeChangedCallback() {
    this._syncDisabled();
    this._glass?.touch();
  }

  _ensureLabel() {
    if (this.querySelector(':scope > .glaze-label')) return;
    const label = document.createElement('span');
    label.className = 'glaze-label';
    const nodes = [...this.childNodes].filter((node) => !(node instanceof Element && node.classList.contains('glaze-surface')));
    label.append(...nodes);
    this.append(label);
  }

  _syncDisabled() {
    const off = this.hasAttribute('disabled');
    this._internals.ariaDisabled = off ? 'true' : 'false';
    this.toggleAttribute('aria-disabled', off);
    if (off) this._internals.setFormValue(null);
  }
}

define('glaze-button', GlazeButton);

/* src/components/action-button.js */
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

class GlazeActionButton extends HTMLElement {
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

/* src/components/button-group.js */
class GlazeButtonGroup extends HTMLElement {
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

/* src/components/card.js */
class GlazeCard extends HTMLElement {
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

/* src/components/badge.js */
class GlazeBadge extends HTMLElement {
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

/* src/components/tabs.js */
class GlazeTab extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'tab');
    if (!this.hasAttribute('tabindex')) this.tabIndex = this.hasAttribute('selected') ? 0 : -1;
    if (!this._listening) {
      this._listening = true;
      this.addEventListener('click', () => this._owner()?.select(this));
    }
    this._sync();
  }

  _owner() {
    return this.closest('glaze-tabs');
  }

  _sync() {
    const on = this.hasAttribute('selected');
    this.setAttribute('aria-selected', on ? 'true' : 'false');
    this.tabIndex = on ? 0 : -1;
    const panel = this.getAttribute('panel');
    if (panel) this.setAttribute('aria-controls', panel);
  }
}

class GlazePanel extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'tabpanel');
    this.tabIndex = 0;
  }
}

class GlazeTabs extends HTMLElement {
  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const tabs = [...this.querySelectorAll(':scope > glaze-tab')];
      this._track = document.createElement('div');
      this._track.className = 'glaze-track';
      this._lens = document.createElement('div');
      this._lens.className = 'glaze-lens';
      this._lens.setAttribute('aria-hidden', 'true');
      this._track.append(this._lens, ...tabs);
      this.prepend(this._track);
      this._x = createSpring(0, 18, 0.72);
      this._y = createSpring(0, 18, 0.72);
      this._w = createSpring(0, 18, 0.72);
      this._h = createSpring(0, 18, 0.72);
      this._lensGlass = mount(this._lens, () => glassProps(this._lens, { material: 'clear', swell: false, pressable: false, radius: 999 }), (dt) => this._tick(dt));
      rove(this, 'glaze-tab', { axis: 'horizontal', select: true, onSelect: (tab) => this.select(tab) });
      if (!this.querySelector('glaze-tab[selected]')) this.querySelector('glaze-tab')?.setAttribute('selected', '');
    }
    this.select(this.querySelector('glaze-tab[selected]') || this.querySelector('glaze-tab'), false);
  }

  disconnectedCallback() {
    this._lensGlass?.destroy();
    this._lensGlass = null;
    this._built = false;
  }

  select(tab, notify = true) {
    if (!tab) return;
    for (const item of this.querySelectorAll('glaze-tab')) {
      item.toggleAttribute('selected', item === tab);
      item._sync?.();
    }
    for (const panel of this.querySelectorAll('glaze-panel')) {
      panel.hidden = panel.id !== tab.getAttribute('panel');
    }
    this._target = tab;
    this._lensGlass?.touch();
    if (notify) emit(this, 'glaze-change', { value: tab.getAttribute('panel') || tab.textContent.trim() });
  }

  _tick(dt) {
    const tab = this._target;
    if (!tab) return false;
    const parent = (this._track || this).getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    const reduced = motion.reduced;
    let moving = false;
    moving = stepSpring(this._x, rect.left - parent.left, dt, reduced) || moving;
    moving = stepSpring(this._y, rect.top - parent.top, dt, reduced) || moving;
    moving = stepSpring(this._w, rect.width, dt, reduced) || moving;
    moving = stepSpring(this._h, rect.height, dt, reduced) || moving;
    this._lens.style.transform = `translate(${this._x.x}px, ${this._y.x}px)`;
    this._lens.style.width = `${this._w.x}px`;
    this._lens.style.height = `${this._h.x}px`;
    return moving;
  }
}

define('glaze-tab', GlazeTab);
define('glaze-panel', GlazePanel);
define('glaze-tabs', GlazeTabs);

/* src/components/switch.js */
class GlazeSwitch extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['checked', 'disabled'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
    this._x = createSpring(0, 22, 0.62);
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const label = document.createElement('span');
      label.className = 'glaze-label';
      while (this.firstChild) label.append(this.firstChild);
      this._track = document.createElement('span');
      this._track.className = 'glaze-switch-track';
      this._knob = document.createElement('span');
      this._knob.className = 'glaze-knob';
      this._track.append(this._knob);
      this.append(this._track, label);
      this.setAttribute('role', 'switch');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      onActivate(this, () => this._toggle());
      this.addEventListener('click', () => this._toggle());
    }
    if (!this._trackGlass) {
      this._trackGlass = mount(this._track, () => {
        const props = glassProps(this._track, { material: 'frosted', swell: false, pressable: false, radius: 999 });
        if (this.checked) {
          props.tint = [0.2, 0.48, 0.95];
          props.tintAmount = 0.62;
          props.frost = 0.4;
          props.refract = 14;
        }
        return props;
      }, (dt) => this._tick(dt));
      this._knobGlass = mount(this._knob, () => glassProps(this._knob, {
        material: this.checked ? 'clear' : 'frosted',
        swell: false,
        pressable: false,
        radius: 999,
      }));
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._trackGlass?.destroy();
    this._knobGlass?.destroy();
    this._trackGlass = null;
    this._knobGlass = null;
  }

  attributeChangedCallback(name, oldValue, value) {
    if (oldValue === value) return;
    this._sync(name === 'checked' && this._built && oldValue !== null);
  }

  get checked() {
    return this.hasAttribute('checked');
  }

  set checked(value) {
    this.toggleAttribute('checked', Boolean(value));
  }

  _toggle() {
    if (this.hasAttribute('disabled')) return;
    this.checked = !this.checked;
  }

  _sync(notify) {
    if (!this._built) return;
    const on = this.checked;
    this.setAttribute('aria-checked', on ? 'true' : 'false');
    this._internals.setFormValue(on ? (this.getAttribute('value') ?? 'on') : null);
    this._trackGlass?.touch();
    this._knobGlass?.touch();
    if (notify) emit(this, 'glaze-change', { checked: on });
  }

  _tick(dt) {
    const moving = stepSpring(this._x, this.checked ? 20 : 0, dt, motion.reduced);
    this._knob.style.transform = `translateX(${this._x.x}px)`;
    return moving;
  }
}

define('glaze-switch', GlazeSwitch);

/* src/components/checkbox.js */
const MARK = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.2 8.3 6.4 11.4 12.8 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

class GlazeCheckbox extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['checked', 'disabled'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const label = document.createElement('span');
      label.className = 'glaze-label';
      while (this.firstChild) label.append(this.firstChild);
      this._box = document.createElement('span');
      this._box.className = 'glaze-check';
      this._box.innerHTML = MARK;
      this.append(this._box, label);
      this.setAttribute('role', 'checkbox');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      onActivate(this, () => this._toggle());
      this.addEventListener('click', () => this._toggle());
    }
    if (!this._glass) {
      this._glass = mount(this._box, () => glassProps(this._box, { material: 'clear', swell: false, pressable: true, radius: 7 }));
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  attributeChangedCallback(name, oldValue, value) {
    if (oldValue === value) return;
    this._sync(name === 'checked' && this._built && oldValue !== null);
  }

  get checked() {
    return this.hasAttribute('checked');
  }

  set checked(value) {
    this.toggleAttribute('checked', Boolean(value));
  }

  _toggle() {
    if (this.hasAttribute('disabled')) return;
    this.checked = !this.checked;
  }

  _sync(notify) {
    if (!this._built) return;
    const on = this.checked;
    this.setAttribute('aria-checked', on ? 'true' : 'false');
    this._internals.setFormValue(on ? (this.getAttribute('value') ?? 'on') : null);
    this._glass?.touch();
    if (notify) emit(this, 'glaze-change', { checked: on });
  }
}

define('glaze-checkbox', GlazeCheckbox);

/* src/components/radio.js */
class GlazeRadio extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'radio');
    if (!this._built) {
      this._built = true;
      const label = document.createElement('span');
      label.className = 'glaze-label';
      while (this.firstChild) label.append(this.firstChild);
      this._box = document.createElement('span');
      this._box.className = 'glaze-radio-face';
      this._box.innerHTML = '<span class="glaze-dot"></span>';
      this.append(this._box, label);
    }
    if (!this._glass) {
      this._glass = mount(this._box, () => glassProps(this._box, { material: 'clear', swell: false, pressable: true, radius: 999 }));
    }
    this._paint();
  }

  disconnectedCallback() {
    this._glass?.destroy();
    this._glass = null;
  }

  _paint() {
    const on = this.getAttribute('aria-checked') === 'true';
    this.tabIndex = on || this.tabIndex === 0 ? this.tabIndex : -1;
    this._glass?.touch();
  }
}

class GlazeRadioGroup extends HTMLElement {
  static formAssociated = true;

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this.setAttribute('role', 'radiogroup');
      this.addEventListener('click', (event) => {
        const radio = event.target.closest('glaze-radio');
        if (!radio || !this.contains(radio) || radio.hasAttribute('disabled')) return;
        this.value = radio.getAttribute('value') ?? '';
      });
      rove(this, 'glaze-radio', {
        axis: 'vertical',
        select: true,
        onSelect: (radio) => {
          this.value = radio.getAttribute('value') ?? '';
        },
      });
      if (!this.hasAttribute('value')) {
        const preset = this.querySelector('glaze-radio[checked]');
        if (preset) this.setAttribute('value', preset.getAttribute('value') ?? '');
      }
    }
    this._sync(false);
  }

  get value() {
    return this.getAttribute('value') ?? '';
  }

  set value(next) {
    const value = String(next);
    const changed = this.getAttribute('value') !== value;
    this.setAttribute('value', value);
    this._sync(changed);
  }

  _sync(notify) {
    const value = this.value;
    const radios = [...this.querySelectorAll('glaze-radio')];
    let tabbed = false;
    for (const radio of radios) {
      const on = (radio.getAttribute('value') ?? '') === value && value !== '';
      radio.setAttribute('aria-checked', on ? 'true' : 'false');
      radio.tabIndex = on ? 0 : -1;
      if (on) tabbed = true;
      radio._paint?.();
    }
    if (!tabbed && radios[0]) radios[0].tabIndex = 0;
    this._internals.setFormValue(value);
    if (notify) emit(this, 'glaze-change', { value });
  }
}

define('glaze-radio', GlazeRadio);
define('glaze-radio-group', GlazeRadioGroup);

/* src/components/range.js */
class GlazeRange extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['value', 'min', 'max', 'step', 'disabled'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this._thumb = document.createElement('div');
      this._thumb.className = 'glaze-range-thumb';
      this.append(this._thumb);
      this.setAttribute('role', 'slider');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      this.addEventListener('pointerdown', (event) => this._fromPointer(event, true));
      window.addEventListener('pointermove', (event) => {
        if (this._dragging) this._fromPointer(event, false);
      });
      window.addEventListener('pointerup', () => {
        this._dragging = false;
      });
      this.addEventListener('keydown', (event) => this._key(event));
    }
    if (!this._trackGlass) {
      this._trackGlass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 999 }));
      this._thumbGlass = mount(this._thumb, () => glassProps(this._thumb, { material: 'clear', swell: true, pressable: true, radius: 999 }));
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._trackGlass?.destroy();
    this._thumbGlass?.destroy();
    this._trackGlass = null;
    this._thumbGlass = null;
  }

  attributeChangedCallback(name, oldValue, value) {
    if (oldValue === value) return;
    this._sync(name === 'value' && oldValue !== null && this._built);
  }

  get value() {
    return String(this._clamp(this.getAttribute('value')));
  }

  set value(next) {
    this.setAttribute('value', String(this._clamp(next)));
  }

  _bounds() {
    const min = Number(this.getAttribute('min') ?? 0);
    const max = Number(this.getAttribute('max') ?? 100);
    const step = Number(this.getAttribute('step') ?? 1) || 1;
    return { min, max, step };
  }

  _clamp(input) {
    const { min, max, step } = this._bounds();
    let value = Number(input);
    if (!Number.isFinite(value)) value = min;
    value = Math.round((value - min) / step) * step + min;
    return Math.min(max, Math.max(min, value));
  }

  _sync(notify) {
    if (!this._built) return;
    const { min, max } = this._bounds();
    const value = this._clamp(this.getAttribute('value') ?? min);
    const span = max - min || 1;
    this.style.setProperty('--x', `${((value - min) / span) * 100}%`);
    this.setAttribute('aria-valuemin', String(min));
    this.setAttribute('aria-valuemax', String(max));
    this.setAttribute('aria-valuenow', String(value));
    if (this.getAttribute('label')) this.setAttribute('aria-label', this.getAttribute('label'));
    this._internals.setFormValue(String(value));
    if (notify) emit(this, 'glaze-change', { value });
  }

  _fromPointer(event, start) {
    if (this.hasAttribute('disabled')) return;
    if (start) {
      this._dragging = true;
      this.setPointerCapture?.(event.pointerId);
      this.focus();
    }
    const rect = this.getBoundingClientRect();
    const { min, max } = this._bounds();
    const t = rect.width ? (event.clientX - rect.left) / rect.width : 0;
    this.value = min + Math.min(1, Math.max(0, t)) * (max - min);
  }

  _key(event) {
    const { min, max, step } = this._bounds();
    const current = Number(this.value);
    let next = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = current + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = current - step;
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    else return;
    event.preventDefault();
    this.value = next;
  }
}

define('glaze-range', GlazeRange);

/* src/components/dropdown.js */
class GlazeItem extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'menuitem');
    this.tabIndex = -1;
  }
}

class GlazeDropdown extends HTMLElement {
  connectedCallback() {
    if (this._built) return;
    this._built = true;
    const items = [...this.querySelectorAll(':scope > glaze-item')];
    this._trigger = document.createElement('glaze-button');
    this._trigger.setAttribute('type', 'button');
    this._trigger.textContent = this.getAttribute('label') || 'Menu';
    this._panel = document.createElement('div');
    this._panel.className = 'glaze-pop';
    this._panel.hidden = true;
    this._panel.dataset.glazeOverlay = '';
    this._panel.setAttribute('role', 'menu');
    this._panel.append(...items);
    this.append(this._trigger, this._panel);
    this._glass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 16 }));
    this._open = false;
    this._trigger.addEventListener('click', () => this.toggle());
    this._trigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.open();
      }
    });
    this._panel.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const item = event.target.closest('glaze-item');
      if (!item) return;
      event.preventDefault();
      item.click();
    });
    this._panel.addEventListener('click', (event) => {
      const item = event.target.closest('glaze-item');
      if (!item || item.hasAttribute('disabled')) return;
      emit(this, 'glaze-select', { value: item.getAttribute('value') ?? item.textContent.trim() });
      this.close();
    });
    rove(this._panel, 'glaze-item', { axis: 'vertical' });
    this._stop = trackOutside(this, () => this._open, () => this.close());
  }

  disconnectedCallback() {
    this._stop?.();
    this._glass?.destroy();
    this._glass = null;
    this._built = false;
  }

  toggle() {
    if (this._open) this.close();
    else this.open();
  }

  open() {
    this._open = true;
    this._trigger.setAttribute('aria-expanded', 'true');
    placePanel(this._panel, this._trigger, { prefer: 'below', align: 'start' });
    this._glass?.touch();
    const first = this._panel.querySelector('glaze-item:not([disabled])');
    if (first) first.tabIndex = 0;
    first?.focus();
  }

  close() {
    if (!this._open && this._panel?.hidden) return;
    this._open = false;
    this._trigger?.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
    if (this._trigger && this.contains(document.activeElement)) this._trigger.focus();
  }
}

define('glaze-item', GlazeItem);
define('glaze-dropdown', GlazeDropdown);

/* src/components/select.js */
class GlazeOption extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'option');
    this.tabIndex = -1;
  }
}

class GlazeSelect extends HTMLElement {
  static formAssociated = true;
  static get observedAttributes() {
    return ['value', 'disabled', 'placeholder'];
  }

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const options = [...this.querySelectorAll(':scope > glaze-option')];
      this._trigger = document.createElement('button');
      this._trigger.type = 'button';
      this._trigger.className = 'glaze-select-trigger';
      this._panel = document.createElement('div');
      this._panel.className = 'glaze-pop';
      this._panel.hidden = true;
      this._panel.dataset.glazeOverlay = '';
      this._panel.setAttribute('role', 'listbox');
      this._panel.append(...options);
      this.append(this._trigger, this._panel);
      this.setAttribute('role', 'combobox');
      this._trigger.addEventListener('click', () => (this._open ? this.close() : this.open()));
      this._panel.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        const option = event.target.closest('glaze-option');
        if (!option || option.hasAttribute('disabled')) return;
        event.preventDefault();
        this.value = option.getAttribute('value') ?? option.textContent.trim();
        this.close();
      });
      this._panel.addEventListener('click', (event) => {
        const option = event.target.closest('glaze-option');
        if (!option || option.hasAttribute('disabled')) return;
        this.value = option.getAttribute('value') ?? option.textContent.trim();
        this.close();
      });
      rove(this._panel, 'glaze-option', {
        axis: 'vertical',
        select: true,
        onSelect: (option) => {
          this.value = option.getAttribute('value') ?? option.textContent.trim();
          this.close();
        },
      });
      this._stop = trackOutside(this, () => this._open, () => this.close());
      this._glass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 14 }));
      this._panelGlass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 16 }));
      if (!this.hasAttribute('value')) {
        const selected = options.find((option) => option.hasAttribute('selected')) || options[0];
        if (selected) this.setAttribute('value', selected.getAttribute('value') ?? selected.textContent.trim());
      }
    }
    this._sync(false);
  }

  disconnectedCallback() {
    this._stop?.();
    this._glass?.destroy();
    this._panelGlass?.destroy();
    this._glass = null;
    this._panelGlass = null;
    this._built = false;
  }

  get value() {
    return this.getAttribute('value') ?? '';
  }

  set value(next) {
    const value = String(next);
    const changed = value !== this.getAttribute('value');
    this.setAttribute('value', value);
    this._sync(changed);
  }

  attributeChangedCallback() {
    this._sync(false);
  }

  _labelFor(value) {
    for (const option of this.querySelectorAll('glaze-option')) {
      const current = option.getAttribute('value') ?? option.textContent.trim();
      if (current === value) return option.textContent.trim();
    }
    return this.getAttribute('placeholder') || 'Select';
  }

  _sync(notify) {
    if (!this._built) return;
    const value = this.value;
    for (const option of this.querySelectorAll('glaze-option')) {
      const current = option.getAttribute('value') ?? option.textContent.trim();
      option.setAttribute('aria-selected', current === value ? 'true' : 'false');
    }
    this._trigger.textContent = this._labelFor(value);
    this._internals.setFormValue(value);
    this.setAttribute('aria-expanded', this._open ? 'true' : 'false');
    if (notify) emit(this, 'glaze-change', { value });
  }

  open() {
    if (this.hasAttribute('disabled')) return;
    this._open = true;
    this.setAttribute('aria-expanded', 'true');
    placePanel(this._panel, this, { prefer: 'below' });
    this._panelGlass?.touch();
    const current = this._panel.querySelector('[aria-selected="true"]') || this._panel.querySelector('glaze-option');
    if (current) current.tabIndex = 0;
    current?.focus();
  }

  close() {
    this._open = false;
    this.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
  }
}

define('glaze-option', GlazeOption);
define('glaze-select', GlazeSelect);

/* src/components/popover.js */
class GlazePopover extends HTMLElement {
  connectedCallback() {
    if (this._built) return;
    this._built = true;
    const body = document.createElement('div');
    body.className = 'glaze-pop-body';
    while (this.firstChild) body.append(this.firstChild);
    this._trigger = document.createElement('glaze-button');
    this._trigger.setAttribute('type', 'button');
    this._trigger.textContent = this.getAttribute('label') || 'Details';
    this._panel = document.createElement('div');
    this._panel.className = 'glaze-pop';
    this._panel.hidden = true;
    this._panel.dataset.glazeOverlay = '';
    this._panel.setAttribute('role', 'dialog');
    this._panel.append(body);
    this.append(this._trigger, this._panel);
    this._glass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 18 }));
    this._open = false;
    this._trigger.addEventListener('click', () => this.toggle());
    this._stop = trackOutside(this, () => this._open, () => this.close());
  }

  disconnectedCallback() {
    this._stop?.();
    this._glass?.destroy();
    this._glass = null;
    this._built = false;
  }

  toggle() {
    if (this._open) this.close();
    else this.open();
  }

  open() {
    this._open = true;
    this._trigger.setAttribute('aria-expanded', 'true');
    placePanel(this._panel, this._trigger, { prefer: 'below', align: 'start' });
    this._panel.style.minWidth = '220px';
    this._glass?.touch();
  }

  close() {
    this._open = false;
    this._trigger?.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
  }
}

define('glaze-popover', GlazePopover);

/* src/components/dialog.js */
let titleId = 0;

class GlazeDialog extends HTMLElement {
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

/* src/components/accordion.js */
class GlazeAccordionItem extends HTMLElement {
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

class GlazeAccordion extends HTMLElement {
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

/* src/components/search.js */
class GlazeSearch extends HTMLElement {
  static formAssociated = true;

  constructor() {
    super();
    this._internals = this.attachInternals();
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      const options = [...this.querySelectorAll(':scope > glaze-option')];
      this._input = document.createElement('input');
      this._input.type = 'search';
      this._input.className = 'glaze-field';
      this._input.placeholder = this.getAttribute('placeholder') || 'Search';
      this._input.setAttribute('role', 'combobox');
      this._input.setAttribute('aria-autocomplete', 'list');
      this._input.setAttribute('aria-expanded', 'false');
      this._panel = document.createElement('div');
      this._panel.className = 'glaze-pop';
      this._panel.hidden = true;
      this._panel.dataset.glazeOverlay = '';
      this._panel.setAttribute('role', 'listbox');
      this._panel.append(...options);
      this.append(this._input, this._panel);
      this._glass = mount(this, () => glassProps(this, { material: 'clear', swell: false, pressable: false, radius: 999 }));
      this._panelGlass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 16 }));
      this._open = false;
      this._input.addEventListener('input', () => this._onInput());
      this._input.addEventListener('focus', () => this._show());
      this._input.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') this.close();
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          this._show();
          this._panel.querySelector('glaze-option:not([hidden])')?.focus();
        }
      });
      this._panel.addEventListener('click', (event) => {
        const option = event.target.closest('glaze-option');
        if (!option) return;
        this._input.value = option.textContent.trim();
        this._internals.setFormValue(this._input.value);
        emit(this, 'glaze-select', { value: option.getAttribute('value') ?? this._input.value });
        this.close();
      });
      this._stop = trackOutside(this, () => this._open, () => this.close());
    }
  }

  disconnectedCallback() {
    this._stop?.();
    this._glass?.destroy();
    this._panelGlass?.destroy();
    this._glass = null;
    this._panelGlass = null;
    this._built = false;
  }

  get value() {
    return this._input?.value ?? '';
  }

  set value(next) {
    if (this._input) this._input.value = String(next);
    this._internals.setFormValue(String(next));
  }

  close() {
    this._open = false;
    this._input?.setAttribute('aria-expanded', 'false');
    if (this._panel) this._panel.hidden = true;
  }

  _onInput() {
    this._internals.setFormValue(this._input.value);
    emit(this, 'glaze-change', { value: this._input.value });
    this._filter();
    this._show();
  }

  _filter() {
    const query = this._input.value.trim().toLowerCase();
    let shown = 0;
    for (const option of this._panel.querySelectorAll('glaze-option')) {
      const match = !query || option.textContent.toLowerCase().includes(query);
      option.hidden = !match;
      if (match) shown += 1;
    }
    return shown;
  }

  _show() {
    const shown = this._filter();
    this._open = shown > 0;
    this._input.setAttribute('aria-expanded', this._open ? 'true' : 'false');
    if (!this._open) {
      this._panel.hidden = true;
      return;
    }
    placePanel(this._panel, this, { prefer: 'below' });
    this._panelGlass?.touch();
  }
}

define('glaze-search', GlazeSearch);

/* src/components/toast.js */
class GlazeToaster extends HTMLElement {
  connectedCallback() {
    this.setAttribute('role', 'region');
    this.setAttribute('aria-label', 'Notifications');
    this.setAttribute('aria-live', 'polite');
    this.dataset.glazeOverlay = '';
  }
}

class GlazeToast extends HTMLElement {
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

function toast(title, options = {}) {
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

/* src/components/slide-confirm.js */
class GlazeSlideConfirm extends HTMLElement {
  static get observedAttributes() {
    return ['label', 'disabled'];
  }

  constructor() {
    super();
    this._p = createSpring(0, 18, 0.78);
    this._drag = false;
    this._done = false;
  }

  connectedCallback() {
    if (!this._built) {
      this._built = true;
      this._label = document.createElement('span');
      this._label.className = 'glaze-slide-label';
      this._thumb = document.createElement('div');
      this._thumb.className = 'glaze-slide-thumb';
      this._thumb.setAttribute('aria-hidden', 'true');
      this.append(this._label, this._thumb);
      this.setAttribute('role', 'slider');
      this.setAttribute('aria-valuemin', '0');
      this.setAttribute('aria-valuemax', '100');
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      this.addEventListener('pointerdown', (event) => this._down(event));
      this.addEventListener('keydown', (event) => this._key(event));
    }
    if (!this._trackGlass) {
      this._trackGlass = mount(this, () => glassProps(this, { material: 'frosted', swell: false, pressable: false, radius: 999 }));
      this._thumbGlass = mount(this._thumb, () => {
        const props = glassProps(this._thumb, { material: 'clear', swell: false, pressable: true, radius: 999 });
        if (this._done) {
          props.tint = [0.09, 0.55, 0.36];
          props.tintAmount = 0.7;
        }
        return props;
      }, (dt) => this._tick(dt));
    }
    this._writeLabel();
    this._place();
  }

  disconnectedCallback() {
    this._trackGlass?.destroy();
    this._thumbGlass?.destroy();
    this._trackGlass = null;
    this._thumbGlass = null;
  }

  attributeChangedCallback() {
    this._writeLabel();
  }

  reset() {
    this._done = false;
    this._drag = false;
    this.classList.remove('is-done');
    this._writeLabel();
    this._thumbGlass?.touch();
  }

  _writeLabel() {
    if (!this._label) return;
    this._label.textContent = this._done
      ? (this.getAttribute('done-label') || 'Confirmed')
      : (this.getAttribute('label') || 'Slide to confirm');
  }

  _travel() {
    return Math.max(0, this.clientWidth - 64);
  }

  _place() {
    const travel = this._travel();
    this._thumb.style.transform = `translateX(${this._p.x * travel}px)`;
    this.setAttribute('aria-valuenow', String(Math.round(this._p.x * 100)));
    this._label.style.opacity = String(1 - this._p.x * 0.85);
  }

  _tick(dt) {
    if (this._drag) return false;
    const moving = stepSpring(this._p, this._done ? 1 : 0, dt, motion.reduced);
    this._place();
    return moving;
  }

  _down(event) {
    if (this.hasAttribute('disabled') || this._done) return;
    if (!event.target.closest('.glaze-slide-thumb') && event.target !== this) return;
    this._drag = true;
    this.setPointerCapture?.(event.pointerId);
    const move = (ev) => this._move(ev);
    const up = (ev) => {
      this._drag = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this._finish(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    this._move(event);
  }

  _move(event) {
    const rect = this.getBoundingClientRect();
    const travel = this._travel() || 1;
    const x = event.clientX - rect.left - 28;
    this._p.x = Math.min(1, Math.max(0, x / travel));
    this._p.v = 0;
    this._place();
    this._thumbGlass?.touch();
  }

  _finish() {
    if (this._p.x >= 0.92) {
      this._p.x = 1;
      this._p.v = 0;
      this._done = true;
      this.classList.add('is-done');
      this._writeLabel();
      this._place();
      this._thumbGlass?.touch();
      emit(this, 'glaze-confirm', {});
      if (this.hasAttribute('autoreset')) setTimeout(() => this.isConnected && this.reset(), 900);
    }
    this._thumbGlass?.touch();
  }

  _key(event) {
    if (this._done) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this._p.x = Math.min(1, this._p.x + 0.08);
      this._place();
      if (this._p.x >= 0.92) this._finish();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this._p.x = Math.max(0, this._p.x - 0.08);
      this._place();
    } else if (event.key === 'Home') {
      this._p.x = 0;
      this._place();
    } else if (event.key === 'End' || event.key === 'Enter') {
      event.preventDefault();
      this._p.x = 1;
      this._finish();
    }
  }
}

define('glaze-slide-confirm', GlazeSlideConfirm);

/* src/components/navbar.js */
class GlazeNavbar extends HTMLElement {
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

/* src/components/dock.js */
class GlazeDock extends HTMLElement {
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

/* src/components/tooltip.js */
let tooltipId = 0;

class GlazeTooltip extends HTMLElement {
  connectedCallback() {
    if (this._built) return;
    this._built = true;
    this._panel = document.createElement('div');
    this._panel.className = 'glaze-pop glaze-tip';
    this._panel.hidden = true;
    this._panel.dataset.glazeOverlay = '';
    this._panel.id = `glaze-tip-${++tooltipId}`;
    this._panel.setAttribute('role', 'tooltip');
    this._panel.textContent = this.getAttribute('text') || '';
    this.append(this._panel);
    this._glass = mount(this._panel, () => glassProps(this._panel, { material: 'frosted', swell: false, pressable: false, radius: 12 }));
    const target = this.querySelector(':scope > :not(.glaze-pop):not(.glaze-surface)');
    if (target && !target.getAttribute('aria-describedby')) target.setAttribute('aria-describedby', this._panel.id);
    this.addEventListener('pointerenter', () => this._schedule());
    this.addEventListener('pointerleave', () => this._hide());
    this.addEventListener('focusin', () => this._show());
    this.addEventListener('focusout', () => this._hide());
  }

  disconnectedCallback() {
    clearTimeout(this._timer);
    this._glass?.destroy();
    this._glass = null;
    this._built = false;
  }

  static get observedAttributes() {
    return ['text'];
  }

  attributeChangedCallback() {
    if (this._panel) this._panel.textContent = this.getAttribute('text') || '';
  }

  _schedule() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this._show(), 280);
  }

  _show() {
    clearTimeout(this._timer);
    if (!this._panel) return;
    this._panel.textContent = this.getAttribute('text') || '';
    const anchor = this.querySelector(':scope > :not(.glaze-pop):not(.glaze-surface)') || this;
    placePanel(this._panel, anchor, { prefer: 'above', align: 'center' });
    this._panel.style.minWidth = '0';
    this._glass?.touch();
  }

  _hide() {
    clearTimeout(this._timer);
    if (this._panel) this._panel.hidden = true;
  }
}

define('glaze-tooltip', GlazeTooltip);

/* src/glaze.js */
const Glaze = {
  version: '0.1.0',
  materials,
  get supported() {
    return engine.ok;
  },
  toast,
  refresh() {
    engine.refresh();
  },
  setQuality(level) {
    engine.setQuality(level);
  },
};

globalThis.Glaze = Glaze;

export { Glaze };
