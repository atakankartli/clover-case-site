// Noodle Pop — gameplay. The case, frame and timer are the generated art (sliced so it can stretch to
// any phone height); the balls are real 3D spheres shaded with the generated ball art (matcap), drawn
// by an orthographic camera in ART pixels so they sit exactly in the painted sockets. Pieces wait in
// the lid (top), lift when picked, turn and flip as objects, and seat into the board.
// Puzzles: logic.js (Clover Case's engine, Noodle Pop's own 200 levels). URL: play.html?d=easy&n=1
'use strict';
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const WEB_DEMO = qs.get('demo') === '1';
const APP_STORE_URL = 'https://apps.apple.com/app/id6840720813';
if (WEB_DEMO && $('back')) $('back').style.display = 'none';
addEventListener('keydown', e => {
  if (e.key === 'r' || e.key === 'R') { const b = $('rot'); if (b && !b.disabled) b.click(); }
  else if (e.key === 'f' || e.key === 'F') { const b = $('flip'); if (b && !b.disabled) b.click(); }
});
const DIFFS = ['easy', 'medium', 'hard', 'expert'];
const ALL_DIFFS = ['easy', 'medium', 'hard', 'expert', 'triangle', 'hexagon'];
// play.html?daily=1(&date=YYYY-MM-DD) = today's or archived daily puzzle: seeded from the UTC date,
// 4 pieces pre-placed, clock counts UP with no time limit, best time + streak kept per date
const DAILY = qs.get('daily') === '1', TODAY = STORE.todayKey();
const DAILY_DATE = DAILY && /^\d{4}-\d{2}-\d{2}$/.test(qs.get('date') || '') ? qs.get('date') : TODAY;
const D_SEL = DAILY ? 'daily' : ALL_DIFFS.includes(qs.get('d')) ? qs.get('d') : 'easy';
const SHAPE = DAILY ? 'classic' : shapeForDiff(D_SEL);
const TOTAL_LV = DAILY ? 1 : levelsIn(D_SEL);
const LEVEL = DAILY ? 1 : Math.max(1, Math.min(TOTAL_LV, parseInt(qs.get('n') || '1', 10) || 1));
const LEVEL_ID = DAILY ? DAILY_DATE : LEVEL;   // what a saved game must match to resume
const ZEN = !DAILY && STORE.zen() && NATIVE.plus;   // Noodle Pop Plus: no countdown timer
// the coach is for a new player only: never on a replay, nor for a player who solved levels before this version
let COACH = false; try { COACH = !DAILY && D_SEL === 'easy' && LEVEL === 1 && !localStorage.getItem('np_coach') && !localStorage.getItem('np_best_easy_1') && !(+localStorage.getItem('np_wins') > 0); } catch (e) {}
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOW_END = ((navigator.hardwareConcurrency || 4) <= 4) || ((navigator.deviceMemory || 4) <= 3);
const LS = { solved: d => 'np_solved_' + d, best: (d, n) => `np_best_${d}_${n}` };

// ---------------- art geometry (pixels of art/screen.png, 752x1344) ----------------
const ART_W = 752, ART_H = 1344, CUT_A = 159, CUT_B = 1129;
const SHAPED_BOARD = SHAPE !== 'classic';
const GX0 = SHAPED_BOARD ? 116.0 : 78.5, GY0 = SHAPED_BOARD ? 692.0 : 707.5;
const DX = SHAPED_BOARD ? 52.0 : 59.0, DY = SHAPED_BOARD ? 52.0 : 59.7, RB = SHAPED_BOARD ? 25.0 : 28.5;
const TRAY = SHAPED_BOARD ? { x0: 155, x1: 597, y0: 255, y1: 548 } : { x0: 72, x1: 680, y0: 252, y1: 562 };
if (SHAPED_BOARD) {
  const baseImg = $('caseBase').querySelector('img'), frontImg = $('flap').querySelector('.front img'), backImg = $('flap').querySelector('.backf img');
  if (baseImg) baseImg.src = `sprites/case-base-${SHAPE}.png`;
  if (frontImg) frontImg.src = `sprites/case-lid-${SHAPE}.png`;
  if (backImg) backImg.src = `sprites/case-closed-${SHAPE}.png`;
  $('caseFx').style.display = 'none';
  if (SHAPE === 'hexagon') $('hinge').style.display = 'none';
}
const SPR = { A: 'cream', B: 'slate', C: 'sky', D: 'magenta', E: 'blue', F: 'pink', G: 'red', H: 'yellow', I: 'green', J: 'lavender', K: 'orange', L: 'lime', M: 'sky', N: 'magenta', O: 'orange', P: 'lime' };
let H = ART_H, GAP = 0, K = 1;                                        // stage height, extra rows above the case, scale

// ---------------- three: ortho camera in art pixels (x right, y = -artY) ----------------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW_END, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping;
if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0, ART_W, 0, -ART_H, 1, 4000);
camera.position.z = 2000;
const loader = new THREE.TextureLoader();
// 20x14 segments (560 tris vs 2,240): identical silhouette at 28px ball radius with 75% less GPU vertex work
const sphere = new THREE.SphereGeometry(1, LOW_END ? 16 : 22, LOW_END ? 12 : 16);
const mats = {};
function matFor(id) {
  if (mats[id]) return mats[id];
  const t = loader.load(`sprites/${STORE.equipped('ball').prefix}${SPR[id]}.png`);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return mats[id] = new THREE.MeshMatcapMaterial({ matcap: t });
}
const ghostMats = {};
const ghostFor = id => ghostMats[id] || (ghostMats[id] = Object.assign(matFor(id).clone(), { transparent: true, opacity: 0.42, depthWrite: false }));
// soft blob shadow under every ball
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.34)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
const shadowGeo = new THREE.PlaneGeometry(2, 2);
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 20, 64, 64, 63); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,250,190,0.85)'); g.addColorStop(1, 'rgba(255,240,150,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
const badMat = new THREE.MeshBasicMaterial({ color: 0xF0405E, transparent: true, opacity: 0.5, depthWrite: false });
const discGeo = new THREE.CircleGeometry(1, 32);

// deeper sockets: a dark soft disc in every hole (hidden under a seated ball)
const holeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 54, 4, 64, 64, 60); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(0.7, 'rgba(0,0,0,0.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
// shared material across all 55 static holes (was 55 separate MeshBasicMaterial instances)
const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false });
const holes = [];
setShape(SHAPE);
for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
  if (MASK && MASK[y * COLS + x]) continue;
  const m = new THREE.Mesh(shadowGeo, holeMat);
  m.scale.setScalar(SHAPED_BOARD ? 22 : 25); m.renderOrder = -2; m.userData = { x, y }; scene.add(m); holes.push(m);
}
// drifting motes of light in the backdrop (trimmed for mobile compositor efficiency)
(function motes() {
  const host = $('bubbles'); if (REDUCED || LOW_END) return;
  for (let i = 0; i < 6; i++) {
    const b = document.createElement('i'), d = 8 + ((i * 7) % 14);
    b.style.cssText = `left:${(i * 15.7 + 5) % 94}%;width:${d}px;height:${d}px`;
    host.appendChild(b); riseMote(b, 0.32 + (i % 3) * 0.12, (i % 2 ? 1 : -1) * (14 + i * 3), 20 + (i * 5) % 12, -(i * 3.1));
  }
})();

