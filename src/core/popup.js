function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function placePanel(panel, anchor, { prefer = 'below', align = 'start', gap = 8 } = {}) {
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

export function trackOutside(root, isOpen, close) {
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
