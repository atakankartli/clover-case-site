/* A puzzle page you can play: drag the pieces that are left into the case. window.PUZZLE is the board, solved. */
(() => {
  const C = window.KanoodleCore, D = window.PUZZLE, S = 54, TOP = 8, W = D.cols * S, H = D.rows * S + 2 * TOP, ALL = C.ALL_PIECES;
  const $ = id => document.getElementById(id), wrap = $('puzBoard'), msg = $('puzMsg'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = (ev, more) => window.npTrack && window.npTrack(ev, Object.assign({ slug: D.slug }, more));
  const say = t => { msg.textContent = t; }, el = C.el;
  let sound = {}; import(new URL('../home/src/sound.js', document.currentScript.src)).then(m => { sound = m; }).catch(() => {});
  const play = (name, ...a) => { try { sound[name] && sound[name](...a); } catch (_) {} };

  const board = new Array(D.cols * D.rows).fill(null); // null free, -1 no hole, else a piece
  if (D.mask) D.mask.forEach((m, i) => { if (m) board[i] = -1; });
  const free = D.rows * D.cols - board.filter(b => b === -1).length;
  const at = (cells, ox, oy) => cells.map(([x, y]) => [x + ox, y + oy]);
  const idx = ([x, y]) => x < 0 || y < 0 || x >= D.cols || y >= D.rows ? -1 : y * D.cols + x;
  const fits = cells => cells.every(c => idx(c) >= 0 && board[idx(c)] === null);
  const size = cells => [0, 1].map(k => Math.max(...cells.map(c => c[k])) + 1);

  const svg = el('svg', { role: 'group', 'aria-label': 'The case and the pieces that are left' });
  svg.append(C.makeDefs(ALL));
  const box = el('g', { class: 'case' }), holes = el('g', {}), marks = el('g', {}), pieces = el('g', {});
  svg.append(box, holes, marks, pieces);
  C.drawCase(box, D.cols, D.rows, S, TOP, (x, y) => board[y * D.cols + x] !== -1, !D.mask);

  /** Piece drawn round its own middle; the group moves it. */
  function draw(p) {
    const [w, h] = size(p.cells); p.g.innerHTML = '';
    const lift = el('g', { class: 'shade', transform: 'translate(0 9)' });
    p.cells.forEach(([x, y]) => lift.append(el('circle', { cx: (x + .5 - w / 2) * S, cy: (y + .5 - h / 2) * S, r: S * .42 })));
    p.g.append(el('rect', { class: 'ring', x: -w * S / 2 - 10, y: -h * S / 2 - 10, width: w * S + 20, height: h * S + 20, rx: 26 }), lift);
    C.drawPieceInto(p.g, ALL, p.pi, p.cells, S, -w * S / 2, -h * S / 2, 1);
  }
  const put = (p, x, y, k) => { p.x = x; p.y = y; p.g.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
  function rest(p) {
    p.g.classList.toggle('in', !!p.on);
    if (!p.on) return put(p, p.hx, p.hy, zoom);
    const [w, h] = size(p.cells); put(p, (p.on[0] + w / 2) * S, (p.on[1] + h / 2) * S + TOP, 1);
  }
  const take = p => { if (p.on) for (const c of at(p.cells, ...p.on)) board[idx(c)] = null; p.on = null; };
  const seat = (p, ox, oy) => { p.on = [ox, oy]; for (const c of at(p.cells, ox, oy)) board[idx(c)] = p; };

  for (const l of D.locked) {
    const g = el('g', { transform: `translate(0 ${TOP})` }), cells = at(l.cells, l.ox, l.oy); C.drawPieceInto(g, ALL, ALL.findIndex(a => a.id === l.id), cells, S, 0, 0, 1);
    for (const c of cells) board[idx(c)] = l; holes.append(g);
  }
  const list = D.remaining.map((r, i) => {
    const p = { id: r.id, pi: ALL.findIndex(a => a.id === r.id), right: r, on: null }, turns = C.orients(r.cells);
    p.first = p.cells = turns[(i * 3 + 1) % turns.length]; // never handed over the right way round on purpose
    p.g = el('g', { class: 'piece', tabindex: 0, role: 'button', 'aria-label': `Piece ${r.id}` }); pieces.append(p.g); p.g.piece = p; draw(p); return p;
  });

  /* The pieces wait in rows below the case. */
  const zoom = list.length < 5 ? .82 : .64;
  const rows = [[]]; let used = 0;
  for (const p of list) { const w = (Math.max(...size(p.cells)) + .35) * S * zoom; if (used + w > W) { rows.push([]); used = 0; } used += w; rows[rows.length - 1].push([p, w]); }
  let y = H + 34;
  for (const row of rows) { const all = row.reduce((s, r) => s + r[1], 0), tall = Math.max(...row.map(r => r[1])); let x = (W - all) / 2; for (const [p, w] of row) { p.hx = x + w / 2; p.hy = y + tall / 2; x += w; } y += tall; }
  svg.setAttribute('viewBox', `-4 -4 ${W + 8} ${y + 4}`);
  wrap.replaceChildren(svg); list.forEach(rest); wrap.parentElement.classList.add('live');

  let sel = null, hand = null, over = false;
  const choose = p => { sel && sel.g.classList.remove('sel'); sel = p; p && p.g.classList.add('sel'); };
  function turn(p, how) {
    if (!p || over) return; const was = p.on; take(p); p.cells = C[how](p.cells); draw(p); rest(p); if (was) say('');
    if (!still) { const g = p.g, end = g.style.transform; g.style.transition = 'none'; g.style.transform = end + (how === 'rot' ? ' rotate(-90deg)' : ' scaleX(-1)'); g.getBoundingClientRect(); g.style.transition = ''; g.style.transform = end; }
    play('pick'); choose(p);
  }
  function landed(p, cells) {
    rest(p); cells.forEach((_, i) => setTimeout(() => play('bead', i), i * 45)); say('');
    if (board.filter(b => b && b !== -1).length === free) return win();
  }
  function win(shown) {
    over = true; choose(null); say(shown ? 'This is the answer.' : 'Solved!'); $('puzNext') && ($('puzNext').hidden = false);
    if (shown) return; track('puzzle_solved');
    svg.querySelectorAll('.case ~ g circle[fill^=url]').forEach(b => { const m = b.getBoundingClientRect(), o = svg.getBoundingClientRect(); b.style.setProperty('--i', Math.round((m.left - o.left) / o.width * 11)); b.classList.add('bead'); });
    svg.classList.add('won'); setTimeout(() => svg.classList.remove('won'), 1400); play('wave'); setTimeout(() => play('win'), 650);
  }

  const point = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  /** Where the piece in the hand would land. */
  function under(p) { const [w, h] = size(p.cells), ox = Math.round(p.x / S - w / 2), oy = Math.round((p.y - TOP) / S - h / 2); return fits(at(p.cells, ox, oy)) ? [ox, oy] : null; }
  function mark(p) { marks.innerHTML = ''; const o = p && under(p); if (o) for (const [x, y] of at(p.cells, ...o)) marks.append(el('circle', { cx: (x + .5) * S, cy: (y + .5) * S + TOP, r: S * .4, fill: '#d9ffa8' })); }

  const pieceAt = t => t.closest && t.closest('.piece') && t.closest('.piece').piece;
  svg.addEventListener('touchstart', e => { if (pieceAt(e.target)) e.preventDefault(); }, { passive: false }); // the page scrolls everywhere else
  svg.addEventListener('pointerdown', e => {
    play('wake'); const p = pieceAt(e.target); if (!p || over || hand || e.button) return;
    const q = point(e); hand = { p, id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: p.x - q.x, dy: p.y - q.y, moved: false, up: e.pointerType === 'touch' ? S * 1.3 : 0 }; svg.setPointerCapture(e.pointerId); choose(p);
  });
  svg.addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.id) return; const { p } = hand;
    if (!hand.moved) { if (Math.hypot(e.clientX - hand.sx, e.clientY - hand.sy) < 7) return; hand.moved = true; take(p); p.g.classList.remove('in'); p.g.classList.add('up'); pieces.append(p.g); play('pick'); }
    const q = point(e); put(p, q.x + hand.dx, q.y + hand.dy - hand.up, 1.04); mark(p);
  });
  function drop(e) {
    if (!hand || e.pointerId !== hand.id) return; const { p, moved } = hand; hand = null; marks.innerHTML = ''; p.g.classList.remove('up');
    if (!moved) return e.type === 'pointerup' && turn(p, 'rot');
    const o = e.type === 'pointerup' && under(p); if (o) { seat(p, ...o); landed(p, p.cells); } else { rest(p); play('plip'); }
  }
  svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop);

  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    const k = e.key.toLowerCase(), p = document.activeElement && document.activeElement.piece; if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'r') return turn(sel, 'rot'); if (k === 'f') return turn(sel, 'flp'); if (!p || over) return;
    if (k === 'enter' || k === ' ') { e.preventDefault(); return turn(p, 'rot'); }
    if (!k.startsWith('arrow')) return; e.preventDefault(); choose(p);
    const from = p.on, spots = []; take(p); for (let i = 0; i < board.length; i++) { const o = [i % D.cols, Math.floor(i / D.cols)]; if (fits(at(p.cells, ...o))) spots.push(o); }
    if (!spots.length) { rest(p); return say('It fits nowhere this way round. Press Enter to turn it.'); }
    const n = from ? spots.findIndex(o => o[0] === from[0] && o[1] === from[1]) + (k === 'arrowleft' || k === 'arrowup' ? -1 : 1) : 0;
    seat(p, ...spots[(n + spots.length) % spots.length]); landed(p, p.cells);
  });

  function answer(p) { // the right place, whatever lies there now
    const r = p.right, cells = at(r.cells, r.ox, r.oy); take(p); for (const c of cells) { const o = board[idx(c)]; if (o) { take(o); rest(o); } }
    p.cells = r.cells; draw(p); seat(p, r.ox, r.oy);
  }
  const right = p => p.on && JSON.stringify(at(p.cells, ...p.on).sort()) === JSON.stringify(at(p.right.cells, p.right.ox, p.right.oy).sort());
  $('btnFlip').onclick = () => { play('wake'); sel ? turn(sel, 'flp') : say('Touch a piece first, then flip it.'); };
  $('btnHint').onclick = () => { play('wake'); const p = list.find(q => !right(q)); if (!p || over) return; answer(p); choose(p); track('puzzle_hint_reveal', { step: list.filter(q => q.on).length }); landed(p, p.cells); if (!over) say(`Piece ${p.id} goes here.`); };
  $('btnSol').onclick = () => { if (over) return; list.forEach(p => { if (!right(p)) { answer(p); rest(p); } }); track('puzzle_solution_reveal'); win(true); };
  $('btnReset').onclick = () => { over = false; list.forEach(take); list.forEach(p => { p.cells = p.first; draw(p); rest(p); }); choose(null); svg.querySelectorAll('.bead').forEach(b => b.classList.remove('bead')); $('puzNext') && ($('puzNext').hidden = true); say(START); };
  $('btnSound').onclick = e => { play('wake'); if (sound.toggle) e.target.textContent = sound.toggle() ? 'Sound on' : 'Sound off'; };
  const START = 'Drag the pieces into the case. Tap one to turn it.'; say(START);
  window.puzzle = { list, board, S, svg, get over() { return over; } };
})();