// ---------------- stage: layers, nothing stretched ----------------
// The backdrop covers the whole screen. The stage is 752 art px wide and as tall as the screen
// allows; the HUD pins to its top, the action row to its bottom, the case centres in between.
const LID_H = 463, TOP_H = 150, ACT_H = 118, ACT_PAD = 62;
function layoutStage() {
  // --sat: the iPhone app passes the notch / Dynamic Island height (0 in a browser); the HUD starts below it
  const SAT = safeTop();   // iPhone app, Android shell or the browser's safe area (native.js)
  const W = innerWidth, Hpx = innerHeight - SAT;
  K = Math.min(W / ART_W, Hpx / ART_H);
  H = Math.round(Hpx / K);
  const st = $('stage');
  st.style.height = H + 'px';
  st.style.transform = `translate(${(W - ART_W * K) / 2}px, ${SAT}px) scale(${K})`;
  const actTop = H - ACT_PAD - ACT_H;
  const caseTop = Math.round(TOP_H + Math.max(0, (actTop - 16 - TOP_H - (CUT_B - CUT_A)) / 2));
  GAP = caseTop - CUT_A; CASE_TOP = caseTop;
  $('lidShade').style.top = (caseTop + LID_H) + 'px'; $('rays').style.top = (caseTop + LID_H + 250 - 700) + 'px'; $('tip').style.top = (actTop - 64) + 'px';
  $('lidWrap').style.top = caseTop + 'px'; $('caseBase').style.top = (caseTop + LID_H) + 'px'; $('caseFx').style.top = caseTop + 'px'; $('pager').style.top = (caseTop + 350) + 'px';
  $('actions').style.top = actTop + 'px';
  const room = caseTop - TOP_H, lab = $('label'); lab.style.display = room >= 56 ? 'block' : 'none'; lab.style.top = (TOP_H + room / 2 - 22) + 'px';
  canvas.style.height = H + 'px';
  // cap WebGL fill-rate on high-DPR phones: 1.5x max (1.25x on low-end) keeps balls crisp while slashing fragment load
  renderer.setPixelRatio(Math.min(LOW_END ? 1.5 : 2, K * Math.min(LOW_END ? 1.25 : 1.5, devicePixelRatio || 1)));
  sceneDirty = true;
  renderer.setSize(ART_W, H, false);
  camera.bottom = -H; camera.updateProjectionMatrix();
  for (const m of holes) m.position.set(GX0 + m.userData.x * DX, -(GY0 + GAP + m.userData.y * DY) - 1, 0.2);
}
// the lid is a real flap hinged on its bottom edge: 0 = open, 1 = closed over the board
let lidT = 0, CASE_TOP = 0, STAMP_DY = 0;
const LID_EDGE = 0.055;   // the lid's thickness as a share of its height (about 25 art px)
function setLid(t) {
  lidT = t; const f = $('flap'), a = Math.min(1, t) * Math.PI, c = Math.cos(a), s = Math.sin(a);
  // flat flip over the hinge (see play.html): height follows the angle. The width stays put: the lid used to widen by
  // up to 6% while it stood up, which slid its hinge knuckles off the base's hinge sockets (a doubled hinge when closing)
  // the lid has a thickness: near upright it would squash to a hairline and vanish for a frame (hinges included), so it
  // stays at least LID_EDGE tall there, and its darker edge picture (case-lid-side.png) fades in as it stands up
  const sc = Math.abs(c) < LID_EDGE ? (c < 0 ? -LID_EDGE : LID_EDGE) : c;
  f.style.transform = `scaleY(${sc.toFixed(4)})`;
  const edge = f.querySelector('.side'), eo = Math.abs(c) < 0.16 ? 1 - Math.abs(c) / 0.16 : 0;
  if (edge) { edge.style.display = eo > 0 ? 'block' : ''; edge.style.opacity = eo.toFixed(3); }
  const side = c >= 0 ? 'in' : 'out';   // inside face while it is open-ish, outside face once it is past upright
  if (f.dataset.side !== side) { f.dataset.side = side; f.querySelector('.front').style.opacity = side === 'in' ? '' : '0.001'; f.querySelector('.backf').style.opacity = side === 'in' ? '0.001' : '1'; }   // 0.001, not 0: the hidden face stays drawn, so the swap at upright costs nothing
  // the closed lid picture is a little smaller than the base at the hinge side, so the shaded base showed as dark slivers
  // along the top edge and corners of the shut case: base and shade fade out as the lid comes to rest (it has its own ground shadow)
  const under = t > 0.9 ? Math.max(0, 1 - (t - 0.9) / 0.1) : 1;
  $('caseBase').style.opacity = under < 1 ? Math.max(0.001, under).toFixed(3) : '';
  $('lidShade').style.opacity = (Math.min(1, t * 1.3) * 0.5 * under).toFixed(3);   // the lid's shadow sweeps over the board
  // the inside shading of the OPEN case (lid floor, board well) goes at once as the lid moves and fades back only once
  // it is fully open; with its old 200 ms fade-out a busy phone showed the lid floor as an empty cavity above the closed case
  const fx = $('caseFx'), open = t <= 0.02;
  if (fx.dataset.open !== String(open)) { fx.dataset.open = open; fx.style.transition = open ? '' : 'none'; fx.style.visibility = open ? 'visible' : 'hidden'; fx.style.opacity = open ? 1 : 0; }
  // the hinge barrels stay still while the lid folds (they are the pivot), then fold away as the lid stands on its edge
  const hk = t <= 0.3 ? 1 : t >= 0.5 ? 0 : Math.cos((t - 0.3) / 0.2 * Math.PI / 2), hs = $('hinge').style;
  hs.transform = `scaleY(${hk.toFixed(4)})`; hs.opacity = hk > 0 ? '' : '0.001';
}
// the flap's on-screen rectangle (its transparent margin trimmed): fx.js clips the finish effects out of it
function lidCover() {
  if (lidT < 0.08) return [];
  const r = $('flap').getBoundingClientRect(), ix = r.width * 0.035, iy = r.height * 0.06;
  return [{ x: r.left + ix, y: r.top + iy, w: r.width - 2 * ix, h: r.height - 2 * iy, round: 0.16 }];
}
async function moveLid(to, ms) {
  $('lidWrap').classList.add('over');
  const from = lidT;
  if (typeof FX !== 'undefined' && FX.setCover) FX.setCover(to === 1 ? lidCover : null);
  if (to === 0) SFX.open();
  if (to === 1) {   // fall shut with gravity, then one small bounce off the base
    await tween(ms, k => setLid(from + (1 - from) * k), t => t * t);
    SFX.shut();
    await tween(240, k => setLid(1 - Math.sin(k * Math.PI) * 0.045), ease.out);
    setLid(1);
    const cb = $('caseBase'); cb.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.012, 0.985)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
  } else {
    // a slow start so the lid face is seen lifting, about 0.7 s of travel, then a small visible settle as it lands open
    await tween(Math.max(ms, 700), k => setLid(from + (0 - from) * k), ease.inOut);
    await tween(260, k => setLid(Math.sin(k * Math.PI) * 0.06), ease.out);
    setLid(0); $('lidWrap').classList.remove('over');
  }
}
const sy = y => y + GAP;                                  // art y (case area) -> stage y
const toStage = (cx, cy) => { const r = $('stage').getBoundingClientRect(); return [(cx - r.left) / K, (cy - r.top) / K]; };
const toScreen = (x, y) => { const r = $('stage').getBoundingClientRect(); return [r.left + x * K, r.top + y * K]; };

