/* Shared Shaped Board Solver Engine (Triangle, Hexagon, Heart, 16-Piece Extreme) */
window.initShapedSolver = function(cfg) {
  const C = window.KanoodleCore;
  const POOL = C.ALL_PIECES;
  const ORI = POOL.map(p => C.orients(p.cells));
  const SIZES = POOL.map(p => p.cells.length);
  const defs = C.makeDefs(POOL);
  const S = 58;

  const svg = document.getElementById('board');
  const tray = document.getElementById('tray');
  const msg = document.getElementById('msg');
  const shapeSel = document.getElementById('shapeSel');

  let curShapeKey = cfg.defaultShape;
  let W = 11, H = 5, mask = [];
  let board = [], placed = {}, painted = {}, inputMode = 'place', sel = 0, cur = ORI[0][0], hover = null, busy = false, lastSolKey = null;

  const track = (ev, props) => window.npTrack && window.npTrack(ev, Object.assign({ solver_type: curShapeKey }, props || {}));
  const say = (t, kind) => {
    msg.textContent = t;
    msg.className = 'solver-msg' + (kind ? ' ' + kind : (/Solved|Hint|complete|ready/i.test(t) ? ' ok' : /No solution|invalid|Doesn't fit/i.test(t) ? ' err' : ''));
    if (/Solved in|Shape complete/i.test(t)) {
      const box = document.getElementById('postSolveCta');
      if (box) box.classList.add('show');
    }
  };

  function buildMask(shape) {
    W = shape.cols; H = shape.rows;
    const m = new Uint8Array(W * H).fill(1);
    if (shape.rowsMask) {
      shape.rowsMask.forEach((str, y) => {
        for (let x = 0; x < W; x++) if (str[x] === '#') m[y * W + x] = 0;
      });
    } else if (shape.widths) {
      shape.widths.forEach((w, y) => {
        const x0 = (W - w) >> 1;
        for (let x = x0; x < x0 + w; x++) m[y * W + x] = 0;
      });
    } else {
      m.fill(0);
    }
    return m;
  }

  function loadShape(key) {
    curShapeKey = key;
    const sh = cfg.shapes[key];
    mask = buildMask(sh);
    board = new Array(W * H).fill(-1);
    for (let i = 0; i < W * H; i++) if (mask[i]) board[i] = -2;
    placed = {}; painted = {}; sel = 0; cur = ORI[0][0]; lastSolKey = null;
    svg.setAttribute('viewBox', `0 0 ${W * S} ${H * S + 20}`);
    say(`${sh.label} (${sh.cells} holes) ready — pick or paint pieces to begin.`);
    renderTray(); render();
  }

  function render() {
    svg.innerHTML = '';
    svg.append(defs.cloneNode(true));
    // Sculpted case backdrop behind unmasked cells (connected emerald backing so diagonal/shaped trays look cohesive)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (mask[y * W + x]) continue;
      svg.append(C.el('rect', { x: x * S + 2, y: y * S + 12, width: S - 4, height: S - 4, rx: 14, fill: '#2E5A2B' }));
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (mask[y * W + x]) continue;
      svg.append(C.el('circle', { cx: (x + 0.5) * S, cy: (y + 0.5) * S + 10, r: S * 0.49, fill: '#2E5A2B' }));
      svg.append(C.el('circle', { cx: (x + 0.5) * S, cy: (y + 0.5) * S + 10, r: S * 0.37, fill: '#173416', stroke: '#0F240E', 'stroke-width': 2 }));
    }
    const layer = C.el('g', { transform: 'translate(0,10)' });
    svg.append(layer);
    for (const pi in placed) C.drawPieceInto(layer, POOL, +pi, placed[pi].cells, S, 0, 0, 1);
    for (const pi in painted) if (painted[pi].length) C.drawPieceInto(layer, POOL, +pi, painted[pi], S, 0, 0, 0.92);

    if (inputMode === 'place' && sel >= 0 && hover && !busy && !placed[sel]) {
      const cells = ghostCells();
      if (cells) {
        const ok = fits(cells);
        C.drawPieceInto(layer, POOL, sel, cells, S, 0, 0, ok ? 0.62 : 0.25);
        layer.append(C.el('circle', { cx: (hover[0] + 0.5) * S, cy: (hover[1] + 0.5) * S, r: S * 0.12, fill: '#fff', opacity: 0.85 }));
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (mask[y * W + x]) continue;
      svg.append(C.el('rect', { x: x * S, y: y * S + 10, width: S, height: S, fill: 'transparent', 'data-x': x, 'data-y': y, style: 'cursor:pointer' }));
    }
  }

  function ghostCells() {
    if (!cur || !hover) return null;
    const [ax, ay] = cur[0];
    return cur.map(([x, y]) => [x - ax + hover[0], y - ay + hover[1]]);
  }
  function fits(cells) {
    return cells.every(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && board[y * W + x] === -1);
  }

  function renderTray() {
    tray.innerHTML = '';
    POOL.forEach((p, i) => {
      const isPlaced = !!placed[i];
      const pCount = (painted[i] || []).length;
      const d = document.createElement('div');
      d.className = 'pc' + (i === sel ? ' sel' : '') + (isPlaced ? ' used' : '') + (!isPlaced && pCount ? ' partial' : '');
      const lbl = document.createElement('span');
      lbl.className = 'pc-lbl';
      lbl.textContent = pCount && !isPlaced ? `${p.id} (${pCount}/${p.cells.length})` : p.id;
      d.append(lbl);
      const cells = (i === sel && cur && inputMode === 'place') ? cur : ORI[i][0];
      const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1;
      const s = C.el('svg', { viewBox: `-6 -6 ${5 * 20 + 12} ${5 * 20 + 12}` });
      s.append(defs.cloneNode(true));
      C.drawPieceInto(s, POOL, i, cells, 20, (5 - w) * 10, (5 - h) * 10, 1);
      d.append(s);
      d.onclick = () => {
        if (busy) return;
        if (isPlaced) { unplace(i); sel = i; cur = ORI[i][0]; renderTray(); render(); return; }
        if (sel === i && inputMode === 'place') cur = C.rot(cur);
        else { sel = i; cur = ORI[i][0]; }
        renderTray(); render();
      };
      tray.append(d);
    });
  }

  function place(pi, cells, user) {
    delete painted[pi];
    placed[pi] = { cells, user };
    for (const [x, y] of cells) board[y * W + x] = pi;
  }
  function unplace(pi) {
    if (placed[pi]) {
      for (const [x, y] of placed[pi].cells) board[y * W + x] = -1;
      delete placed[pi];
    }
  }
  function removePaintedCell(x, y) {
    const pi = board[y * W + x];
    if (pi >= 0 && painted[pi]) {
      painted[pi] = painted[pi].filter(([cx, cy]) => cx !== x || cy !== y);
      if (!painted[pi].length) delete painted[pi];
      board[y * W + x] = -1;
      return true;
    }
    return false;
  }
  function commitPainted() {
    for (const k in painted) {
      const pi = +k, cells = painted[pi];
      if (!cells.length) continue;
      if (!C.matchPainted2D(cells, ORI[pi])) return `Piece ${POOL[pi].id} has ${cells.length}/${SIZES[pi]} painted balls in an invalid shape.`;
    }
    for (const k of Object.keys(painted)) {
      const pi = +k, cells = painted[pi].slice();
      delete painted[pi];
      placed[pi] = { cells, user: true };
    }
    return null;
  }
  function checkFull() {
    if (board.every(v => v !== -1)) say('Shape complete! Try 290+ 3D Classic, Heart, Hexagon & Triangle levels in Noodle Pop.');
  }

  svg.addEventListener('pointermove', e => {
    const t = e.target;
    if (t.dataset && t.dataset.x !== undefined) {
      const h = [+t.dataset.x, +t.dataset.y];
      if (!hover || h[0] !== hover[0] || h[1] !== hover[1]) { hover = h; render(); }
    }
  });
  svg.addEventListener('pointerleave', () => { hover = null; render(); });
  svg.addEventListener('click', e => {
    const t = e.target;
    if (busy || !t.dataset || t.dataset.x === undefined) return;
    const x = +t.dataset.x, y = +t.dataset.y, here = board[y * W + x];
    if (here === -2) return;

    if (inputMode === 'paint') {
      if (here >= 0) {
        if (painted[here]) { removePaintedCell(x, y); say(''); renderTray(); render(); return; }
        if (placed[here]) { unplace(here); say(''); renderTray(); render(); return; }
      }
      if (sel < 0 || placed[sel]) { say('Pick an unused piece color from the tray first.'); return; }
      const arr = painted[sel] || (painted[sel] = []);
      if (arr.length >= SIZES[sel]) { say(`Piece ${POOL[sel].id} already has ${SIZES[sel]} balls.`); return; }
      arr.push([x, y]);
      board[y * W + x] = sel;
      if (arr.length === SIZES[sel]) {
        if (C.matchPainted2D(arr, ORI[sel])) {
          place(sel, arr.slice(), true);
          say(`Piece ${POOL[sel].id} locked in!`);
          const nxt = POOL.findIndex((_, i) => !placed[i] && !(painted[i] || []).length);
          if (nxt >= 0) { sel = nxt; cur = ORI[nxt][0]; }
        } else say(`Those ${SIZES[sel]} balls don't match piece ${POOL[sel].id}.`);
      } else say(`Painting ${POOL[sel].id}: ${arr.length}/${SIZES[sel]} balls.`);
      renderTray(); render(); checkFull();
      return;
    }

    if (here >= 0) {
      if (painted[here]) removePaintedCell(x, y);
      else unplace(here);
      say(''); renderTray(); render(); return;
    }
    if (sel < 0 || placed[sel]) { say('Pick an unused piece from the tray first.'); return; }
    hover = [x, y];
    const cells = ghostCells();
    if (!fits(cells)) { say("Doesn't fit there — try Rotate (R) or Flip (F)."); render(); return; }
    place(sel, cells, true);
    const nxt = POOL.findIndex((_, i) => !placed[i]);
    sel = nxt >= 0 ? nxt : -1; cur = sel >= 0 ? ORI[sel][0] : null;
    say(''); renderTray(); render(); checkFull();
  });

  document.getElementById('modePlace').onclick = () => {
    inputMode = 'place';
    document.getElementById('modePlace').classList.add('active');
    document.getElementById('modePaint').classList.remove('active');
    renderTray(); render();
  };
  document.getElementById('modePaint').onclick = () => {
    inputMode = 'paint';
    document.getElementById('modePaint').classList.add('active');
    document.getElementById('modePlace').classList.remove('active');
    renderTray(); render();
  };
  document.getElementById('rot').onclick = () => { if (sel >= 0 && !placed[sel]) { cur = C.rot(cur); renderTray(); render(); } };
  document.getElementById('flip').onclick = () => { if (sel >= 0 && !placed[sel]) { cur = C.flp(cur); renderTray(); render(); } };
  document.addEventListener('keydown', e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'r' || e.key === 'R') document.getElementById('rot').click();
    if (e.key === 'f' || e.key === 'F') document.getElementById('flip').click();
  });

  function clearAuto() { for (const pi in placed) if (!placed[pi].user) unplace(+pi); }
  const solKeyOf = arr => arr.slice().sort((a,b) => a[0] - b[0]).map(([p, cs]) => p + ':' + cs.map(c => c[0]+','+c[1]).join(';')).join('|');

  document.getElementById('clearsol').onclick = () => { clearAuto(); lastSolKey = null; say(''); renderTray(); render(); };
  document.getElementById('reset').onclick = () => { loadShape(curShapeKey); };
  shapeSel.onchange = e => loadShape(e.target.value);

  async function animate(out) {
    for (const [p, cells] of out.slice().reverse()) {
      place(p, cells, false); render(); renderTray();
      await new Promise(r => setTimeout(r, 45));
    }
  }

  document.getElementById('solve').onclick = async () => {
    if (busy) return;
    const err = commitPainted(); if (err) { say(err); return; }
    clearAuto();
    if (board.every(v => v !== -1)) { say('Board is already full!'); return; }
    busy = true; say('Solving shaped board…');
    const t0 = performance.now();
    const r = await C.run2DSolver({ board: board.slice(), avail: POOL.map((_, i) => !placed[i]), ORI, SIZES, W, H, shuffle: false });
    if (r.ok) {
      lastSolKey = solKeyOf(r.out);
      await animate(r.out);
      const ms = Math.max(1, Math.round(performance.now() - t0));
      say(`Solved in ${ms} ms using ${Object.keys(placed).length} of 16 pieces!`);
      track('solver_solve', { ms });
    } else {
      say('No solution from this start. Check piece alignment or clear a piece.');
      track('solver_no_solution', {});
    }
    busy = false; render(); renderTray();
  };

  document.getElementById('nextsol').onclick = async () => {
    if (busy) return;
    const err = commitPainted(); if (err) { say(err); return; }
    clearAuto();
    busy = true; say('Finding another solution…');
    const r = await C.run2DSolver({ board: board.slice(), avail: POOL.map((_, i) => !placed[i]), ORI, SIZES, W, H, shuffle: true, skipKey: lastSolKey });
    if (r.ok && solKeyOf(r.out) !== lastSolKey) {
      lastSolKey = solKeyOf(r.out);
      await animate(r.out);
      say('Found an alternate solution!');
    } else say('No alternate solution found from this start.');
    busy = false; render(); renderTray();
  };

  document.getElementById('hint').onclick = async () => {
    if (busy) return;
    const err = commitPainted(); if (err) { say(err); return; }
    clearAuto();
    if (board.every(v => v !== -1)) { say('Board is already full!'); return; }
    busy = true; say('Finding 1-piece hint…');
    const r = await C.run2DSolver({ board: board.slice(), avail: POOL.map((_, i) => !placed[i]), ORI, SIZES, W, H, shuffle: false });
    if (r.ok && r.out.length) {
      const [p, cells] = r.out[r.out.length - 1];
      place(p, cells, true);
      say(`Hint: placed Piece ${POOL[p].id}.`);
      track('solver_hint', { piece: POOL[p].id });
    } else say('No valid solution from this start.');
    busy = false; render(); renderTray(); checkFull();
  };

  document.getElementById('newp').onclick = async () => {
    if (busy) return;
    loadShape(curShapeKey);
    busy = true; say('Dealing a shaped puzzle…');
    const r = await C.run2DSolver({ board: board.slice(), avail: POOL.map(() => true), ORI, SIZES, W, H, shuffle: true });
    if (r.ok) {
      const keep = Math.max(1, Math.min(r.out.length - 2, +document.getElementById('diff').value));
      const sh = r.out.slice().sort(() => Math.random() - 0.5).slice(0, keep);
      for (const [p, c] of sh) place(p, c, true);
      const nxt = POOL.findIndex((_, i) => !placed[i]);
      sel = nxt >= 0 ? nxt : -1; cur = sel >= 0 ? ORI[sel][0] : null;
      say(`New puzzle dealt: ${r.out.length - keep} pieces left to pack!`);
      track('solver_new_puzzle', { given: keep });
    } else say('Could not deal puzzle — try again.');
    busy = false; render(); renderTray();
  };

  loadShape(cfg.defaultShape);
};
