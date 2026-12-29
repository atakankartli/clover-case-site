// Noodle Pop daily web puzzle: a new 5x4 board every day (same for every visitor, built from the date). Drag a piece in; tap it to turn; Turn / Flip / Start over buttons.
(() => {
  const root = document.getElementById('np-daily'); if (!root) return;
  const W = 5, H = 4;
  const board = root.querySelector('.npd-board'), tray = root.querySelector('.npd-tray'), msg = root.querySelector('.npd-msg'), dateEl = document.querySelector('#daily .npd-date');
  const BALLS = ['magenta', 'sky', 'yellow', 'lime', 'orange', 'lavender', 'red', 'blue', 'pink', 'green'];
  const now = new Date(), dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  let seed = 0; for (const ch of 'noodlepop' + dayKey) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const norm = cs => { const mx = Math.min(...cs.map(c => c[0])), my = Math.min(...cs.map(c => c[1])); return cs.map(([x, y]) => [x - mx, y - my]); };
  const rot = cs => norm(cs.map(([x, y]) => [-y, x]));
  const flip = cs => norm(cs.map(([x, y]) => [-x, y]));

  // today's board: split the 5x4 grid into 5 joined pieces of 3 to 5 balls
  const regionSizes = g => { const seen = new Set(), out = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (g[y][x] !== -1 || seen.has(y * W + x)) continue; let n = 0; const st = [[x, y]]; seen.add(y * W + x); while (st.length) { const [a, b] = st.pop(); n++; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const X = a + dx, Y = b + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && g[Y][X] === -1 && !seen.has(Y * W + X)) { seen.add(Y * W + X); st.push([X, Y]); } } } out.push(n); } return out; };
  const makeTiling = () => {
    for (let tries = 0; tries < 4000; tries++) {
      const g = Array.from({ length: H }, () => Array(W).fill(-1)), shapes = []; let ok = true;
      for (let k = 0; k < 5 && ok; k++) {
        const left = W * H - shapes.reduce((s, p) => s + p.length, 0), piecesLeft = 5 - k;
        let size = k === 4 ? left : 3 + Math.floor(rnd() * 3);
        if (k < 4 && (left - size < 3 * (piecesLeft - 1) || left - size > 5 * (piecesLeft - 1))) size = Math.max(3, Math.min(5, left - 4 * (piecesLeft - 1)));
        if (size < 3 || size > 5) { ok = false; break; }
        let start = null; for (let y = 0; y < H && !start; y++) for (let x = 0; x < W && !start; x++) if (g[y][x] === -1) start = [x, y];
        const cells = [start]; g[start[1]][start[0]] = k;
        while (cells.length < size) {
          const opts = []; for (const [a, b] of cells) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const X = a + dx, Y = b + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && g[Y][X] === -1) opts.push([X, Y]); }
          if (!opts.length) { ok = false; break; } const c = opts[Math.floor(rnd() * opts.length)]; g[c[1]][c[0]] = k; cells.push(c);
        }
        if (ok && regionSizes(g).some(n => n < 3)) ok = false;
        shapes.push(cells);
      }
      if (ok && shapes.length === 5 && shapes.every(s => s.length >= 3 && s.length <= 5)) return shapes.map(norm);
    }
    return [[[0,0],[1,0],[2,0],[0,1],[0,2]], [[0,0],[1,0],[1,1],[1,2]], [[0,0],[1,0],[2,0],[1,1]], [[1,0],[0,1],[1,1]], [[1,0],[0,1],[1,1],[2,1]]];
  };
  const shapes = makeTiling().map(cs => { let s = cs; const n = Math.floor(rnd() * 4); for (let i = 0; i < n; i++) s = rot(s); if (rnd() < .5) s = flip(s); return s; });
  const balls = BALLS.slice().sort(() => rnd() - .5).slice(0, 5);

  for (let i = 0; i < W * H; i++) { const h = document.createElement('i'); h.className = 'npd-h'; board.appendChild(h); }
  let grid, pieces, sel = null, won = false, t0 = 0;
  const cell = () => board.querySelector('.npd-h').getBoundingClientRect().width;
  const pad = () => parseFloat(getComputedStyle(board).paddingLeft);
  const draw = p => {
    p.el.innerHTML = '';
    p.el.style.setProperty('--w', Math.max(...p.cs.map(c => c[0])) + 1); p.el.style.setProperty('--h', Math.max(...p.cs.map(c => c[1])) + 1);
    for (const [x, y] of p.cs) { const b = document.createElement('b'); b.dataset.x = x; b.dataset.y = y; b.style.left = `calc(${x} * var(--c))`; b.style.top = `calc(${y} * var(--c))`; p.el.appendChild(b); }
  };
  const toTray = p => { if (p.at) for (const [x, y] of p.cs) grid[p.at[1] + y][p.at[0] + x] = null; p.at = null; p.el.style.left = p.el.style.top = ''; p.el.classList.remove('on'); tray.appendChild(p.el); };
  const fits = (p, cx, cy) => p.cs.every(([x, y]) => { const X = cx + x, Y = cy + y; return X >= 0 && Y >= 0 && X < W && Y < H && !grid[Y][X]; });
  const put = (p, cx, cy) => { for (const [x, y] of p.cs) grid[cy + y][cx + x] = p.id; p.at = [cx, cy]; p.el.classList.add('on'); p.el.style.left = `calc(var(--pad) + ${cx} * var(--c))`; p.el.style.top = `calc(var(--pad) + ${cy} * var(--c))`; board.appendChild(p.el); };
  const select = p => { sel = p; pieces.forEach(q => q.el.classList.toggle('sel', q === p)); };
  const check = () => {
    if (grid.every(r => r.every(v => v !== null))) {
      won = true; root.classList.add('won'); select(null);
      const s = Math.max(1, Math.round((Date.now() - t0) / 1000));
      const EMOJI = { magenta: '🟣', sky: '🔵', yellow: '🟡', lime: '🟢', orange: '🟠', lavender: '🟣', red: '🔴', blue: '🔵', pink: '🩷', green: '🟢' };
      const boardGrid = grid.map(r => r.map(id => EMOJI[balls[id - 1]] || '⚪').join('')).join('\n');
      msg.textContent = `Popped in ${s} s! Tomorrow brings a new one, and the ad-free iPhone app has 200 more levels, Zen Mode & a 30-day archive.`;
      try { localStorage.setItem('npd-solved', dayKey); } catch (_) {}
      root.dispatchEvent(new CustomEvent('npd:solved', { detail: { seconds: s, day: dayKey, grid: boardGrid } }));
    } else msg.textContent = 'Fill every hole. Tap a piece to turn it.';
  };
  const turn = f => { if (!sel || won) return; const back = sel.at; if (back) toTray(sel); sel.cs = f(sel.cs); draw(sel); if (back && fits(sel, back[0], back[1])) put(sel, back[0], back[1]); check(); };
  const reset = () => {
    won = false; root.classList.remove('won'); t0 = Date.now(); grid = Array.from({ length: H }, () => Array(W).fill(null));
    tray.innerHTML = ''; board.querySelectorAll('.npd-p').forEach(e => e.remove()); document.querySelectorAll('body > .npd-p').forEach(e => e.remove());
    const imgBase = new URL(root.dataset.img || 'img/', location.href).href;
    pieces = shapes.map((cs, i) => { const el = document.createElement('div'); el.className = 'npd-p'; el.style.setProperty('--img', `url(${imgBase}ball-${balls[i]}.webp)`); el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Puzzle piece'); const p = { id: i + 1, cs: cs.map(c => c.slice()), el, at: null }; draw(p); tray.appendChild(el); el.addEventListener('pointerdown', e => grab(e, p)); return p; });
    select(pieces[0]); check();
  };
  let drag = null;
  const grab = (e, p) => {
    if (won || e.button > 0) return; e.preventDefault(); select(p);
    const r = p.el.getBoundingClientRect();
    drag = { p, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, fromBoard: !!p.at };
    try { p.el.setPointerCapture(e.pointerId); } catch (_) {}
  };
  addEventListener('pointermove', e => {
    if (!drag) return; const { p } = drag;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    if (!drag.moved) { drag.moved = true; const w0 = p.el.getBoundingClientRect().width; if (p.at) toTray(p); p.el.classList.add('drag'); document.body.appendChild(p.el); const k = p.el.getBoundingClientRect().width / w0; drag.dx *= k; drag.dy *= k; }
    p.el.style.left = (e.clientX - drag.dx) + 'px'; p.el.style.top = (e.clientY - drag.dy) + 'px';
  });
  const drop = () => {
    if (!drag) return; const { p, moved, fromBoard } = drag; drag = null;
    if (!moved) { if (fromBoard) { toTray(p); check(); } else turn(rot); return; }
    const br = board.getBoundingClientRect(), pr = p.el.getBoundingClientRect(), c = cell(), pd = pad();
    p.el.classList.remove('drag');
    const cx = Math.round((pr.left - br.left - pd) / c), cy = Math.round((pr.top - br.top - pd) / c);
    p.el.style.left = p.el.style.top = '';
    if (fits(p, cx, cy)) put(p, cx, cy); else tray.appendChild(p.el);
    check();
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  root.querySelector('[data-act=turn]').addEventListener('click', () => turn(rot));
  root.querySelector('[data-act=flip]').addEventListener('click', () => turn(flip));
  root.querySelector('[data-act=reset]').addEventListener('click', reset);
  addEventListener('keydown', e => { if (e.key === 'r' || e.key === 'R') turn(rot); else if (e.key === 'f' || e.key === 'F') turn(flip); });
  reset();
})();