// ---------------- tweens ----------------
const tweens = new Set();
const ease = {
  out: t => 1 - (1 - t) ** 3,
  inOut: t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
  back: t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
function tween(ms, fn, e = ease.out) { return new Promise(res => { if (REDUCED) ms = Math.min(ms, 60); tweens.add({ t0: performance.now(), ms, fn, e, res }); }); }
function runTweens(now) { for (const tw of tweens) { const t = Math.min(1, (now - tw.t0) / tw.ms); tw.fn(tw.e(t), t); if (t >= 1) { tweens.delete(tw); tw.res(); } } }

// ---------------- pieces ----------------
// A piece is a Group at its cells' centroid. g.userData: id, cells, x, y (stage px), s (scale), lift.
let puzzle, board, placed = {}, orient = {}, pieces = {}, sel = null, busy = false, done = false;
const levelTime = () => (DAILY || ZEN) ? Infinity : timeFor(D_SEL, LEVEL);   // daily & Zen Mode have no time limit
let timeLeft = levelTime(), used = 0, hints = STORE.hints();
const pieceById = id => ALL_PIECES.find(p => p.id === id);
const startOrient = id => { const o = pieceById(id).orients; return o[(id.charCodeAt(0) * 7 + LEVEL) % o.length]; };   // each level deals its pieces in a fixed turn
const centroid = cells => [cells.reduce((s, c) => s + c[0], 0) / cells.length, cells.reduce((s, c) => s + c[1], 0) / cells.length];
const keyOf = c => JSON.stringify(c);

function makePiece(id, cells) {
  const g = new THREE.Group();
  const shMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  g.userData = { id, x: 0, y: 0, s: 1, lift: 0, shadows: [], shMat, _sig: '' };
  setBalls(g, cells); scene.add(g); return g;
}
function setBalls(g, cells) {
  for (const s of g.userData.shadows) scene.remove(s);
  g.userData.shadows = [];
  while (g.children.length) g.remove(g.children[0]);
  const [mx, my] = centroid(cells);
  for (const [x, y] of cells) {
    const b = new THREE.Mesh(sphere, matFor(g.userData.id));
    b.position.set((x - mx) * DX, -(y - my) * DY, 0); b.scale.setScalar(RB); b.userData.cell = [x, y];
    g.add(b);
    const sh = new THREE.Mesh(shadowGeo, g.userData.shMat);
    sh.renderOrder = -1; scene.add(sh); g.userData.shadows.push(sh);
  }
  g.userData.cells = cells;
  g.userData._sig = '';
  sceneDirty = true;
}
// push userData -> transforms (and shadows); skips matrix/shadow updates when piece state is unchanged
const _v = new THREE.Vector3();
function sync(g, now) {
  const u = g.userData;
  const glow = u.id === sel && !placed[u.id] && !(drag && drag.g === g);
  const pulse = glow ? Math.round(Math.sin(now / 260) * 8) : 0;
  const sig = `${u.x.toFixed(1)},${u.y.toFixed(1)},${u.s.toFixed(3)},${u.lift.toFixed(1)},${u.squash ? 1 : 0},${glow ? 1 : 0},${pulse}`;
  if (u._sig === sig) return false;
  u._sig = sig;
  g.position.set(u.x, -u.y, RB + 4 + u.lift * 3);
  if (!u.squash) g.scale.setScalar(u.s);
  g.updateMatrixWorld(true);
  const L = u.lift, sm = u.shMat;
  if (sm.userData.glow !== glow) { sm.userData.glow = glow; sm.map = glow ? glowTex : shadowTex; sm.needsUpdate = true; }
  sm.opacity = glow ? 0.95 : (0.9 - Math.min(0.5, L * 0.014));
  const shScale = glow ? RB * u.s * (1.55 + pulse * 0.01) : RB * u.s * (1.22 + L * 0.008);
  const shZ = glow ? RB * 0.5 : (L > 6 ? RB * 2 + 6 + L : 0.5);
  const shDx = glow ? 0 : 4 + L * 0.6, shDy = glow ? 0 : -9 - L * 1.1;
  for (let i = 0; i < g.children.length; i++) {
    const sh = u.shadows[i];
    g.children[i].getWorldPosition(_v);
    sh.position.set(_v.x + shDx, _v.y + shDy, shZ);
    sh.scale.setScalar(shScale);
  }
  return true;
}
function boardXY(cells, ox, oy) { const [mx, my] = centroid(cells); return [GX0 + (ox + mx) * DX, sy(GY0 + (oy + my) * DY)]; }

// lid: shelf-pack loose pieces as large as fits; when a level has too many for a readable size,
// keep them big and split them over PAGES (swipe the lid or use the arrows).
const MIN_S = 0.36, PAGER_H = 54;   // every loose piece fits in the lid at once (Clover Case); pages only as a last resort
let slots = {}, traySc = 0.7, page = 0, pages = 1, pageOf = {};
function packRows(ids, s, TW) {
  const gx = 22 * s + 6, gy = 14 * s + 4, rows = [];
  const items = ids.map(id => { const c = orient[id], ex = Math.max(...c.map(q => q[0])), ey = Math.max(...c.map(q => q[1])), [mx, my] = centroid(c);
    return { id, w: (ex + 1) * DX * s, h: (ey + 1) * DY * s, cx: (mx - ex / 2) * DX * s, cy: (my - ey / 2) * DY * s }; });   // fixed deal order: pieces keep their place in the lid
  let row = null;
  for (const it of items) {
    if (!row || row.w + it.w + (row.items.length ? gx : 0) > TW) { row = { w: 0, h: 0, items: [] }; rows.push(row); }
    row.w += (row.items.length ? gx : 0) + it.w; row.h = Math.max(row.h, it.h); row.items.push(it);
  }
  return { rows, gx, gy };
}
function layoutTray() {
  const ids = puzzle.solution.map(p => p.id).filter(id => !placed[id]);
  const TW = TRAY.x1 - TRAY.x0, TH = TRAY.y1 - TRAY.y0;
  let groups = null, s = 0.96, pk;
  for (; s >= MIN_S - 1e-9; s -= 0.02) {
    pk = packRows(ids, s, TW);
    if (pk.rows.reduce((a, r) => a + r.h, 0) + pk.gy * (pk.rows.length - 1) <= TH) { groups = [pk.rows]; break; }
  }
  if (!groups) {   // too many: fixed readable size, several pages
    s = MIN_S; pk = packRows(ids, s, TW); groups = [[]]; let h = 0;
    for (const r of pk.rows) {
      const cur = groups[groups.length - 1], add = (cur.length ? pk.gy : 0) + r.h;
      if (cur.length && h + add > TH - PAGER_H) { groups.push([r]); h = r.h; } else { cur.push(r); h += add; }
    }
  }
  traySc = s; slots = {}; pageOf = {}; pages = groups.length;
  const yMid = (TRAY.y0 + TRAY.y1 - (pages > 1 ? PAGER_H : 0)) / 2;
  groups.forEach((rows, p) => {
    const TT = rows.reduce((a, r) => a + r.h, 0) + pk.gy * (rows.length - 1);
    let y = sy(yMid) - TT / 2;
    for (const r of rows) {
      let x = (TRAY.x0 + TRAY.x1) / 2 - r.w / 2;
      for (const it of r.items) { slots[it.id] = [x + it.w / 2 + it.cx, y + r.h / 2 + it.cy]; pageOf[it.id] = p; x += it.w + pk.gx; }
      y += r.h + pk.gy;
    }
  });
  if (sel && pageOf[sel] !== undefined) page = pageOf[sel];   // the selected piece is always in view
  page = Math.max(0, Math.min(pages - 1, page));
  for (const id in slots) slots[id][0] += (pageOf[id] - page) * ART_W;
  const pg = $('pager'); pg.style.display = pages > 1 ? 'flex' : 'none';
  if (pages > 1) { $('pgDots').innerHTML = Array.from({ length: pages }, (_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join(''); $('pgL').disabled = page === 0; $('pgR').disabled = page === pages - 1; }
}
function turnPage(d) { const p = Math.max(0, Math.min(pages - 1, page + d)); if (p === page || busy) return; page = p; sel = null; SFX.turn(); settleTray(); updateHud(); }
function settleTray(animate = true) {
  layoutTray(); saveGame();
  const jobs = [];
  for (const id in slots) {
    const g = pieces[id]; if (!g || (drag && drag.g === g)) continue;
    const u = g.userData, a = { x: u.x, y: u.y, s: u.s, lift: u.lift }, on = id === sel;
    const b = { x: slots[id][0], y: slots[id][1], s: traySc * (on ? 1.14 : 1), lift: on ? 9 : 0 };
    if (!animate) { Object.assign(u, b); continue; }
    jobs.push(tween(320, k => { for (const p in b) u[p] = a[p] + (b[p] - a[p]) * k; }, Math.abs(b.x - a.x) > 300 ? ease.out : ease.back));
  }
  return Promise.all(jobs);
}
function reseat() { for (const id in placed) { const p = placed[id], u = pieces[id].userData; [u.x, u.y] = boardXY(p.cells, p.ox, p.oy); u.s = 1; u.lift = 0; } settleTray(false); }

// ---------------- resume: the level in progress is saved after every move ----------------
const SAVE_KEY = 'np_save_' + D_SEL;   // one level in progress per difficulty
if (!DAILY && DIFFS.includes(D_SEL)) try { localStorage.setItem('np_last', D_SEL); localStorage.setItem('np_diff', D_SEL); } catch (e) {}   // the menu follows the classic difficulty you are playing
let loaded = false;
function saveGame() {
  if (!loaded || done || !puzzle) return;
  const pl = {}; for (const id in placed) if (!placed[id].locked) pl[id] = { cells: placed[id].cells, ox: placed[id].ox, oy: placed[id].oy };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ d: D_SEL, n: LEVEL_ID, placed: pl, orient, t: (DAILY || ZEN) ? 0 : timeLeft, used })); } catch (e) {}
}
function clearSave() { localStorage.removeItem(SAVE_KEY); }
function restoreGame() {
  let sv = null; try { sv = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
  if (!sv || sv.d !== D_SEL || sv.n !== LEVEL_ID) return false;   // yesterday's daily never resumes into today's
  const valid = (id, cells) => pieces[id] && !placed[id] && Array.isArray(cells) && pieceById(id).orients.some(o => keyOf(o) === keyOf(cells));
  for (const id in sv.orient || {}) if (valid(id, sv.orient[id])) { orient[id] = sv.orient[id]; setBalls(pieces[id], orient[id]); }
  for (const id in sv.placed || {}) { const p = sv.placed[id];
    if (valid(id, p.cells) && canPlace(board, p.cells, p.ox, p.oy)) { setCells(board, p.cells, p.ox, p.oy, id); placed[id] = { cells: p.cells, ox: p.ox, oy: p.oy, locked: false }; orient[id] = p.cells; setBalls(pieces[id], p.cells); } }
  if (DAILY || ZEN) used = sv.used || 0; else if (sv.t > 0) { timeLeft = sv.t; used = sv.used || 0; }
  return true;
}
addEventListener('pagehide', saveGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
function startLevel() {
  // the daily salts the date with the game name, so Noodle Pop's daily is not the same board as Clover Case's
  puzzle = DAILY ? newPuzzle(4, seedFor('noodlepop-daily', DAILY_DATE), 'classic') : newPuzzle(lockedFor(D_SEL, LEVEL), seedFor(D_SEL, LEVEL), SHAPE);
  board = blankBoard();
  for (const p of puzzle.locked) {
    setCells(board, p.cells, p.ox, p.oy, p.id); placed[p.id] = { cells: p.cells, ox: p.ox, oy: p.oy, locked: true };
    pieces[p.id] = makePiece(p.id, p.cells);
  }
  for (const p of puzzle.solution) if (!placed[p.id]) {
    orient[p.id] = startOrient(p.id);
    pieces[p.id] = makePiece(p.id, orient[p.id]);
  }
  if (COACH) coachDeal();
  const resumed = restoreGame();
  reseat();
  NATIVE.track('level_start', { mode: COACH ? 'tutorial' : DAILY ? 'daily' : 'level', difficulty: D_SEL, level: DAILY ? 0 : LEVEL, resumed: resumed ? 1 : 0 });
  // intro: the case opens, then the loose pieces pop into the lid one after another
  const deal = Object.keys(slots).map(id => { const u = pieces[id].userData, s1 = u.s; u.s = 0.001; return [u, s1]; });
  busy = true; setLid(1); $('lidWrap').classList.add('over');
  const ready = new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));
  for (const id in pieces) FX.preload(ballSrc(id));
  // The table is on screen from the first frame. The case and controls fade in only once the heavy work is done
  // (pictures loaded, 3D shaders compiled, first board drawn), so the fade gets all its frames instead of popping;
  // the lid opens only after the fade has finished.
  const built = ready.then(() => { try { renderer.compile(scene, camera); renderer.render(scene, camera); } catch (e) {} return PAGE.frames(2); });
  const shown = Promise.race([built, new Promise(r => setTimeout(r, 2500))]).then(() => PAGE.enter(300));
  shown.then(() => new Promise(r => setTimeout(r, 120))).then(async () => {
    await moveLid(0, 620);
    deal.forEach(([u, s1], i) => setTimeout(() => SFX.pop() || tween(420, k => { u.s = s1 * k; u.lift = (1 - k) * 12; }, ease.back), i * 60));
    busy = false;
    setTimeout(warmFinish, 1200);
    if (COACH) setTimeout(coachStart, 500);
  });
  $('label').innerHTML = DAILY ? `${T('dailyTag')}<small>${new Date(DAILY_DATE + 'T12:00:00Z').toLocaleDateString(I18N.LOCALE, { month: 'short', day: 'numeric' })}</small>` : `${T(D_SEL).toLocaleUpperCase()} ${LEVEL}${ZEN ? `<small>${T('zenTag')}</small>` : ''}`;
  updateHud(); loaded = true; saveGame();
}

// The finish uses effects that appear nowhere else (glints, the screen-blended light, the spark canvas, the stamp art).
// Their first draw makes the GPU build new shaders and upload pictures, which froze the finish for a moment on its
// first frames; drawing each once, invisibly, while the player is still looking at the level moves that cost here.
// The work is spread over several frames, one small piece each, and the full-screen glow/rays layers are no longer
// warmed (drawing them invisibly cost up to half a second on a slow renderer, more than it saved; they fade in slowly anyway).
async function warmFinish() {
  if (done || drag) return;
  // (the glints are a picture now, sprites/glint.png, so they need no warm-up: decoding it is enough)
  for (const s of ['sprites/ic-star.png', 'sprites/badge.png', 'sprites/panel.png', 'sprites/glint.png']) { const im = new Image(); im.src = s; im.decode && im.decode().catch(() => {}); }
  await PAGE.frames(2); if (done) return;
  FX.warm();
}

// ---------------- picking (2D, in stage px) ----------------
function pick(px, py) {
  let best = null, bd = Infinity;
  for (const id in pieces) {
    const g = pieces[id], u = g.userData, [mx, my] = centroid(u.cells);
    for (const [cx, cy] of u.cells) {
      const d = Math.hypot(u.x + (cx - mx) * DX * u.s - px, u.y + (cy - my) * DY * u.s - py);
      if (d < Math.max(RB * u.s * 1.25, 24) && d < bd) { bd = d; best = { id, cell: [cx, cy] }; }
    }
  }
  return best;
}

