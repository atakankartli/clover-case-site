(() => {
  const host = document.getElementById('np-mini-level');
  if (!host) return;
  const base = host.dataset.base || '../noodle-pop/';
  const APP_URL = 'https://apps.apple.com/app/id6840720813';

  const W = 11, H = 5, S = 52;
  const PIECES = [
    { id: 'A', color: '#f5e6c8', hi: '#ffffff', lo: '#bfa882', cells: [[0,0],[1,0],[0,1]] },
    { id: 'B', color: '#94a3b8', hi: '#e2e8f0', lo: '#475569', cells: [[0,0],[1,0],[0,1],[1,1]] },
    { id: 'C', color: '#38bdf8', hi: '#bae6fd', lo: '#0284c7', cells: [[0,0],[1,0],[2,0],[2,1]] },
    { id: 'D', color: '#e879f9', hi: '#fae8ff', lo: '#a21caf', cells: [[1,0],[2,0],[0,1],[1,1]] },
    { id: 'E', color: '#3b82f6', hi: '#bfdbfe', lo: '#1d4ed8', cells: [[0,0],[1,0],[2,0],[3,0],[3,1]] },
    { id: 'F', color: '#f472b6', hi: '#fbcfe8', lo: '#be185d', cells: [[0,0],[1,0],[1,1],[2,1],[3,1]] },
    { id: 'G', color: '#ef4444', hi: '#fecaca', lo: '#b91c1c', cells: [[0,0],[1,0],[2,0],[0,1],[1,1]] },
    { id: 'H', color: '#facc15', hi: '#fef08a', lo: '#ca8a04', cells: [[0,0],[2,0],[0,1],[1,1],[2,1]] },
    { id: 'I', color: '#22c55e', hi: '#bbf7d0', lo: '#15803d', cells: [[0,0],[0,1],[1,1],[2,1],[2,2]] },
    { id: 'J', color: '#a78bfa', hi: '#ede9fe', lo: '#6d28d9', cells: [[0,0],[0,1],[1,1],[1,2],[2,2]] },
    { id: 'K', color: '#fb923c', hi: '#fed7aa', lo: '#c2410c', cells: [[0,0],[1,0],[2,0],[3,0],[1,1]] },
    { id: 'L', color: '#a3e635', hi: '#ecfccb', lo: '#4d7c0f', cells: [[0,0],[0,1],[0,2],[1,2],[2,2]] }
  ];

  // Verified 100% solvable 11x5 Kanoodle layout; pieces 3 (D), 4 (E), 10 (K) are playable!
  const SOL = {
    0: [[0,0],[0,1],[1,0]],
    1: [[2,0],[2,1],[3,0],[3,1]],
    2: [[4,0],[5,0],[6,0],[6,1]],
    3: [[7,3],[8,3],[8,4],[9,4]],
    4: [[9,1],[10,1],[10,2],[10,3],[10,4]],
    5: [[4,3],[5,3],[5,4],[6,4],[7,4]],
    6: [[1,1],[1,2],[1,3],[2,2],[2,3]],
    7: [[3,2],[3,3],[3,4],[4,2],[4,4]],
    8: [[7,1],[7,2],[8,2],[9,2],[9,3]],
    9: [[4,1],[5,1],[5,2],[6,2],[6,3]],
    10: [[7,0],[8,0],[8,1],[9,0],[10,0]],
    11: [[0,2],[0,3],[0,4],[1,4],[2,4]]
  };
  const PLAYABLE = [3, 4, 10];

  const style = document.createElement('style');
  style.textContent = `
    .npm-wrap { background: linear-gradient(165deg, #2D1D4E, #1D1233); border: 2px solid #FFC94D; border-radius: 24px; padding: 18px 16px 20px; margin: 18px auto 8px; box-shadow: 0 16px 46px rgba(0,0,0,.5); position: relative; overflow: hidden; }
    .npm-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; font-family: system-ui, -apple-system, sans-serif; }
    .npm-tag { background: #FFC94D; color: #24163D; font-weight: 900; font-size: 13px; letter-spacing: .06em; padding: 5px 12px; border-radius: 999px; }
    .npm-status { color: #9BE08C; font-weight: 800; font-size: 15px; }
    .npm-case { background: linear-gradient(180deg, #8AE034, #5EB016); border: 4px solid #A6F254; border-radius: 20px; padding: 10px; box-shadow: inset 0 4px 10px rgba(255,255,255,.35), 0 8px 0 #3E780C; }
    .npm-case svg { width: 100%; height: auto; display: block; touch-action: manipulation; user-select: none; }
    .npm-tray { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px; }
    .npm-pc { background: #362459; border: 3px solid #59408A; border-radius: 16px; padding: 8px; cursor: pointer; height: 82px; display: flex; align-items: center; justify-content: center; transition: transform .1s, border-color .1s; }
    .npm-pc:hover { transform: translateY(-2px); }
    .npm-pc.sel { border-color: #FFC94D; background: #473073; box-shadow: 0 0 18px rgba(255,201,77,.35); }
    .npm-pc.used { opacity: .25; cursor: default; transform: none; }
    .npm-pc svg { width: 100%; height: 100%; }
    .npm-bar { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 12px; }
    .npm-btn { font: 800 15px system-ui, -apple-system, sans-serif; border: 0; border-radius: 12px; padding: 10px 16px; cursor: pointer; background: #3E2A66; color: #FFF6EC; box-shadow: 0 3px 0 #231540; }
    .npm-btn:hover { background: #4E367E; }
    .npm-btn.hint { background: #FFC94D; color: #24163D; box-shadow: 0 3px 0 #B87D00; }
    .npm-win { position: absolute; inset: 0; background: rgba(24, 14, 44, .92); display: none; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 20px; text-align: center; z-index: 5; animation: npmPop .25s ease; }
    .npm-win.show { display: flex; }
    .npm-win h3 { margin: 0; font: 900 clamp(28px, 5vw, 42px)/1.05 system-ui, sans-serif; color: #FFC94D; }
    .npm-win p { margin: 0; font: 700 18px/1.3 system-ui, sans-serif; color: #FFF6EC; }
    .npm-win .npm-again { background: transparent; border: 2px solid #9BE08C; color: #9BE08C; border-radius: 12px; padding: 8px 18px; font: 800 15px system-ui, sans-serif; cursor: pointer; }
    @keyframes npmPop { from { opacity: 0; transform: scale(.94); } to { opacity: 1; transform: scale(1); } }
  `;
  document.head.appendChild(style);

  host.innerHTML = `
    <div class="npm-wrap">
      <div class="npm-head">
        <span class="npm-tag">PLAYABLE EASY LEVEL · 3 PIECES LEFT</span>
        <span class="npm-status" id="npm-msg">Tap a piece, then tap the empty green holes!</span>
      </div>
      <div class="npm-case"><svg id="npm-board" viewBox="0 0 ${W*S} ${H*S}" aria-label="Interactive Noodle Pop Easy Level"></svg></div>
      <div class="npm-tray" id="npm-tray"></div>
      <div class="npm-bar">
        <button class="npm-btn" id="npm-rot" type="button">⟳ Turn</button>
        <button class="npm-btn" id="npm-flip" type="button">⇋ Flip</button>
        <button class="npm-btn hint" id="npm-hint" type="button">💡 Hint</button>
        <button class="npm-btn" id="npm-reset" type="button">↺ Reset</button>
      </div>
      <div class="npm-win" id="npm-win">
        <h3>SOLVED! 🎉</h3>
        <p>200 More Levels · 100% Ad-Free on iPhone</p>
        <a href="${APP_URL}" aria-label="Download Noodle Pop on the App Store">
          <img src="${base}img/app-store-badge.svg" alt="Download on the App Store" width="216" height="68" style="height:64px;width:auto">
        </a>
        <button class="npm-again" id="npm-again" type="button">↺ Play Again</button>
      </div>
    </div>
  `;

  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const norm = cs => { const mx = Math.min(...cs.map(c => c[0])), my = Math.min(...cs.map(c => c[1])); return cs.map(([x,y]) => [x-mx, y-my]).sort((a,b) => a[1]-b[1] || a[0]-b[0]); };
  const rot = cs => norm(cs.map(([x,y]) => [-y, x]));
  const flp = cs => norm(cs.map(([x,y]) => [-x, y]));

  const svg = host.querySelector('#npm-board');
  const tray = host.querySelector('#npm-tray');
  const msg = host.querySelector('#npm-msg');
  const winBox = host.querySelector('#npm-win');

  const defs = el('defs');
  PIECES.forEach((p, i) => {
    const g = el('radialGradient', { id: 'npbg' + i, cx: '32%', cy: '28%', r: '70%' });
    g.append(el('stop', { offset: '0%', 'stop-color': p.hi }));
    g.append(el('stop', { offset: '42%', 'stop-color': p.color }));
    g.append(el('stop', { offset: '100%', 'stop-color': p.lo }));
    defs.append(g);
  });

  let board = new Array(W * H).fill(-1);
  let placed = {};
  let sel = PLAYABLE[0];
  let cur = norm(PIECES[sel].cells);
  let hover = null;

  function initLevel() {
    board.fill(-1);
    placed = {};
    for (let i = 0; i < 12; i++) {
      if (!PLAYABLE.includes(i)) {
        placed[i] = { cells: SOL[i], locked: true };
        for (const [x,y] of SOL[i]) board[y*W + x] = i;
      }
    }
    sel = PLAYABLE[0];
    cur = norm(PIECES[sel].cells);
    hover = null;
    winBox.classList.remove('show');
    msg.textContent = 'Fit the 3 remaining candy pieces into the board!';
    renderTray();
    render();
  }

  function drawPiece(parent, pi, cells, size, ox, oy, alpha) {
    const g = el('g', alpha < 1 ? { opacity: alpha } : {});
    const p = PIECES[pi];
    const set = new Set(cells.map(([x,y]) => x + ',' + y));
    for (const [x,y] of cells) {
      if (set.has((x+1) + ',' + y)) g.append(el('line', { x1: ox+(x+.5)*size, y1: oy+(y+.5)*size, x2: ox+(x+1.5)*size, y2: oy+(y+.5)*size, stroke: p.lo, 'stroke-width': size*.42, 'stroke-linecap': 'round' }));
      if (set.has(x + ',' + (y+1))) g.append(el('line', { x1: ox+(x+.5)*size, y1: oy+(y+.5)*size, x2: ox+(x+.5)*size, y2: oy+(y+1.5)*size, stroke: p.lo, 'stroke-width': size*.42, 'stroke-linecap': 'round' }));
    }
    for (const [x,y] of cells) {
      const cx = ox + (x + .5) * size, cy = oy + (y + .5) * size;
      g.append(el('circle', { cx, cy, r: size * .42, fill: `url(#npbg${pi})`, stroke: p.lo, 'stroke-width': 1.5 }));
      g.append(el('ellipse', { cx: cx - size*.13, cy: cy - size*.15, rx: size*.13, ry: size*.08, fill: '#fff', opacity: .55, transform: `rotate(-25 ${cx - size*.13} ${cy - size*.15})` }));
    }
    parent.append(g);
  }

  function ghostCells() {
    if (sel < 0 || !hover || !cur) return null;
    const [ax, ay] = cur[0];
    return cur.map(([x,y]) => [hover[0] + x - ax, hover[1] + y - ay]);
  }
  function fits(cells) { return cells && cells.every(([x,y]) => x >= 0 && y >= 0 && x < W && y < H && board[y*W + x] === -1); }

  function render() {
    svg.innerHTML = '';
    svg.append(defs.cloneNode(true));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      svg.append(el('circle', { cx: (x+.5)*S, cy: (y+.5)*S, r: S*.38, fill: '#2B5908', stroke: '#468211', 'stroke-width': 2 }));
    }
    for (const pi in placed) drawPiece(svg, +pi, placed[pi].cells, S, 0, 0, 1);
    const gc = ghostCells();
    if (gc) {
      const ok = fits(gc);
      drawPiece(svg, sel, gc, S, 0, 0, ok ? .68 : .26);
      if (!ok) for (const [x,y] of gc) if (x >= 0 && y >= 0 && x < W && y < H) {
        svg.append(el('circle', { cx: (x+.5)*S, cy: (y+.5)*S, r: S*.36, fill: 'none', stroke: '#ff4d6d', 'stroke-width': 3 }));
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const r = el('rect', { x: x*S, y: y*S, width: S, height: S, fill: 'transparent', style: 'cursor:pointer' });
      r.dataset.x = x; r.dataset.y = y;
      svg.append(r);
    }
  }

  function renderTray() {
    tray.innerHTML = '';
    PLAYABLE.forEach(i => {
      const d = document.createElement('div');
      d.className = 'npm-pc' + (i === sel ? ' sel' : '') + (placed[i] ? ' used' : '');
      const cells = (i === sel && cur) ? cur : norm(PIECES[i].cells);
      const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1;
      const s = el('svg', { viewBox: `-6 -6 ${4*24+12} ${4*24+12}` });
      s.append(defs.cloneNode(true));
      drawPiece(s, i, cells, 24, (4-w)*12, (4-h)*12, 1);
      d.append(s);
      d.onclick = () => {
        if (placed[i]) return;
        if (sel === i) cur = rot(cur);
        else { sel = i; cur = norm(PIECES[i].cells); }
        renderTray(); render();
      };
      tray.append(d);
    });
  }

  function nextUnplaced() {
    const rem = PLAYABLE.find(i => !placed[i]);
    if (rem !== undefined) { sel = rem; cur = norm(PIECES[rem].cells); }
    else { sel = -1; cur = null; }
  }

  function checkWin() {
    const left = PLAYABLE.filter(i => !placed[i]).length;
    if (left === 0) {
      msg.textContent = 'SOLVED! 🎉';
      winBox.classList.add('show');
    } else {
      msg.textContent = `${left} piece${left > 1 ? 's' : ''} left!`;
    }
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
    if (!t.dataset || t.dataset.x === undefined) return;
    const x = +t.dataset.x, y = +t.dataset.y, here = board[y*W + x];
    if (here >= 0) {
      if (placed[here].locked) { msg.textContent = 'That starter piece is locked — fill the empty holes!'; return; }
      for (const [cx,cy] of placed[here].cells) board[cy*W + cx] = -1;
      delete placed[here];
      sel = here; cur = norm(PIECES[here].cells);
      renderTray(); render(); checkWin();
      return;
    }
    if (sel < 0) return;
    hover = [x, y];
    const gc = ghostCells();
    if (!fits(gc)) { msg.textContent = "Doesn't fit there — tap Turn or Flip!"; render(); return; }
    placed[sel] = { cells: gc, locked: false };
    for (const [cx,cy] of gc) board[cy*W + cx] = sel;
    nextUnplaced();
    renderTray(); render(); checkWin();
  });

  host.querySelector('#npm-rot').onclick = () => { if (sel >= 0) { cur = rot(cur); renderTray(); render(); } };
  host.querySelector('#npm-flip').onclick = () => { if (sel >= 0) { cur = flp(cur); renderTray(); render(); } };
  host.querySelector('#npm-reset').onclick = initLevel;
  host.querySelector('#npm-again').onclick = initLevel;
  host.querySelector('#npm-hint').onclick = () => {
    const rem = PLAYABLE.find(i => !placed[i]);
    if (rem === undefined) return;
    // Clear any mis-placed user pieces colliding with SOL[rem]
    for (const [cx,cy] of SOL[rem]) {
      const occ = board[cy*W + cx];
      if (occ >= 0 && !placed[occ].locked) {
        for (const [ux,uy] of placed[occ].cells) board[uy*W + ux] = -1;
        delete placed[occ];
      }
    }
    placed[rem] = { cells: SOL[rem], locked: false };
    for (const [cx,cy] of SOL[rem]) board[cy*W + cx] = rem;
    nextUnplaced();
    renderTray(); render(); checkWin();
  };

  initLevel();
})();
