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
    { id: 'M', name: 'I5', color: '#0d9488', cells: [[0,0],[1,0],[2,0],[3,0],[4,0]] },
    { id: 'N', name: 'T5', color: '#7e22ce', cells: [[0,0],[1,0],[2,0],[1,1],[1,2]] },
    { id: 'O', name: 'F5', color: '#b45309', cells: [[1,0],[2,0],[0,1],[1,1],[1,2]] },
    { id: 'P', name: 'X5', color: '#be123c', cells: [[1,0],[0,1],[1,1],[2,1],[1,2]] },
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
  /* The game's own pictures. They sit once in a hidden drawing and are shown with <use>, so nothing reloads while you drag. */
  const HERE = document.currentScript.src, ART = new URL('art/', HERE), GAME = new URL('../noodle-pop/play/sprites/', HERE);
  // where the first hole sits in each case picture (752 x 507) and how far apart the holes are
  const CASES = {
    ['###########'.repeat(5)]: { file: 'case-base', x: 78.5, y: 85.5, dx: 59, dy: 59.7 },
    '....###.......#####.....#######...#########.###########': { file: 'case-base-tri5', x: 103.5, y: 100, dx: 54.5, dy: 55.5 },
    '..#######...#########.###########.#########...#######..': { file: 'case-base-hex5', x: 78.5, y: 85.5, dx: 59, dy: 59.7 },
    '.####.####.###########.#########...#######.....#####...': { file: 'case-base-heart5', x: 78.5, y: 85.5, dx: 59, dy: 59.7 },
  };
  const store = el('svg', { width: 0, height: 0, style: 'position:absolute', 'aria-hidden': 'true' });
  document.body.prepend(store);
  function picture(url, w, h) {
    const id = 'pic-' + url.pathname.replace(/\W/g, '-');
    if (!document.getElementById(id)) { const y = el('symbol', { id, viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none' }); y.append(el('image', { href: url, width: w, height: h })); store.append(y); }
    return '#' + id;
  }
  /** One bead of piece `id`, or an empty hole. */
  function bead(id, cx, cy, r, opacity) { return el('use', { href: picture(new URL(id + '.webp', ART), 128, 128), x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, opacity: opacity ?? 1 }); }
  function drawPieceInto(parent, pool, pi, cells, s, ox, oy, opacity) {
    const grp = el('g', { opacity: opacity ?? 1 }), r = s * .485;
    for (const [x, y] of cells) grp.append(el('circle', { cx: ox + (x + .52) * s, cy: oy + (y + .6) * s, r: r * .96, fill: 'rgba(24,44,4,.34)' }));
    for (const [x, y] of cells) grp.append(bead(pool[pi].id, ox + (x + .5) * s, oy + (y + .5) * s, r));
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

  /** The case: the game's own picture where the game has one, else the same green plastic in the shape asked for. Sets the drawing's frame. hole(x, y) says where there is a hole. */
  function drawCase(svg, W, H, S, top, hole) {
    let key = ''; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) key += hole(x, y) ? '#' : '.';
    const g = el('g', {}), art = CASES[key];
    if (art) {
      const kx = S / art.dx, ky = S / art.dy, x = S / 2 - art.x * kx, y = top + S / 2 - art.y * ky;
      svg.setAttribute('viewBox', `${x} ${y} ${752 * kx} ${462 * ky}`);
      g.append(el('use', { href: picture(new URL(art.file + '.webp', GAME), 752, 507), x, y, width: 752 * kx, height: 507 * ky })); svg.append(g); return g;
    }
    svg.setAttribute('viewBox', `${-S * .72} ${top - S * .72} ${(W + 1.44) * S} ${(H + 1.72) * S}`);
    for (const [fill, dy, r] of [['#5f9a24', .26, 1.12], ['#7cb636', .13, 1.12], ['#a5da59', 0, 1.12], ['#c3ec85', .02, 1.0], ['#79b233', .0, .92], ['#9bd34c', .05, .84]]) {
      const b = el('g', { fill, transform: `translate(0 ${dy * S})` }), R = r * S; g.append(b);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hole(x, y)) b.append(el('rect', { x: (x + .5) * S - R, y: (y + .5) * S + top - R, width: 2 * R, height: 2 * R, rx: R * .62 }));
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hole(x, y)) g.append(bead('hole', (x + .5) * S, (y + .5) * S + top, S * .5));
    svg.append(g); return g;
  }
  function pieceIcon(pool, i, cells) {
    const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1, W = Math.max(4, w), H = Math.max(3, h);
    const s = el('svg', { viewBox: `0 0 ${W * 24} ${H * 24}` }); drawPieceInto(s, pool, i, cells, 24, (W - w) * 12, (H - h) * 12, 1); return s;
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
        d.fly = el('svg', { class: 'flying', width: d.w * s, height: d.h * s }); drawPieceInto(d.fly, api.pool, d.i, d.cells, s, 0, 0, 1); document.body.append(d.fly); tray.querySelectorAll('.sel').forEach(n => n.classList.remove('sel')); d.pc.classList.add('lifted');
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

  return { dragTray, drawCase, pieceIcon, PIECES, EXTRA, ALL_PIECES, norm, rot, flp, orients, el, bead, drawPieceInto, matchPainted2D, run2DSolver };
})();