// ---------------- pieces in hand (Clover Case's controls) ----------------
// Drag a piece out of the lid. Let go where it cannot seat and it PARKS in the air; then
//   tap anywhere = turn it · hold still = flip it · pull = carry it · tap the lid = put it back.
// While carrying with one finger, a second finger can tap (turn) or swipe (flip).
const HOLD_FLIP_MS = 350, SQUEEZE_MS = 150, TAP_MAX_MS = 220, PARK_SLOP = 12, FLIP_SWIPE = 40;   // Clover Case's timings: a hesitant tap is a no-op, never a turn
let press = null, drag = null, ghosts = [], swipe = null, gest = null, pp = null, spinning = false;
function clearGhosts() { for (const g of ghosts) scene.remove(g); ghosts = []; }
function showGhost(id, cells, ox, oy, ok) {
  clearGhosts();
  for (const [cx, cy] of cells) {
    const X = ox + cx, Y = oy + cy; if (X < 0 || Y < 0 || X >= COLS || Y >= ROWS) continue;
    const m = ok ? new THREE.Mesh(sphere, ghostFor(id)) : new THREE.Mesh(discGeo, badMat);
    m.scale.setScalar(ok ? RB : RB * 0.8); m.position.set(GX0 + X * DX, -sy(GY0 + Y * DY), ok ? RB : RB * 2 + 2);
    scene.add(m); ghosts.push(m);
  }
}
const overLid = y => y < sy(TRAY.y1 + 14);
const tip = on => $('tip').classList.toggle('on', on);

canvas.addEventListener('pointerdown', e => {
  if (busy || done) return;
  const [px, py] = toStage(e.clientX, e.clientY);
  if (drag && !drag.parked) {                               // a second finger while carrying
    if (e.pointerId !== drag.pointerId) { gest = { id: e.pointerId, x: e.clientX, y: e.clientY, fired: false }; e.preventDefault(); }
    return;
  }
  const hit = pick(px, py);
  if (drag && drag.parked) {
    if (hit && hit.id !== drag.id && !placed[hit.id]) returnHome();   // reaching for another lid piece: the parked one goes home
    else {
      if (pp) return;
      e.preventDefault(); canvas.setPointerCapture(e.pointerId);
      pp = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, t0: performance.now(), inLid: overLid(py) && !(hit && hit.id === drag.id), holdFired: false, timer: 0 };
      if (!pp.inLid) parkPress(pp);
      return;
    }
  }
  if (!hit) { if (pages > 1 && py > sy(TRAY.y0 - 30) && py < sy(TRAY.y1 + 20)) swipe = { x: e.clientX, id: e.pointerId }; return; }
  if (placed[hit.id] && placed[hit.id].locked) { SFX.deny(); wobble(pieces[hit.id]); return; }
  e.preventDefault();
  press = { id: hit.id, cell: hit.cell, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', pointerId: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (gest && e.pointerId === gest.id) {
    const dx = e.clientX - gest.x, dy = e.clientY - gest.y;
    if (!gest.fired && Math.hypot(dx, dy) > FLIP_SWIPE) { gest.fired = true; spin(Math.abs(dx) >= Math.abs(dy) ? 'flipH' : 'flipV'); }
    return;
  }
  if (pp && e.pointerId === pp.pointerId) {
    if (pp.inLid || !drag || !drag.parked || Math.hypot(e.clientX - pp.x, e.clientY - pp.y) <= (pp.holdFired ? 26 : PARK_SLOP)) return;
    // pulled: this finger now carries the piece, keeping its offset (a move can never become a flip)
    clearTimeout(pp.timer); unsqueeze(); pp = null;
    const [px, py] = toStage(e.clientX, e.clientY), u = drag.g.userData;
    drag.parked = false; drag.pointerId = e.pointerId; drag.rel = { dx: u.x - px, dy: u.y - py }; tip(false); SFX.pick();
  }
  if (press && !drag && e.pointerId === press.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) beginDrag();
  if (drag && !drag.parked && e.pointerId === drag.pointerId) moveDrag(e.clientX, e.clientY);
});
canvas.addEventListener('pointerup', e => {
  if (gest && e.pointerId === gest.id) { if (!gest.fired) spin('rot'); gest = null; return; }
  if (pp && e.pointerId === pp.pointerId) {
    const p = pp; pp = null; clearTimeout(p.timer); unsqueeze();
    if (p.holdFired || !drag || !drag.parked) return;                     // the hold already flipped it
    if (performance.now() - p.t0 <= TAP_MAX_MS) { if (p.inLid) returnHome(); else spin('rot'); }
    return;
  }
  if (swipe && e.pointerId === swipe.id) { const dx = e.clientX - swipe.x; swipe = null; if (Math.abs(dx) > 36) turnPage(dx < 0 ? 1 : -1); return; }
  if (drag && !drag.parked && e.pointerId === drag.pointerId) { endDrag(e.clientX, e.clientY); press = null; return; }
  if (!press || e.pointerId !== press.pointerId) return;
  const id = press.id; press = null;
  if (placed[id]) return;      // tap a seated piece: nothing (Clover Case) - drag it to move it or back to the lid
  if (sel === id) spin('rot'); else select(id);
});
canvas.addEventListener('pointercancel', e => {
  if (gest && e.pointerId === gest.id) gest = null;
  if (pp && e.pointerId === pp.pointerId) { clearTimeout(pp.timer); unsqueeze(); pp = null; }
  if (swipe && e.pointerId === swipe.id) swipe = null;
  if (drag && !drag.parked && e.pointerId === drag.pointerId) returnHome();
  if (press && e.pointerId === press.pointerId) press = null;
});
addEventListener('contextmenu', e => e.preventDefault());   // a long press is a flip, not a menu

function select(id) { SFX.pick(); sel = id; settleTray(); updateHud(); }
function liftOff(id) { const p = placed[id]; if (!p || p.locked) return; setCells(board, p.cells, p.ox, p.oy, null); orient[id] = p.cells; delete placed[id]; }
function beginDrag() {
  const { id, cell } = press, g = pieces[id], u = g.userData;
  if (placed[id]) liftOff(id);
  sel = id; SFX.pick();
  const cells = orient[id], [mx, my] = centroid(cells);
  drag = { id, g, cells, grab: cell, offX: (cell[0] - mx) * DX, offY: (cell[1] - my) * DY, carry: press.touch ? 92 : 0, pointerId: press.pointerId, parked: false, rel: null, last: null };
  const s0 = u.s, l0 = u.lift;
  tween(200, k => { u.s = s0 + (1.06 - s0) * k; u.lift = l0 + (26 - l0) * k; }, ease.back);
  settleTray(); updateHud();
}
function dragTarget(cx, cy) {
  const [px, py] = toStage(cx, cy), d = drag; d.last = [px, py];
  // grab mode: the grabbed ball rides the finger (above it on touch). carry mode (after a park / a spin): the piece keeps its offset
  const pos = d.rel ? [px + d.rel.dx, py + d.rel.dy] : [px - d.offX, py - d.carry - d.offY];
  const bx = pos[0] + d.offX, by = pos[1] + d.offY;
  const fx = (bx - GX0) / DX, fy = (by - sy(GY0)) / DY, gx = Math.round(fx), gy = Math.round(fy);
  const cand = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [gx + a, gy + b]).sort((a, b) => Math.hypot(a[0] - fx, a[1] - fy) - Math.hypot(b[0] - fx, b[1] - fy));
  for (const [x, y] of cand) {
    if (Math.hypot(x - fx, y - fy) > 0.95) continue;
    const ox = x - d.grab[0], oy = y - d.grab[1];
    if (canPlace(board, d.cells, ox, oy)) return { ok: true, ox, oy, pos };
  }
  return { ok: false, near: fx > -0.8 && fx < COLS - 0.2 && fy > -0.8 && fy < ROWS - 0.2, ox: gx - d.grab[0], oy: gy - d.grab[1], pos };
}
function moveDrag(cx, cy) {
  const t = dragTarget(cx, cy), u = drag.g.userData;
  u.x += (t.pos[0] - u.x) * 0.6; u.y += (t.pos[1] - u.y) * 0.6;   // a little lag = weight
  if (t.ok) showGhost(drag.id, drag.cells, t.ox, t.oy, true); else if (t.near) showGhost(drag.id, drag.cells, t.ox, t.oy, false); else clearGhosts();
}
async function endDrag(cx, cy) {
  const d = drag, t = dragTarget(cx, cy), u = d.g.userData;
  clearGhosts(); gest = null;
  if (t.ok) {
    drag = null; tip(false);
    setCells(board, d.cells, t.ox, t.oy, d.id); placed[d.id] = { cells: d.cells, ox: t.ox, oy: t.oy, locked: false };
    sel = null; busy = true;
    await seat(d.g, d.cells, t.ox, t.oy, 190);
    busy = false; settleTray(); updateHud(); checkWin();
  } else if (overLid(u.y)) returnHome();
  else park();
}
// nowhere to seat: the piece hovers where it was let go and waits for the next touch
function park() {
  const d = drag, u = d.g.userData;
  d.parked = true; d.pointerId = null; d.rel = null;
  const x1 = Math.max(70, Math.min(ART_W - 70, u.x)), y1 = Math.min(u.y, parseFloat($('actions').style.top) - 70), x0 = u.x, y0 = u.y;
  tween(260, k => { u.x = x0 + (x1 - x0) * k; u.y = y0 + (y1 - y0) * k; u.lift = 26 - Math.sin(k * Math.PI) * 10; u.s = 1.06; }, ease.out);
  SFX.tap(); tip(true); updateHud();
}
function returnHome() {
  const d = drag; if (!d) return;
  drag = null; clearTimeout(pp && pp.timer); pp = null; gest = null; d.g.userData.squash = false; clearGhosts(); tip(false);
  sel = d.id; SFX.pick(); settleTray(); updateHud();
}
// a finger resting on the parked piece: it dips at once, squeezes from 150 ms, and flips AT 350 ms with the finger still down
function parkPress(p) {
  const live = () => pp === p && drag && drag.parked, g = drag.g, u = g.userData;
  u.squash = true;
  (function squeeze() {
    if (!live() || p.holdFired) return;
    const t = performance.now() - p.t0, dip = t < 60 ? 1 - 0.05 * t / 60 : 0.95;
    const s2 = t <= SQUEEZE_MS ? dip : dip * (1 - 0.3 * Math.min(1, (t - SQUEEZE_MS) / (HOLD_FLIP_MS - SQUEEZE_MS)));
    g.scale.set(u.s * dip, u.s * s2, u.s); requestAnimationFrame(squeeze);
  })();
  p.timer = setTimeout(() => { if (!live()) return; p.holdFired = true; unsqueeze(); spin('flipH'); }, HOLD_FLIP_MS);   // one flip per hold
}
function unsqueeze() { if (drag) drag.g.userData.squash = false; }
// drop into the sockets, then a soft squash-and-settle
async function seat(g, cells, ox, oy, ms) {
  const u = g.userData, a = { x: u.x, y: u.y, s: u.s, lift: u.lift }, [bx, by] = boardXY(cells, ox, oy);
  await tween(ms, k => { u.x = a.x + (bx - a.x) * k; u.y = a.y + (by - a.y) * k; u.s = a.s + (1 - a.s) * k; u.lift = a.lift * (1 - k * k); }, ease.out);
  SFX.place(); u.squash = true;
  await tween(300, k => { const w = Math.sin(k * Math.PI) * (1 - k) * 0.16; g.scale.set(1 + w, 1 + w, 1); u.lift = Math.sin(k * Math.PI) * 3 * (1 - k); }, ease.out);
  u.squash = false; u.s = 1; u.lift = 0; u.x = bx; u.y = by;
}
function wobble(g) { tween(360, k => { g.rotation.z = Math.sin(k * Math.PI * 3) * 0.1 * (1 - k); }); }

