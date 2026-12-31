/* Shared Kanoodle Solver Core (Pieces, Orientations, SVG Glossy Beads, Paint Validation, 2D Worker) */
window.KanoodleCore = (() => {
  const PIECES = [
    { id: 'A', name: 'V3', color: '#f5e6c8', cells: [[0,0],[1,0],[0,1]] },
    { id: 'B', name: 'O4', color: '#8a9bb8', cells: [[0,0],[1,0],[0,1],[1,1]] },
    { id: 'C', name: 'L4', color: '#38bdf8', cells: [[0,0],[1,0],[2,0],[2,1]] },
    { id: 'D', name: 'S4', color: '#d946ef', cells: [[1,0],[2,0],[0,1],[1,1]] },
    { id: 'E', name: 'L5', color: '#2f56d6', cells: [[0,0],[1,0],[2,0],[3,0],[3,1]] },
    { id: 'F', name: 'N5', color: '#f9a8d4', cells: [[0,0],[1,0],[1,1],[2,1],[3,1]] },
    { id: 'G', name: 'P5', color: '#e11d2e', cells: [[0,0],[1,0],[2,0],[0,1],[1,1]] },
    { id: 'H', name: 'U5', color: '#facc15', cells: [[0,0],[2,0],[0,1],[1,1],[2,1]] },
    { id: 'I', name: 'Z5', color: '#16a34a', cells: [[0,0],[0,1],[1,1],[2,1],[2,2]] },
    { id: 'J', name: 'W5', color: '#a78bfa', cells: [[0,0],[0,1],[1,1],[1,2],[2,2]] },
    { id: 'K', name: 'Y5', color: '#fb923c', cells: [[0,0],[1,0],[2,0],[3,0],[1,1]] },
    { id: 'L', name: 'V5', color: '#a3e635', cells: [[0,0],[0,1],[0,2],[1,2],[2,2]] },
  ];
  const EXTRA = [
    { id: 'M', name: 'I5', color: '#14b8a6', cells: [[0,0],[1,0],[2,0],[3,0],[4,0]] },
    { id: 'N', name: 'T5', color: '#be123c', cells: [[0,0],[1,0],[2,0],[1,1],[1,2]] },
    { id: 'O', name: 'F5', color: '#b45309', cells: [[1,0],[2,0],[0,1],[1,1],[1,2]] },
    { id: 'P', name: 'X5', color: '#34d399', cells: [[1,0],[0,1],[1,1],[2,1],[1,2]] },
  ];
  const ALL_PIECES = PIECES.concat(EXTRA);

  const norm = c => {
    const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
    return c.map(([x,y]) => [x - mx, y - my]).sort((a,b) => a[1] - b[1] || a[0] - b[0]);
  };
  const rot = c => norm(c.map(([x,y]) => [-y, x]));
  const flp = c => norm(c.map(([x,y]) => [-x, y]));
  function orients(cells) {
    const seen = new Set(), out = [];
    let cur = cells;
    for (let f = 0; f < 2; f++) {
      for (let r = 0; r < 4; r++) {
        const n = norm(cur), k = JSON.stringify(n);
        if (!seen.has(k)) { seen.add(k); out.push(n); }
        cur = rot(cur);
      }
      cur = flp(cur);
    }
    return out;
  }

  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a) => {
    const e = document.createElementNS(NS, t);
    for (const k in a) e.setAttribute(k, a[k]);
    return e;
  };
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const m = v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }
  function makeDefs(pool) {
    const defs = el('defs', {});
    pool.forEach((p, i) => {
      const g = el('radialGradient', { id: 'kg' + i, cx: '34%', cy: '28%', r: '72%' });
      g.append(
        el('stop', { offset: '0%', 'stop-color': shade(p.color, 0.62) }),
        el('stop', { offset: '54%', 'stop-color': p.color }),
        el('stop', { offset: '100%', 'stop-color': shade(p.color, -0.46) })
      );
      defs.append(g);
    });
    return defs;
  }
  function drawPieceInto(parent, pool, pi, cells, s, ox, oy, opacity) {
    const set = new Set(cells.map(c => c[0] + ',' + c[1]));
    const grp = el('g', { opacity: opacity ?? 1 });
    const neckCol = shade(pool[pi].color, -0.26);
    for (const [x, y] of cells) {
      if (set.has((x + 1) + ',' + y)) grp.append(el('rect', { x: ox + (x + 0.5) * s, y: oy + (y + 0.5) * s - s * 0.16, width: s, height: s * 0.32, fill: neckCol }));
      if (set.has(x + ',' + (y + 1))) grp.append(el('rect', { x: ox + (x + 0.5) * s - s * 0.16, y: oy + (y + 0.5) * s, width: s * 0.32, height: s, fill: neckCol }));
    }
    for (const [x, y] of cells) {
      grp.append(el('circle', { cx: ox + (x + 0.5) * s, cy: oy + (y + 0.5) * s, r: s * 0.415, fill: `url(#kg${pi})` }));
      grp.append(el('circle', { cx: ox + (x + 0.36) * s, cy: oy + (y + 0.34) * s, r: s * 0.11, fill: '#fff', opacity: 0.45 }));
    }
    parent.append(grp);
    return grp;
  }

  // Check if painted 2D cells match a rigid orientation of piece oriList
  function matchPainted2D(cells, oriList) {
    if (!cells.length || cells.length !== oriList[0].length) return false;
    const key = JSON.stringify(norm(cells));
    return oriList.some(o => JSON.stringify(o) === key);
  }

  // Shared 2D exact-cover backtracking + subset-sum region pruning worker
  const WORKER_2D_SRC = `
  onmessage = e => {
    const { board, avail, ORI, SIZES, W, H, shuffle, countLimit, skipKey } = e.data;
    const N = W * H;
    const used = new Array(ORI.length).fill(false);
    avail.forEach((a, i) => { if (!a) used[i] = true; });
    const order = [...ORI.keys()].sort((a, b) => SIZES[b] - SIZES[a]);
    const oris = ORI.map(o => o.slice());
    if (shuffle) {
      const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } };
      // keep larger pieces generally earlier when not shuffling purely, or shuffle within groups
      sh(order);
      oris.forEach(sh);
    }
    let nodes = 0, sols = 0, firstOut = null, foundNew = null;
    const curOut = [];

    function achievableSums() {
      const can = new Uint8Array(N + 1);
      can[0] = 1;
      for (let p = 0; p < ORI.length; p++) {
        if (used[p]) continue;
        const s = SIZES[p];
        for (let i = N; i >= s; i--) if (can[i - s]) can[i] = 1;
      }
      return can;
    }

    function regionsOk(can) {
      const seen = new Uint8Array(N);
      for (let i = 0; i < N; i++) {
        if (board[i] !== -1 || seen[i]) continue;
        let n = 0;
        const st = [i];
        seen[i] = 1;
        while (st.length) {
          const c = st.pop();
          n++;
          const x = c % W, y = (c / W) | 0;
          if (x > 0 && board[c - 1] === -1 && !seen[c - 1]) { seen[c - 1] = 1; st.push(c - 1); }
          if (x < W - 1 && board[c + 1] === -1 && !seen[c + 1]) { seen[c + 1] = 1; st.push(c + 1); }
          if (y > 0 && board[c - W] === -1 && !seen[c - W]) { seen[c - W] = 1; st.push(c - W); }
          if (y < H - 1 && board[c + W] === -1 && !seen[c + W]) { seen[c + W] = 1; st.push(c + W); }
        }
        if (!can[n]) return false;
      }
      return true;
    }

    function solKey(arr) {
      return arr.slice().sort((a,b) => a[0] - b[0]).map(([p, cs]) => p + ':' + cs.map(c => c[0]+','+c[1]).join(';')).join('|');
    }

    function rec() {
      if (++nodes > 6000000) throw 'limit';
      const i = board.indexOf(-1);
      if (i < 0) {
        sols++;
        const snap = curOut.map(([p, cs]) => [p, cs]);
        if (!firstOut) firstOut = snap;
        if (skipKey && !foundNew && solKey(snap) !== skipKey) { foundNew = snap; return true; }
        if (!countLimit && !skipKey) return true;
        if (countLimit && sols >= countLimit) return true;
        return false;
      }
      const can = achievableSums();
      if (!regionsOk(can)) return false;
      const x = i % W, y = (i / W) | 0;
      for (const p of order) {
        if (used[p]) continue;
        for (const o of oris[p]) {
          const dx = x - o[0][0], dy = y - o[0][1];
          let ok = true;
          for (let k = 0; k < o.length; k++) {
            const X = o[k][0] + dx, Y = o[k][1] + dy;
            if (X < 0 || Y < 0 || X >= W || Y >= H || board[Y * W + X] !== -1) { ok = false; break; }
          }
          if (!ok) continue;
          for (let k = 0; k < o.length; k++) board[(o[k][1] + dy) * W + o[k][0] + dx] = p;
          used[p] = true;
          curOut.push([p, o.map(([cx, cy]) => [cx + dx, cy + dy])]);
          const stop = rec();
          curOut.pop();
          for (let k = 0; k < o.length; k++) board[(o[k][1] + dy) * W + o[k][0] + dx] = -1;
          used[p] = false;
          if (stop) return true;
        }
      }
      return false;
    }

    try {
      rec();
      const chosen = foundNew || firstOut;
      postMessage({ ok: !!chosen, out: chosen || [], count: sols, capped: countLimit ? sols >= countLimit : false });
    } catch (err) {
      postMessage({ ok: sols > 0, out: foundNew || firstOut || [], count: sols, limit: true });
    }
  };`;

  let workerUrl = null;
  function run2DSolver(payload, timeoutMs = 15000) {
    if (!workerUrl) workerUrl = URL.createObjectURL(new Blob([WORKER_2D_SRC], { type: 'text/javascript' }));
    return new Promise(res => {
      const w = new Worker(workerUrl);
      const t = setTimeout(() => { w.terminate(); res({ ok: false, limit: true }); }, timeoutMs);
      w.onmessage = e => { clearTimeout(t); w.terminate(); res(e.data); };
      w.postMessage(payload);
    });
  }

  /** The green case: its shadow, its side, its top, its holes. hole(x, y) says where there is one. */
  function drawCase(g, W, H, S, top, hole, whole) {
    const layers = [['rgba(3,60,84,.28)', 15], ['#4f8d1d', 7], ['#86cf3c', 0]];
    for (const [fill, dy] of layers) {
      if (whole) { g.append(el('rect', { y: dy, width: W * S, height: H * S + 2 * top, rx: S * .42, fill: dy ? fill : '#a2e057' })); if (!dy) g.append(el('rect', { x: 6, y: 6, width: W * S - 12, height: H * S + 2 * top - 12, rx: S * .33, fill })); continue; }
      const b = el('g', { fill, transform: `translate(0 ${dy})` }), r = S * .53; g.append(b);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hole(x, y)) {
        const cx = (x + .5) * S, cy = (y + .5) * S + top, right = x + 1 < W && hole(x + 1, y), down = y + 1 < H && hole(x, y + 1);
        b.append(el('circle', { cx, cy, r })); if (right) b.append(el('rect', { x: cx, y: cy - r, width: S, height: 2 * r })); if (down) b.append(el('rect', { x: cx - r, y: cy, width: 2 * r, height: S }));
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hole(x, y)) g.append(el('circle', { cx: (x + .5) * S, cy: (y + .5) * S + top, r: S * .36, fill: '#4c931a', stroke: '#6fb32c', 'stroke-width': 1.5 }));
  }
  function pieceIcon(pool, i, cells) {
    const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1, W = Math.max(4, w), H = Math.max(3, h);
    const s = el('svg', { viewBox: `0 0 ${W * 24} ${H * 24}` }); s.append(makeDefs(pool)); drawPieceInto(s, pool, i, cells, 24, (W - w) * 12, (H - h) * 12, 1); return s;
  }

  /** Drag a piece out of the tray onto the board. api: S and top in the board's own units, take(i) gives the cells or nothing, over(x, y) shows where it lands, drop(ok). */
  function dragTray(tray, svg, api) {
    let d = null;
    tray.addEventListener('pointerdown', e => { const pc = e.target.closest('.pc'); if (pc && !e.button) d = { pc, i: [...tray.children].indexOf(pc), id: e.pointerId, x: e.clientX, y: e.clientY, up: e.pointerType === 'touch' ? 58 : 0 }; });
    addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.id) return;
      const m = svg.getScreenCTM(), s = api.S * m.a;
      if (!d.fly) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
        d.cells = api.take(d.i); if (!d.cells) { d = null; return; }
        d.w = Math.max(...d.cells.map(c => c[0])) + 1; d.h = Math.max(...d.cells.map(c => c[1])) + 1;
        d.fly = el('svg', { class: 'flying', width: d.w * s, height: d.h * s }); d.fly.append(makeDefs(api.pool)); drawPieceInto(d.fly, api.pool, d.i, d.cells, s, 0, 0, 1); document.body.append(d.fly); tray.querySelectorAll('.sel').forEach(n => n.classList.remove('sel')); d.pc.classList.add('lifted');
      }
      const cx = e.clientX, cy = e.clientY - d.up;
      d.fly.style.transform = `translate(${cx - d.w * s / 2}px,${cy - d.h * s / 2}px)`;
      const x = Math.round((cx - m.e) / s - d.w / 2), y = Math.round((cy - m.f - api.top * m.a) / s - d.h / 2), [ax, ay] = d.cells[0];
      if (x !== d.cx || y !== d.cy) { d.cx = x; d.cy = y; const near = x > -d.w && y > -d.h && x < api.W() && y < api.H(); api.over(near ? [x + ax, y + ay] : null); }
    });
    const end = e => {
      if (!d || e.pointerId !== d.id) return; const { fly, pc } = d; d = null; if (!fly) return;
      fly.remove(); pc.classList.remove('lifted'); addEventListener('click', stop, true); setTimeout(() => removeEventListener('click', stop, true)); api.drop(e.type === 'pointerup');
    };
    const stop = e => { e.stopPropagation(); e.preventDefault(); };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }

  return { dragTray, drawCase, pieceIcon, PIECES, EXTRA, ALL_PIECES, norm, rot, flp, orients, el, shade, makeDefs, drawPieceInto, matchPainted2D, run2DSolver };
})();
