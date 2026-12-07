export const motion = {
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
