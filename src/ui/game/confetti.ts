/** Semburan confetti singkat saat pemain menyetujui tawaran. Murni hiasan. */
export function burst(): void {
  if (typeof document === 'undefined' || document.documentElement.dataset.reduceMotion === 'true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'px-burst';
  box.setAttribute('aria-hidden', 'true');
  for (let k = 0; k < 36; k++) {
    const p = document.createElement('i');
    const a = (k / 36) * Math.PI * 2;
    p.style.cssText = `background:${['#ff4f8b', '#ffc53d', '#43c95a', '#57b8ff', '#b06cff', '#fff'][k % 6]};--x:${Math.round(Math.cos(a) * (90 + ((k * 37) % 110)))}px;--y:${Math.round(Math.sin(a) * (90 + ((k * 53) % 130)) - 60)}px`;
    box.append(p);
  }
  document.body.append(box);
  window.setTimeout(() => box.remove(), 1100);
}
