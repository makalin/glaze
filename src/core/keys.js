export function onActivate(el, fn) {
  el.addEventListener('keydown', (event) => {
    if (event.target !== el) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    fn(event);
  });
}

/** Arrow keys move focus between items. `select` also activates the newly focused item. */
export function rove(container, selector, { axis = 'horizontal', loop = true, select = false, onSelect } = {}) {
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