// ---------------- turn / flip: works on the piece in hand, else on the piece selected in the lid ----------------
// The cells change at once (so a drop mid-spin is always correct); the piece then visibly turns into its new pose.
function xform(cells, kind, also) {
  const f = kind === 'rot' ? ([x, y]) => [-y, x] : kind === 'flipH' ? ([x, y]) => [-x, y] : ([x, y]) => [x, -y];
  const raw = cells.map(f), mx = Math.min(...raw.map(c => c[0])), my = Math.min(...raw.map(c => c[1]));
  const out = raw.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  return [out, also ? [f(also)[0] - mx, f(also)[1] - my] : null];
}
async function spin(kind) {
  if (spinning || busy || done) return;
  const id = drag ? drag.id : sel; if (!id || placed[id]) return;
  const g = pieces[id], u = g.userData; spinning = true;
  const [cells, grab] = xform(orient[id], kind, drag ? drag.grab : null);
  orient[id] = cells; setBalls(g, cells);
  if (drag) {
    const [mx, my] = centroid(cells);
    if (!drag.rel && drag.last) drag.rel = { dx: u.x - drag.last[0], dy: u.y - drag.last[1] };   // the piece stays put under the hand
    drag.cells = cells; drag.grab = grab; drag.offX = (grab[0] - mx) * DX; drag.offY = (grab[1] - my) * DY; clearGhosts();
  }
  if (kind === 'rot') SFX.turn(); else SFX.flip();
  const l0 = u.lift, ax = kind === 'rot' ? 'z' : kind === 'flipH' ? 'y' : 'x', a0 = kind === 'rot' ? Math.PI / 2 : Math.PI, hop = kind === 'rot' ? 8 : 16;
  await tween(kind === 'rot' ? 260 : 380, k => { g.rotation[ax] = a0 * (1 - k); u.lift = l0 + Math.sin(k * Math.PI) * hop; }, ease.inOut);
  g.rotation.set(0, 0, 0); u.lift = l0; spinning = false;
  if (!drag) settleTray(); else saveGame();
}
$('pgL').onclick = () => turnPage(-1); $('pgR').onclick = () => turnPage(1);
$('rot').onclick = () => spin('rot');
$('flip').onclick = () => spin('flipH');
// RESET, like Clover Case: the lid shuts, the case is shaken, the pieces tumble back behind the lid, it opens and deals again
const wait = ms => new Promise(r => setTimeout(r, REDUCED ? 0 : ms));
function shakeCase(ms = 560, amp = 1) {
  if (REDUCED) return;
  const k = [[0, 0, 0], [-11, 3, -2.4], [10, -2, 2.1], [-9, 2, -1.7], [8, -2, 1.4], [-6, 1, -0.9], [4, -1, 0.5], [0, 0, 0]];
  const frames = k.map(([x, y, r]) => ({ transform: `translate(${x * amp}px,${y * amp}px) rotate(${r * amp}deg)` }));
  for (const id of ['caseBase', 'lidWrap', 'lidShade', 'stamps']) $(id).animate(frames, { duration: ms, easing: 'ease-in-out' });
}
function hideLoose(ms = 200) { for (const id in slots) { const u = pieces[id].userData, s0 = u.s; tween(ms, k => { u.s = Math.max(0.001, s0 * (1 - k)); }); } }
$('reset').onclick = async () => {
  if (busy || done || !loaded) return;
  busy = true; returnHome(); sel = null; tip(false); updateHud();
  hideLoose();                                   // lid pieces drop out of sight before the lid comes down
  await moveLid(1, 420);
  SFX.rattle(); shakeCase();
  // behind the closed lid: every piece back into the lid in its starting turn, and a full clock
  for (const id of Object.keys(placed)) liftOff(id);
  for (const p of puzzle.solution) if (!placed[p.id]) { orient[p.id] = startOrient(p.id); setBalls(pieces[p.id], orient[p.id]); }
  if (!DAILY) { timeLeft = levelTime(); used = 0; }   // the daily's clock keeps running through a reset: no free restarts on the best time
  lastSec = -1; page = 0;
  settleTray(false);
  const ids = Object.keys(slots);
  for (const id of ids) pieces[id].userData.s = 0.001;
  updateHud();
  await wait(640);
  await moveLid(0, 560);
  ids.forEach((id, i) => { const u = pieces[id].userData; setTimeout(() => { SFX.pop(); tween(420, k => { u.s = Math.max(0.001, traySc * k); u.lift = (1 - k) * 12; }, ease.back); }, i * 60); });
  busy = false; saveGame(); updateHud();
};
const hintPack = () => (NATIVE.HINT_PACKS && NATIVE.HINT_PACKS[0]) || null;
const hintPackPrice = () => { const p = hintPack(); return NATIVE.iap && p && NATIVE.prices[p.sku] ? NATIVE.prices[p.sku] : ''; };
let hintAsking = false, pendingHintBuy = false;
function openHintAsk() {
  const p = STORE.HINT_COINS, canAd = NATIVE.ads, canCoins = STORE.coins() >= p, price = hintPackPrice();
  if (!canAd && !canCoins && !price) { saveGame(); leave('index.html#shop'); return; }
  hintAsking = true;
  $('adWatch').style.display = canAd ? '' : 'none';
  $('adCoins').style.display = !canAd && canCoins ? '' : 'none';
  $('adBuy').style.display = !canAd && !canCoins && price ? '' : 'none';
  $('adCoinsLbl').textContent = String(p);
  if (price) $('adBuyLbl').textContent = T('quickBuy', { price });
  $('adTxt').textContent = canAd ? T('adOffer') : canCoins ? T('hintCoinOffer', { p }) : T('hintBuyOffer');
  $('adAsk').classList.add('on');
}
function closeHintAsk() { hintAsking = false; $('adAsk').classList.remove('on'); }
$('hint').onclick = async () => {
  if (busy || done) return;
  if (hints <= 0) { openHintAsk(); return; }
  returnHome();
  const p = puzzle.solution.find(q => !placed[q.id] || placed[q.id].ox !== q.ox || placed[q.id].oy !== q.oy || keyOf(placed[q.id].cells) !== keyOf(q.cells));
  if (!p) return;
  liftOff(p.id);
  for (const [cx, cy] of p.cells) { const o = board[(p.oy + cy) * COLS + p.ox + cx]; if (o && o !== '#') liftOff(o); }
  orient[p.id] = p.cells; setBalls(pieces[p.id], p.cells);
  setCells(board, p.cells, p.ox, p.oy, p.id); placed[p.id] = { cells: p.cells, ox: p.ox, oy: p.oy, locked: false };
  hints = STORE.useHint(); sel = null; busy = true; updateHud();
  const g = pieces[p.id], u = g.userData; u.lift = 26;
  await seat(g, p.cells, p.ox, p.oy, 520);
  busy = false; settleTray(); updateHud(); checkWin();
};
// "Out of hints" card: Cancel returns to the puzzle; pay 25 coins for 1 hint, buy 15 hints ($0.99), or open Shop
$('adCancel').onclick = () => { if (!pendingHintBuy) closeHintAsk(); };
$('adShop').onclick = () => { if (pendingHintBuy) return; closeHintAsk(); saveGame(); leave('index.html#shop'); };
$('adAsk').onclick = e => { if (e.target === $('adAsk') && !pendingHintBuy) closeHintAsk(); };
$('adCoins').onclick = () => {
  if (pendingHintBuy || !STORE.buyHint()) { SFX.deny(); openHintAsk(); return; }
  STORE.addHints(1); hints = STORE.hints(); NATIVE.save();
  NATIVE.track('hint_coins', { coins: STORE.HINT_COINS, difficulty: D_SEL, level: LEVEL });
  closeHintAsk(); updateHud(); $('hint').onclick();
};
$('adBuy').onclick = () => {
  const pk = hintPack(); if (pendingHintBuy || !pk || !hintPackPrice()) return;
  pendingHintBuy = true; $('adBuy').disabled = true; $('adBuyLbl').textContent = T('iapOpening');
  NATIVE.buy(pk.sku);
};
$('adWatch').onclick = async () => {
  const b = $('adWatch'); if (b.disabled) return; b.disabled = true;
  const ok = await NATIVE.rewarded('hint');
  NATIVE.track('hint_video', { watched: ok ? 1 : 0, difficulty: D_SEL, level: LEVEL });
  b.disabled = false;
  if (ok) { STORE.addHints(1); hints = STORE.hints(); closeHintAsk(); updateHud(); $('hint').onclick(); }
  else { const l = $('adWatchLbl'); l.textContent = T('adNone'); setTimeout(() => { l.textContent = T('adWatch'); }, 1800); }
};
$('back').onclick = () => { saveGame(); levelQuit('menu'); leave('index.html'); };
for (const b of document.querySelectorAll('button')) b.addEventListener('pointerdown', () => SFX.tap());

