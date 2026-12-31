// Noodle Pop 10x Masterpiece Golden Celebration Engine (Dual-Layer 2.5D Depth Compositing):
//   - BACK LAYER  (#fxBack, inside #stage at z-index:4 — strictly BEHIND the closed Noodle Pop case!):
//       * Breathing warm golden core wash tied to the live case center
//       * Bold luminous tapered starburst shafts + bright incandescent shooting-star streaks
//       * Launching golden comet risers & giant double-pass silky golden willow-chrysanthemum fireworks
//       * Cascading firework tip glitter & mini-stars + back-layer metallic gold ribbons & sunlit bokeh
//   - FRONT LAYER (#fxCanvas, fixed full-screen at z-index:40 — crisp foreground depth parallax!):
//       * Exact 32-point solid-bezel alpha-traced molten gold rim wrap & twin comets (classic/tri5/hex5/heart5)
//       * Deterministic onIgnite() clasp-collision callback so Act 2 ALWAYS erupts on the exact impact frame
//       * Multi-depth 3-tier plump glossy 3D soft-toy candy stars erupting dynamically from the case silhouette
//       * 3D S-curled metallic gold foil ribbons, faceted petals, twinkling 4-point glints & clean coin arcs
// Runs strictly on-demand: stops its RAF loop and clears both canvases when the last particle finishes.
const FX = (() => {
  const LOW = ((navigator.hardwareConcurrency || 4) <= 4) || ((navigator.deviceMemory || 4) <= 3);
  const MAX_PARTS = LOW ? 540 : 1650;

  // Front full-screen canvas (rim comets, foreground candy stars, parallax ribbons, coins)
  const cvF = document.createElement('canvas');
  cvF.id = 'fxCanvas';
  cvF.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;';
  document.body.appendChild(cvF);
  const ctxF = cvF.getContext('2d');

  // Back canvas inside #stage (z-index:4, strictly BEHIND #lidWrap.over z-index:5!)
  let cvB = null, ctxB = null;
  function ensureBack() {
    if (cvB) return true;
    cvB = document.getElementById('fxBack');
    if (!cvB) return false;
    ctxB = cvB.getContext('2d');
    size();
    return true;
  }

  let W = 1, H = 1, DPR = 1, bRect = { left: 0, top: 0, width: 1, height: 1 };
  function size() {
    DPR = Math.min(LOW ? 1.25 : 2, devicePixelRatio || 1);
    W = Math.max(1, innerWidth);
    H = Math.max(1, innerHeight);
    cvF.width = Math.round(W * DPR);
    cvF.height = Math.round(H * DPR);
    ctxF.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (cvB && ctxB) {
      bRect = cvB.getBoundingClientRect();
      if (bRect.width > 0 && bRect.height > 0) {
        cvB.width = Math.round(bRect.width * DPR);
        cvB.height = Math.round(bRect.height * DPR);
        ctxB.setTransform(DPR, 0, 0, DPR, -bRect.left * DPR, -bRect.top * DPR);
      }
    }
  }
  addEventListener('resize', size);
  size();

  // Soft-toy candy star palette matching Noodle Pop's playful glossy beads & reference starburst!
  const CANDY_PAL = [
    { top: '#FFFEE6', mid: '#FFE64D', bot: '#E09208', rim: '#B86A00', glow: '#FFE058', beam: 'rgba(255,232,102,' }, // butter gold
    { top: '#FFF2FA', mid: '#FF80C8', bot: '#D9348E', rim: '#9E1B64', glow: '#FF8ED2', beam: 'rgba(255,148,214,' }, // bubblegum pink
    { top: '#EEFDFF', mid: '#63E2FF', bot: '#189EE0', rim: '#0B6AA0', glow: '#75E8FF', beam: 'rgba(116,232,255,' }, // sky candy
    { top: '#F5FFE8', mid: '#9CF54C', bot: '#42AA14', rim: '#267306', glow: '#A0F558', beam: 'rgba(156,245,86,'  }, // lime gummy
    { top: '#F8F0FF', mid: '#CA90FF', bot: '#823EDB', rim: '#581FA6', glow: '#D09CFF', beam: 'rgba(206,152,255,' }, // soft lavender
    { top: '#FFF5EB', mid: '#FFB36B', bot: '#E06B1C', rim: '#A34306', glow: '#FFBC78', beam: 'rgba(255,186,112,' }, // peach candy
  ];
  // Warm burnished-to-champagne metallic gold palette (rich specular curls, zero flat white!)
  const GOLD_FOIL = [
    { hi: '#FFF6BA', mid: '#FFD442', back: '#B36604' },
    { hi: '#FFEC8C', mid: '#F5AE18', back: '#964E02' },
    { hi: '#FFF8C8', mid: '#FFCA26', back: '#A35804' },
    { hi: '#FFE474', mid: '#E6980C', back: '#884502' },
  ];

  // Exact 32-point solid-plastic-bezel alpha-traced contours (alpha >= 240, inset 1.4% onto glossy bezel!)
  // Traced at exact uniform angles from -PI/2 clockwise: u = 0 (top center) -> u = 0.5 (bottom clasp) -> 1.
  const CONTOURS = {
    classic: [
      [0.5000, 0.0249], [0.5552, 0.0251], [0.6152, 0.0232], [0.6865, 0.0218],
      [0.7797, 0.0209], [0.8975, 0.0438], [0.9632, 0.1636], [0.9807, 0.3200],
      [0.9801, 0.4752], [0.9800, 0.6303], [0.9607, 0.7852], [0.8937, 0.9024],
      [0.7760, 0.9235], [0.6836, 0.9215], [0.6133, 0.9193], [0.5589, 0.9562],
      [0.5000, 0.9645], [0.4411, 0.9562], [0.3867, 0.9193], [0.3164, 0.9215],
      [0.2240, 0.9235], [0.1063, 0.9024], [0.0393, 0.7852], [0.0200, 0.6303],
      [0.0199, 0.4752], [0.0193, 0.3200], [0.0368, 0.1636], [0.1025, 0.0438],
      [0.2203, 0.0209], [0.3135, 0.0218], [0.3848, 0.0232], [0.4448, 0.0251],
    ],
    tri5: [
      [0.5000, 0.0172], [0.5630, 0.0165], [0.6208, 0.0563], [0.6769, 0.1001],
      [0.7144, 0.1820], [0.7505, 0.2584], [0.7893, 0.3356], [0.8313, 0.4232],
      [0.8830, 0.5302], [0.9565, 0.6777], [0.9780, 0.8518], [0.8091, 0.8656],
      [0.7046, 0.8624], [0.6363, 0.8616], [0.5842, 0.8605], [0.5503, 0.9402],
      [0.5000, 0.9417], [0.4497, 0.9402], [0.4158, 0.8605], [0.3637, 0.8616],
      [0.2954, 0.8624], [0.1909, 0.8656], [0.0220, 0.8518], [0.0435, 0.6777],
      [0.1170, 0.5302], [0.1687, 0.4232], [0.2107, 0.3356], [0.2495, 0.2584],
      [0.2856, 0.1820], [0.3231, 0.1001], [0.3792, 0.0563], [0.4370, 0.0165],
    ],
    hex5: [
      [0.5000, 0.0333], [0.5523, 0.0330], [0.6117, 0.0219], [0.6844, 0.0118],
      [0.7656, 0.0284], [0.8290, 0.1029], [0.8827, 0.2024], [0.9428, 0.3168],
      [0.9893, 0.4599], [0.9402, 0.6021], [0.8797, 0.7153], [0.8273, 0.8151],
      [0.7619, 0.8852], [0.6740, 0.8828], [0.6077, 0.8819], [0.5592, 0.9429],
      [0.5000, 0.9448], [0.4408, 0.9429], [0.3923, 0.8819], [0.3260, 0.8828],
      [0.2381, 0.8852], [0.1727, 0.8151], [0.1203, 0.7153], [0.0598, 0.6021],
      [0.0107, 0.4599], [0.0572, 0.3168], [0.1173, 0.2024], [0.1710, 0.1029],
      [0.2344, 0.0284], [0.3156, 0.0118], [0.3883, 0.0219], [0.4477, 0.0330],
    ],
    heart5: [
      [0.5000, 0.0895], [0.5476, 0.0410], [0.5990, 0.0416], [0.6710, 0.0140],
      [0.7412, 0.0380], [0.8555, 0.0439], [0.9134, 0.1516], [0.9742, 0.2765],
      [0.9708, 0.4297], [0.8959, 0.5576], [0.8385, 0.6574], [0.7892, 0.7435],
      [0.7422, 0.8230], [0.6844, 0.8778], [0.6158, 0.8837], [0.5630, 0.9445],
      [0.5000, 0.9578], [0.4370, 0.9445], [0.3842, 0.8837], [0.3156, 0.8778],
      [0.2578, 0.8230], [0.2108, 0.7435], [0.1615, 0.6574], [0.1041, 0.5576],
      [0.0292, 0.4297], [0.0258, 0.2765], [0.0866, 0.1516], [0.1445, 0.0439],
      [0.2588, 0.0380], [0.3290, 0.0140], [0.4010, 0.0416], [0.4524, 0.0410],
    ],
  };

  function getContour(shape) {
    if (shape === 'tri5' || shape === 'triangle') return CONTOURS.tri5;
    if (shape === 'hex5' || shape === 'hexagon') return CONTOURS.hex5;
    if (shape === 'heart5' || shape === 'heart') return CONTOURS.heart5;
    return CONTOURS.classic;
  }

  // Tight-tension Cardinal spline (tau = 0.22): silky smooth along curves with ZERO outward corner overshoot!
  function sampleContourNorm(shape, u) {
    const pts = getContour(shape);
    const n = pts.length;
    const t = (((u % 1) + 1) % 1) * n;
    const i1 = Math.floor(t) % n;
    const f = t - Math.floor(t);
    const p0 = pts[(i1 - 1 + n) % n];
    const p1 = pts[i1];
    const p2 = pts[(i1 + 1) % n];
    const p3 = pts[(i1 + 2) % n];
    const tau = 0.22;
    const m1x = tau * (p2[0] - p0[0]), m1y = tau * (p2[1] - p0[1]);
    const m2x = tau * (p3[0] - p1[0]), m2y = tau * (p3[1] - p1[1]);
    const f2 = f * f, f3 = f2 * f;
    const h00 = 2 * f3 - 3 * f2 + 1;
    const h10 = f3 - 2 * f2 + f;
    const h01 = -2 * f3 + 3 * f2;
    const h11 = f3 - f2;
    return [
      h00 * p1[0] + h10 * m1x + h01 * p2[0] + h11 * m2x,
      h00 * p1[1] + h10 * m1y + h01 * p2[1] + h11 * m2y,
    ];
  }
  function contourToScreen(rect, nx, ny) {
    return [rect.left + nx * rect.width, rect.top + ny * rect.height];
  }

  const imgs = {};
  const img = src => imgs[src] || (imgs[src] = Object.assign(new Image(), { src }));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[(Math.random() * arr.length) | 0];

  // ---------------- Cached Glossy Sprites (Zero Per-Frame Gradient Allocation!) ----------------
  const glowCache = {};
  function getGlow(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, '#FFFFFF');
    gr.addColorStop(0.16, '#FFF9DC');
    gr.addColorStop(0.40, color);
    gr.addColorStop(1, 'rgba(255,210,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (glowCache[color] = c);
  }

  // Warm honey-amber atmospheric bloom (illuminates wood table warmly — zero cold white haze!)
  const warmBloomSprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,252,226,0.96)');
    gr.addColorStop(0.22, 'rgba(255,228,118,0.74)');
    gr.addColorStop(0.52, 'rgba(255,182,42,0.32)');
    gr.addColorStop(1, 'rgba(255,150,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  })();

  // Soft sunlit gold bokeh orb
  const bokehSprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,220,0.82)');
    gr.addColorStop(0.62, 'rgba(255,222,110,0.48)');
    gr.addColorStop(0.86, 'rgba(255,235,158,0.70)');
    gr.addColorStop(1, 'rgba(255,205,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  })();

  // Plump glossy 3D soft-toy candy stars matching Noodle Pop's tactile aesthetic!
  const starSprites = {};
  function getCandyStar(palIdx) {
    const idx = palIdx % CANDY_PAL.length;
    if (starSprites[idx]) return starSprites[idx];
    const pal = CANDY_PAL[idx];
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');

    const starPath = (rad, innerRatio) => {
      const verts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? rad : rad * innerRatio;
        verts.push([64 + Math.cos(a) * r, 64 + Math.sin(a) * r]);
      }
      g.beginPath();
      const mid = (a, b) => [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
      const m0 = mid(verts[9], verts[0]);
      g.moveTo(m0[0], m0[1]);
      for (let i = 0; i < 10; i++) {
        const curr = verts[i], next = verts[(i + 1) % 10], m = mid(curr, next);
        g.quadraticCurveTo(curr[0], curr[1], m[0], m[1]);
      }
      g.closePath();
    };

    // 1) Crisp warm drop shadow & plump candy gradient
    g.save();
    g.shadowColor = 'rgba(72, 28, 0, 0.36)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 3;
    starPath(53, 0.52);
    const fill = g.createRadialGradient(45, 38, 4, 64, 64, 58);
    fill.addColorStop(0, pal.top);
    fill.addColorStop(0.46, pal.mid);
    fill.addColorStop(1, pal.bot);
    g.fillStyle = fill;
    g.fill();
    g.restore();

    // 2) Tactile glossy toy dome & warm sunlit bounce rim
    g.save();
    starPath(53, 0.52);
    g.clip();
    const spec = g.createRadialGradient(44, 34, 2, 48, 38, 34);
    spec.addColorStop(0, 'rgba(255,255,255,0.96)');
    spec.addColorStop(0.42, 'rgba(255,255,255,0.34)');
    spec.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = spec;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,0.86)';
    g.beginPath();
    g.ellipse(47, 37, 8.5, 4.4, -0.55, 0, Math.PI * 2);
    g.fill();
    const bounce = g.createRadialGradient(84, 86, 4, 82, 84, 36);
    bounce.addColorStop(0, 'rgba(255,248,200,0.52)');
    bounce.addColorStop(1, 'rgba(255,248,200,0)');
    g.fillStyle = bounce;
    g.fillRect(0, 0, 128, 128);
    g.restore();

    // 3) Crisp soft toy silhouette rim so stars pop cleanly against rays & wood
    starPath(53, 0.52);
    g.strokeStyle = pal.rim;
    g.lineWidth = 2.6;
    g.globalAlpha = 0.54;
    g.stroke();
    g.globalAlpha = 0.88;
    starPath(50.2, 0.52);
    g.strokeStyle = 'rgba(255,254,238,0.74)';
    g.lineWidth = 1.9;
    g.stroke();

    return (starSprites[idx] = c);
  }

  function drawGlint4(c, x, y, r, rot, color) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.fillStyle = color;
    c.beginPath();
    const ir = r * 0.17;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : ir;
      if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  // ---------------- Unified Dual-Layer Render Loop ----------------
  let parts = [], running = false, last = 0;

  function add(list) {
    ensureBack();
    const room = MAX_PARTS - parts.length;
    if (room > 0) parts.push(...(list.length > room ? list.slice(0, room) : list));
    if (!running && parts.length) {
      running = true;
      last = performance.now();
      requestAnimationFrame(loop);
    }
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    ctxF.clearRect(0, 0, W, H);
    if (cvB && ctxB) {
      ctxB.setTransform(1, 0, 0, 1, 0, 0);
      ctxB.clearRect(0, 0, cvB.width, cvB.height);
      const r = cvB.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const sx = cvB.width / r.width, sy = cvB.height / r.height;
        ctxB.setTransform(sx, 0, 0, sy, -r.left * sx, -r.top * sy);
      }
    }

    let write = 0;
    const spawned = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.delay > 0) { p.delay -= dt; parts[write++] = p; continue; }
      p.age += dt;
      if (p.age >= p.life) { if (p.onEnd) p.onEnd(p, spawned); continue; }
      const k = p.age / p.life;
      if (p.step) {
        p.step(p, dt, k, spawned);
      } else {
        if (p.vx || p.vy || p.g) {
          p.vy += (p.g || 0) * dt;
          const d = p.drag !== undefined ? Math.pow(p.drag, dt * 60) : 1;
          p.vx *= d; p.vy *= d;
          p.x += p.vx * dt; p.y += p.vy * dt;
        }
        if (p.vr) p.rot = (p.rot || 0) + p.vr * dt;
      }
      const c = (p.back && ctxB) ? ctxB : ctxF;
      c.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      const a = p.alpha ? p.alpha(p, k) : (k > 0.72 ? (1 - k) / 0.28 : 1);
      c.globalAlpha = Math.max(0, Math.min(1, a));
      p.draw(c, p, k);
      parts[write++] = p;
    }
    parts.length = write;
    if (spawned.length) {
      for (let i = 0; i < spawned.length && parts.length < MAX_PARTS; i++) parts.push(spawned[i]);
    }
    ctxF.globalAlpha = 1; ctxF.globalCompositeOperation = 'source-over';
    if (ctxB) { ctxB.globalAlpha = 1; ctxB.globalCompositeOperation = 'source-over'; }

    if (parts.length > 0) requestAnimationFrame(loop);
    else {
      running = false;
      ctxF.clearRect(0, 0, W, H);
      if (cvB && ctxB) { ctxB.setTransform(1, 0, 0, 1, 0, 0); ctxB.clearRect(0, 0, cvB.width, cvB.height); }
    }
  }

  // ---------------- 1) Exact-Bezel Molten Sunlit Rim Charge + Deterministic Clasp Ignition (Ref 00:00 -> 00:01.5) ----------------
  function caseRimCharge(getRect, shape = 'classic', onIgnite = null) {
    const S = Math.min(W, H) / 430;
    const out = [];
    let ignited = false;
    const fireIgnite = () => {
      if (ignited) return;
      ignited = true;
      if (typeof onIgnite === 'function') onIgnite();
    };

    const getLiveRect = () => {
      const live = typeof getRect === 'function' ? getRect() : getRect;
      if (!live || live.width < 10 || live.height < 10) return null;
      return live;
    };

    const cometDur = 0.66; // crisp sweeping race from top hinge -> bottom clasp!

    // A) Breathing warm molten gold sun-halo strictly BEHIND the closed case (#fxBack!)
    out.push({
      age: 0, life: cometDur + 0.34, delay: 0, add: true, back: true,
      alpha: (p, k) => {
        const peak = cometDur / p.life;
        return (k < peak ? Math.pow(k / peak, 1.15) : Math.pow(1 - (k - peak) / (1 - peak), 1.35)) * 0.92;
      },
      draw: (c, p, k) => {
        const r = getLiveRect(); if (!r) return;
        const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5;
        const rx = r.width * (0.66 + k * 0.24), ry = r.height * (0.82 + k * 0.30);
        c.save();
        c.translate(cx, cy);
        c.scale(rx / 128, ry / 128);
        c.drawImage(warmBloomSprite, -128, -128, 256, 256);
        c.restore();
      },
    });

    // B) Molten electric-sunlight perimeter wrap hugged TIGHT onto the solid plastic bezel!
    // Expands softly into a golden release glow right at collision and cleanly dissolves (zero lingering wire!).
    out.push({
      age: 0, life: cometDur + 0.24, delay: 0, add: true, back: false, maxU: 0,
      alpha: (p, k) => {
        const peak = cometDur / p.life;
        if (k < 0.10) return k / 0.10;
        if (k <= peak) return 1;
        return Math.pow(1 - (k - peak) / (1 - peak), 1.45);
      },
      step: (p) => {
        const tk = Math.min(1, p.age / cometDur);
        // Lively accelerating curve with strong finish punch so comets smash cleanly into the clasp!
        const ek = tk < 0.35 ? 1.8 * tk * tk : 0.2205 + (tk - 0.35) / 0.65 * 0.7795;
        p.maxU = Math.min(0.5, ek * 0.50);
      },
      draw: (c, p) => {
        const r = getLiveRect(); if (!r || p.maxU < 0.01) return;
        const afterK = Math.max(0, (p.age - cometDur) / 0.24);
        const steps = Math.max(14, Math.round(p.maxU * 96));
        const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.48;
        const expand = 1 + afterK * 0.065;
        const pulse = 0.92 + 0.14 * Math.sin(p.age * 30);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (const dir of [1, -1]) {
          c.beginPath();
          for (let j = 0; j <= steps; j++) {
            const u = dir * (j / steps) * p.maxU;
            const [nx, ny] = sampleContourNorm(shape, u);
            let [px, py] = contourToScreen(r, nx, ny);
            // Subtle living molten-gold shimmer ripple along the rim (matches Ref 00:01 organic bezel energy!)
            const wave = Math.sin(j * 0.55 - p.age * 24) * 1.45 * S * (1 - afterK);
            const dx = px - cx, dy = py - cy;
            const dl = Math.hypot(dx, dy) || 1;
            px = cx + dx * expand + (dx / dl) * wave;
            py = cy + dy * expand + (dy / dl) * wave;
            if (j === 0) c.moveTo(px, py); else c.lineTo(px, py);
          }
          // Lush 4-pass molten sunlight rim (warm honey outer aura -> golden body -> creamy incandescent core)
          c.strokeStyle = 'rgba(255, 190, 28, 0.26)';
          c.lineWidth = (22 + afterK * 14) * S * pulse;
          c.stroke();
          c.strokeStyle = 'rgba(255, 222, 82, 0.50)';
          c.lineWidth = (11.5 + afterK * 6) * S * pulse;
          c.stroke();
          c.strokeStyle = 'rgba(255, 246, 168, 0.78)';
          c.lineWidth = 4.6 * S * (1 - afterK * 0.4);
          c.stroke();
          c.strokeStyle = 'rgba(255, 254, 242, 0.92)';
          c.lineWidth = 1.9 * S * (1 - afterK * 0.5);
          c.stroke();
        }
      },
    });

    // C) Twin molten-gold comets racing down both bezel edges -> SMASH into bottom clasp -> fire onIgnite()!
    for (const dir of [1, -1]) {
      const uTrail = [];
      out.push({
        age: 0, life: cometDur, delay: 0, add: true, back: false, dir, uTrail, curU: 0,
        alpha: (p, k) => (k < 0.08 ? k / 0.08 : 1),
        step: (p, dt, k, sp) => {
          const r = getLiveRect(); if (!r) return;
          const ek = k < 0.35 ? 1.8 * k * k : 0.2205 + (k - 0.35) / 0.65 * 0.7795;
          p.curU = p.dir * Math.min(0.5, ek * 0.50);
          p.uTrail.push(p.curU);
          if (p.uTrail.length > 16) p.uTrail.shift();
          const [nx, ny] = sampleContourNorm(shape, p.curU);
          const [px, py] = contourToScreen(r, nx, ny);
          p.x = px; p.y = py;
          // Crisp 4-point golden sparkles lifting outward off the exact bezel!
          if (!LOW && Math.random() < 0.72) {
            const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.48;
            const outA = Math.atan2(py - cy, px - cx) + rnd(-0.38, 0.38);
            const spd = rnd(32, 86) * S;
            sp.push({
              x: px + rnd(-2, 2), y: py + rnd(-2, 2),
              vx: Math.cos(outA) * spd, vy: Math.sin(outA) * spd - 16 * S, g: -6 * S, drag: 0.93,
              rot: rnd(0, 3), vr: rnd(-5, 5), age: 0, life: rnd(0.32, 0.58), delay: 0,
              r: rnd(5.0, 10.5) * S, add: true, back: false,
              alpha: (q, qk) => Math.sin(qk * Math.PI),
              draw: (c, q) => drawGlint4(c, q.x, q.y, q.r, q.rot, '#FFFBE4'),
            });
          }
        },
        onEnd: (p, sp) => {
          if (p.dir !== 1) return;
          const r = getLiveRect();
          const [nx, ny] = sampleContourNorm(shape, 0.5);
          const [cx, cy] = r ? contourToScreen(r, nx, ny) : [p.x || W * 0.5, p.y || H * 0.5];
          if (typeof SFX !== 'undefined' && SFX.claspSpark) SFX.claspSpark();
          // Blazing golden clasp ignition spark right where the two comets meet!
          sp.push({
            x: cx, y: cy, age: 0, life: 0.38, delay: 0, add: true, back: false, r: 72 * S,
            alpha: (q, qk) => Math.pow(1 - qk, 1.3),
            draw: (c, q, qk) => {
              const R = q.r * (0.45 + qk * 0.95);
              c.drawImage(warmBloomSprite, q.x - R, q.y - R, R * 2, R * 2);
              drawGlint4(c, q.x, q.y, 34 * S * (1 - qk * 0.42), qk * 2.4, '#FFFFFF');
            },
          });
          // Trigger Act 2 on the EXACT collision frame!
          fireIgnite();
        },
        draw: (c, p, k) => {
          const r = getLiveRect();
          if (!r || p.uTrail.length < 2) return;
          c.lineCap = 'round';
          for (let j = 1; j < p.uTrail.length; j++) {
            const frac = j / p.uTrail.length;
            const [nx0, ny0] = sampleContourNorm(shape, p.uTrail[j - 1]);
            const [nx1, ny1] = sampleContourNorm(shape, p.uTrail[j]);
            const [x0, y0] = contourToScreen(r, nx0, ny0);
            const [x1, y1] = contourToScreen(r, nx1, ny1);
            c.strokeStyle = frac > 0.72 ? '#FFFDF5' : '#FFD84D';
            c.lineWidth = (2.6 + frac * 7.4) * S;
            c.globalAlpha = frac * 0.92;
            c.beginPath();
            c.moveTo(x0, y0);
            c.lineTo(x1, y1);
            c.stroke();
          }
          c.globalAlpha = 1;
          const [hnx, hny] = sampleContourNorm(shape, p.curU);
          const [hx, hy] = contourToScreen(r, hnx, hny);
          const R = 30 * S;
          c.drawImage(getGlow('#FFD644'), hx - R, hy - R, R * 2, R * 2);
          drawGlint4(c, hx, hy, 14 * S, k * 7, '#FFFFFF');
        },
      });
    }

    // D) Soft sunlit golden bokeh dust motes gently rising behind the case!
    const rect0 = getLiveRect();
    const cx0 = rect0 ? rect0.left + rect0.width * 0.5 : W * 0.5;
    const cy0 = rect0 ? rect0.top + rect0.height * 0.5 : H * 0.5;
    const motes = LOW ? 10 : 20;
    for (let i = 0; i < motes; i++) {
      const seed = rnd(0, 6.28);
      out.push({
        x: cx0 + rnd(-180, 180) * S, y: cy0 + rnd(-60, 150) * S,
        vx: rnd(-10, 10) * S, vy: rnd(-48, -20) * S, g: 0, drag: 1,
        age: 0, life: rnd(2.2, 3.8), delay: rnd(0, 1.3),
        r: rnd(8, 22) * S, add: true, back: true, seed,
        alpha: (p, k) => Math.sin(k * Math.PI) * 0.38,
        draw: (c, p) => {
          const sx = p.x + Math.sin(p.age * 2.1 + p.seed) * 14 * S;
          c.drawImage(bokehSprite, sx - p.r, p.y - p.r, p.r * 2, p.r * 2);
        },
      });
    }
    add(out);
  }

  // ---------------- 2) 10x Multi-Depth Candy Starburst + Shooting-Star Beams (Ref 00:02 Masterpiece!) ----------------
  // Wide volumetric sunlit shafts + incandescent shooting-star streaks strictly BEHIND the case (#fxBack)
  // + 38 plump glossy 3D soft-toy candy stars across 3 size/speed depths erupting 360deg from the exact bezel!
  function starRaysBurst(ox, oy, caseRect, shape = 'classic') {
    const S = Math.min(W, H) / 430;
    const out = [];

    // A) Radiant warm golden sun-core bloom strictly BEHIND the closed case (#fxBack — keeps Noodle Pop crisp!)
    out.push({
      x: ox, y: oy, age: 0, life: 1.25, delay: 0, add: true, back: true, r: 340 * S,
      alpha: (p, k) => (k < 0.12 ? k / 0.12 : Math.pow(1 - (k - 0.12) / 0.88, 1.25)) * 0.95,
      draw: (c, p, k) => {
        const R = p.r * (0.48 + (1 - Math.pow(1 - k, 3)) * 1.05);
        c.drawImage(warmBloomSprite, p.x - R, p.y - R, R * 2, R * 2);
      },
    });

    // B) 22 Bold Luminous Soft-Edged Golden & Pastel-Kissed Volumetric Light Shafts (#fxBack — Ref 00:02!)
    const shafts = LOW ? 14 : 22;
    for (let i = 0; i < shafts; i++) {
      const a = (i / shafts) * Math.PI * 2 + rnd(-0.06, 0.06);
      const dist = rnd(290, 460) * S;
      const spread = rnd(0.042, 0.078);
      const pal = CANDY_PAL[i % CANDY_PAL.length];
      const useTint = i % 3 === 1;
      out.push({
        x: ox, y: oy, a, dist, spread,
        colMid: useTint ? pal.beam + '0.46)' : 'rgba(255,232,120,0.52)',
        colOuter: useTint ? pal.beam + '0)' : 'rgba(255,212,68,0)',
        age: 0, life: rnd(1.08, 1.48), delay: rnd(0, 0.03), add: true, back: true,
        alpha: (p, k) => (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, 1.28)),
        draw: (c, p, k) => {
          const ek = 1 - Math.pow(1 - Math.min(1, k * 1.9), 3);
          const len = p.dist * ek;
          const x2 = p.x + Math.cos(p.a) * len, y2 = p.y + Math.sin(p.a) * len;
          const half = p.spread * (1 - k * 0.25);
          const gr = c.createLinearGradient(p.x, p.y, x2, y2);
          gr.addColorStop(0, 'rgba(255,252,220,0.78)');
          gr.addColorStop(0.42, p.colMid);
          gr.addColorStop(1, p.colOuter);
          c.fillStyle = gr;
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.x + Math.cos(p.a - half) * len, p.y + Math.sin(p.a - half) * len);
          c.lineTo(p.x + Math.cos(p.a + half) * len, p.y + Math.sin(p.a + half) * len);
          c.closePath();
          c.fill();
        },
      });
    }

    // C) 34 Incandescent Shooting-Star Light Streaks with Bright Pearl Heads (#fxBack — signature Ref 00:02 look!)
    const streaks = LOW ? 18 : 34;
    for (let i = 0; i < streaks; i++) {
      const a = (i / streaks) * Math.PI * 2 + rnd(-0.07, 0.07);
      const dist = rnd(260, 445) * S;
      const lw = rnd(2.2, 4.2) * S;
      out.push({
        x: ox, y: oy, a, dist, lw,
        age: 0, life: rnd(0.92, 1.32), delay: rnd(0, 0.07), add: true, back: true,
        alpha: (p, k) => (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, 1.35)),
        draw: (c, p, k) => {
          const ek = 1 - Math.pow(1 - Math.min(1, k * 1.75), 3);
          const headD = p.dist * ek;
          const tailD = p.dist * Math.max(0.08, ek - 0.56);
          const x1 = p.x + Math.cos(p.a) * tailD, y1 = p.y + Math.sin(p.a) * tailD;
          const x2 = p.x + Math.cos(p.a) * headD, y2 = p.y + Math.sin(p.a) * headD;
          // Soft warm glow jacket
          const gr = c.createLinearGradient(x1, y1, x2, y2);
          gr.addColorStop(0, 'rgba(255,204,58,0)');
          gr.addColorStop(0.55, 'rgba(255,238,148,0.68)');
          gr.addColorStop(1, 'rgba(255,255,248,0.98)');
          c.strokeStyle = gr;
          c.lineWidth = p.lw * (1 - k * 0.35);
          c.lineCap = 'round';
          c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
          // Incandescent pearl-star tip
          const hr = p.lw * 1.35 * (1 - k * 0.4);
          c.fillStyle = '#FFFFFF';
          c.beginPath(); c.arc(x2, y2, hr, 0, Math.PI * 2); c.fill();
        },
      });
    }

    // D) 38 Plump Glossy Soft-Toy Candy Stars in 3 Dynamic Size & Speed Depths (Ref 00:02!)
    // Varied radii, speeds, and delays create a joyful layered 3D explosion (zero stiff semicircular fence!)
    const tiers = LOW
      ? [
          { n: 9,  spMin: 560, spMax: 740, rMin: 22, rMax: 31, lifeMin: 1.08, lifeMax: 1.38, dMin: 0,    dMax: 0.03 },
          { n: 9,  spMin: 340, spMax: 520, rMin: 15, rMax: 23, lifeMin: 1.00, lifeMax: 1.32, dMin: 0.02, dMax: 0.08 },
          { n: 6,  spMin: 210, spMax: 340, rMin: 10, rMax: 15, lifeMin: 0.92, lifeMax: 1.24, dMin: 0.05, dMax: 0.14 },
        ]
      : [
          { n: 14, spMin: 590, spMax: 810, rMin: 25, rMax: 37, lifeMin: 1.14, lifeMax: 1.48, dMin: 0,    dMax: 0.035 },
          { n: 14, spMin: 370, spMax: 565, rMin: 17, rMax: 26, lifeMin: 1.06, lifeMax: 1.38, dMin: 0.02, dMax: 0.09  },
          { n: 10, spMin: 225, spMax: 375, rMin: 11, rMax: 17, lifeMin: 0.96, lifeMax: 1.28, dMin: 0.05, dMax: 0.16  },
        ];

    const rx = caseRect && caseRect.width ? caseRect.width * 0.48 : 168 * S;
    const ry = caseRect && caseRect.height ? caseRect.height * 0.45 : 108 * S;
    let starIdx = 0;

    for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
      const tr = tiers[tIdx];
      for (let i = 0; i < tr.n; i++) {
        // Full joyful 360deg fan: sweeping crown + energetic left/right flanks + playful lower wings!
        let a;
        const crownN = Math.round(tr.n * 0.62);
        const flankN = Math.round(tr.n * 0.22);
        if (i < crownN) {
          const frac = (i + 0.5) / Math.max(1, crownN);
          a = -Math.PI * 1.04 + frac * Math.PI * 1.08 + rnd(-0.12, 0.12);
        } else if (i < crownN + flankN) {
          const isLeft = (i - crownN) % 2 === 0;
          a = (isLeft ? Math.PI * 0.94 : Math.PI * 0.06) + rnd(-0.26, 0.26);
        } else {
          const isLeft = i % 2 === 0;
          a = (isLeft ? Math.PI * 0.72 : Math.PI * 0.28) + rnd(-0.18, 0.18);
        }

        // Exact angle-aligned start point right on the solid case silhouette!
        const uExact = ((a + Math.PI / 2) / (Math.PI * 2) + 2) % 1;
        let sx, sy;
        if (caseRect && caseRect.width) {
          const [nx, ny] = sampleContourNorm(shape, uExact);
          [sx, sy] = contourToScreen(caseRect, nx, ny);
        } else {
          sx = ox + Math.cos(a) * rx;
          sy = oy + Math.sin(a) * ry;
        }
        // Align launch direction cleanly with outward vector from case center so starbeam tail never kinks!
        const dirA = Math.atan2(sy - oy, sx - ox) + rnd(-0.08, 0.08);
        const speed = rnd(tr.spMin, tr.spMax) * S;
        const palIdx = (starIdx++ * 5 + tIdx) % CANDY_PAL.length;
        const pal = CANDY_PAL[palIdx];
        const spImg = getCandyStar(palIdx);
        const starR = rnd(tr.rMin, tr.rMax) * S;
        const life = rnd(tr.lifeMin, tr.lifeMax);
        const delay = rnd(tr.dMin, tr.dMax);

        const starObj = {
          x: sx, y: sy, ox: sx, oy: sy,
          vx: Math.cos(dirA) * speed, vy: Math.sin(dirA) * speed - (Math.sin(dirA) < 0.1 ? 36 : 8) * S,
          g: 210 * S, drag: 0.946, rot: rnd(0, 6), vr: (starIdx % 2 ? 1 : -1) * rnd(3.8, 7.6),
          age: 0, life, delay,
          add: false, back: false, spImg, glowCol: pal.glow, starR, seed: rnd(0, 9),
          alpha: (p, k) => (k < 0.07 ? k / 0.07 : k > 0.65 ? (1 - k) / 0.35 : 1),
          step: (p, dt, k, sp) => {
            p.vy += p.g * dt;
            const d = Math.pow(p.drag, dt * 60);
            p.vx *= d; p.vy *= d;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.rot += p.vr * dt;
            if (!LOW && k < 0.62 && Math.random() < 0.34) {
              sp.push({
                x: p.x + rnd(-4, 4), y: p.y + rnd(-4, 4),
                vx: -p.vx * 0.05 + rnd(-14, 14), vy: -p.vy * 0.05 + rnd(-14, 14),
                g: 26 * S, drag: 0.95, rot: rnd(0, 3), vr: rnd(-5, 5),
                age: 0, life: rnd(0.26, 0.46), delay: 0, r: rnd(4.0, 8.2) * S,
                add: true, back: false,
                alpha: (q, qk) => (1 - qk) * 0.88,
                draw: (c, q) => drawGlint4(c, q.x, q.y, q.r, q.rot, '#FFFBE8'),
              });
            }
          },
          draw: (c, p, k) => {
            const pop = k < 0.14 ? (k / 0.14) * 1.28 : 1.28 - Math.min(0.28, (k - 0.14) * 0.95);
            const tw = 0.94 + 0.11 * Math.abs(Math.sin(p.age * 18 + p.seed));
            const r = p.starR * pop * tw * (1 - k * 0.15);
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha *= 0.42;
            c.drawImage(getGlow(p.glowCol), p.x - r * 1.52, p.y - r * 1.52, r * 3.04, r * 3.04);
            c.restore();
            c.save();
            c.translate(p.x, p.y);
            c.rotate(p.rot);
            c.drawImage(p.spImg, -r, -r, r * 2, r * 2);
            c.restore();
          },
        };
        out.push(starObj);

        // Luminous pastel-tinted starbeam tail on #fxBack connecting the case directly to each flying hero/mid star!
        if (tIdx < 2) {
          const beamW = (tIdx === 0 ? 11.5 : 7.5) * S;
          out.push({
            age: 0, life: life * 0.76, delay, add: true, back: true, ref: starObj, pal, beamW,
            alpha: (p, k) => (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, 1.32)) * 0.82,
            draw: (c, p, k) => {
              const st = p.ref;
              const dx = st.x - ox, dy = st.y - oy;
              const dist = Math.hypot(dx, dy);
              if (dist < 14) return;
              const nx = -dy / dist, ny = dx / dist;
              const startFrac = Math.min(0.55, k * 0.48);
              const x1 = ox + dx * startFrac, y1 = oy + dy * startFrac;
              const x2 = st.x, y2 = st.y;
              const wHead = p.beamW * (1 - k * 0.45);
              const gr = c.createLinearGradient(x1, y1, x2, y2);
              gr.addColorStop(0, p.pal.beam + '0)');
              gr.addColorStop(0.52, p.pal.beam + '0.58)');
              gr.addColorStop(1, 'rgba(255,255,248,0.96)');
              c.fillStyle = gr;
              c.beginPath();
              c.moveTo(x1, y1);
              c.lineTo(x2 + nx * wHead, y2 + ny * wHead);
              c.lineTo(x2 - nx * wHead, y2 - ny * wHead);
              c.closePath();
              c.fill();
            },
          });
        }
      }
    }

    // E) 28 Crisp Twinkling 4-Point Diamond Sparkles cascading joyously around the case & emblem!
    const glintsN = LOW ? 14 : 28;
    for (let i = 0; i < glintsN; i++) {
      const a = rnd(0, Math.PI * 2);
      const sp = rnd(140, 420) * S;
      out.push({
        x: ox + Math.cos(a) * rx * 0.65, y: oy + Math.sin(a) * ry * 0.65,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 115 * S, drag: 0.945,
        rot: rnd(0, 3), vr: rnd(-4, 4), age: 0, life: rnd(0.85, 1.55), delay: rnd(0, 0.14),
        r: rnd(6, 13) * S, add: true, back: false, seed: rnd(0, 9),
        alpha: (p, k) => (k < 0.12 ? k / 0.12 : (1 - k) / 0.88) * (0.45 + 0.55 * Math.abs(Math.sin(p.age * 16 + p.seed))),
        draw: (c, p, k) => drawGlint4(c, p.x, p.y, p.r * (1 - k * 0.25), p.rot, i % 3 ? '#FFFBE6' : '#FFD84D'),
      });
    }

    add(out);
  }

  // ---------------- 3) 10x Grand Double-Pass Silky Golden Willow-Chrysanthemum Fireworks (Ref 00:03–00:05!) ----------------
  function goldFireworkBurst(bx, by, scale = 1) {
    const S = (Math.min(W, H) / 430) * scale;
    const out = [];

    // A) Radiant warm honey-white incandescent burst bloom (illuminates cozy table & teacup warmly!)
    out.push({
      x: bx, y: by, age: 0, life: 1.05, delay: 0, add: true, back: true, r: 215 * S,
      alpha: (p, k) => (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, 1.45)) * 0.86,
      draw: (c, p, k) => {
        const R = p.r * (0.34 + (1 - Math.pow(1 - k, 2.5)) * 0.92);
        c.drawImage(warmBloomSprite, p.x - R, p.y - R, R * 2, R * 2);
      },
    });

    // B) 3 grand concentric hanabi tiers: giant drooping golden willow + dense chrysanthemum + warm amber core!
    const tiers = LOW
      ? [
          { n: 36, spMin: 315, spMax: 475, lw: 1.75, lifeMin: 1.62, lifeMax: 2.10, g: 150, drag: 0.962, trail: 15, crackle: 5, miniStar: 12 },
          { n: 22, spMin: 175, spMax: 290, lw: 1.35, lifeMin: 1.24, lifeMax: 1.65, g: 122, drag: 0.957, trail: 12, crackle: 0, miniStar: 0  },
          { n: 12, spMin: 75,  spMax: 155, lw: 1.15, lifeMin: 0.78, lifeMax: 1.08, g: 78,  drag: 0.948, trail: 9,  crackle: 0, miniStar: 0  },
        ]
      : [
          { n: 60, spMin: 345, spMax: 525, lw: 1.85, lifeMin: 1.72, lifeMax: 2.28, g: 156, drag: 0.964, trail: 20, crackle: 3, miniStar: 10 },
          { n: 38, spMin: 195, spMax: 325, lw: 1.42, lifeMin: 1.32, lifeMax: 1.76, g: 126, drag: 0.959, trail: 15, crackle: 0, miniStar: 0  },
          { n: 20, spMin: 82,  spMax: 170, lw: 1.18, lifeMin: 0.80, lifeMax: 1.12, g: 82,  drag: 0.950, trail: 10, crackle: 0, miniStar: 0  },
        ];

    const goldMiniStar = getCandyStar(0);

    for (const tier of tiers) {
      for (let i = 0; i < tier.n; i++) {
        const a = (i / tier.n) * Math.PI * 2 + rnd(-0.045, 0.045);
        const speed = rnd(tier.spMin, tier.spMax) * S;
        const pts = [[bx, by]];
        const canCrackle = tier.crackle > 0 && i % tier.crackle === 0;
        const canMiniStar = tier.miniStar > 0 && i % tier.miniStar === 0;
        out.push({
          x: bx, y: by, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          g: tier.g * S, drag: tier.drag, age: 0, life: rnd(tier.lifeMin, tier.lifeMax), delay: 0,
          add: true, back: true, pts, maxPts: tier.trail, seed: rnd(0, 12),
          crackle: canCrackle, miniStar: canMiniStar, lw: tier.lw * S,
          alpha: (p, k) => {
            const base = k < 0.05 ? k / 0.05 : Math.pow(1 - k, 1.06);
            const tw = k > 0.54 ? 0.50 + 0.50 * Math.abs(Math.sin(p.age * 36 + p.seed)) : 1;
            return base * tw;
          },
          step: (p, dt, k, sp) => {
            p.vy += p.g * dt;
            const d = Math.pow(p.drag, dt * 60);
            p.vx *= d; p.vy *= d;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.pts.push([p.x, p.y]);
            if (p.pts.length > p.maxPts) p.pts.shift();
            // Cascading twinkling golden sparkler glitter falling off drooping willow tips (Ref 00:03–00:04!)
            if (!LOW && p.crackle && k > 0.56 && k < 0.74 && Math.random() < 0.28) {
              p.crackle = false;
              const subN = 2;
              for (let s = 0; s < subN; s++) {
                sp.push({
                  x: p.x + rnd(-3, 3), y: p.y + rnd(-3, 3),
                  vx: p.vx * 0.25 + rnd(-28, 28) * S, vy: p.vy * 0.25 + rnd(-10, 32) * S, g: 92 * S, drag: 0.94,
                  rot: rnd(0, 3), vr: rnd(-5, 5), age: 0, life: rnd(0.45, 0.85), delay: 0,
                  r: rnd(4.2, 8.2) * S, add: true, back: true, seed: rnd(0, 9),
                  alpha: (q, qk) => (1 - qk) * (0.45 + 0.55 * Math.abs(Math.sin(q.age * 28 + q.seed))),
                  draw: (c, q) => drawGlint4(c, q.x, q.y, q.r, q.rot, '#FFF6C4'),
                });
              }
            }
            // Occasional glowing mini golden star twinkling at willow arc tips (matches Ref 00:03!)
            if (p.miniStar && k > 0.42 && k < 0.56) {
              p.miniStar = false;
              sp.push({
                x: p.x, y: p.y, vx: p.vx * 0.22, vy: p.vy * 0.22 + 12 * S, g: 85 * S, drag: 0.96,
                rot: rnd(0, 6), vr: rnd(-4, 4), age: 0, life: rnd(0.75, 1.15), delay: 0,
                r: rnd(7.5, 11.5) * S, add: false, back: true, seed: rnd(0, 9),
                alpha: (q, qk) => (qk < 0.15 ? qk / 0.15 : (1 - qk) / 0.85) * 0.92,
                draw: (c, q) => {
                  c.save(); c.translate(q.x, q.y); c.rotate(q.rot);
                  c.drawImage(goldMiniStar, -q.r, -q.r, q.r * 2, q.r * 2);
                  c.restore();
                },
              });
            }
          },
          draw: (c, p, k) => {
            const len = p.pts.length;
            if (len < 2) return;
            const head = p.pts[len - 1], tail = p.pts[0];
            c.lineCap = 'round';
            c.lineJoin = 'round';
            c.beginPath();
            c.moveTo(p.pts[0][0], p.pts[0][1]);
            for (let j = 1; j < len; j++) c.lineTo(p.pts[j][0], p.pts[j][1]);

            // Pass 1: Soft warm amber-gold luminous jacket so every filament glows richly against the wood table!
            const grGlow = c.createLinearGradient(tail[0], tail[1], head[0], head[1]);
            grGlow.addColorStop(0, 'rgba(255,148,14,0)');
            grGlow.addColorStop(0.45, 'rgba(255,192,46,0.34)');
            grGlow.addColorStop(1, 'rgba(255,228,112,0.62)');
            c.strokeStyle = grGlow;
            c.lineWidth = p.lw * 2.85 * (1 - k * 0.28);
            c.stroke();

            // Pass 2: Silky incandescent champagne-white filament core
            const grCore = c.createLinearGradient(tail[0], tail[1], head[0], head[1]);
            grCore.addColorStop(0, 'rgba(255,172,24,0)');
            grCore.addColorStop(0.42, 'rgba(255,220,100,0.72)');
            grCore.addColorStop(0.84, 'rgba(255,248,195,0.96)');
            grCore.addColorStop(1, '#FFFFFF');
            c.strokeStyle = grCore;
            c.lineWidth = p.lw * (1 - k * 0.30);
            c.stroke();

            // Hot champagne pinpoint tip
            c.fillStyle = '#FFFDF5';
            c.beginPath();
            c.arc(head[0], head[1], Math.max(0.95, p.lw * 0.85 * (1 - k * 0.28)), 0, Math.PI * 2);
            c.fill();
          },
        });
      }
    }
    add(out);
    if (typeof SFX !== 'undefined' && SFX.fireworkPop) SFX.fireworkPop();
    const wf = document.getElementById('winFlash');
    if (wf && !wf.classList.contains('pop')) {
      wf.classList.remove('softPulse'); void wf.offsetWidth; wf.classList.add('softPulse');
    }
  }

  // Launch a graceful glowing golden comet riser from behind the case up to (tx, ty), then bloom!
  function launchGoldRocket(sx, sy, tx, ty, scale, delayMs) {
    const S = Math.min(W, H) / 430;
    const dur = 0.26;
    const pts = [[sx, sy]];
    add([{
      x: sx, y: sy, vx: (tx - sx) / dur, vy: (ty - sy) / dur, g: 0, drag: 1,
      age: 0, life: dur, delay: delayMs / 1000, add: true, back: true, pts, launched: false,
      alpha: () => 0.94,
      step: (p, dt) => {
        if (!p.launched) {
          p.launched = true;
          if (typeof SFX !== 'undefined' && SFX.rocketLaunch) SFX.rocketLaunch();
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.pts.push([p.x, p.y]);
        if (p.pts.length > 8) p.pts.shift();
      },
      draw: (c, p) => {
        if (p.pts.length < 2) return;
        const h = p.pts[p.pts.length - 1], t0 = p.pts[0];
        const gr = c.createLinearGradient(t0[0], t0[1], h[0], h[1]);
        gr.addColorStop(0, 'rgba(255,195,55,0)');
        gr.addColorStop(1, '#FFF9DC');
        c.strokeStyle = gr; c.lineWidth = 2.6 * S; c.lineCap = 'round';
        c.beginPath(); c.moveTo(t0[0], t0[1]); c.lineTo(h[0], h[1]); c.stroke();
        c.drawImage(warmBloomSprite, h[0] - 15 * S, h[1] - 15 * S, 30 * S, 30 * S);
      },
      onEnd: () => goldFireworkBurst(tx, ty, scale),
    }]);
  }

  function goldFireworks(big = false, originX = W * 0.5, originY = H * 0.44) {
    const spots = big
      ? [
          { x: 0.49, y: 0.12, s: 1.38, d: 0 },
          { x: 0.17, y: 0.18, s: 1.24, d: 210 },
          { x: 0.83, y: 0.16, s: 1.24, d: 410 },
          { x: 0.77, y: 0.30, s: 1.18, d: 700 },
          { x: 0.21, y: 0.31, s: 1.18, d: 960 },
          { x: 0.48, y: 0.14, s: 1.42, d: 1300 },
          { x: 0.82, y: 0.22, s: 1.20, d: 1620 },
          { x: 0.18, y: 0.20, s: 1.18, d: 1920 },
        ]
      : [
          { x: 0.48, y: 0.13, s: 1.32, d: 0 },
          { x: 0.18, y: 0.19, s: 1.22, d: 230 },
          { x: 0.82, y: 0.17, s: 1.22, d: 460 },
          { x: 0.22, y: 0.32, s: 1.16, d: 820 },
          { x: 0.79, y: 0.30, s: 1.16, d: 1120 },
          { x: 0.50, y: 0.14, s: 1.26, d: 1520 },
        ];
    for (const sp of spots) {
      launchGoldRocket(originX + rnd(-34, 34), originY, W * sp.x, H * sp.y, sp.s, sp.d);
    }
  }

  // ---------------- 4) Luxury 2.5D Curled Metallic Gold Foil Ribbons, Petals & Twinkling Starlight (Ref 00:03–00:06) ----------------
  function goldConfetti(n = 96) {
    const S = Math.min(W, H) / 430;
    const count = Math.round(n * (LOW ? 0.52 : 0.92));
    const out = [];
    for (let i = 0; i < count; i++) {
      const kind = i % 5; // 0: diamond twinkle, 1..2: bold 3D S-curled metallic gold ribbon, 3..4: gleaming gold foil petal
      const isBack = (i % 9) < 5;
      let sx;
      if (!isBack && kind > 0 && Math.random() < 0.68) {
        sx = (Math.random() < 0.5 ? rnd(0.02, 0.24) : rnd(0.76, 0.98)) * W;
      } else {
        sx = rnd(0.03, 0.97) * W;
      }

      if (kind === 0) {
        out.push({
          x: rnd(0.05, 0.95) * W, y: rnd(0.06, 0.86) * H,
          vx: rnd(-9, 9) * S, vy: rnd(10, 26) * S, g: 0, drag: 1,
          rot: rnd(0, 3), vr: rnd(-1.6, 1.6), age: 0, life: rnd(1.8, 3.2), delay: rnd(0, 1.8),
          r: rnd(5.0, 12.0) * S, add: true, back: isBack, seed: rnd(0, 9),
          alpha: (p, k) => Math.sin(k * Math.PI) * (0.45 + 0.55 * Math.sin(p.age * 14 + p.seed)),
          draw: (c, p) => drawGlint4(c, p.x, p.y, p.r, p.rot, '#FFF8D2'),
        });
      } else if (kind <= 2) {
        // Bold gleaming 3D-twisting metallic gold foil S-ribbon streamer (matches Ref 00:04 gold curls!)
        const foil = pick(GOLD_FOIL);
        const len = rnd(18, 30) * S, w = rnd(4.2, 7.0) * S;
        const tumble = rnd(4.8, 8.2), sway = rnd(16, 28) * S, seed = rnd(0, 6.28);
        out.push({
          x: sx, y: rnd(-54, H * 0.34),
          vx: rnd(-24, 24) * S, vy: rnd(56, 134) * S, g: 28 * S, drag: 0.992,
          rot: rnd(0, 6), vr: rnd(-3.8, 3.8), age: 0, life: rnd(2.8, 4.2), delay: rnd(0, 1.6),
          add: false, back: isBack, foil, len, w, tumble, sway, seed,
          alpha: (p, k) => (k < 0.1 ? k / 0.1 : k > 0.76 ? (1 - k) / 0.24 : 1),
          draw: (c, p) => {
            const flip = Math.cos(p.age * p.tumble + p.seed);
            const absF = Math.abs(flip);
            c.save();
            c.translate(p.x + Math.sin(p.age * 2.3 + p.seed) * p.sway, p.y);
            c.rotate(p.rot);
            const hl = p.len * 0.5;
            const hw = p.w * (0.30 + 0.70 * absF);
            const bend = p.len * 0.28 * (flip >= 0 ? 1 : -1);
            const gr = c.createLinearGradient(-hl, 0, hl, 0);
            if (flip > 0.45) {
              gr.addColorStop(0, p.foil.mid);
              gr.addColorStop(0.5, p.foil.hi);
              gr.addColorStop(1, p.foil.mid);
            } else if (flip < -0.35) {
              gr.addColorStop(0, p.foil.back);
              gr.addColorStop(0.5, p.foil.mid);
              gr.addColorStop(1, p.foil.back);
            } else {
              gr.addColorStop(0, p.foil.mid);
              gr.addColorStop(1, p.foil.hi);
            }
            c.fillStyle = gr;
            c.beginPath();
            c.moveTo(-hl, -hw * 0.55);
            c.bezierCurveTo(-hl * 0.3, -bend - hw * 0.5, hl * 0.3, bend - hw * 0.5, hl, -hw * 0.45);
            c.lineTo(hl, hw * 0.45);
            c.bezierCurveTo(hl * 0.3, bend + hw * 0.5, -hl * 0.3, -bend + hw * 0.5, -hl, hw * 0.55);
            c.closePath();
            c.fill();
            c.restore();
          },
        });
      } else {
        // Gleaming faceted metallic gold foil petal
        const foil = pick(GOLD_FOIL);
        const rw = rnd(7.5, 13.0) * S, rh = rnd(5.2, 9.2) * S;
        const tumble = rnd(5.8, 10.0), sway = rnd(12, 22) * S, seed = rnd(0, 6.28);
        out.push({
          x: sx, y: rnd(-44, H * 0.40),
          vx: rnd(-26, 26) * S, vy: rnd(62, 146) * S, g: 32 * S, drag: 0.992,
          rot: rnd(0, 6), vr: rnd(-4.8, 4.8), age: 0, life: rnd(2.6, 4.0), delay: rnd(0, 1.5),
          add: false, back: isBack, foil, rw, rh, tumble, sway, seed,
          alpha: (p, k) => (k < 0.1 ? k / 0.1 : k > 0.75 ? (1 - k) / 0.25 : 1),
          draw: (c, p) => {
            const flip = Math.cos(p.age * p.tumble + p.seed);
            c.save();
            c.translate(p.x + Math.sin(p.age * 2.5 + p.seed) * p.sway, p.y);
            c.rotate(p.rot);
            c.scale(Math.max(0.24, Math.abs(flip)), 1);
            c.fillStyle = flip > 0.50 ? p.foil.hi : flip < -0.35 ? p.foil.back : p.foil.mid;
            c.beginPath();
            c.moveTo(0, -p.rh * 0.62); c.lineTo(p.rw * 0.58, 0);
            c.lineTo(0, p.rh * 0.62); c.lineTo(-p.rw * 0.58, 0);
            c.closePath(); c.fill();
            c.restore();
          },
        });
      }
    }
    add(out);
  }

  // ---------------- 5) Emblem Star Landing & Fairy-Dust Sparkle Cascade (Zero Wireframe Rings!) ----------------
  function starBurst(x, y, idx = 0) {
    const S = Math.min(W, H) / 430;
    const out = [];
    // Soft warm golden jewel bloom flash
    out.push({
      x, y, age: 0, life: 0.52, delay: 0, add: true, back: false, r: (52 + idx * 10) * S,
      alpha: (p, k) => Math.pow(1 - k, 1.35) * 0.88,
      draw: (c, p, k) => {
        const R = p.r * (0.35 + k * 0.85);
        c.drawImage(warmBloomSprite, p.x - R, p.y - R, R * 2, R * 2);
      },
    });
    // Crisp 4-point twinkling diamond sparkles & cascading golden fairy dust (matches Ref 00:03 under-ribbon glow!)
    const n = LOW ? 10 : 18 + idx * 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.22, 0.22);
      const sp = rnd(65, 195 + idx * 20) * S;
      const isDust = i % 3 === 0;
      out.push({
        x: x + rnd(-6, 6) * S, y: y + rnd(-6, 6) * S,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + (isDust ? 32 : 0) * S,
        g: (isDust ? 175 : 115) * S, drag: 0.935,
        rot: rnd(0, 3), vr: rnd(-5, 5), age: 0, life: rnd(0.55, 1.08), delay: rnd(0, 0.06),
        r: (isDust ? rnd(2.2, 4.2) : rnd(5.2, 11.2)) * S, add: true, back: false, seed: rnd(0, 9), isDust,
        alpha: (p, k) => (1 - k) * (0.55 + 0.45 * Math.abs(Math.sin(p.age * 20 + p.seed))),
        draw: (c, p, k) => {
          if (p.isDust) {
            c.fillStyle = '#FFF7C8';
            c.beginPath(); c.arc(p.x, p.y, p.r * (1 - k * 0.35), 0, Math.PI * 2); c.fill();
          } else {
            drawGlint4(c, p.x, p.y, p.r * (1 - k * 0.34), p.rot, i % 2 ? '#FFFBE8' : '#FFD644');
          }
        },
      });
    }
    add(out);
  }

  // ---------------- 6) Clean Twin-Arc Victory Card Coin Fountain (Fades Above Pills — Never Obscures Text!) ----------------
  function coinBurst(x, y, count = 10) {
    const S = Math.min(W, H) / 430, im = img('sprites/coin.webp');
    const n = Math.min(LOW ? 6 : 10, Math.max(6, count));
    const out = [];
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const a = side < 0 ? rnd(-2.45, -1.95) : rnd(-1.19, -0.69);
      const sp = rnd(195, 295) * S;
      out.push({
        x: x + side * rnd(16, 26) * S, y: y - 18 * S,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 460 * S, drag: 0.975,
        rot: rnd(0, 6), vr: side * rnd(5, 8.5), age: 0, life: rnd(0.46, 0.64), delay: i * 0.028,
        r: rnd(8.5, 11) * S, add: false, back: false, im, seed: rnd(0, 6.28),
        alpha: (p, k) => (k < 0.12 ? k / 0.12 : k > 0.58 ? (1 - k) / 0.42 : 1),
        draw: (c, p) => {
          if (!p.im.complete || !p.im.naturalWidth) return;
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
          c.scale(Math.max(0.28, Math.abs(Math.cos(p.age * 11 + p.seed))), 1);
          c.drawImage(p.im, -p.r, -p.r, p.r * 2, p.r * 2); c.restore();
        },
      });
    }
    add(out);
  }

  function pointSparkle(x, y) { starBurst(x, y, 0); }

  function warm() {
    ensureBack();
    img('sprites/coin.webp');
    getGlow('#FFD644');
    for (let i = 0; i < CANDY_PAL.length; i++) getCandyStar(i);
  }

  return {
    caseRimCharge,
    starRaysBurst,
    goldFireworks,
    goldConfetti,
    starBurst,
    coinBurst,
    pointSparkle,
    resize: size,
    popBalls: () => {},
    fireworks: (n, big) => goldFireworks(big),
    confetti: n => goldConfetti(n),
    shockwave: (x, y) => starBurst(x, y, 1),
    cannon: () => goldConfetti(40),
    preload: src => img(src),
    warm,
    setCover: () => {},
  };
})();
