// Removes the hairlines that show inside panels and pill buttons.
// Cause: a CSS border-image is drawn as 9 separate slices; when the stage is scaled by a fractional
// factor the slices no longer meet on whole pixels and the background shows through the joins.
// Fix: compose the same 9 slices once into ONE bitmap per element size and use it as a plain background.
(function () {
  'use strict';
  const SEL = '.card', S = 2;      // pill buttons (.act) are seam-free CSS caps now (see play.html)               // S = bitmap pixels per layout pixel
  const images = {}, cache = {}, pending = {};

  function image(url) {
    return images[url] || (images[url] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }));
  }
  function four(a) { return a.length === 1 ? [a[0], a[0], a[0], a[0]] : a.length === 2 ? [a[0], a[1], a[0], a[1]] : a.length === 3 ? [a[0], a[1], a[2], a[1]] : a; }

  function paint(el) {
    const keep = el.style.background;
    el.style.borderImage = ''; el.style.background = '';          // read what the stylesheet asks for
    const cs = getComputedStyle(el), m = /url\(["']?(.*?)["']?\)/.exec(cs.borderImageSource || '');
    const W = el.offsetWidth, H = el.offsetHeight;
    if (!m || !W || !H) { el.style.background = m ? keep : ''; if (m && keep) el.style.borderImage = 'none'; return; }
    const sl = four((cs.borderImageSlice.match(/[\d.]+/g) || ['0']).map(Number));           // top right bottom left, source px
    const bw = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map(parseFloat);
    const key = [m[1], sl, bw, W, H].join('|');
    const apply = (url) => { el.style.borderImage = 'none'; el.style.background = `url("${url}") 0 0 / 100% 100% no-repeat border-box`; el.__dsKey = key; };
    if (cache[key]) return apply(cache[key]);
    if (keep) { el.style.borderImage = 'none'; el.style.background = keep; }               // keep the old bitmap until the new one is ready
    // the bitmap is encoded with toBlob (in the background) instead of toDataURL: the synchronous PNG encode froze
    // the screen for a moment whenever a new size appeared, e.g. the result card popping up during the finish
    const job = pending[key] || (pending[key] = image(m[1]).then((im) => new Promise((ok) => {
      const c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
      const g = c.getContext('2d'), iw = im.naturalWidth, ih = im.naturalHeight;
      const sx = [0, sl[3], iw - sl[1], iw], sy = [0, sl[0], ih - sl[2], ih];
      const dx = [0, bw[3] * S, (W - bw[1]) * S, W * S].map(Math.round), dy = [0, bw[0] * S, (H - bw[2]) * S, H * S].map(Math.round);
      for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) {
        const sw = sx[q + 1] - sx[q], sh = sy[r + 1] - sy[r], dw = dx[q + 1] - dx[q], dh = dy[r + 1] - dy[r];
        if (sw > 0 && sh > 0 && dw > 0 && dh > 0) g.drawImage(im, sx[q], sy[r], sw, sh, dx[q], dy[r], dw, dh);
      }
      c.toBlob((b) => ok(b ? URL.createObjectURL(b) : c.toDataURL('image/png')), 'image/png');
    })).then((url) => {                                                                     // decode it before swapping, so the swap itself never stalls
      const im = new Image(); im.src = url;
      return (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => (cache[key] = url));
    }));
    job.then((url) => { if (el.isConnected && el.offsetWidth === W && el.offsetHeight === H) apply(url); })
      .catch(() => {});                                                                     // image missing: the CSS border-image stays
  }

  const ro = new ResizeObserver((es) => es.forEach((e) => paint(e.target)));
  function adopt(root) {
    if (root.nodeType !== 1) return;
    const list = root.matches(SEL) ? [root] : []; list.push(...root.querySelectorAll(SEL));
    list.forEach((el) => { if (!el.__ds) { el.__ds = 1; ro.observe(el, { box: 'border-box' }); } });
  }
  function start() {
    adopt(document.documentElement);
    new MutationObserver((ms) => ms.forEach((mu) => {
      if (mu.type === 'childList') mu.addedNodes.forEach(adopt);
      else if (mu.target.__ds) paint(mu.target); else adopt(mu.target);                   // class change, e.g. green -> gold
    })).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
