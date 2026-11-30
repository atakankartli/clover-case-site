// Clover Case site hero: scroll position -> case opening. No libraries. Without this file the hero shows the open case.
(() => {
  const el = document.querySelector('.cch'); if (!el) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('cch-open'); return; }
  el.classList.add('cch-live');
  const cl = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const ss = (x, a, b) => { const t = cl(x, a, b); return t * t * (3 - 2 * t); };
  const back = t => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };   // settles with a small overshoot
  let last = -1, raf = 0;
  const draw = () => {
    raf = 0;
    const r = el.getBoundingClientRect(), span = r.height - innerHeight;
    const p = span > 0 ? cl(-r.top, 0, span * 0.9) : 1;        // the last tenth holds the open case
    if (Math.abs(p - last) < 0.0005) return; last = p;
    const g = ss(p, 0.04, 0.42), o = cl(p, 0.44, 0.68), opened = ss(p, 0.44, 0.50);
    const flash = ss(p, 0.42, 0.47) * (1 - ss(p, 0.47, 0.64));
    const set = (k, v) => el.style.setProperty(k, v);
    set('--glow', ((0.14 + 0.86 * g) * (1 - ss(p, 0.46, 0.54))).toFixed(3));
    set('--halo', (g * 0.85 * (1 - opened) + opened * (0.5 + 0.5 * flash)).toFixed(3));
    set('--closed', (1 - opened).toFixed(3));
    set('--base', opened.toFixed(3));
    set('--lidA', o > 0 ? '1' : '0');
    set('--lid', (-(1 - back(o)) * 88).toFixed(2) + 'deg');
    set('--flash', flash.toFixed(3));
    set('--rays', (ss(p, 0.40, 0.48) * (1 - 0.72 * ss(p, 0.50, 0.72))).toFixed(3));
    set('--lift', (g * (1 - opened)).toFixed(3));
    const sh = ss(p, 0.30, 0.42) * (1 - opened);              // the lid rattles just before it gives
    set('--shake', (Math.sin(p * 520) * 2.2 * sh).toFixed(2) + 'px');
    set('--t1', (1 - ss(p, 0.34, 0.45)).toFixed(3));
    const t2 = ss(p, 0.58, 0.72);
    set('--t2', t2.toFixed(3)); set('--t2y', ((1 - t2) * 22).toFixed(1) + 'px');
    set('--hint', (1 - ss(p, 0.02, 0.10)).toFixed(3));
    el.classList.toggle('cch-open', t2 > 0.6);
  };
  const tick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', tick, { passive: true }); addEventListener('resize', tick); draw();
})();
