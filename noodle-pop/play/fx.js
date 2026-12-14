// Noodle Pop win celebration: a full-screen 2D canvas over the game. Look (glow sparks, star shower) by the Game designer;
// keep the three function names, play3d.js calls them.
//   FX.popBalls(list)  - list of { x, y, r, src } in CLIENT px: copies of the board's balls burst out of their
//                        sockets, spin, fall with gravity and bounce off the bottom edge, then drop away
//   FX.fireworks(n, big) - n rockets rise and burst into candy-coloured sparks with a little glitter trail
//   FX.confetti(n)     - ribbons of confetti falling from the top
// Everything runs on one requestAnimationFrame loop that stops itself when the last particle is gone.
const FX = (() => {
  const cv = document.createElement('canvas');
  cv.id = 'fxCanvas';
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;';
  document.body.appendChild(cv);
  const cx = cv.getContext('2d');
  const LOW = ((navigator.hardwareConcurrency || 4) <= 4) || ((navigator.deviceMemory || 4) <= 3);
  const MAX_PARTS = LOW ? 140 : 260;
  let W = 0, H = 0, DPR = 1;
  // 1.0 canvas px per CSS px on low-end phones (1.25x otherwise): soft glows look identical with far less fill-rate
  function size() { DPR = Math.min(LOW ? 1 : 1.25, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  addEventListener('resize', size); size();
  const COLORS = ['#FF5A6E', '#FFC93C', '#4FC3F7', '#B388FF', '#7CE577', '#FF8FD1', '#FFFFFF', '#FF9F43'];
  const imgs = {};
  const img = src => imgs[src] || (imgs[src] = Object.assign(new Image(), { src }));
  let parts = [], running = false, last = 0, cover = null;   // cover(): [{ x, y, w, h, round }] in client px, or null
  const rnd = (a, b) => a + Math.random() * (b - a);

  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    cx.clearRect(0, 0, W, H);
    // the closing / closed case lid hides what flies behind it: clip every particle out of its rounded rectangle
    let clipped = false;
    if (cover) {
      const rs = cover() || [];
      if (rs.length) {
        cx.save(); cx.beginPath(); cx.rect(0, 0, W, H);
        for (const r of rs) { const rad = Math.min(r.w, r.h) * (r.round || 0.12); if (cx.roundRect) cx.roundRect(r.x, r.y, r.w, r.h, rad); else cx.rect(r.x, r.y, r.w, r.h); }
        cx.clip('evenodd'); clipped = true;
      }
    }
    let write = 0, add = false; cx.globalCompositeOperation = 'source-over';
    const spawned = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.delay > 0) { p.delay -= dt; parts[write++] = p; continue; }
      p.age += dt;
      if (p.age > p.life) { if (p.onEnd) p.onEnd(p); continue; }
      p.vy += p.g * dt; p.vx *= p.drag; p.vy *= p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.bounce && p.y > H - p.r && p.vy > 0 && p.bounces < 2) { p.y = H - p.r; p.vy *= -0.55; p.vx *= 0.8; p.bounces++; }
      const k = p.age / p.life, a = k > 0.75 ? (1 - k) / 0.25 : 1;
      cx.globalAlpha = Math.max(0, a);
      if (!!p.light !== add) { add = !!p.light; cx.globalCompositeOperation = add ? 'lighter' : 'source-over'; }
      p.draw(p, k);
      if (!LOW && p.trail && parts.length + spawned.length < MAX_PARTS && Math.random() < 12 * dt) spawned.push(spark(p.x, p.y, rnd(-20, 20), rnd(-10, 30), p.color, 0.45, p.r * 0.5));
      parts[write++] = p;
    }
    parts.length = write;
    if (spawned.length) for (let i = 0; i < spawned.length && parts.length < MAX_PARTS; i++) parts.push(spawned[i]);
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    if (clipped) cx.restore();
    if (parts.length) requestAnimationFrame(loop); else { running = false; cx.clearRect(0, 0, W, H); }
  }
  function add(list) {
    const room = MAX_PARTS - parts.length;
    if (room > 0) parts.push(...(list.length > room ? list.slice(0, room) : list));
    if (!running && parts.length) { running = true; last = performance.now(); requestAnimationFrame(loop); }
  }

  // soft glowing dot per colour (white-hot core, coloured halo), drawn additively so bursts look like light, not flat dots
  const glows = {};
  function glow(color) {
    if (glows[color]) return glows[color];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.07, '#fff'); gr.addColorStop(0.2, color); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.globalAlpha = 1; g.fillRect(0, 0, 64, 64);
    g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.35, 'rgba(0,0,0,0.85)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, 64, 64);
    return (glows[color] = c);
  }
  function drawSpark(p) {
    const k = p.age / p.life, R = p.r * (p.twinkle && k > 0.55 ? 0.7 + 0.6 * Math.abs(Math.sin(p.age * 34 + p.seed)) : 1) * (1 - k * 0.35);
    if (p.streak) {            // a short tail along the direction of travel
      const v = Math.hypot(p.vx, p.vy) || 1, L = Math.min(p.streak, v * 0.06);
      cx.strokeStyle = p.color; cx.lineCap = 'round'; cx.lineWidth = R * 0.5; cx.globalAlpha *= 0.55;
      cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx / v * L, p.y - p.vy / v * L); cx.stroke(); cx.globalAlpha /= 0.55;
    }
    cx.drawImage(glow(p.color), p.x - R * 2.6, p.y - R * 2.6, R * 5.2, R * 5.2);
  }
  function spark(x, y, vx, vy, color, life, r) {   // light: drawn additively ('lighter'); the loop sets the blend mode
    return { x, y, vx, vy, g: 260, drag: 0.985, rot: 0, vr: 0, age: 0, life, r, color, delay: 0, seed: Math.random() * 9, draw: drawSpark, light: true };
  }
  function burst(x, y, big) {
    const S = Math.min(W, H) / 430;      // sized to the screen
    const n = LOW ? (big ? 28 : 20) : (big ? 44 : 32), i0 = (Math.random() * COLORS.length) | 0, base = COLORS[i0], alt = COLORS[(i0 + 1 + ((Math.random() * (COLORS.length - 1)) | 0)) % COLORS.length], sp = (big ? 430 : 350) * S;
    const out = [];
    for (let i = 0; i < n; i++) {        // outer shell: long glowing streaks that hang and twinkle out
      const a = (i / n) * 6.283 + rnd(-0.06, 0.06), v = sp * rnd(0.82, 1);
      const s = spark(x, y, Math.cos(a) * v, Math.sin(a) * v, base, rnd(1.25, 1.75), rnd(4.2, 6) * S);
      s.g = 150 * S; s.drag = 0.955; s.streak = 26 * S; s.twinkle = true; s.trail = i % 5 === 0;
      out.push(s);
    }
    for (let i = 0; i < n / 2; i++) {    // inner heart in a second colour
      const a = rnd(0, 6.283), v = sp * rnd(0.2, 0.55);
      const s = spark(x, y, Math.cos(a) * v, Math.sin(a) * v, alt, rnd(0.9, 1.3), rnd(3.4, 5) * S);
      s.g = 120 * S; s.drag = 0.96; s.twinkle = true; out.push(s);
    }
    // a soft flash at the centre
    out.push({ x, y, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, age: 0, life: 0.42, r: (big ? 150 : 120) * S, delay: 0, color: '#FFF6D8', light: true,
      draw: (p, k) => { const R = p.r * (0.45 + k); cx.globalAlpha = (1 - k) * 0.9; cx.drawImage(glow(p.color), p.x - R, p.y - R, R * 2, R * 2); } });
    add(out);
    if (typeof SFX !== 'undefined' && SFX.pop) SFX.pop();
  }
  function fireworks(n = 5, big = false) {
    const out = [], S = Math.min(W, H) / 430;
    for (let i = 0; i < n; i++) {
      const tx = W * (0.14 + 0.72 * ((i * 0.618 + Math.random() * 0.25) % 1)), ty = H * rnd(0.14, 0.5), x0 = tx + rnd(-50, 50), t = rnd(0.6, 0.85);
      const r = spark(x0, H + 10, (tx - x0) / t, (ty - H - 10) / t, '#FFE9A8', t, 4.5 * S);
      r.g = 0; r.drag = 1; r.streak = 46 * S; r.delay = i * (big ? 0.26 : 0.32) + rnd(0, 0.12); r.trail = true; r.onEnd = p => burst(p.x, p.y, big);
      out.push(r);
    }
    add(out);
  }
  function popBalls(list) {
    const out = list.map((b, i) => ({
      x: b.x, y: b.y, vx: rnd(-260, 260), vy: rnd(-980, -620), g: 1500, drag: 0.995, rot: 0, vr: rnd(-7, 7), age: 0, life: rnd(2.0, 2.6),
      r: b.r, bounce: true, bounces: 0, delay: i * 0.012 + rnd(0, 0.08), im: img(b.src),
      draw: p => { if (!p.im.complete || !p.im.naturalWidth) return; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.drawImage(p.im, -p.r, -p.r, p.r * 2, p.r * 2); cx.restore(); },
    }));
    add(out);
  }
  // the shower after the fireworks: tumbling gold stars and small glossy candy balls (real sprites, no flat paper bits)
  const RAIN = ['sprites/ic-star.png', 'sprites/ic-star.png', 'sprites/ball-red.png', 'sprites/ball-yellow.png', 'sprites/ball-sky.png', 'sprites/ball-magenta.png', 'sprites/ball-lime.png', 'sprites/ball-orange.png'];
  function confetti(n = 90) {
    const out = [], S = Math.min(W, H) / 430; n = Math.round(n * (LOW ? 0.3 : 0.45));
    for (let i = 0; i < n; i++) {
      const star = i % 8 < 2, r = (star ? rnd(11, 19) : rnd(7, 12)) * S, im = img(RAIN[i % 8]), ph = rnd(0, 6.283);
      out.push({ x: rnd(0, W), y: rnd(-80, -20), vx: rnd(-30, 30), vy: rnd(170, 330) * S, g: 90 * S, drag: 0.996, rot: rnd(0, 6), vr: star ? rnd(-4, 4) : rnd(-2, 2), age: 0, life: rnd(3.0, 4.0), r, delay: rnd(0, 1.3),
        draw: p => { if (!p.im.complete || !p.im.naturalWidth) return; cx.save(); cx.translate(p.x + Math.sin(p.age * 3 + ph) * 14 * S, p.y); cx.rotate(p.rot);
          if (star) cx.scale(Math.cos(p.age * 5 + ph) * 0.75 + 0.25 > 0 ? Math.max(0.25, Math.abs(Math.cos(p.age * 5 + ph))) : -Math.max(0.25, Math.abs(Math.cos(p.age * 5 + ph))), 1);
          cx.drawImage(p.im, -p.r, -p.r, p.r * 2, p.r * 2); cx.restore(); }, im });
    }
    add(out);
  }
  // warm-up while the level loads: build every glow sprite, decode the sprites and draw each once (invisibly), so the
  // GPU compiles its blend/gradient work now instead of stalling for a moment on the first firework of the finish
  function warm() {
    for (const s of RAIN) img(s);
    const all = [...new Set([...COLORS, '#FFE9A8', '#FFF6D8'])];
    const draw = () => {
      cx.globalAlpha = 0.004; cx.globalCompositeOperation = 'lighter';
      all.forEach((c, i) => cx.drawImage(glow(c), 4 + i * 6, 4, 40, 40));
      cx.globalCompositeOperation = 'source-over';
      for (const src in imgs) { const im = imgs[src]; if (im.complete && im.naturalWidth) cx.drawImage(im, 4, 50, 30, 30); }
      cx.beginPath(); cx.moveTo(4, 90); cx.lineTo(40, 96); cx.lineCap = 'round'; cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.stroke();
      cx.globalAlpha = 1;
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!running) cx.clearRect(0, 0, W, H); }));
    };
    Promise.all(Object.values(imgs).map(im => im.decode ? im.decode().catch(() => {}) : null)).then(() => requestAnimationFrame(draw));
  }
  // setCover(fn): fn() returns the rectangles (client px) that hide the effects, read every frame; setCover(null) clears it
  return { popBalls, fireworks, confetti, preload: src => img(src), warm, setCover: fn => { cover = fn; } };
})();