// ---------------- finish effects: soft glints of light, and stamps on the closed case ----------------
const fx = [];
function glint(x, y, o = {}) {
  if (REDUCED) return;
  const el = document.createElement('i'), size = o.size || 10 + Math.random() * 18;
  el.className = 'glint'; el.style.width = el.style.height = size + 'px'; el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
  $('fx').appendChild(el);
  fx.push({ el, x, y, vx: (Math.random() - 0.5) * 70, vy: -(50 + Math.random() * 130), life: 0, max: o.max || 1.6 + Math.random() * 1.4, ph: Math.random() * 6 });
}
function glintsAround(n, pad = 30) {   // drifting up from the edges of the case
  const x0 = 30, x1 = ART_W - 30, y0 = CASE_TOP + LID_H - pad, y1 = CASE_TOP + LID_H + 500;
  for (let i = 0; i < n; i++) { const side = Math.random(); if (side < 0.5) glint(x0 + Math.random() * (x1 - x0), Math.random() < 0.5 ? y0 : y1); else glint(Math.random() < 0.5 ? x0 : x1, y0 + Math.random() * (y1 - y0)); }
}
function runFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i]; p.life += dt; p.x += (p.vx + Math.sin(p.life * 3 + p.ph) * 30) * dt; p.y += p.vy * dt;
    if (p.life > p.max) { p.el.remove(); fx.splice(i, 1); continue; }
    const k = p.life / p.max; p.el.style.opacity = Math.sin(k * Math.PI); p.el.style.transform = `translate(${p.x}px,${p.y}px) scale(${0.6 + k * 0.6})`;
  }
}
function thud() { for (const id of ['caseBase', 'lidWrap']) $(id).animate([{ transform: 'translateY(0)' }, { transform: 'translateY(7px) scale(1.008, 0.99)' }, { transform: 'translateY(0)' }], { duration: 200, easing: 'ease-out' }); }
// a star (or the badge) is stamped onto the closed lid, like a sticker on a travel case
function stamp(html, x, y, size, tilt, cls = '') {
  const el = document.createElement('div');
  el.className = 'stamp ' + cls; el.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;--tilt:${tilt}deg`;
  el.innerHTML = html; $('stamps').appendChild(el);
  setTimeout(() => { thud(); SFX.place(); for (let i = 0; i < 5; i++) glint(x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size * 0.6); }, 170);
}

// ---------------- HUD, clock, results ----------------
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
function updateHud() {
  $('hintN').textContent = hints > 0 ? hints : '+'; $('hint').disabled = done;
  const can = (!!drag || (!!sel && !placed[sel])) && !done;
  if (can && $('rot').disabled) for (const id of ['rot', 'flip']) { $(id).classList.remove('pop'); void $(id).offsetWidth; $(id).classList.add('pop'); }
  $('rot').disabled = $('flip').disabled = !can;
  $('timer').textContent = (DAILY || ZEN) ? mmss(Math.floor(used)) : mmss(Math.max(0, Math.ceil(timeLeft)));   // daily & Zen count up
  $('timer').classList.toggle('low', !DAILY && !ZEN && timeLeft <= 20 && !done);
}
function starsFor(secs) { const t = timeFor(D_SEL, LEVEL); return secs <= t * 0.40 ? 3 : secs <= t * 0.58 ? 2 : 1; }
function result(title, stars, sub, next, coins = 0, big = false) {
  $('resCoins').style.display = coins ? 'flex' : 'none'; $('resCoinN').textContent = '+0';
  if (coins) setTimeout(() => { let lastN = -1; tween(800, k => { const n = Math.round(coins * k); if (n !== lastN) { lastN = n; $('resCoinN').textContent = '+' + n; if (n % 5 === 0) SFX.coin(); } }); }, 750);
  $('resTitle').classList.toggle('long', title.length > 9);
  $('resTitle').textContent = title; $('resSub').textContent = sub; $('resNextLbl').textContent = WEB_DEMO && next !== 'retry' ? 'Get App' : T(next); $('resNext').dataset.next = next;   // next = key: next | retry | levels | done
  if (WEB_DEMO) { const ms = $('resMenu').querySelector('span'); if (ms) ms.textContent = 'Replay'; }
  [...$('resStars').children].forEach((s, i) => s.classList.toggle('on', i < stars));
  $('resStars').style.display = stars ? 'flex' : 'none';
  $('resTitle').classList.toggle('bad', stars === 0 && next === 'retry');   // time's up: red title
  $('result').classList.add('on'); $('stage').classList.add('ended');
  placeCard();
  if (stars) { if (!big) SFX.win(); for (let i = 0; i < stars; i++) setTimeout(() => SFX.star(i), 260 + i * 180); }
}
// the card goes in the free space above the closed case (the case, with its stamps, stays in view);
// on short screens it shrinks to fit that space
function placeCard() {
  const c = $('result').querySelector('.card'); if (!$('result').classList.contains('on')) return;
  const top = 14, bottom = CASE_TOP + LID_H - 10, room = bottom - top, h = c.offsetHeight;
  const s = Math.min(1, room / h);
  c.style.scale = s.toFixed(3);
  c.style.top = Math.round(top + (room - h * s) / 2) + 'px';
  $('result').style.setProperty('--caseY', (CASE_TOP + LID_H - 40) + 'px');
}
$('resMenu').onclick = () => { if (WEB_DEMO) { location.reload(); return; } leave('index.html'); };
$('resNext').onclick = () => {
  const l = $('resNext').dataset.next;
  if (l === 'retry') leave();
  else if (WEB_DEMO) { window.open(APP_STORE_URL, '_top'); }
  else if (l === 'next') {
    const go = () => leave(STORE.levelOpen(D_SEL, LEVEL + 1) ? `play.html?d=${D_SEL}&n=${LEVEL + 1}` : 'index.html#levels');   // a bought level's next one may still be locked
    // every 3rd Next is the full-screen ad break (iPhone app; the app also caps it to one per 3 minutes), as in Clover Case
    // none until the player has solved 5 puzzles (np_wins counts every solve), never after Remove Ads (native.js)
    let n = 0, wins = 0; try { n = (+localStorage.getItem('np_nexts') || 0) + 1; localStorage.setItem('np_nexts', String(n)); wins = +localStorage.getItem('np_wins') || 0; } catch (e) {}
    if (NATIVE.ads && !NATIVE.adsOff && wins > 5 && n % 3 === 0) { $('resNext').disabled = true; NATIVE.interstitial().then(go); } else go();
  }
  else leave(l === 'levels' ? 'index.html#levels' : 'index.html');
};
// DAILY win: best time for today's date, coins for the first solve of the day (more on a streak), a DAILY badge on the lid
const DAILY_COINS = 12, STREAK_COINS = 2, STREAK_CAP = 7;
function dailyWin(secs) {
  const prev = STORE.dailyBest(DAILY_DATE), first = prev === null;
  if (first || secs < prev) localStorage.setItem('np_daily_' + DAILY_DATE, String(secs));
  const streak = STORE.dailyStreak();
  const earned = first ? DAILY_COINS + (DAILY_DATE === TODAY ? STREAK_COINS * Math.min(STREAK_CAP, Math.max(0, streak - 1)) : 0) : 0;
  STORE.addCoins(earned); clearSave();
  for (const id in placed) pieces[id].children.forEach(b => {
    b.getWorldPosition(_v);
    setTimeout(() => tween(520, k => b.scale.setScalar(RB * (1 + Math.sin(k * Math.PI) * 0.2)), ease.out), (_v.x - GX0) * 1.6);
  });
  for (let i = 0; i < 4; i++) setTimeout(() => SFX.pop(), i * 230);
  celebrate(false);
  setTimeout(() => $('glowFx').classList.add('on'), 900);
  setTimeout(() => moveLid(1, 560), 1250);
  setTimeout(() => { stamp(`<img src="sprites/badge.png" alt=""><b>${T('dailyTag')}</b>`, 598, CASE_TOP + LID_H + 318, 210, 8, 'badge'); SFX.fanfare(); }, 2150);
  const iv = setInterval(() => glintsAround(2), 140); setTimeout(() => clearInterval(iv), 3200);
  const sub = T('time', { t: mmss(secs) }) + (!first && prev <= secs ? T('best', { t: mmss(prev) }) : first ? '' : T('newBest')) + '\n' + (streak === 1 ? T('streak1') : T('streak', { n: streak }));
  if (DAILY_DATE === TODAY) NATIVE.submitDaily(secs);
  NATIVE.notif(); NATIVE.save();   // iPhone app: Game Center daily board (today only) + tomorrow's reminder
  NATIVE.track('daily_solved', { secs, first: first ? 1 : 0, streak });
  setTimeout(() => result(T('dailySolved'), 0, sub, 'levels', earned), 3050);   // Menu + Levels: the second button now has its own job
  if (NATIVE.wonLevel()) setTimeout(() => NATIVE.review(), 3050 + 1600);         // a happy moment: maybe Apple's rating sheet, once the card has settled
  else setTimeout(() => NATIVE.askTracking(), 3050 + 1600);                      // Apple's tracking question: once, after the first solve
}
// the finish party (fx.js): copies of every ball burst out of their sockets, then fireworks and confetti
const ballSrc = id => `sprites/${STORE.equipped('ball').prefix.replace('mc', 'ball')}${SPR[id]}.png`;
function celebrate(big) {
  const list = [];
  for (const id in placed) for (const b of pieces[id].children) {
    b.getWorldPosition(_v); const [x, y] = toScreen(_v.x, -_v.y);
    list.push({ x, y, r: RB * K * 1.05, src: ballSrc(id) });
  }
  setTimeout(() => { FX.popBalls(list); for (let i = 0; i < 6; i++) setTimeout(() => SFX.pop(), i * 90); if (NATIVE.haptic) NATIVE.haptic('success'); }, 380);
  setTimeout(() => FX.fireworks(big ? 9 : 5, big), 900);
  setTimeout(() => FX.confetti(big ? 160 : 90), 1500);
  if (big) setTimeout(() => FX.fireworks(6, true), 3200);
}
function checkWin() {
  if (board.includes(null) || done) return;
  done = true; updateHud();
  if (coachOn) coachEnd('done');
  quitSent = true;   // a finished level is not a quit
  const secs = Math.max(1, Math.round(used));
  if (DAILY) return dailyWin(Math.max(1, Math.floor(used)));   // same rounding as the count-up clock, so card and clock match
  const prev = parseInt(localStorage.getItem(LS.best(D_SEL, LEVEL)) || '', 10), prevStars = Number.isFinite(prev) ? starsFor(prev) : 0;
  if (!Number.isFinite(prev) || secs < prev) localStorage.setItem(LS.best(D_SEL, LEVEL), String(secs));
  const st = starsFor(secs);
  NATIVE.track('level_solved', { difficulty: D_SEL, level: LEVEL, secs, stars: st, first: Number.isFinite(prev) ? 0 : 1 });
  // a level can be bought out of order, so "first time" means this level had no best time yet, and the
  // saved progress is the unbroken run from level 1 (buying level 10 and solving it does not open 4-9)
  const lastLevel = LEVEL >= TOTAL_LV, firstTime = !Number.isFinite(prev);
  // coins: 4 per NEW star on this level (replays only pay for a better result), +80 the first time a difficulty is finished
  const earned = Math.max(0, st - prevStars) * 4 + (lastLevel && firstTime ? 80 : 0);
  STORE.addCoins(earned); clearSave();
  localStorage.setItem(LS.solved(D_SEL), String(STORE.solvedRun(D_SEL)));
  const allDone = DIFFS.every(d => STORE.solvedRun(d) >= LEVELS_PER);
  const cap = T(D_SEL), big = lastLevel;
  // 1) a slow wave rolls across the packed board
  for (const id in placed) pieces[id].children.forEach(b => {
    b.getWorldPosition(_v);
    setTimeout(() => tween(520, k => b.scale.setScalar(RB * (1 + Math.sin(k * Math.PI) * 0.2)), ease.out), (_v.x - GX0) * 1.6);
  });
  for (let i = 0; i < 4; i++) setTimeout(() => SFX.pop(), i * 230);
  celebrate(big);
  // 2) warm light blooms over the table and the case is closed on the finished puzzle
  setTimeout(() => { $('glowFx').classList.add('on'); if (big) $('rays').classList.add('on'); }, 900);
  setTimeout(() => moveLid(1, 560), 1250);
  // 3) it gets its stamps: one star per star earned, or the badge for finishing the difficulty
  const lidY = CASE_TOP + LID_H + 252, t0 = 2150;
  if (big) setTimeout(() => { stamp(`<img src="sprites/badge.png" alt=""><b>${allDone ? T('allTag') : cap.toLocaleUpperCase()}</b>`, 598, CASE_TOP + LID_H + 318, 210, 8, 'badge'); SFX.fanfare(); }, t0);
  else for (let i = 0; i < st; i++) setTimeout(() => { stamp('<img src="sprites/ic-star.png" alt="">', 548 + i * 60, CASE_TOP + LID_H + 302, 84, (i - 1) * 13 - 4); SFX.star(i); }, t0 + i * 300);
  const tEnd = t0 + (big ? 900 : st * 300);
  const iv = setInterval(() => glintsAround(big ? 5 : 2), 140); setTimeout(() => clearInterval(iv), big ? 6000 : tEnd - 900 + 1400);
  // 4) the result card
  setTimeout(() => {
    if (big) result(allDone ? T('beatAll') : T('diffComplete', { d: cap }), 3, T('allSolved', { n: allDone ? LEVELS_PER * DIFFS.length : LEVELS_PER }), 'done', earned, true);
    else result(T('solved'), st, T('time', { t: mmss(secs) }), 'next', earned);
    if (NATIVE.wonLevel()) setTimeout(() => NATIVE.review(), 1600);   // a happy moment: maybe Apple's rating sheet, once the card has settled
    else setTimeout(() => NATIVE.askTracking(), 1600);                // Apple's tracking question: once, after the first solve (the app ignores repeats)
    // the daily reminder is offered once, after the 3rd solved level (or after a first daily solve, as before)
    let wins = 0; try { wins = +localStorage.getItem('np_wins') || 0; } catch (e) {}
    if (wins >= 3 && !localStorage.getItem('np_notif_ask')) { localStorage.setItem('np_notif_ask', '1'); setTimeout(() => NATIVE.notif(true), 3400); }
  }, tEnd + 750);
}

// OUT OF TIME: once per level attempt, offer +30 seconds before the lid slams: for a rewarded video (iPhone app with
// ads) and/or for TIME_COINS coins (MONETIZATION.md: "watch an ad, or pay 50 coins"). The clock is held at 0:00 while
// the card is up; "Give up" goes on to TIME'S UP as before. No offer when neither is possible, or in the Daily.
const TIME_COINS = 50;
let timeAsking = false, extraTimeUsed = false;
function timeOfferText() {
  const canAd = NATIVE.ads, canCoins = STORE.coins() >= TIME_COINS;
  $('timeWatch').style.display = canAd ? '' : 'none';   // (.act / .row set display, so [hidden] would not hide them)
  // with a video, the coin button gets its own row under it; without one, it sits next to "Give up"
  (canAd ? $('timeCoinRow') : $('timeGiveUp').parentNode).appendChild($('timeCoins'));
  $('timeCoins').style.display = canCoins ? '' : 'none';
  $('timeCoinRow').style.display = canAd && canCoins ? '' : 'none';
  $('timeTxt').textContent = canAd && canCoins ? T('adTimeOr', { p: TIME_COINS }) : canAd ? T('adTime') : T('coinTime', { p: TIME_COINS });
}
function outOfTime() {
  timeLeft = 0;
  if (extraTimeUsed || DAILY || ZEN || (!NATIVE.ads && STORE.coins() < TIME_COINS)) return timesUp();
  timeAsking = true; sel = null; tip(false); updateHud();
  $('timeCoinsLbl').textContent = String(TIME_COINS);
  timeOfferText();
  $('timeAsk').classList.add('on');
}
function extraTime() { extraTimeUsed = true; timeLeft = 30; lastSec = -1; $('timeAsk').classList.remove('on'); timeAsking = false; $('timer').classList.remove('up'); updateHud(); saveGame(); }
$('timeCoins').onclick = () => {
  if ($('timeWatch').disabled || $('timeCoins').disabled) return;
  if (STORE.coins() < TIME_COINS) { SFX.deny(); timeOfferText(); return; }
  STORE.addCoins(-TIME_COINS); NATIVE.save();
  NATIVE.track('extra_time_coins', { coins: TIME_COINS, difficulty: D_SEL, level: LEVEL });
  extraTime();
};
$('timeGiveUp').onclick = () => { if ($('timeWatch').disabled) return; $('timeAsk').classList.remove('on'); timeAsking = false; timesUp(); };
addEventListener('np-hints', e => {
  const was = pendingHintBuy; pendingHintBuy = false;
  $('adBuy').disabled = false;
  hints = STORE.hints(); updateHud();
  if (was) {
    NATIVE.track('hint_pack_buy', { hints: (e.detail && e.detail.hints) || 15, difficulty: D_SEL, level: LEVEL });
    closeHintAsk(); $('hint').onclick();
  }
});
addEventListener('np-iap', () => {
  pendingHintBuy = false;
  $('adBuy').disabled = false;
  const price = hintPackPrice();
  if (price) $('adBuyLbl').textContent = T('quickBuy', { price });
});
$('timeWatch').onclick = async () => {
  const b = $('timeWatch'); if (b.disabled) return; b.disabled = true; $('timeCoins').disabled = true;
  const ok = await NATIVE.rewarded('time');
  NATIVE.track('extra_time_video', { watched: ok ? 1 : 0, difficulty: D_SEL, level: LEVEL });
  b.disabled = false; $('timeCoins').disabled = false;
  if (ok) extraTime();
  else { const l = $('timeWatchLbl'); l.textContent = T('adNone'); setTimeout(() => { l.textContent = T('adWatch'); }, 1800); }
};

// TIME'S UP: the clock rings and shakes, the table dims, loose pieces sag, the lid slams shut,
// a red "TIME'S UP" stamp lands on it, then the Retry card
function timesUp() {
  timeLeft = 0; done = true; busy = true; clearSave(); quitSent = true;
  NATIVE.track('level_failed', { difficulty: D_SEL, level: LEVEL });
  returnHome(); sel = null; tip(false); updateHud();
  const tm = $('timer'); tm.classList.remove('low'); tm.classList.add('up'); $('tuDim').classList.add('on');
  SFX.alarm();
  for (const id in slots) { const u = pieces[id].userData, s0 = u.s;   // every loose piece sags for a moment
    tween(520, k => { u.s = s0 * (1 - Math.sin(k * Math.PI) * 0.12); u.lift = -Math.sin(k * Math.PI) * 6; }, ease.out); }
  setTimeout(() => SFX.deflate(), 380);
  setTimeout(async () => {
    hideLoose();
    await moveLid(1, 380); thud(); shakeCase(420, 0.7);
    stamp(`<b>${T('timesUpTag')}</b>`, ART_W / 2, CASE_TOP + LID_H + 252 + STAMP_DY, 380, -8, 'timesup');
  }, 1100);
  setTimeout(() => { tm.classList.remove('up'); result(T('timesUp'), 0, T('soClose'), 'retry'); }, 2800);
}

// ---------------- loop ----------------
let last = 0, lastSec = -1;
function frame(now) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
  runTweens(now);
  if (!done && !timeAsking && !hintAsking && loaded && lidT < 0.02 && !document.hidden && !window.__adPlaying) {   // the clock stops while an ad or an in-level offer is on screen
    if (!coachOn) timeLeft -= dt;   // the first-level coach has no countdown
    used += dt;
    if (timeLeft <= 0) outOfTime();
    const s = (DAILY || ZEN) ? Math.floor(used) : Math.ceil(timeLeft); if (s !== lastSec) { lastSec = s; updateHud(); }
  }
  // the selected piece breathes gently in the lid (skip idle bob on low-end devices so GPU sleeps when idle)
  if (!LOW_END && sel && !placed[sel] && !drag && !busy && tweens.size === 0) pieces[sel].userData.lift = 9 + Math.sin(now / 300) * 2;
  if (!LOW_END && drag && drag.parked && !pp && tweens.size === 0) drag.g.userData.lift = 26 + Math.sin(now / 280) * 3;
  runFx(dt);
  let moved = false;
  for (const id in pieces) if (sync(pieces[id], now)) moved = true;
  // render strictly on demand: skip full WebGL draw + scene traversal whenever nothing changed
  if (moved || sceneDirty || drag || tweens.size > 0 || now - lastRender > 1500) {
    renderer.render(scene, camera); sceneDirty = false; lastRender = now;
  }
  requestAnimationFrame(frame);
}
let sceneDirty = true, lastRender = 0;
addEventListener('resize', () => {
  const ct0 = CASE_TOP;
  layoutStage();
  if (puzzle) {
    reseat();
    // a finished level or a closed lid keeps its loose pieces hidden (they used to pop back, floating over the closed case)
    if (done || lidT > 0.02) for (const id in slots) pieces[id].userData.s = 0.001;
  }
  const dy = CASE_TOP - ct0;   // stamps on the lid move with the case
  if (dy) for (const el of $('stamps').children) el.style.top = (parseFloat(el.style.top) + dy) + 'px';
  placeCard();
});
// ---------------- funnel: a level left unsolved (menu, or the app sent to the background) ----------------
let quitSent = false;
function levelQuit(reason) {
  if (quitSent || done || !loaded) return;
  quitSent = true;
  NATIVE.track('level_quit', { mode: coachOn ? 'tutorial' : DAILY ? 'daily' : 'level', difficulty: D_SEL, level: DAILY ? 0 : LEVEL, seconds: Math.round(used), reason });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) levelQuit('background'); });

// ---------------- the first level's coach (Easy 1, until it is solved or skipped) ----------------
// Every piece is dealt already turned the right way except one, which needs a single Turn. A finger shows the
// drag, a line of text says what to do, the clock does not run, and Skip ends it at any time.
const norm = c => { let r = c; for (let i = 0; i < 4; i++) r = xform(r, 'rot')[0]; return keyOf(r); };
let coachOn = false, coachStep = 0, coachT0 = 0, coachTurnId = null, coachKey = '', coachIv = 0, coachAnim = null;
function coachDeal() {
  const free = puzzle.solution.filter(p => !placed[p.id]);
  for (const p of free) { orient[p.id] = p.cells; setBalls(pieces[p.id], p.cells); }
  const t = [...free].reverse().find(p => norm(xform(p.cells, 'rot')[0]) !== norm(p.cells));
  if (t) { let r = t.cells; for (let i = 0; i < 3; i++) r = xform(r, 'rot')[0]; orient[t.id] = r; setBalls(pieces[t.id], r); coachTurnId = t.id; }
}
function coachStart() {
  if (done || coachOn) return;
  coachOn = true; coachT0 = Date.now();
  const st = document.createElement('style');
  st.textContent = `#coachBub{position:fixed;z-index:20;display:flex;align-items:center;gap:10px;box-sizing:border-box;min-height:52px;padding:8px 8px 8px 16px;border-radius:22px;
      background:#FFF8E6;color:#6B3B00;font-size:17px;line-height:1.2;box-shadow:0 4px 0 #E0B25A,0 8px 16px rgba(60,25,5,.35);animation:coachIn .3s ease-out}
    #coachBub span{flex:1}
    #coachBub button{font:inherit;font-size:15px;border:0;border-radius:16px;padding:7px 12px;background:#F2D9A6;color:#6B3B00;white-space:nowrap}
    #coachHand{position:fixed;left:0;top:0;z-index:21;font-size:46px;line-height:1;pointer-events:none;transform:translate(-50%,0);filter:drop-shadow(0 4px 4px rgba(0,0,0,.35));display:none}
    .coachPulse{animation:coachGlow 1s ease-in-out infinite !important}
    @keyframes coachGlow{50%{transform:scale(1.12);filter:drop-shadow(0 0 18px rgba(255,236,120,1)) brightness(1.15)}}
    @keyframes coachIn{from{opacity:0;transform:translateY(-8px)}}`;
  document.head.appendChild(st);
  const b = document.createElement('div'); b.id = 'coachBub'; b.innerHTML = `<span id="coachTxt"></span><button id="coachSkip">${T('coachSkip')}</button>`;
  document.body.appendChild(b);
  const h = document.createElement('div'); h.id = 'coachHand'; h.textContent = '\u{1F446}'; document.body.appendChild(h);
  $('coachSkip').onclick = e => { e.stopPropagation(); SFX.tap(); coachEnd('skip'); };
  NATIVE.track('tutorial_start');
  coachIv = setInterval(coachTick, 150); coachTick();
}
function coachEnd(how) {
  if (!coachOn) return;
  coachOn = false; clearInterval(coachIv);
  const secs = Math.round((Date.now() - coachT0) / 1000);
  try { localStorage.setItem('np_coach', how); } catch (e) {}
  if (how === 'skip') NATIVE.track('tutorial_skip', { step: coachStep, seconds: secs });
  else NATIVE.track('tutorial_done', { seconds: secs });
  if (coachAnim) coachAnim.cancel();
  $('rot').classList.remove('coachPulse');
  for (const id of ['coachBub', 'coachHand']) { const el = $(id); if (el) el.remove(); }
  lastSec = -1; updateHud();
}
function coachShow(text, mode, from, to) {
  $('coachTxt').textContent = text;
  // the bubble sits in the top bar between Back and Reset, over the clock (which does not run while coaching)
  const bk = $('back').getBoundingClientRect(), rs = $('reset').getBoundingClientRect(), bb = $('coachBub').style;
  bb.left = Math.round(bk.right + 6) + 'px'; bb.width = Math.round(rs.left - bk.right - 12) + 'px'; bb.top = Math.round(Math.max(4, (bk.top + bk.bottom) / 2 - 26)) + 'px';
  $('rot').classList.toggle('coachPulse', mode === 'turn');
  const h = $('coachHand'), key = mode + (from ? from.map(Math.round) : '') + (to ? to.map(Math.round) : '');
  if (key === coachKey) return; coachKey = key;
  if (coachAnim) { coachAnim.cancel(); coachAnim = null; }
  if (!from) { h.style.display = 'none'; return; }
  h.style.display = 'block'; h.style.left = from[0] + 'px'; h.style.top = from[1] + 'px';
  const at = p => `translate(calc(-50% + ${p[0] - from[0]}px), ${p[1] - from[1]}px)`;
  coachAnim = to
    ? h.animate([{ transform: at(from), opacity: 0 }, { transform: at(from), opacity: 1, offset: 0.15 }, { transform: at(to), opacity: 1, offset: 0.75 }, { transform: at(to), opacity: 0 }], { duration: 1700, iterations: Infinity, easing: 'ease-in-out' })
    : h.animate([{ transform: at(from) + ' scale(1)' }, { transform: at(from) + ' scale(0.82)', offset: 0.3 }, { transform: at(from) + ' scale(1)', offset: 0.6 }], { duration: 900, iterations: Infinity });
}
function coachTick() {
  if (!coachOn) return;
  if (done) return coachEnd('done');
  const sol = id => puzzle.solution.find(p => p.id === id);
  let n = 0; for (const p of puzzle.solution) if (placed[p.id] && !placed[p.id].locked) n++;
  if (n > coachStep) { coachStep = n; NATIVE.track('tutorial_step', { step: n }); }
  const free = puzzle.solution.filter(p => !placed[p.id]);
  if (!free.length || busy || timeAsking) return coachShow(T('coachDone'), 'none');
  const right = id => norm(orient[id]) === norm(sol(id).cells);
  let id = drag ? drag.id : sel && !placed[sel] ? sel : null;
  if (!id) id = (free.find(p => right(p.id)) || free[0]).id;
  const p = sol(id), u = pieces[id].userData, here = toScreen(u.x, u.y), there = toScreen(...boardXY(p.cells, p.ox, p.oy));
  const say = id === coachTurnId ? T('coachIn') : n ? T('coachNext') : T('coachDrag');
  if (right(id)) { if (drag && !drag.parked) coachShow(say, 'hold', there); else coachShow(say, 'drag', here, there); }   // carrying: the finger waits at the holes
  else if (drag || sel === id) { const r = $('rot').getBoundingClientRect(); coachShow(T('coachTurn'), 'turn', [r.left + r.width / 2, r.top + r.height * 0.45]); }
  else coachShow(T('coachTap'), 'tap', here);
}

const _ca = STORE.caseArt();
document.documentElement.style.setProperty('--skin', _ca.lidFilter);
if (_ca.base !== 'sprites/case-base.png') {
  const cb = $('caseBase'), fr = document.querySelector('#flap .front'), bf = document.querySelector('#flap .backf');
  if (cb) { cb.src = _ca.base; cb.style.filter = 'drop-shadow(0 18px 20px rgba(45,20,5,0.45))'; }
  if (fr) { fr.src = _ca.lid; fr.style.filter = 'none'; }
  if (bf) { bf.src = _ca.closed; bf.style.filter = 'none'; }
}
I18N.apply();   // button labels, tip and aria labels in the player's language
layoutStage(); startLevel(); requestAnimationFrame(frame);

// test hooks (playtest script)
window.__np = { get puzzle() { return puzzle; }, get placed() { return placed; }, get orient() { return orient; }, get sel() { return sel; },
  get busy() { return busy || tweens.size > 0; }, get done() { return done; }, key: keyOf,
  ballScreen(id, cell) { const u = pieces[id].userData, [mx, my] = centroid(u.cells); return toScreen(u.x + (cell[0] - mx) * DX * u.s, u.y + (cell[1] - my) * DY * u.s); },
  cellScreen(x, y) { return toScreen(GX0 + x * DX, sy(GY0 + y * DY)); },
  pitch() { return DX * K; }, trayPitch() { return DX * traySc * K; } };
