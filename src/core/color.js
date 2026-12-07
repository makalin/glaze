/** Parse #rgb, #rrggbb, rgb(), and rgba() into 0–1 channels. */

export function parseColor(value, fallback = [1, 1, 1]) {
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

export function isVisibleColor(color) {
  if (!color || color === 'transparent') return false;
  return !/rgba?\([^)]*,\s*0(?:\.0+)?\s*\)/.test(color);
}
