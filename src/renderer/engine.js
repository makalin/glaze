import { createSpring, stepSpring } from '../physics/spring.js';
import { motion } from '../core/motion.js';
import { FRAGMENT, VERTEX } from '../shaders/glass.js';
import { deviceRatio, ensureSnapshot, invalidateSnapshot, sampleRegion, snapshotGeneration, snapshotPending } from './snapshot.js';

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

export const engine = {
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

export function bindGlass(host, read, tick) {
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
