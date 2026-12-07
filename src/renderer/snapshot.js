import { isVisibleColor } from '../core/color.js';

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

export function invalidateSnapshot() {
  cache.dirty = true;
}

export function deviceRatio() {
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

export function snapshotGeneration() {
  return cache.generation;
}

export function snapshotPending() {
  return cache.dirty || !cache.canvas;
}

export function ensureSnapshot(force = false) {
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
export function sampleRegion(rect, target) {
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
