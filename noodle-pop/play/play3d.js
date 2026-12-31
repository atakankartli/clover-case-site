// Noodle Pop — gameplay. The case, frame and timer are the generated art (sliced so it can stretch to
// any phone height); the balls are real 3D spheres shaded with the generated ball art (matcap), drawn
// by an orthographic camera in ART pixels so they sit exactly in the painted sockets. Pieces wait in
// the lid (top), lift when picked, turn and flip as objects, and seat into the board.
// Puzzles: logic.js (Clover Case's engine, Noodle Pop's own 200 levels). URL: play.html?d=easy&n=1
'use strict';
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DIFFS = ['easy', 'medium', 'hard', 'expert'];
const ALL_DIFFS = ['easy', 'medium', 'hard', 'expert', 'triangle', 'hexagon', 'heart'];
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
if (COACH) document.body.classList.add('coaching');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOW_END = ((navigator.hardwareConcurrency || 4) <= 4) || ((navigator.deviceMemory || 4) <= 3);
const LS = { solved: d => 'np_solved_' + d, best: (d, n) => `np_best_${d}_${n}` };

// ---------------- art geometry (pixels of art/screen.webp, 752x1344) ----------------
const ART_W = 752, ART_H = 1344, CUT_A = 159, CUT_B = 1129;
const CUSTOM_CASE = SHAPE === 'triangle' || SHAPE === 'hexagon';
const SHAPED_11X5 = SHAPE === 'tri5' || SHAPE === 'hex5' || SHAPE === 'heart5';
const TRI5_FIT = SHAPE === 'tri5';
const GX_ART = CUSTOM_CASE ? 116.0 : TRI5_FIT ? 103.5 : 78.5;
const GY0 = CUSTOM_CASE ? 692.0 : TRI5_FIT ? 722.0 : 707.5;
const DX = CUSTOM_CASE ? 52.0 : TRI5_FIT ? 54.5 : 59.0;
const DY = CUSTOM_CASE ? 52.0 : TRI5_FIT ? 55.5 : 59.7;
const RB = CUSTOM_CASE ? 25.0 : TRI5_FIT ? 26.2 : 28.5;
const TRAY = CUSTOM_CASE ? { x0: 155, x1: 597, y0: 255, y1: 548 } : { x0: 72, x1: 680, y0: 252, y1: 562 };
if (CUSTOM_CASE || SHAPED_11X5) {
  const baseImg = $('caseBase'), frontImg = $('flap').querySelector('.front'), backImg = $('flap').querySelector('.backf'), shadeEl = $('lidShade'), fgEl = $('feverGlow');
  if (baseImg) { baseImg.src = `sprites/case-base-${SHAPE}.webp`; baseImg.style.filter = 'drop-shadow(0 24px 18px rgba(45,18,5,0.52))'; }
  if (frontImg) { frontImg.src = `sprites/case-lid-${SHAPE}.webp`; frontImg.style.filter = 'drop-shadow(0 20px 14px rgba(45,18,5,0.44))'; }
  if (backImg) { backImg.src = `sprites/case-closed-${SHAPE}.webp`; backImg.style.filter = 'drop-shadow(0 24px 18px rgba(45,18,5,0.5))'; }
  const m = `url("sprites/case-base-${SHAPE}.webp") center / 100% 100% no-repeat`;
  if (shadeEl) { shadeEl.style.webkitMask = m; shadeEl.style.mask = m; }
  if (fgEl) { fgEl.style.webkitMask = m; fgEl.style.mask = m; fgEl.style.left = '0'; fgEl.style.width = '752px'; fgEl.style.height = '507px'; fgEl.style.borderRadius = '0'; }
  $('caseFx').style.display = 'none';
  $('hinge').style.display = 'none';
}
const SPR = { A: 'cream', B: 'slate', C: 'sky', D: 'magenta', E: 'blue', F: 'pink', G: 'red', H: 'yellow', I: 'green', J: 'lavender', K: 'orange', L: 'lime' };
const EXTRA_MATCAP = {
  M: { hi: '#CCFBF1', mid: '#0D9488', deep: '#042F2E', hex: '#0D9488' }, // Deep Teal (I5)
  N: { hi: '#E9D5FF', mid: '#6B21A8', deep: '#2E1065', hex: '#7E22CE' }, // Royal Plum (T5)
  O: { hi: '#FED7AA', mid: '#92400E', deep: '#451A03', hex: '#B45309' }, // Warm Cocoa Bronze (F5)
  P: { hi: '#FECDD3', mid: '#9F1239', deep: '#4C0519', hex: '#BE123C' }, // Deep Berry Wine (X5)
};
// WIDE (computers): the open lid lies beside the board instead of above it. BX = how far right the board is, SW = stage width,
// TGAP = like GAP, for the lid. On phones BX = 0, SW = ART_W, TGAP = GAP and nothing changes.
let WIDE = false, BX = 0, SW = ART_W, TGAP = 0, GX0 = GX_ART;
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
// Crisp MatCap Enhancer: adds a razor-sharp 3D silhouette rim contour so every glossy ball pops cleanly
function matFor(id) {
  if (mats[id]) return mats[id];
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshMatcapMaterial({ matcap: tex });
  const drawRim = () => {
    // Subtle dark-tinted toy rim contour along outer silhouette so balls read crisp yet seated
    const rim = ctx.createRadialGradient(128, 128, 96, 128, 128, 128);
    rim.addColorStop(0, 'rgba(20, 8, 36, 0)');
    rim.addColorStop(0.72, 'rgba(20, 8, 36, 0.10)');
    rim.addColorStop(0.90, 'rgba(18, 6, 32, 0.42)');
    rim.addColorStop(1, 'rgba(14, 4, 26, 0.56)');
    ctx.fillStyle = rim; ctx.fillRect(0, 0, 256, 256);
    tex.needsUpdate = true;
    sceneDirty = true;
  };
  if (EXTRA_MATCAP[id]) {
    // Clean glossy 3D spherical matcap for shaped-board extra pieces (ZERO embossed symbols!)
    const ex = EXTRA_MATCAP[id];
    const base = ctx.createRadialGradient(94, 84, 14, 128, 128, 128);
    base.addColorStop(0, ex.hi);
    base.addColorStop(0.32, ex.mid);
    base.addColorStop(0.82, ex.deep);
    base.addColorStop(1, ex.deep);
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    // Warm bottom subsurface bounce
    const bounce = ctx.createRadialGradient(152, 198, 6, 148, 194, 88);
    bounce.addColorStop(0, 'rgba(255,255,255,0.22)');
    bounce.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bounce; ctx.fillRect(0, 0, 256, 256);
    // Crisp glossy top-left specular highlight
    ctx.save(); ctx.translate(90, 74); ctx.rotate(-0.62);
    const spec = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
    spec.addColorStop(0, 'rgba(255,255,255,0.96)');
    spec.addColorStop(0.45, 'rgba(255,255,255,0.52)');
    spec.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.scale(1.15, 0.72);
    ctx.fillStyle = spec; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawRim();
    return mats[id] = mat;
  }
  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(img, 0, 0, 256, 256);
    drawRim();
  };
  img.src = `sprites/${STORE.equipped('ball').prefix}${SPR[id]}.webp`;
  return mats[id] = mat;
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

// deeper sockets: shape-matched recessed dark cavity + tiny lower rim highlight (zero olive stain on coral/pink!)
const holeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const pal = SHAPE === 'tri5'
    ? { rim: 'rgba(255,220,200,0.22)', c0: 'rgba(96,30,14,0.52)', c1: 'rgba(110,36,18,0.34)', c2: 'rgba(96,30,14,0.12)' }
    : SHAPE === 'heart5'
    ? { rim: 'rgba(255,220,238,0.24)', c0: 'rgba(96,20,56,0.50)', c1: 'rgba(112,26,64,0.32)', c2: 'rgba(96,20,56,0.12)' }
    : SHAPE === 'hex5'
    ? { rim: 'rgba(220,232,255,0.22)', c0: 'rgba(26,34,76,0.52)', c1: 'rgba(32,42,90,0.34)', c2: 'rgba(26,34,76,0.12)' }
    : { rim: 'rgba(255,255,220,0.20)', c0: 'rgba(14,28,6,0.56)', c1: 'rgba(18,34,8,0.36)', c2: 'rgba(18,36,6,0.12)' };
  const rim = x.createRadialGradient(64, 72, 34, 64, 68, 60);
  rim.addColorStop(0, 'rgba(255,255,255,0)');
  rim.addColorStop(0.76, pal.rim);
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = rim; x.fillRect(0, 0, 128, 128);
  const g = x.createRadialGradient(64, 52, 6, 64, 62, 56);
  g.addColorStop(0, pal.c0);
  g.addColorStop(0.58, pal.c1);
  g.addColorStop(0.84, pal.c2);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
// shared material across all 55 static holes (was 55 separate MeshBasicMaterial instances)
const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false });
// sculpted frosted crystal blocker pegs for Triangle & Hexagon masked sockets
const blockerMat = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(48, 42, 6, 64, 64, 62);
  g.addColorStop(0, '#748AB8'); g.addColorStop(0.32, '#3E527D'); g.addColorStop(0.75, '#1D2947'); g.addColorStop(1, '#0F172A');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshMatcapMaterial({ matcap: t });
})();
const holes = [], blockers = [];
setShape(SHAPE);
for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
  if (MASK && MASK[y * COLS + x]) continue;
  const m = new THREE.Mesh(shadowGeo, holeMat);
  m.scale.setScalar(CUSTOM_CASE ? 22 : TRI5_FIT ? 24.0 : 25); m.renderOrder = -2; m.userData = { x, y }; scene.add(m); holes.push(m);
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
const LID_H = 463, TOP_H = 176, ACT_H = 128, ACT_PAD = 24;
let lastSabS = 0, winPhase = 0;
function winMidCaseTop() { return Math.round((H - 463) * (H < 1460 ? 0.38 : 0.41)); }
function winSettledTop() {
  if (WIDE) return Math.round((H - 463) / 2 - 20);
  if (H < 1460) return Math.max(28, Math.round(H * 0.036));
  return Math.max(58, Math.min(132, Math.round((H - 1220) * 0.30)));
}
const EMB = () => WIDE ? -98 : 448;   // the "level complete" laurel: under the closed case, or beside it
function placeLid(t = lidT) {   // wide: the open lid lies left of the board and travels over it as it shuts
  const k = 1 - Math.min(1, t) ** 2 * (3 - 2 * Math.min(1, t)), v = WIDE ? `${-BX * k}px ${(LID_H - 24) * k}px` : '';
  $('lidWrap').style.translate = v; $('caseFx').firstElementChild.style.translate = v;
}
function layoutStage() {
  // --sat / --sab: iPhone notch/Dynamic Island + Home Indicator safe areas (native.js)
  const SAT = safeTop(), SAB = typeof safeBottom === 'function' ? safeBottom() : 0;
  const W = innerWidth, Hpx = innerHeight - SAT;
  WIDE = W / Hpx > 1.2; SW = WIDE ? 1572 : ART_W; BX = SW - ART_W; GX0 = GX_ART + BX;
  document.body.classList.toggle('wide', WIDE);
  K = Math.min((WIDE ? W * 0.95 : W) / SW, Hpx / (WIDE ? 850 : ART_H));
  H = Math.round(Hpx / K);
  const sabS = Math.round((SAB * 0.65) / K);
  lastSabS = sabS;
  const st = $('stage');
  st.style.height = H + 'px'; st.style.width = SW + 'px'; st.style.setProperty('--hx', BX / 2 + 'px'); st.style.setProperty('--bx', BX + 'px');
  st.style.transform = `translate(${(W - SW * K) / 2}px, ${SAT}px) scale(${K})`;
  st.style.setProperty('--sabS', sabS + 'px');
  if ($('playTopScrim')) $('playTopScrim').style.height = (SAT > 0 ? SAT + 16 : 0) + 'px';
  const isShort = H < 1460;
  document.body.classList.toggle('shortDeck', isShort);
  const deckH = isShort ? ACT_H : 282;
  const actTop = H - ACT_PAD - deckH - sabS;
  const caseTop = WIDE ? Math.round(TOP_H - 6 + Math.max(0, (actTop - TOP_H - 478) / 2)) - LID_H : Math.round(TOP_H + Math.max(0, (actTop - 22 - TOP_H - (CUT_B - CUT_A)) / 2));
  GAP = caseTop - CUT_A; CASE_TOP = caseTop; TGAP = WIDE ? GAP + LID_H - 24 : GAP;
  for (const id of ['lidShade', 'caseBase', 'lidWrap', 'caseFx']) $(id).style.left = BX + 'px';
  $('rays').style.left = BX - 104 + 'px'; if ($('feverGlow')) $('feverGlow').style.marginLeft = BX + 'px';
  // light and sparks may reach past the stage, all over the window
  const fb = $('fxBack').style; fb.left = -(W - SW * K) / 2 / K + 'px'; fb.top = -SAT / K + 'px'; fb.width = W / K + 'px'; fb.height = innerHeight / K + 'px';
  placeLid();
  $('lidShade').style.top = (caseTop + LID_H) + 'px'; $('rays').style.top = (caseTop + LID_H + 232 - 750) + 'px'; $('tip').style.top = (actTop - 64) + 'px';
  $('lidWrap').style.top = caseTop + 'px'; $('caseBase').style.top = (caseTop + LID_H) + 'px'; $('caseFx').style.top = caseTop + 'px'; $('pager').style.top = (caseTop + 350) + 'px';
  if ($('feverGlow')) $('feverGlow').style.top = (caseTop + LID_H - 6) + 'px';
  $('actions').style.top = actTop + 'px';
  if ($('deskCat')) $('deskCat').style.top = (actTop - 134) + 'px';
  const lab = $('labelWrap'); if (lab) { lab.style.display = 'flex'; lab.style.top = ''; }
  canvas.style.height = H + 'px'; canvas.style.width = SW + 'px';
  // Crisp iOS Retina sharpness capped at 1.5x DPR for buttery 60fps drag & cool iPhone thermals
  renderer.setPixelRatio(Math.min(LOW_END ? 1.25 : 1.5, K * Math.min(LOW_END ? 1.25 : 1.5, devicePixelRatio || 1.5)));
  sceneDirty = true;
  renderer.setSize(SW, H, false);
  camera.right = SW; camera.bottom = -H; camera.updateProjectionMatrix();
  refreshStageRect();
  for (const m of holes) m.position.set(GX0 + m.userData.x * DX, -(GY0 + GAP + m.userData.y * DY) - 1, 0.2);
  for (const b of blockers) b.position.set(GX0 + b.userData.x * DX, -(GY0 + GAP + b.userData.y * DY), RB * 0.6);
  if (typeof syncSpecialsPos === 'function') syncSpecialsPos();
}
// the lid is a real flap hinged on its bottom edge: 0 = open, 1 = closed over the board
let lidT = 0, CASE_TOP = 0, STAMP_DY = 0;
const LID_EDGE = 0.055;   // the lid's thickness as a share of its height (about 25 art px)
function setLid(t) {
  lidT = t; placeLid(t); const f = $('flap'), a = Math.min(1, t) * Math.PI, c = Math.cos(a), s = Math.sin(a);
  // flat flip over the hinge (see play.html): height follows the angle. The width stays put: the lid used to widen by
  // up to 6% while it stood up, which slid its hinge knuckles off the base's hinge sockets (a doubled hinge when closing)
  // the lid has a thickness: near upright it would squash to a hairline and vanish for a frame (hinges included), so it
  // stays at least LID_EDGE tall there, and its darker edge picture (case-lid-side.webp) fades in as it stands up
  const sc = Math.abs(c) < LID_EDGE ? (c < 0 ? -LID_EDGE : LID_EDGE) : c;
  f.style.transform = `scaleY(${sc.toFixed(4)})`;
  const edge = f.querySelector('.side'), eo = !SHAPED_11X5 && !CUSTOM_CASE && Math.abs(c) < 0.16 ? 1 - Math.abs(c) / 0.16 : 0;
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
  if (typeof FX !== 'undefined' && FX.setCover) FX.setCover(null);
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
let _stageRect = null;
function refreshStageRect() { const st = $('stage'); _stageRect = st ? st.getBoundingClientRect() : null; }
const sy = y => y + GAP;                                  // art y (case area) -> stage y
const toStage = (cx, cy) => { const r = _stageRect || $('stage').getBoundingClientRect(); return [(cx - r.left) / K, (cy - r.top) / K]; };
const toScreen = (x, y) => { const r = _stageRect || $('stage').getBoundingClientRect(); return [r.left + x * K, r.top + y * K]; };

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
let timeLeft = levelTime(), used = 0, hints = STORE.hints(), freezes = STORE.freezes(), magnets = STORE.magnets(), frozenLeft = 0;
function showStreakToast(msg) {
  const el = $('streakToast'); if (!el) return;
  el.textContent = msg;
  el.classList.remove('on'); void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), 2800);
}
// ---- Live Expressive Desk Cat + Floating Pops + Evolving Socket Mechanics ----
const PIECE_HEX = { A: '#F5E6C8', B: '#8A9BB8', C: '#38BDF8', D: '#D946EF', E: '#2F56D6', F: '#F9A8D4', G: '#E11D2E', H: '#FACC15', I: '#16A34A', J: '#A78BFA', K: '#FB923C', L: '#A3E635', M: '#0D9488', N: '#7E22CE', O: '#B45309', P: '#BE123C' };
let comboCount = 0, lastComboAt = 0, feverUntil = 0;
function catSay(mode, msg, isFever = false) {
  const c = $('deskCat'), b = $('catBub'); if (!c || !b) return;
  c.classList.remove('cheer', 'oops');
  if (mode === 'cheer' || mode === 'oops') { void c.offsetWidth; c.classList.add(mode); }
  if (msg) {
    b.textContent = msg;
    b.classList.toggle('fever', !!isFever);
    b.classList.add('on');
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove('on'), 1900);
  }
}
function floatPop(stageX, stageY, text) {
  const el = document.createElement('div');
  el.className = 'popFloat';
  el.textContent = text;
  el.style.left = Math.round(Math.max(160, Math.min(SW - 160, stageX))) + 'px';
  el.style.top = Math.round(stageY) + 'px';
  $('fx').appendChild(el);
  setTimeout(() => el.remove(), 980);
}
// Juicy GPU-only Snap Shockwave Ring + Radial Sparkles (strict particle cap <= 18, auto-cleaned!)
function snapFx(stageX, stageY, color = '#FFE066', count = 6) {
  if (REDUCED) return;
  const fx = $('fx'); if (!fx || fx.childElementCount > 18) return;
  const ring = document.createElement('i');
  ring.className = 'snapRing';
  ring.style.left = Math.round(stageX) + 'px'; ring.style.top = Math.round(stageY) + 'px';
  ring.style.setProperty('--rc', color);
  fx.appendChild(ring);
  setTimeout(() => ring.remove(), 400);
  const n = Math.min(8, count);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    const d = 56 + Math.random() * 44;
    const sp = document.createElement('i');
    sp.className = 'snapSpark';
    sp.style.left = Math.round(stageX) + 'px'; sp.style.top = Math.round(stageY) + 'px';
    sp.style.setProperty('--sc', i % 2 ? '#FFFBE6' : color);
    sp.style.setProperty('--tx', Math.round(Math.cos(a) * d) + 'px');
    sp.style.setProperty('--ty', Math.round(Math.sin(a) * d) + 'px');
    fx.appendChild(sp);
    setTimeout(() => sp.remove(), 480);
  }
}

// Special Socket Mechanics: Golden Coin Sockets, Color Keyholes & Crystal Ice Sockets (w/ 3D Snowflake Emblem!)
const specials = new Map();   // cellIdx -> { type: 'coin'|'keyhole'|'ice', x, y, mesh, subMesh?, pieceId?, active }
const icePrismGeo = new THREE.OctahedronGeometry(1, 0);
const iceDomeMat = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(42, 36, 4, 64, 64, 62);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.35, '#D8F8FF'); g.addColorStop(0.75, '#7DE4FF'); g.addColorStop(1, '#2B9EE6');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshMatcapMaterial({ matcap: t, transparent: true, opacity: 0.78 });
})();
const iceSnowMat = (() => {
  const t = loader.load('sprites/ic-freeze-3d.webp');
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
})();
const coinSpriteMat = (() => {
  const t = loader.load('sprites/coin.webp');
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.78, depthWrite: false });
})();
function makeRingTex(hex) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  // Crisp high-contrast keyhole inlay ring + inner diamond so every color reads cleanly on green/coral/pink/hex sockets
  x.globalAlpha = 0.92;
  x.beginPath(); x.arc(64, 64, 46, 0, Math.PI * 2); x.lineWidth = 10; x.strokeStyle = hex; x.stroke();
  x.globalAlpha = 0.85;
  x.beginPath(); x.arc(64, 64, 46, 0, Math.PI * 2); x.lineWidth = 3; x.strokeStyle = '#FFFFFF'; x.stroke();
  x.save(); x.translate(64, 64); x.rotate(Math.PI / 4);
  x.globalAlpha = 0.65;
  x.fillStyle = hex; x.fillRect(-12, -12, 24, 24);
  x.globalAlpha = 0.95;
  x.strokeStyle = '#FFFFFF'; x.lineWidth = 3.5; x.strokeRect(-12, -12, 24, 24);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function syncSpecialsPos() {
  for (const sp of specials.values()) {
    if (sp.mesh) sp.mesh.position.set(GX0 + sp.x * DX, -(GY0 + GAP + sp.y * DY), sp.type === 'ice' ? RB * 0.65 : 2.2);
    if (sp.subMesh) sp.subMesh.position.set(GX0 + sp.x * DX, -(GY0 + GAP + sp.y * DY), RB * 1.35);
  }
}
let specialsPulseIv = null;
const specialsPulseTms = new Set();
function stopSpecialsPulse() {
  if (specialsPulseIv) { clearInterval(specialsPulseIv); specialsPulseIv = null; }
  for (const t of specialsPulseTms) clearTimeout(t);
  specialsPulseTms.clear();
}
function pulseOneSpecial(sp) {
  if (!sp || !sp.active || !sp.mesh) return;
  tween(950, (_, t) => {
    if (!sp.active || !sp.mesh) return;
    const p = Math.sin(t * Math.PI);
    if (sp.type === 'coin') {
      sp.mesh.scale.setScalar(RB * 0.56 * (1 + 0.09 * p));
      sp.mesh.material.opacity = 0.46 + 0.24 * p;
    } else if (sp.type === 'keyhole') {
      sp.mesh.scale.setScalar(RB * 0.72 * (1 + 0.09 * p));
      sp.mesh.material.opacity = 0.54 + 0.26 * p;
    } else if (sp.type === 'ice') {
      sp.mesh.scale.set(RB * 0.96 * (1 + 0.06 * p), RB * 0.96 * (1 + 0.06 * p), RB * 0.62);
      if (sp.subMesh) sp.subMesh.scale.setScalar(RB * 0.78 * (1 + 0.07 * p));
    }
    sceneDirty = true;
  }, k => k);
}
function startSpecialsPulse() {
  // Strictly 0 idle WebGL draws/sec: special sockets stay crisp and static when board is untouched.
  stopSpecialsPulse();
}
function clearSpecials() {
  stopSpecialsPulse();
  for (const sp of specials.values()) {
    if (sp.mesh) scene.remove(sp.mesh);
    if (sp.subMesh) scene.remove(sp.subMesh);
  }
  specials.clear();
}
function removeSpecialVisual(sp) {
  if (sp.mesh) { scene.remove(sp.mesh); sp.mesh = null; }
  if (sp.subMesh) { scene.remove(sp.subMesh); sp.subMesh = null; }
}
function initSpecials() {
  clearSpecials();
  if (COACH || !puzzle) return;
  const freeSol = puzzle.solution.filter(p => !placed[p.id]);
  if (freeSol.length < 2) return;
  const rng = mulberry32(seedFor(D_SEL, LEVEL) ^ 0x51A7E11);
  // Build candidate open cells mapped to their solution piece id
  const openCells = [];
  for (const p of freeSol) {
    for (const [cx, cy] of p.cells) {
      const x = p.ox + cx, y = p.oy + cy, idx = y * COLS + x;
      if (!board[idx]) openCells.push({ idx, x, y, pid: p.id });
    }
  }
  const pickOrder = shuffled(openCells, rng);
  const usedIdx = new Set();

  // 1) Golden Coin Sockets (2 sockets on Level 2+, Medium+, Hard+, Expert+, Shaped & Daily!)
  if (DAILY || LEVEL >= 2 || D_SEL !== 'easy') {
    let added = 0;
    for (const c of pickOrder) {
      if (added >= 2) break;
      if (usedIdx.has(c.idx)) continue;
      usedIdx.add(c.idx);
      const m = new THREE.Mesh(shadowGeo, coinSpriteMat.clone());
      m.scale.setScalar(RB * 0.56); m.renderOrder = 1;
      scene.add(m);
      specials.set(c.idx, { type: 'coin', x: c.x, y: c.y, mesh: m, active: true });
      added++;
    }
  }
  // 2) Color Keyhole Socket (1 glowing color-hint crystal socket on Level 3+ or Medium/Hard/Expert/Shaped!)
  if (!DAILY && (LEVEL >= 3 || D_SEL !== 'easy')) {
    for (const c of pickOrder) {
      if (usedIdx.has(c.idx)) continue;
      usedIdx.add(c.idx);
      const kMat = new THREE.MeshBasicMaterial({ map: makeRingTex(PIECE_HEX[c.pid] || '#FFE85C'), transparent: true, opacity: 0.90, depthWrite: false });
      const m = new THREE.Mesh(shadowGeo, kMat);
      m.scale.setScalar(RB * 0.76); m.renderOrder = 1;
      scene.add(m);
      specials.set(c.idx, { type: 'keyhole', x: c.x, y: c.y, pid: c.pid, mesh: m, active: true });
      break;
    }
  }
  // 3) Shatterable Crystal Ice Sockets (faceted octahedron crystal + 3D snowflake emblem!)
  if (!DAILY && freeSol.length >= 3 && (LEVEL >= 4 || D_SEL !== 'easy')) {
    const wantIce = (D_SEL === 'hard' || D_SEL === 'expert' || LEVEL >= 10) ? 2 : 1;
    let added = 0;
    const icePieces = new Set();
    for (const c of pickOrder) {
      if (added >= wantIce) break;
      if (usedIdx.has(c.idx) || icePieces.has(c.pid)) continue;
      const hasFreeAdj = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => {
        const nx = c.x + dx, ny = c.y + dy;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return false;
        const hit = openCells.find(q => q.x === nx && q.y === ny);
        return hit && hit.pid !== c.pid && !icePieces.has(hit.pid);
      });
      if (!hasFreeAdj) continue;
      usedIdx.add(c.idx); icePieces.add(c.pid);
      const m = new THREE.Mesh(icePrismGeo, iceDomeMat);
      m.scale.set(RB * 0.82, RB * 0.82, RB * 0.54); m.rotation.z = Math.PI / 8; m.renderOrder = 2;
      const sn = new THREE.Mesh(shadowGeo, iceSnowMat);
      sn.scale.setScalar(RB * 0.68); sn.renderOrder = 3;
      scene.add(m); scene.add(sn);
      specials.set(c.idx, { type: 'ice', x: c.x, y: c.y, mesh: m, subMesh: sn, active: true });
      added++;
    }
  }
  syncSpecialsPos();
  startSpecialsPulse();
  sceneDirty = true;
}
function hasActiveIce(cells, ox, oy) {
  for (const [cx, cy] of cells) {
    const sp = specials.get((oy + cy) * COLS + ox + cx);
    if (sp && sp.type === 'ice' && sp.active) return sp;
  }
  return null;
}
function triggerSocketMechanics(id, cells, ox, oy) {
  let coinsWon = 0, shattered = 0, keyholeHit = false;
  const covered = new Set();
  for (const [cx, cy] of cells) {
    const x = ox + cx, y = oy + cy, idx = y * COLS + x;
    covered.add(idx);
    const sp = specials.get(idx);
    if (!sp || !sp.active) continue;
    if (sp.type === 'coin') {
      sp.active = false; removeSpecialVisual(sp);
      coinsWon += 5;
      STORE.addCoins(5);
      SFX.coin && SFX.coin();
      const px = GX0 + x * DX, py = sy(GY0 + y * DY);
      for (let i = 0; i < 6; i++) glint(px + (Math.random() - 0.5) * 34, py + (Math.random() - 0.5) * 34);
      floatPop(px, py - 24, '+10 🪙');
    } else if (sp.type === 'keyhole') {
      sp.active = false; removeSpecialVisual(sp);
      if (sp.pid === id) {
        keyholeHit = true;
        STORE.addCoins(10);
        if (!DAILY && !ZEN) timeLeft += 8;
        SFX.keyhole && SFX.keyhole();
        const px = GX0 + x * DX, py = sy(GY0 + y * DY);
        for (let i = 0; i < 10; i++) glint(px + (Math.random() - 0.5) * 52, py + (Math.random() - 0.5) * 52);
        floatPop(px, py - 26, '💎 +20 & +8s!');
      }
    }
  }
  // Shatter any Ice Socket orthogonally adjacent to the newly seated piece!
  for (const [cx, cy] of cells) {
    const x = ox + cx, y = oy + cy;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
      const sp = specials.get(ny * COLS + nx);
      if (sp && sp.type === 'ice' && sp.active) {
        sp.active = false; removeSpecialVisual(sp);
        shattered++;
        const px = GX0 + nx * DX, py = sy(GY0 + ny * DY);
        for (let i = 0; i < 10; i++) glint(px + (Math.random() - 0.5) * 56, py + (Math.random() - 0.5) * 56);
        floatPop(px, py - 22, '❄️ CRACK!');
      }
    }
  }
  // Safety guard: never allow the final remaining piece to stay iced
  const remLoose = puzzle.solution.filter(q => !placed[q.id]).length;
  if (remLoose <= 1) {
    for (const sp of specials.values()) if (sp.type === 'ice' && sp.active) {
      sp.active = false; removeSpecialVisual(sp);
      shattered++;
    }
  }
  if (shattered) {
    SFX.shatter && SFX.shatter();
    catSay('cheer', '❄️ Nice crack!');
  } else if (keyholeHit) {
    catSay('cheer', '💎 Perfect match!');
  } else if (coinsWon) {
    catSay('cheer', `+${coinsWon} Coins! 🪙`);
  }
  if (coinsWon || keyholeHit || shattered) { NATIVE.save && NATIVE.save(); sceneDirty = true; }
}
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
  const glow = !placed[u.id] && u.id === sel && !drag && !done;
  const pulse = 0;
  const sig = `${u.x.toFixed(1)},${u.y.toFixed(1)},${u.s.toFixed(3)},${u.lift.toFixed(1)},${u.squash ? 1 : 0},${glow ? 1 : 0},${pulse}`;
  if (u._sig === sig) return false;
  u._sig = sig;
  g.position.set(u.x, -u.y, RB + 4 + u.lift * 3);
  if (!u.squash) g.scale.setScalar(u.s);
  g.updateMatrixWorld(true);
  const L = u.lift, sm = u.shMat;
  if (sm.userData.glow !== glow) { sm.userData.glow = glow; sm.map = glow ? glowTex : shadowTex; sm.needsUpdate = true; }
  const isLid = !placed[u.id] && L < 1;
  sm.opacity = glow ? 0.92 : (isLid ? 0.94 : (0.72 - Math.min(0.42, L * 0.014)));
  const shScale = glow ? RB * u.s * 1.48 : RB * u.s * ((isLid ? 1.32 : 1.12) + L * 0.008);
  const shZ = glow ? RB * 0.5 : (L > 6 ? RB * 2 + 6 + L : 0.5);
  const shDx = glow ? 0 : (isLid ? 2.5 : 1.5) + L * 0.6, shDy = glow ? 0 : (isLid ? -6.5 : -3.5) - L * 1.1;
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
// Shape-aware interior bounds of the mirrored lid cavity (yLocal in 0..463 of case-lid-*.webp)
function lidBounds(yLocal) {
  if (SHAPE === 'tri5') {
    const t = Math.max(0, Math.min(1, (yLocal - 156) / 228));
    return { y0: 158, y1: 382, hw: 288 * (1 - t) + 84 * t };
  }
  if (SHAPE === 'hex5') {
    const d = Math.min(1, Math.abs(yLocal - 251) / 148);
    return { y0: 112, y1: 390, hw: 310 * (1 - d) + 194 * d };
  }
  if (SHAPE === 'heart5') {
    const hw = yLocal <= 278
      ? 162 + 156 * Math.max(0, Math.min(1, (yLocal - 106) / 172))
      : 318 - 54 * Math.max(0, Math.min(1, (yLocal - 278) / 96));
    return { y0: 108, y1: 376, hw };
  }
  return { y0: TRAY.y0 - CUT_A, y1: TRAY.y1 - CUT_A, hw: (TRAY.x1 - TRAY.x0) / 2 };
}
function packRows(ids, s, rowWidths) {
  const gx = 16 * s + 5, gy = 12 * s + 4, rows = [];
  const items = ids.map(id => { const c = orient[id], ex = Math.max(...c.map(q => q[0])), ey = Math.max(...c.map(q => q[1])), [mx, my] = centroid(c);
    return { id, w: (ex + 1) * DX * s, h: (ey + 1) * DY * s, cx: (mx - ex / 2) * DX * s, cy: (my - ey / 2) * DY * s }; });
  let row = null;
  const maxW = idx => Array.isArray(rowWidths) ? rowWidths[Math.min(idx, rowWidths.length - 1)] : rowWidths;
  for (const it of items) {
    if (!row || row.w + it.w + (row.items.length ? gx : 0) > maxW(rows.length - 1)) {
      row = { w: 0, h: 0, items: [] }; rows.push(row);
    }
    row.w += (row.items.length ? gx : 0) + it.w; row.h = Math.max(row.h, it.h); row.items.push(it);
  }
  return { rows, gx, gy };
}
function shapedFits(rows, pk, s, yMinA, yMaxA) {
  const TT = rows.reduce((a, r) => a + r.h, 0) + pk.gy * (rows.length - 1);
  if (TT > yMaxA - yMinA) return false;
  const yStart = SHAPE === 'tri5' ? yMinA + Math.min(18, (yMaxA - yMinA - TT) * 0.22)
    : SHAPE === 'heart5' ? yMinA + (yMaxA - yMinA - TT) * 0.52
    : (yMinA + yMaxA) / 2 - TT / 2;
  let y = yStart;
  const rad = RB * s + 4;
  // Classic lid inner rounded-rect bounds (respecting the 84px curved corners & inner bevel!)
  const rx0 = TRAY.x0 + 14, rx1 = TRAY.x1 - 14, ry0 = TRAY.y0 + 10, ry1 = TRAY.y1 - 10, rc = 56;
  for (const r of rows) {
    let x = ART_W / 2 - r.w / 2;
    for (const it of r.items) {
      const px = x + it.w / 2 + it.cx, py = y + r.h / 2 + it.cy;
      const cells = orient[it.id], [mx, my] = centroid(cells);
      for (const [cx, cy] of cells) {
        const bx = px + (cx - mx) * DX * s, by = py + (cy - my) * DY * s;
        if (SHAPED_11X5) {
          const yLoc = by - CUT_A;
          const b = lidBounds(yLoc);
          if (yLoc - rad < b.y0 || yLoc + rad > b.y1) return false;
          if (Math.abs(bx - ART_W / 2) + rad > b.hw) return false;
        } else {
          if (bx - rad < rx0 || bx + rad > rx1 || by - rad < ry0 || by + rad > ry1) return false;
          // Rounded-corner circle distance check
          const qx = bx < rx0 + rc ? (rx0 + rc) - bx : bx > rx1 - rc ? bx - (rx1 - rc) : 0;
          const qy = by < ry0 + rc ? (ry0 + rc) - by : by > ry1 - rc ? by - (ry1 - rc) : 0;
          if (qx > 0 && qy > 0 && Math.hypot(qx, qy) + rad > rc) return false;
        }
      }
      x += it.w + pk.gx;
    }
    y += r.h + pk.gy;
  }
  return true;
}
function layoutTray() {
  const ids = puzzle.solution.map(p => p.id).filter(id => !placed[id]);
  const lb = lidBounds(240);
  const yMinA = SHAPED_11X5 ? CUT_A + lb.y0 : TRAY.y0 + 10;
  const yMaxA = SHAPED_11X5 ? CUT_A + lb.y1 : TRAY.y1 - 10;
  const rwChoices = SHAPE === 'tri5'
    ? [[520, 340, 210], [440, 320, 200], [360, 290, 200], [310, 260, 190]]
    : SHAPE === 'hex5' ? [[470, 560, 440], [520, 560, 420]]
    : SHAPE === 'heart5' ? [[420, 580, 460], [380, 560, 440], [500, 560, 420]]
    : [TRAY.x1 - TRAY.x0 - 28];
  const widthOf = id => Math.max(...orient[id].map(q => q[0])) + 1;
  const idOrders = SHAPED_11X5 && ids.length > 3
    ? [ids, [...ids].sort((a, b) => widthOf(b) - widthOf(a)), [...ids].sort((a, b) => widthOf(a) - widthOf(b))]
    : [ids];
  let best = null;
  // Never paginate with arrows: find the largest crisp single-page packing that clears every lid bevel & corner!
  for (const ord of idOrders) {
    for (const rowW of rwChoices) {
      for (let s = 0.96; s >= 0.42 - 1e-9; s -= 0.02) {
        if (best && s <= best.s + 1e-6) break;
        const pk = packRows(ord, s, rowW);
        if (shapedFits(pk.rows, pk, s, yMinA, yMaxA)) {
          best = { s, pk, rows: pk.rows };
          break;
        }
      }
    }
  }
  if (!best) {
    const pk = packRows(ids, 0.42, rwChoices[0]);
    best = { s: 0.42, pk, rows: pk.rows };
  }
  const { s, pk, rows } = best;
  traySc = s; slots = {}; pageOf = {}; pages = 1; page = 0;
  const TT = rows.reduce((a, r) => a + r.h, 0) + pk.gy * (rows.length - 1);
  const yArt = SHAPE === 'tri5' ? yMinA + Math.min(18, Math.max(0, (yMaxA - yMinA - TT) * 0.22))
    : SHAPE === 'heart5' ? yMinA + Math.max(0, (yMaxA - yMinA - TT) * 0.52)
    : (yMinA + yMaxA) / 2 - TT / 2;
  let y = yArt + TGAP;
  for (const r of rows) {
    let x = ART_W / 2 - r.w / 2;
    for (const it of r.items) { slots[it.id] = [x + it.w / 2 + it.cx, y + r.h / 2 + it.cy]; pageOf[it.id] = 0; x += it.w + pk.gx; }
    y += r.h + pk.gy;
  }
  const pg = $('pager'); if (pg) pg.style.display = 'none';
}
function turnPage() {}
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
  // 6 locked (6 pieces to place) = approachable Medium (~45-90s) so players actually finish & build streaks
  puzzle = DAILY ? newPuzzle(6, seedFor('noodlepop-daily', DAILY_DATE), 'classic') : newPuzzle(lockedFor(D_SEL, LEVEL), seedFor(D_SEL, LEVEL), SHAPE);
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
  initSpecials();
  const eqCat = STORE.equipped('cat');
  if ($('deskCatImg') && eqCat && eqCat.img) $('deskCatImg').src = eqCat.img;
  reseat();
  let _st = 1; try { _st = (parseInt(sessionStorage.getItem('np_step') || '0', 10) || 0) + 1; sessionStorage.setItem('np_step', String(_st)); } catch (e) {}
  NATIVE.track('screen_view', { screen: DAILY ? 'play_daily' : 'play', from: 'menu', step: _st });
  NATIVE.track('level_start', { mode: COACH ? 'tutorial' : DAILY ? 'daily' : 'level', difficulty: D_SEL, level: DAILY ? 0 : LEVEL, resumed: resumed ? 1 : 0 });
  // intro: the case opens, then the loose pieces pop into the lid one after another
  const deal = Object.keys(slots).map(id => { const u = pieces[id].userData, s1 = u.s; u.s = 0.001; return [u, s1]; });
  busy = true; setLid(1); $('lidWrap').classList.add('over');
  const ready = new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));
  for (const id in pieces) { const bs = ballSrc(id); if (bs) FX.preload(bs); }
  // The table is on screen from the first frame. The case and controls fade in only once the heavy work is done
  // (pictures loaded, 3D shaders compiled, first board drawn), so the fade gets all its frames instead of popping;
  // the lid opens only after the fade has finished.
  const built = ready.then(() => { try { renderer.compile(scene, camera); renderer.render(scene, camera); } catch (e) {} return PAGE.frames(2); });
  const shown = Promise.race([built, new Promise(r => setTimeout(r, 2500))]).then(() => PAGE.enter(300));
  shown.then(() => new Promise(r => setTimeout(r, 120))).then(async () => {
    await moveLid(0, 620);
    deal.forEach(([u, s1], i) => setTimeout(() => SFX.pop() || tween(420, k => { u.s = s1 * k; u.lift = (1 - k) * 12; }, ease.back), i * 60));
    busy = false;
    // Royal Match Win-Streak Bonus + Pre-Level Armed Boosters!
    const armed = !DAILY && !COACH && !resumed && typeof STORE.getArmed === 'function' ? STORE.getArmed() : {};
    if (typeof STORE.setArmed === 'function') STORE.setArmed({});
    let armedFreezeOn = false, armedMagnetOn = false;
    if (armed && armed.freeze && freezes > 0 && !ZEN) {
      freezes = STORE.useFreeze();
      frozenLeft = Math.min(40, frozenLeft + 20);
      timeLeft += 15;
      armedFreezeOn = true;
      NATIVE.track('freeze_used', { difficulty: D_SEL, level: LEVEL, armed: 1 });
    }
    if (armed && armed.magnet && magnets > 0) {
      magnets = STORE.useMagnet();
      armedMagnetOn = true;
      NATIVE.track('booster_magnet', { difficulty: D_SEL, level: LEVEL, armed: 1 });
    }
    const ws = !DAILY && !COACH && !resumed && typeof STORE.winStreak === 'function' ? STORE.winStreak() : 0;
    const perks = ws >= 1 && typeof STORE.streakPerks === 'function' ? STORE.streakPerks(ws) : null;
    if (perks && perks.tier >= 1 && !ZEN && perks.extraSec) timeLeft += perks.extraSec;
    const looseNow = puzzle.solution.filter(q => !placed[q.id]);
    const grantCount = Math.min(((perks && perks.freePieces) || 0) + (armedMagnetOn ? 1 : 0), Math.max(0, looseNow.length - 1));
    if (grantCount > 0) {
      setTimeout(async () => {
        if (done) return;
        busy = true;
        const msg = armedFreezeOn && armedMagnetOn ? '❄️ Freeze + 🧲 Magnet Armed!'
          : armedMagnetOn ? '🧲 Armed Magnet! +1 Piece Placed!'
          : `🔥 ${ws}× Streak Bonus! ${perks.label}`;
        showStreakToast(msg);
        for (let bi = 0; bi < grantCount; bi++) {
          const p = puzzle.solution.find(q => !placed[q.id] && !hasActiveIce(q.cells, q.ox, q.oy)) || puzzle.solution.find(q => !placed[q.id]);
          if (!p) break;
          for (const [cx, cy] of p.cells) {
            const sp = specials.get((p.oy + cy) * COLS + p.ox + cx);
            if (sp && sp.type === 'ice' && sp.active) { sp.active = false; removeSpecialVisual(sp); }
          }
          orient[p.id] = p.cells; setBalls(pieces[p.id], p.cells);
          setCells(board, p.cells, p.ox, p.oy, p.id);
          placed[p.id] = { cells: p.cells, ox: p.ox, oy: p.oy, locked: false };
          pieces[p.id].userData.lift = 24;
          await seat(pieces[p.id], p.cells, p.ox, p.oy, 360);
          triggerSocketMechanics(p.id, p.cells, p.ox, p.oy);
        }
        busy = false; settleTray(); updateHud();
      }, 420);
    } else if (armedFreezeOn) {
      showStreakToast('❄️ Armed Freeze! 20s Frozen + 15s');
    } else if (perks && perks.tier >= 1) {
      showStreakToast(`🔥 ${ws}× Streak Bonus! +${perks.extraSec}s`);
    }
    updateHud();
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
  // (the glints are a picture now, sprites/glint.webp, so they need no warm-up: decoding it is enough)
  for (const s of ['sprites/ic-star.webp', 'sprites/badge.webp', 'sprites/panel.webp', 'sprites/glint.webp']) { const im = new Image(); im.src = s; im.decode && im.decode().catch(() => {}); }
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
const overLid = (y, x) => WIDE ? x < BX + 20 && y > TRAY.y0 - 60 + TGAP && y < TRAY.y1 + 60 + TGAP : y < sy(TRAY.y1 + 14);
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
      pp = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, t0: performance.now(), inLid: overLid(py, px) && !(hit && hit.id === drag.id), holdFired: false, timer: 0 };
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
    if (canPlace(board, d.cells, ox, oy) && !hasActiveIce(d.cells, ox, oy)) return { ok: true, ox, oy, pos };
  }
  return { ok: false, near: fx > -0.8 && fx < COLS - 0.2 && fy > -0.8 && fy < ROWS - 0.2, ox: gx - d.grab[0], oy: gy - d.grab[1], pos };
}
function moveDrag(cx, cy) {
  const t = dragTarget(cx, cy), u = drag.g.userData;
  u.x += (t.pos[0] - u.x) * 0.6; u.y += (t.pos[1] - u.y) * 0.6;   // a little lag = weight
  if ($('deskCat')) {
    const lean = Math.max(-10, Math.min(10, (u.x - ART_W / 2) * 0.025));
    $('deskCat').style.transform = `translateX(${lean.toFixed(1)}px) rotate(${(lean * 0.45).toFixed(1)}deg)`;
  }
  if (t.ok) showGhost(drag.id, drag.cells, t.ox, t.oy, true); else if (t.near) showGhost(drag.id, drag.cells, t.ox, t.oy, false); else clearGhosts();
}
async function endDrag(cx, cy) {
  const d = drag, t = dragTarget(cx, cy), u = d.g.userData;
  clearGhosts(); gest = null;
  if ($('deskCat')) $('deskCat').style.transform = '';
  if (t.ok) {
    drag = null; tip(false);
    setCells(board, d.cells, t.ox, t.oy, d.id); placed[d.id] = { cells: d.cells, ox: t.ox, oy: t.oy, locked: false };
    sel = null; busy = true; lastSnapAt = performance.now();
    await seat(d.g, d.cells, t.ox, t.oy, 190);
    triggerSocketMechanics(d.id, d.cells, t.ox, t.oy);
    busy = false; settleTray(); updateHud(); checkWin();
  } else if (overLid(u.y, u.x)) returnHome();
  else {
    const iced = hasActiveIce(d.cells, t.ox, t.oy);
    if (iced) { SFX.deny(); catSay('oops', '❄️ Shatter nearby!'); }
    else if (t.near) { catSay('oops', 'Hmm? Try turning!'); }
    park();
  }
}
// nowhere to seat: the piece hovers where it was let go and waits for the next touch
function park() {
  const d = drag, u = d.g.userData;
  d.parked = true; d.pointerId = null; d.rel = null;
  const x1 = Math.max(70, Math.min(SW - 70, u.x)), y1 = Math.min(u.y, parseFloat($('actions').style.top) - 70), x0 = u.x, y0 = u.y;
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
// drop into the sockets, then a soft squash-and-settle + outward neighbor ripple + musical combo!
async function seat(g, cells, ox, oy, ms) {
  const u = g.userData, a = { x: u.x, y: u.y, s: u.s, lift: u.lift }, [bx, by] = boardXY(cells, ox, oy);
  await tween(ms, k => { u.x = a.x + (bx - a.x) * k; u.y = a.y + (by - a.y) * k; u.s = a.s + (1 - a.s) * k; u.lift = a.lift * (1 - k * k); }, ease.out);
  SFX.place();
  // Pentatonic Combo Escalation + Pop Fever!
  const now = performance.now();
  if (now - lastComboAt < 8500) comboCount++; else comboCount = 1;
  lastComboAt = now;
  snapFx(bx, by, PIECE_HEX[g.userData.id] || '#FFE066', comboCount >= 3 ? 8 : 6);
  if (SFX.combo) SFX.combo(comboCount);
  if (comboCount >= 3) {
    feverUntil = now + 7000;
    if ($('feverGlow')) $('feverGlow').classList.add('on');
    STORE.addCoins(2);
    const praise = comboCount >= 5 ? '👑 LEGENDARY!' : comboCount === 4 ? '⚡ AWESOME!' : '🔥 GREAT!';
    floatPop(bx, by - 32, `${praise} ${comboCount}× +5`);
    catSay('cheer', `${praise} ${comboCount}×`, true);
    if (typeof NATIVE !== 'undefined') NATIVE.haptic(comboCount >= 5 ? 'success' : 'heavy');
  } else if (comboCount === 2) {
    floatPop(bx, by - 26, '✨ NICE! 2×');
    catSay('cheer', '✨ 2× Combo!');
    if (typeof NATIVE !== 'undefined') NATIVE.haptic('medium');
  }
  // Tactile outward spring-wave ripple across neighboring seated beads!
  if (!REDUCED) {
    for (const oid in placed) {
      if (oid === u.id) continue;
      const og = pieces[oid]; if (!og) continue;
      og.children.forEach(b => {
        b.getWorldPosition(_v);
        const dist = Math.hypot(_v.x - bx, -_v.y - by) / DX;
        if (dist > 0.2 && dist <= 3.6) {
          setTimeout(() => {
            if (done) return;
            tween(220, k => b.scale.setScalar(RB * (1 + Math.sin(k * Math.PI) * 0.14 * (1 - dist / 4.2))), ease.out);
            sceneDirty = true;
          }, Math.round(dist * 32));
        }
      });
    }
  }
  u.squash = true;
  await tween(320, k => {
    // Crisp Pixar squash-and-stretch impact settle (compress wide -> spring tall -> settle!)
    const sx = k < 0.32 ? 1 + (k / 0.32) * 0.16 : k < 0.68 ? 1.16 - ((k - 0.32) / 0.36) * 0.22 : 0.94 + ((k - 0.68) / 0.32) * 0.06;
    const sy = k < 0.32 ? 1 - (k / 0.32) * 0.12 : k < 0.68 ? 0.88 + ((k - 0.32) / 0.36) * 0.18 : 1.06 - ((k - 0.68) / 0.32) * 0.06;
    g.scale.set(sx, sy, 1);
    u.lift = Math.sin(k * Math.PI) * 3.5 * (1 - k);
  }, k => k);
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
  let id = drag ? drag.id : sel;
  if (!id && !done) {
    // Auto-select the first visible unplaced piece in the lid so Turn/Flip feel instantly alive!
    const pick = Object.keys(slots).find(k => !placed[k]);
    if (pick) { sel = pick; id = pick; updateHud(); }
  }
  if (!id || placed[id]) return;
  const g = pieces[id], u = g.userData; spinning = true;
  const [cells, grab] = xform(orient[id], kind, drag ? drag.grab : null);
  orient[id] = cells; setBalls(g, cells);
  if (drag) {
    const [mx, my] = centroid(cells);
    if (!drag.rel && drag.last) drag.rel = { dx: u.x - drag.last[0], dy: u.y - drag.last[1] };   // the piece stays put under the hand
    drag.cells = cells; drag.grab = grab; drag.offX = (grab[0] - mx) * DX; drag.offY = (grab[1] - my) * DY; clearGhosts();
  }
  if (kind === 'rot') SFX.turn(); else SFX.flip();
  const s0 = u.s, l0 = u.lift, ax = kind === 'rot' ? 'z' : kind === 'flipH' ? 'y' : 'x', a0 = kind === 'rot' ? Math.PI / 2 : Math.PI, hop = kind === 'rot' ? 12 : 20;
  await tween(kind === 'rot' ? 230 : 320, k => {
    const arc = Math.sin(k * Math.PI);
    const pop = k < 0.45 ? 1 + (k / 0.45) * 0.15 : k < 0.78 ? 1.15 - ((k - 0.45) / 0.33) * 0.19 : 0.96 + ((k - 0.78) / 0.22) * 0.04;
    g.rotation[ax] = a0 * (1 - k);
    u.lift = l0 + arc * hop;
    u.s = s0 * pop;
  }, ease.inOut);
  g.rotation.set(0, 0, 0); u.lift = l0; u.s = s0; spinning = false;
  if (!drag) settleTray(); else saveGame();
}
$('pgL').onclick = () => turnPage(-1); $('pgR').onclick = () => turnPage(1);
const pulseCls = (el, cls, ms = 420) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };
$('rot').onclick = () => { pulseCls($('rot'), 'tapSquash', 260); pulseCls($('rot'), 'icSpin', 300); spin('rot'); };
$('flip').onclick = () => { pulseCls($('flip'), 'tapSquash', 260); pulseCls($('flip'), 'icFlip', 320); spin('flipH'); };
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
  pulseCls($('reset'), 'spinCCW', 480);
  if (busy || done || !loaded) return;
  clearBoosterVfx();
  busy = true; returnHome(); sel = null; tip(false); updateHud();
  hideLoose();                                   // lid pieces drop out of sight before the lid comes down
  await moveLid(1, 420);
  SFX.rattle(); shakeCase();
  // behind the closed lid: every piece back into the lid in its starting turn, and a full clock
  for (const id of Object.keys(placed)) liftOff(id);
  for (const p of puzzle.solution) if (!placed[p.id]) { orient[p.id] = startOrient(p.id); setBalls(pieces[p.id], orient[p.id]); }
  if (!DAILY) { timeLeft = levelTime(); used = 0; _prevStarLost = [false, false, false]; }   // the daily's clock keeps running through a reset: no free restarts on the best time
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
  $('adCoins').style.display = canCoins ? '' : 'none';
  $('adBuy').style.display = price ? '' : 'none';
  $('adCoinsLbl').textContent = String(p);
  if (price) $('adBuyLbl').textContent = `15 · ${price}`;
  $('adTxt').textContent = canAd ? T('adOffer') : canCoins ? T('hintCoinOffer', { p }) : T('hintBuyOffer');
  $('adAsk').classList.add('on');
}
function closeHintAsk() { hintAsking = false; $('adAsk').classList.remove('on'); }
$('hint').onclick = async () => {
  pulseCls($('hint'), 'tapSquash', 260);
  if (busy || done) return;
  if (hints <= 0) { openHintAsk(); return; }
  returnHome();
  const p = puzzle.solution.find(q => !placed[q.id] || placed[q.id].ox !== q.ox || placed[q.id].oy !== q.oy || keyOf(placed[q.id].cells) !== keyOf(q.cells));
  if (!p) return;
  liftOff(p.id);
  for (const [cx, cy] of p.cells) {
    const idx = (p.oy + cy) * COLS + p.ox + cx;
    const o = board[idx]; if (o && o !== '#') liftOff(o);
    const sp = specials.get(idx); if (sp && sp.type === 'ice' && sp.active) { sp.active = false; removeSpecialVisual(sp); }
  }
  orient[p.id] = p.cells; setBalls(pieces[p.id], p.cells);
  setCells(board, p.cells, p.ox, p.oy, p.id); placed[p.id] = { cells: p.cells, ox: p.ox, oy: p.oy, locked: false };
  hints = STORE.useHint(); sel = null; busy = true; lastSnapAt = performance.now(); updateHud();
  const g = pieces[p.id], u = g.userData; u.lift = 26;
  const hDest = boardCenterOf(p.cells, p.ox, p.oy);
  playBoosterBeam('hint', $('hint'), hDest.x, hDest.y);
  showBoosterSplash('sprites/fx-hint-spark.webp', 480);
  await seat(g, p.cells, p.ox, p.oy, 520);
  snapFx(hDest.x, hDest.y, '#FFE45E', 10);
  triggerSocketMechanics(p.id, p.cells, p.ox, p.oy);
  busy = false; settleTray(); updateHud(); checkWin();
};

let _activeSplash = null, _activeSplashTm = 0, _activeBeamCv = null;
function clearBoosterVfx() {
  clearTimeout(_activeSplashTm); _activeSplashTm = 0;
  if (_activeSplash && _activeSplash.parentNode) _activeSplash.remove();
  _activeSplash = null;
  if (_activeBeamCv && _activeBeamCv.parentNode) _activeBeamCv.remove();
  _activeBeamCv = null;
  if ($('stage')) $('stage').classList.remove('omniShake');
}
function showBoosterSplash(src, widthPx = 580) {
  clearTimeout(_activeSplashTm);
  if (_activeSplash && _activeSplash.parentNode) { _activeSplash.remove(); _activeSplash = null; }
  _activeSplashTm = setTimeout(() => {
    const st = $('stage'); if (!st || done) return;
    const im = document.createElement('img');
    im.src = src;
    im.className = 'freezeSplash';
    if (widthPx) im.style.width = widthPx + 'px';
    st.appendChild(im);
    _activeSplash = im;
    setTimeout(() => {
      if (im.parentNode) im.remove();
      if (_activeSplash === im) _activeSplash = null;
    }, 940);
  }, 145);
}

function boardCenterOf(cells, ox, oy) {
  const [x, y] = boardXY(cells, ox, oy);
  return { x, y };
}

function stagePtOf(el) {
  const st = $('stage');
  if (!el || !st) return { x: 376, y: 1200 };
  const sr = st.getBoundingClientRect(), er = el.getBoundingClientRect();
  const sc = sr.width / SW || 1;
  return { x: (er.left + er.width / 2 - sr.left) / sc, y: (er.top + er.height / 2 - sr.top) / sc };
}

function playBoosterBeam(kind, fromEl, tx, ty) {
  const st = $('stage'); if (!st) return;
  if (_activeBeamCv && _activeBeamCv.parentNode) { _activeBeamCv.remove(); _activeBeamCv = null; }
  const sp = stagePtOf(fromEl);
  const H = Math.round(st.offsetHeight || 1344);
  const cv = document.createElement('canvas');
  cv.className = 'omniVfxCanvas';
  cv.width = 752; cv.height = H;
  st.appendChild(cv);
  _activeBeamCv = cv;
  const ctx = cv.getContext('2d');

  const pal = kind === 'freeze'
    ? { c1: '#00C8FF', c2: '#7CF7FF', c3: '#FFFFFF', accent: '#3B7BFF', flash: 'rgba(180,248,255,' }
    : kind === 'magnet'
    ? { c1: '#FF1F6B', c2: '#D85CFF', c3: '#FFFFFF', accent: '#32E8FF', flash: 'rgba(255,180,235,' }
    : { c1: '#FF9800', c2: '#FFE45E', c3: '#FFFFFF', accent: '#FFF6A8', flash: 'rgba(255,244,180,' };

  const dx = tx - sp.x, dy = ty - sp.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  const nx = -uy, ny = ux;
  const curve = kind === 'freeze' ? 0 : (sp.x < tx ? -64 : 64);
  const mx = (sp.x + tx) / 2 + nx * curve, my = (sp.y + ty) / 2 + ny * curve;

  const ptAt = t => ({
    x: (1 - t) * (1 - t) * sp.x + 2 * (1 - t) * t * mx + t * t * tx,
    y: (1 - t) * (1 - t) * sp.y + 2 * (1 - t) * t * my + t * t * ty,
  });

  // Pre-seed 28 directional shards/sparks & 18 Omni-Flash speed rays!
  const shards = Array.from({ length: 28 }, (_, i) => {
    const ang = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
    const spd = 220 + Math.random() * 520;
    return { ang, spd, sz: 9 + Math.random() * 18, rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 14, col: i % 3 === 0 ? pal.c3 : i % 2 === 0 ? pal.c2 : pal.c1 };
  });
  const rays = Array.from({ length: 18 }, (_, i) => ({
    ang: (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.14,
    len: 170 + Math.random() * 240,
    w: 3 + Math.random() * 8,
  }));

  const DUR = 520, HIT_T = 120;
  const t0 = performance.now();
  let hitFired = false;

  function drawStarFlare(x, y, rx, ry, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    for (const [a, sx, sy] of [[0, rx, ry], [Math.PI / 2, rx * 0.72, ry * 0.9], [Math.PI / 4, rx * 0.48, ry * 0.55], [-Math.PI / 4, rx * 0.48, ry * 0.55]]) {
      ctx.save();
      ctx.rotate(a);
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, sx);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.28, pal.c2);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, sx, sy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawForkBolt(prog, alpha, amp, seed) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const f = (i / steps) * prog;
      const p = ptAt(f);
      const j = (i === 0 || i === steps) ? 0 : Math.sin(i * 3.7 + seed) * amp * Math.sin(f * Math.PI);
      const px = p.x + nx * j, py = p.y + ny * j;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }

  function frame(now) {
    const el = now - t0;
    const u = Math.min(1, el / DUR);
    ctx.clearRect(0, 0, 752, H);
    ctx.globalCompositeOperation = 'lighter';

    // Trigger impact shake + timer frost hit at HIT_T
    if (!hitFired && el >= HIT_T) {
      hitFired = true;
      st.classList.remove('omniShake'); void st.offsetWidth; st.classList.add('omniShake');
      setTimeout(() => st.classList.remove('omniShake'), 250);
      if (kind === 'freeze' && $('timer')) {
        $('timer').classList.remove('freezeHit'); void $('timer').offsetWidth; $('timer').classList.add('freezeHit');
        setTimeout(() => $('timer') && $('timer').classList.remove('freezeHit'), 550);
      }
      snapFx(tx, ty, pal.c2, 12);
    }

    // 1. Clean Single Sweeping Arc Beam (0 .. 260ms — fades crisp & completely before splash settles!)
    if (el < 260) {
      const prog = Math.min(1, el / HIT_T);
      const beamAlpha = el < 130 ? 1 : Math.max(0, 1 - (el - 130) / 130);
      ctx.save();
      ctx.globalAlpha = beamAlpha * 0.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 22; i++) {
        const p = ptAt((i / 22) * prog);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = pal.c1;
      ctx.lineWidth = 30 * (0.65 + 0.35 * beamAlpha);
      ctx.stroke();

      ctx.globalAlpha = beamAlpha * 0.90;
      ctx.strokeStyle = pal.c2;
      ctx.lineWidth = 12 * beamAlpha;
      ctx.stroke();

      ctx.globalAlpha = beamAlpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5 * beamAlpha;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Clean Impact Glow Bloom + 2 Crisp Concentric Shockwave Rings (ZERO firework/shard spam!)
    if (el >= HIT_T) {
      const hu = Math.min(1, (el - HIT_T) / (DUR - HIT_T));

      if (hu < 0.32) {
        const fa = (1 - hu / 0.32) * 0.48;
        const fg = ctx.createRadialGradient(tx, ty, 10, tx, ty, 300);
        fg.addColorStop(0, '#FFFFFF');
        fg.addColorStop(0.32, pal.flash + fa.toFixed(2) + ')');
        fg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, 752, H);
      }

      for (const [delay, maxR, col, lw] of [[0, 175, pal.c2, 12], [0.10, 128, '#FFFFFF', 7]]) {
        const ru = Math.max(0, Math.min(1, (hu - delay) / (0.72 - delay)));
        if (ru <= 0 || ru >= 1) continue;
        const re = 1 - Math.pow(1 - ru, 3);
        ctx.save();
        ctx.globalAlpha = (1 - ru) * 0.92;
        ctx.beginPath();
        ctx.arc(tx, ty, 18 + re * maxR, 0, Math.PI * 2);
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(2, lw * (1 - ru));
        ctx.stroke();
        ctx.restore();
      }
    }

    if (u < 1 && cv.parentNode) requestAnimationFrame(frame);
    else { if (cv.parentNode) cv.remove(); if (_activeBeamCv === cv) _activeBeamCv = null; }
  }
  requestAnimationFrame(frame);
}
let _pendingBoost = null;
function openBoostAsk(kind) {
  const isF = kind === 'freeze';
  const cost = isF ? STORE.FREEZE_COINS : STORE.MAGNET_COINS;
  const bal = STORE.coins();
  const can = bal >= cost;
  _pendingBoost = kind;
  $('boostAskTitle').textContent = isF ? 'Time Freeze' : 'Piece Magnet';
  $('boostAskIc').src = isF ? 'sprites/ic-freeze-3d.webp' : 'sprites/ic-magnet-3d.webp';
  $('boostAskDesc').textContent = isF
    ? 'You have 0 Freezes left. Use coins to freeze time for 20s + 15s bonus?'
    : 'You have 0 Magnets left. Use coins to clear wrong pieces & snap 1 piece?';
  $('boostAskCost').textContent = `Cost: ${cost}`;
  $('boostAskBal').textContent = can ? `Have: ${bal} → ${bal - cost} left` : `Have: ${bal} (Need ${cost - bal} more)`;
  $('boostAskBalPill').classList.toggle('low', !can);
  $('boostAskGoLbl').textContent = can ? `Use · ${cost}` : `Need ${cost}`;
  $('boostAskGo').disabled = !can;
  $('boostAsk').classList.add('on');
  if ($('winNotchScrim')) $('winNotchScrim').classList.add('on');
  SFX.tap && SFX.tap();
}
function closeBoostAsk() {
  _pendingBoost = null;
  $('boostAsk').classList.remove('on');
  if ($('winNotchScrim') && !$('result').classList.contains('on')) $('winNotchScrim').classList.remove('on');
}
if ($('boostAskCancel')) $('boostAskCancel').onclick = closeBoostAsk;
if ($('boostAsk')) $('boostAsk').onclick = e => { if (e.target === $('boostAsk')) closeBoostAsk(); };
if ($('boostAskGo')) $('boostAskGo').onclick = () => {
  const kind = _pendingBoost;
  closeBoostAsk();
  if (kind === 'freeze') runFreeze(true);
  else if (kind === 'magnet') runMagnet(true);
};
function runFreeze(fromCoinConfirm) {
  if (busy || done || DAILY || ZEN) return;
  let coinSpent = 0;
  if (freezes > 0) {
    freezes = STORE.useFreeze();
  } else {
    if (!fromCoinConfirm) { openBoostAsk('freeze'); return; }
    if (STORE.buyFreeze()) {
      coinSpent = STORE.FREEZE_COINS;
      NATIVE.save();
    } else {
      SFX.deny();
      showStreakToast(`❄️ Need ${STORE.FREEZE_COINS} Coins (You have ${STORE.coins()})`);
      return;
    }
  }
  frozenLeft = Math.min(40, frozenLeft + 20);
  timeLeft += 15;
  lastSec = -1;
  SFX.freeze ? SFX.freeze() : (SFX.win && SFX.win());
  if (typeof NATIVE !== 'undefined') NATIVE.haptic('heavy');
  const tmPt = stagePtOf($('timer'));
  playBoosterBeam('freeze', $('freeze'), tmPt.x, tmPt.y);
  showBoosterSplash('sprites/fx-time-frozen.webp', 610);
  catSay('cheer', '❄️ Ice Cold!');
  NATIVE.track('freeze_used', { difficulty: D_SEL, level: LEVEL, coinSpent });
  updateHud(); saveGame();
}
async function runMagnet(fromCoinConfirm) {
  if (busy || done) return;
  const wrongIds = [];
  for (const id of Object.keys(placed)) {
    if (placed[id].locked) continue;
    const sol = puzzle.solution.find(q => q.id === id);
    if (!sol || placed[id].ox !== sol.ox || placed[id].oy !== sol.oy || keyOf(placed[id].cells) !== keyOf(sol.cells)) wrongIds.push(id);
  }
  const target = puzzle.solution.find(q => !placed[q.id] || wrongIds.includes(q.id));
  if (!target && !wrongIds.length) return;
  let coinSpent = 0;
  if (magnets > 0) {
    magnets = STORE.useMagnet();
  } else {
    if (!fromCoinConfirm) { openBoostAsk('magnet'); return; }
    if (STORE.buyMagnet()) {
      coinSpent = STORE.MAGNET_COINS;
      NATIVE.save();
    } else {
      SFX.deny();
      showStreakToast(`🧲 Need ${STORE.MAGNET_COINS} Coins (You have ${STORE.coins()})`);
      return;
    }
  }
  returnHome();
  for (const id of wrongIds) liftOff(id);
  if (target) {
    liftOff(target.id);
    for (const [cx, cy] of target.cells) {
      const idx = (target.oy + cy) * COLS + target.ox + cx;
      const o = board[idx]; if (o && o !== '#') liftOff(o);
      const sp = specials.get(idx); if (sp && sp.type === 'ice' && sp.active) { sp.active = false; removeSpecialVisual(sp); }
    }
    orient[target.id] = target.cells; setBalls(pieces[target.id], target.cells);
    setCells(board, target.cells, target.ox, target.oy, target.id);
    placed[target.id] = { cells: target.cells, ox: target.ox, oy: target.oy, locked: false };
    sel = null; busy = true; lastSnapAt = performance.now(); updateHud();
    const g = pieces[target.id], u = g.userData; u.lift = 28;
    const mDest = boardCenterOf(target.cells, target.ox, target.oy);
    playBoosterBeam('magnet', $('magnet'), mDest.x, mDest.y);
    showBoosterSplash('sprites/fx-magnet-lock.webp', 600);
    SFX.magnet ? SFX.magnet() : (SFX.win && SFX.win());
    NATIVE.track('booster_magnet', { difficulty: D_SEL, level: LEVEL, cleared: wrongIds.length, coinSpent });
    await seat(g, target.cells, target.ox, target.oy, 440);
    triggerSocketMechanics(target.id, target.cells, target.ox, target.oy);
    snapFx(u.x, u.y, '#FF4D6D', 10);
    setTimeout(() => snapFx(u.x, u.y, '#FFD644', 6), 110);
    catSay('cheer', '🧲 Locked In!');
    if (typeof NATIVE !== 'undefined') NATIVE.haptic('success');
    for (let i = 0; i < 6; i++) glint(u.x + (Math.random() - 0.5) * 90, u.y + (Math.random() - 0.5) * 90);
    busy = false; settleTray(); updateHud(); checkWin();
  } else {
    settleTray(); updateHud();
  }
}
if ($('freeze')) $('freeze').onclick = () => { pulseCls($('freeze'), 'tapSquash', 260); runFreeze(false); };
if ($('magnet')) $('magnet').onclick = () => { pulseCls($('magnet'), 'tapSquash', 260); runMagnet(false); };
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
  const x0 = BX + 30, x1 = BX + ART_W - 30, y0 = CASE_TOP + LID_H - pad, y1 = CASE_TOP + LID_H + 500;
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
let lastSnapAt = performance.now();
let _prevHudC = { h: null, f: null, m: null };
let _prevStarLost = [false, false, false];
function updateHud() {
  const hTxt = hints > 0 ? String(hints) : '+';
  if (_prevHudC.h !== null && _prevHudC.h !== hTxt) pulseCls($('hintN'), 'badgePop', 380);
  _prevHudC.h = hTxt;
  $('hintN').textContent = hTxt; $('hint').disabled = done;
  $('hint').classList.toggle('hasStock', !done && hints > 0);
  if ($('freeze')) {
    const fTxt = freezes > 0 ? String(freezes) : `🪙${STORE.FREEZE_COINS}`;
    if (_prevHudC.f !== null && _prevHudC.f !== fTxt) pulseCls($('freezeN'), 'badgePop', 380);
    _prevHudC.f = fTxt;
    $('freezeN').textContent = fTxt;
    $('freezeN').classList.toggle('coinCost', freezes <= 0);
    $('freeze').disabled = done || DAILY || ZEN;
    $('freeze').classList.toggle('hasStock', !done && !DAILY && !ZEN && freezes > 0);
  }
  if ($('magnet')) {
    const mTxt = magnets > 0 ? String(magnets) : `🪙${STORE.MAGNET_COINS}`;
    if (_prevHudC.m !== null && _prevHudC.m !== mTxt) pulseCls($('magnetN'), 'badgePop', 380);
    _prevHudC.m = mTxt;
    $('magnetN').textContent = mTxt;
    $('magnetN').classList.toggle('coinCost', magnets <= 0);
    $('magnet').disabled = done;
    $('magnet').classList.toggle('hasStock', !done && magnets > 0);
  }
  const isFrozen = frozenLeft > 0 && !done;
  $('timer').classList.toggle('frozen', isFrozen);
  if ($('freeze')) $('freeze').classList.toggle('icyOn', isFrozen);
  if ($('freezeOverlay')) $('freezeOverlay').classList.toggle('on', isFrozen);
  const idleOver20s = !done && !coachOn && !DAILY && (performance.now() - lastSnapAt) > 20000;
  const nudgeId = !idleOver20s ? null : (hints > 0 ? 'hint' : magnets > 0 ? 'magnet' : (!ZEN && !isFrozen && freezes > 0 ? 'freeze' : null));
  for (const bid of ['hint', 'magnet', 'freeze']) {
    if ($(bid)) $(bid).classList.toggle('nudge', bid === nudgeId);
  }
  const hasLoose = Object.keys(slots).some(k => !placed[k]);
  const can = (!!drag || (!!sel && !placed[sel]) || hasLoose) && !done;
  if (can && $('rot').disabled) for (const id of ['rot', 'flip']) { $(id).classList.remove('pop'); void $(id).offsetWidth; $(id).classList.add('pop'); }
  $('rot').disabled = $('flip').disabled = !can;
  const txtEl = $('timerTxt');
  const tStr = (DAILY || ZEN) ? mmss(Math.floor(used)) : mmss(Math.max(0, Math.ceil(timeLeft)));
  if (txtEl) txtEl.textContent = tStr; else $('timer').textContent = tStr;
  const totT = (puzzle && levelTime()) || 180;
  const pctLeft = Math.max(0, Math.min(1, timeLeft / totT));
  const low = !DAILY && !ZEN && !isFrozen && timeLeft <= 30 && !done;
  const urgent = low && timeLeft <= 15 && timeLeft > 0;
  const warn = !DAILY && !ZEN && !isFrozen && !low && pctLeft <= 0.55 && !done;
  $('timer').classList.toggle('low', low);
  $('timer').classList.toggle('urgent', urgent);
  $('timer').classList.toggle('warn', warn);
  // Continuous smooth dynamic hue along the progress bar (emerald 108° -> amber 44° -> coral-red 355°)
  const tfDyn = $('timerFill');
  if (tfDyn && !isFrozen && !DAILY && !ZEN) {
    const h = Math.round(pctLeft > 0.22 ? (42 + ((pctLeft - 0.22) / 0.78) * 68) : (pctLeft / 0.22) * 38);
    tfDyn.style.background = `linear-gradient(180deg, hsl(${h}, 92%, 64%) 0%, hsl(${Math.max(0, h - 8)}, 88%, 46%) 62%, hsl(${Math.max(0, h - 14)}, 86%, 34%) 100%)`;
  } else if (tfDyn) {
    tfDyn.style.background = '';
  }
  if ($('tuDim')) $('tuDim').classList.toggle('warnPulse', urgent);
  if (low && timeLeft <= 10 && timeLeft > 0 && typeof NATIVE !== 'undefined') NATIVE.haptic('light');
  if ($('deskCat')) $('deskCat').classList.toggle('nervous', urgent);
  if ($('feverGlow') && feverUntil > 0 && performance.now() > feverUntil) { $('feverGlow').classList.remove('on'); feverUntil = 0; }
  // Live 3-star speed-run threshold bar (60% left = 3 stars, 42% left = 2 stars, >0% = 1 star; lost stars shake + drop to gray!)
  const tf = $('timerFill');
  if (tf && !DAILY && !ZEN && puzzle) {
    tf.style.width = (pctLeft * 100) + '%';
  }
  const showStars = !DAILY && !ZEN && !!puzzle;
  const starStates = [showStars && pctLeft <= 0, showStars && pctLeft < 0.42, showStars && pctLeft < 0.60];
  ['tmStar1', 'tmStar2', 'tmStar3'].forEach((sid, idx) => {
    const sEl = $(sid); if (!sEl) return;
    const isLost = starStates[idx];
    if (isLost && !_prevStarLost[idx]) pulseCls(sEl, 'starDrop', 520);
    _prevStarLost[idx] = isLost;
    sEl.classList.toggle('lost', isLost);
  });
  const ps = $('playStreak');
  if (ps) {
    const ws = typeof STORE.winStreak === 'function' ? STORE.winStreak() : 0;
    const lit = !DAILY && ws >= 2;
    ps.style.display = lit ? 'inline-flex' : 'none';
    ps.classList.toggle('lit', lit);
    if (lit) $('playStreakN').textContent = `${ws}×`;
  }
}
function starsFor(secs) { const t = timeFor(D_SEL, LEVEL); return secs <= t * 0.40 ? 3 : secs <= t * 0.58 ? 2 : 1; }
function result(title, stars, sub, next, coins = 0, big = false, streakCount = 0, streakBonus = 0, piggyAdd = 0, piggyNow = 0) {
  $('resCoins').style.display = coins ? 'flex' : 'none'; $('resCoinN').textContent = '+0';
  if (coins) setTimeout(() => {
    const cr = $('resCoins').getBoundingClientRect();
    if (cr.width > 0 && typeof FX !== 'undefined' && FX.coinBurst) FX.coinBurst(cr.left + cr.width * 0.5, cr.top + cr.height * 0.5, Math.min(16, Math.max(8, Math.ceil(coins / 2))));
    let lastN = -1, step = 0;
    tween(760, k => {
      const n = Math.round(coins * k);
      if (n !== lastN) {
        lastN = n; $('resCoinN').textContent = '+' + n;
        if (n % Math.max(1, Math.floor(coins / 8)) === 0 || n === coins) {
          SFX.coin(step++);
          $('resCoins').classList.add('tick');
          clearTimeout($('resCoins')._t);
          $('resCoins')._t = setTimeout(() => $('resCoins').classList.remove('tick'), 95);
        }
      }
    });
  }, 820);
  // Session win-streak flame pill
  const skEl = $('resStreak');
  if (skEl) {
    if (stars > 0 && streakCount >= 2) {
      skEl.style.display = 'inline-flex';
      $('resStreakN').textContent = `${streakCount}× Streak`;
    } else {
      skEl.style.display = 'none';
    }
  }
  // Surprise Milestone Booster Gift every 3rd win — keeps players chasing "just one more level!"
  const bgEl = $('resBonusGift');
  if (bgEl) {
    const totalWins = parseInt(localStorage.getItem('np_wins') || '0', 10) || 0;
    if (stars > 0 && totalWins > 0 && totalWins % 3 === 0) {
      const pick = (totalWins / 3) % 3;
      let label = '🎁 BONUS: +1 Hint!';
      if (pick === 1 && STORE.addFreezes) { STORE.addFreezes(1); label = '🎁 BONUS: +1 Freeze!'; }
      else if (pick === 2 && STORE.addMagnets) { STORE.addMagnets(1); label = '🎁 BONUS: +1 Magnet!'; }
      else if (STORE.addHints) { STORE.addHints(1); }
      NATIVE.save();
      bgEl.textContent = label;
      bgEl.style.display = 'inline-flex';
    } else {
      bgEl.style.display = 'none';
    }
  }
  // Cozy Coin Jar banking badge inside Victory Card
  const pgEl = $('resPiggy');
  if (pgEl) {
    if (stars > 0 && piggyAdd > 0) {
      pgEl.style.display = 'inline-flex';
      $('resPiggyN').textContent = piggyNow >= STORE.PIGGY_MAX ? 'Jar FULL!' : `+${piggyAdd} Jar`;
    } else {
      pgEl.style.display = 'none';
    }
  }
  // Live "Next Reward Box" progress bar inside the win card (now truly clickable!)
  const boxBar = $('resBoxBar');
  const nextInfo = !DAILY && stars > 0 && typeof STORE.nextBoxInfo === 'function' ? STORE.nextBoxInfo(D_SEL, LEVEL) : null;
  const readyBox = !DAILY && stars > 0 && typeof STORE.firstReadyBox === 'function' ? STORE.firstReadyBox() : null;
  const boxReady = !!readyBox;
  if (boxBar && (readyBox || nextInfo)) {
    const showB = readyBox || nextInfo;
    boxBar.classList.add('on');
    boxBar.classList.toggle('ready', boxReady);
    boxBar.dataset.box = readyBox ? readyBox.id : '';
    const t = STORE.tierFor(D_SEL, LEVEL);
    const prevMark = showB.idx === 1 ? t.start - 1 : showB.idx === 2 ? t.start + 2 : t.start + 5;
    const span = Math.max(1, showB.reqLevel - prevMark);
    const doneInSpan = Math.max(0, Math.min(span, STORE.solvedRun(D_SEL) - prevMark));
    const pct = boxReady ? 100 : Math.max(18, Math.round((doneInSpan / span) * 100));
    const rImg = $('resBoxImg');
    if (rImg) rImg.src = showB.kind === 'boss' ? 'sprites/chest-boss.webp' : showB.kind === 'star' ? 'sprites/chest-star.webp' : 'sprites/ic-chest.webp';
    $('rbLbl').textContent = boxReady ? `${showB.label} READY! Tap to open!` : `${showB.left} more level${showB.left === 1 ? '' : 's'} to ${showB.label}!`;
    boxBar.classList.remove('filled');
    $('rbFill').style.transform = 'scaleX(0)';
    setTimeout(() => {
      $('rbFill').style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
      setTimeout(() => boxBar.classList.add('filled'), 520);
    }, 260);
  } else if (boxBar) {
    boxBar.classList.remove('on');
  }
  $('resTitle').classList.toggle('long', title.length > 9);
  $('resTitle').textContent = title; $('resSub').textContent = sub;
  $('resNextLbl').textContent = boxReady ? 'Open Box!' : T(next);
  $('resNext').classList.toggle('gold', boxReady);
  $('resNext').classList.toggle('green', !boxReady);
  $('resNext').dataset.next = next;   // next = key: next | retry | levels | done
  const isWin = !(stars === 0 && next === 'retry');
  [...$('resStars').children].forEach((s, i) => {
    s.classList.toggle('on', i < stars);
    s.onclick = i < stars ? () => {
      s.classList.remove('tapPop'); void s.offsetWidth; s.classList.add('tapPop');
      const r = s.getBoundingClientRect();
      if (typeof FX !== 'undefined' && FX.starBurst) FX.starBurst(r.left + r.width / 2, r.top + r.height / 2, i);
      SFX.star(i);
      if (typeof NATIVE !== 'undefined' && NATIVE.haptic) NATIVE.haptic('light');
    } : null;
  });
  $('resStars').style.display = stars ? 'flex' : 'none';
  $('resTitle').classList.toggle('bad', !isWin);   // time's up: red title
  $('result').classList.toggle('won', isWin);
  $('result').classList.toggle('lost', !isWin);
  if ($('winNotchScrim')) $('winNotchScrim').classList.toggle('on', false);
  if (isWin && stars > 0 && typeof STORE.addDailyStars === 'function') { STORE.addDailyStars(stars); NATIVE.save(); }
  if (!isWin) {
    winPhase = 2;
    const topTarget = winSettledTop();
    glideClosedCaseTo(topTarget);
    if (typeof winSpotlight === 'function') winSpotlight(true);
  }
  if (isWin) {
    // Ensure volumetric golden light pillar & soft rising dust motes glow cleanly behind unframed rewards!
    const pil = $('winPillar');
    if (pil) { pil.classList.add('on', 'soft'); spawnWinMotes(); }
    // Case & LEVEL COMPLETE! emblem are ALREADY seated at winSettledTop() from Act 1/2 — zero double-animation or FPS drop!
    winPhase = 2;
    const topTarget = winSettledTop();
    if (Math.abs(closedCaseVisualTop - topTarget) > 4) glideClosedCaseTo(topTarget);
    if ($('winSpotlight')) $('winSpotlight').style.setProperty('--spotY', '42%');
    if ($('winFlash')) $('winFlash').style.setProperty('--spotY', '42%');
    if ($('winEmblem')) {
      $('winEmblem').style.top = (topTarget + EMB()) + 'px';
    }
  }
  $('result').classList.add('on'); $('stage').classList.add('ended');
  placeCard();
  if (isWin) {
    if (stars) {
      // Gentle celebratory jewel glint along the settled emblem stars as the completion box docks
      for (let i = 0; i < stars; i++) setTimeout(() => {
        const sEl = ($('winEmStars') && $('winEmStars').children[i]) || $('resStars').children[i];
        if (sEl && typeof FX !== 'undefined' && FX.pointSparkle) {
          const r = sEl.getBoundingClientRect();
          if (r.width > 0) FX.pointSparkle(r.left + r.width / 2, r.top + r.height / 2);
        }
      }, 420 + i * 140);
    }
    if (boxReady) {
      setTimeout(() => {
        const chest = $('resBoxImg');
        if (chest && typeof FX !== 'undefined' && FX.pointSparkle) {
          const r = chest.getBoundingClientRect();
          if (r.width > 0) FX.pointSparkle(r.left + r.width / 2, r.top + r.height / 2, 16);
        }
      }, 620);
    }
  }
}
// Position the completion card:
// - On WIN (integrated layout): docks cleanly BELOW the glowing Noodle Pop case + LEVEL COMPLETE! laurel emblem
// - On TIME'S UP: sits in the space above the closed case
function placeCard() {
  const c = $('result').querySelector('.card'); if (!$('result').classList.contains('on')) return;
  if ($('result').classList.contains('won') || $('result').classList.contains('lost')) {
    const em = $('winEmblem');
    const emTop = $('result').classList.contains('won') && em ? (parseFloat(em.style.top) || (H * 0.36)) : (winSettledTop() + EMB());
    const top = Math.round(emTop + 250);
    const bottom = H - 26 - lastSabS;
    const room = Math.max(220, bottom - top);
    const h = c.offsetHeight;
    const s = Math.min(1, room / h);
    c.style.scale = s.toFixed(3);
    c.style.top = Math.round(top + Math.min(34, Math.max(0, (room - h * s) * 0.24))) + 'px';
    return;
  }
  const top = 14, bottom = CASE_TOP + LID_H - 22, room = bottom - top, h = c.offsetHeight;
  const s = Math.min(1, room / h);
  c.style.scale = s.toFixed(3);
  c.style.top = Math.round(top + (room - h * s) / 2) + 'px';
  $('result').style.setProperty('--caseY', (CASE_TOP + LID_H - 40) + 'px');
}
$('resMenu').onclick = () => { leave('index.html'); };
$('resBoxBar').onclick = () => {
  const bid = $('resBoxBar').dataset.box;
  if (!bid) return;
  try { sessionStorage.setItem('np_open_box', bid); } catch (e) {}
  leave('index.html#levels');
};
$('resNext').onclick = () => {
  const l = $('resNext').dataset.next;
  if (l === 'retry') leave();
  else if (l === 'next') {
    const rb = typeof STORE.firstReadyBox === 'function' ? STORE.firstReadyBox() : null;
    if (rb) { try { sessionStorage.setItem('np_open_box', rb.id); } catch (e) {} }
    const nextBoat = typeof STORE.boatEpisodeFor === 'function' ? STORE.boatEpisodeFor(D_SEL, LEVEL + 1) : null;
    const nextUrl = nextBoat ? `mini.html?ep=${nextBoat}&d=${D_SEL}&n=${LEVEL + 1}` : `play.html?d=${D_SEL}&n=${LEVEL + 1}`;
    const go = () => leave(rb ? 'index.html#levels' : (STORE.levelOpen(D_SEL, LEVEL + 1) ? nextUrl : 'index.html#levels'));   // auto-open reward box on roadmap!
    // every 3rd Next is the full-screen ad break (iPhone app; the app also caps it to one per 3 minutes), as in Clover Case
    // none until the player has solved 5 puzzles (np_wins counts every solve), never after Remove Ads (native.js)
    let n = 0, wins = 0; try { n = (+localStorage.getItem('np_nexts') || 0) + 1; localStorage.setItem('np_nexts', String(n)); wins = +localStorage.getItem('np_wins') || 0; } catch (e) {}
    if (NATIVE.ads && !NATIVE.adsOff && wins > 5 && n % 3 === 0) { $('resNext').disabled = true; NATIVE.interstitial().then(go); } else go();
  }
  else leave(l === 'levels' ? 'index.html#levels' : 'index.html');
};
// 10x Luxury golden celebration choreography (dual-layer 2.5D depth + live shape rim comets + behind-case fireworks)
function winFlash() {
  const f = $('winFlash'); if (!f || REDUCED) return;
  f.classList.remove('pop', 'softPulse'); void f.offsetWidth; f.classList.add('pop');
  clearTimeout(f._t);
  f._t = setTimeout(() => f.classList.remove('pop'), 420);
}
function winPunch() {
  // Pulse #bg inside clipped #frame — NEVER transform #frame itself (scaling fixed #frame triggers mobile viewport zoom!)
  const b = $('bg'); if (!b || REDUCED) return;
  b.classList.remove('winPunch'); void b.offsetWidth; b.classList.add('winPunch');
}
function spawnWinMotes() {
  if (REDUCED) return;
  const st = $('stage'); if (!st || st.querySelector('.winMote')) return;
  for (let i = 0; i < 10; i++) {
    const m = document.createElement('i');
    m.className = 'winMote';
    m.style.left = Math.round(230 + (i / 9) * 292) + 'px';
    m.style.bottom = (14 + ((i * 7) % 24)) + '%';
    m.style.setProperty('--mx', Math.round((i % 2 ? 1 : -1) * (18 + (i * 13) % 44)) + 'px');
    m.style.setProperty('--md', (2.0 + (i % 4) * 0.45).toFixed(2) + 's');
    m.style.setProperty('--mdl', (i * 0.24).toFixed(2) + 's');
    st.appendChild(m);
  }
}
function winSpotlight(on) {
  const sp = $('winSpotlight'); if (sp) sp.classList.toggle('on', !!on);
  const pil = $('winPillar'); if (pil) pil.classList.toggle('on', !!on);
  document.body.classList.toggle('winDark', !!on);
}
function playBoardWave() {
  if (typeof SFX !== 'undefined' && SFX.winCascade) SFX.winCascade();
  if (typeof catSay === 'function') catSay('cheer', 'Purr-fect! ✨', true);
  for (const id in placed) pieces[id].children.forEach(b => {
    b.getWorldPosition(_v);
    const z0 = b.position.z;
    const delay = Math.max(0, Math.min(260, (_v.x - GX0) * 0.42));
    setTimeout(() => tween(340, k => {
      const hop = Math.sin(k * Math.PI);
      b.position.z = z0 + hop * RB * 0.75;
      b.scale.setScalar(RB * (1 + hop * 0.24));
    }, ease.out).then(() => { b.position.z = z0; b.scale.setScalar(RB); }), delay);
  });
}
// Smoothly glide the closed case (visual top at `visualTop` stage px) & its dual volumetric god-rays!
// Note: when closed (lidT = 1), #flap is flipped downward so the closed case sits from `lidWrap.top + LID_H` to `lidWrap.top + LID_H + 463`.
let closedCaseVisualTop = 0;
function glideClosedCaseTo(visualTop) {
  closedCaseVisualTop = visualTop;
  // Once the lid is shut, hide #gl and #feverGlow so nothing from gameplay ever peeks out behind the gliding closed case!
  if ($('gl')) $('gl').style.opacity = '0';
  feverUntil = 0;
  if ($('feverGlow')) $('feverGlow').classList.remove('on');
  const lidTop = visualTop - LID_H;
  $('lidWrap').style.top = lidTop + 'px';
  $('caseBase').style.top = visualTop + 'px';
  $('rays').style.top = (visualTop + 232 - 750) + 'px';
  if (WIDE) { $('lidWrap').style.left = $('caseBase').style.left = '20px'; $('rays').style.left = '-84px'; $('rays').style.top = (visualTop + 232 - 480) + 'px'; }   // beside the results
}
// Clear lingering gameplay coin/keyhole glints & booster splashes from #fx/#stage so nothing stale floats over the closed case!
function clearGameplayFx() {
  clearBoosterVfx();
  while (fx.length) {
    const p = fx.pop();
    if (p && p.el && p.el.parentNode) p.el.remove();
  }
  if ($('fx')) $('fx').innerHTML = '';
}
function showWinEmblem(line1, line2, stars = 3, caseVisualTop = CASE_TOP + LID_H) {
  const el = $('winEmblem'); if (!el) return;
  el.style.top = (caseVisualTop + EMB()) + 'px';
  const l1 = $('winEmL1'), l2 = $('winEmL2');
  const txt1 = String(line1 || '').trim();
  const txt2 = String(line2 || '').trim();
  if (l1 && l2) {
    l1.textContent = txt1;
    l2.textContent = txt2;
    l2.style.display = txt2 ? '' : 'none';
    // Measure & auto-fit SVG text smoothly inside the snug golden laurel arch (works for all shapes & i18n strings!)
    let fs1 = txt1.length >= 9 ? 62 : txt1.length >= 7 ? 72 : 84;
    l1.setAttribute('font-size', String(fs1));
    l1.setAttribute('y', txt2 ? '76' : '116');
    let fs2 = txt2.length >= 11 ? 70 : txt2.length >= 10 ? 78 : 88;
    l2.setAttribute('font-size', String(fs2));
    try {
      const w1 = l1.getComputedTextLength ? l1.getComputedTextLength() : 0;
      if (w1 > 410) l1.setAttribute('font-size', String(Math.max(42, Math.floor(fs1 * (410 / w1)))));
      const w2 = txt2 && l2.getComputedTextLength ? l2.getComputedTextLength() : 0;
      if (w2 > 446) l2.setAttribute('font-size', String(Math.max(46, Math.floor(fs2 * (446 / w2)))));
    } catch (e) {}
  } else if ($('winEmTitle')) {
    $('winEmTitle').innerHTML = txt2 ? `${txt1}<br>${txt2}` : txt1;
  }
  if ($('winEmTitle')) $('winEmTitle').setAttribute('aria-label', txt2 ? `${txt1} ${txt2}` : txt1);
  const stImgs = $('winEmStars') ? [...$('winEmStars').children] : [];
  stImgs.forEach((im, i) => {
    clearTimeout(im._tp);
    im.classList.remove('lit', 'unlit', 'tapPop');
    im.style.display = stars > 0 ? '' : 'none';
    if (stars > 0 && i >= stars) im.classList.add('unlit');
    im.onclick = i < stars ? () => {
      clearTimeout(im._tp);
      im.classList.remove('tapPop'); void im.offsetWidth; im.classList.add('tapPop');
      im._tp = setTimeout(() => im.classList.remove('tapPop'), 430);
      const r = im.getBoundingClientRect();
      if (typeof FX !== 'undefined' && FX.starBurst) FX.starBurst(r.left + r.width / 2, r.top + r.height / 2, i);
      if (SFX.star) SFX.star(i);
    } : null;
    if (i < stars) setTimeout(() => {
      im.classList.add('lit');
      if (SFX.star) SFX.star(i);
      if (typeof NATIVE !== 'undefined' && NATIVE.haptic) NATIVE.haptic(i === stars - 1 ? 'success' : 'medium');
      // Subtle impact micro-shake + golden bloom pulse on each slamming star!
      const st = $('stage');
      if (st && !REDUCED) { st.classList.remove('omniShake'); void st.offsetWidth; st.classList.add('omniShake'); setTimeout(() => st.classList.remove('omniShake'), 230); }
      winFlash();
    }, 150 + i * 210);
  });
  el.classList.remove('show', 'fade', 'settled'); void el.offsetWidth; el.classList.add('show');
}
function runGoldenCelebration(line1, line2, stars, big, onDockCard = null) {
  // Act 0 (0ms -> 900ms): Joyful musical board ripple -> lid flips shut cleanly with tactile snap & micro-bounce
  playBoardWave();
  setTimeout(() => moveLid(1, 420), 240);

  // Act 1 (920ms -> ~2120ms): Lid fully closed -> slowly glide the closed case to screen center WHILE softly
  // darkening the wood table & fading the HUD, then ignite the exact-bezel molten golden rim comets!
  const liveCaseRect = () => ($('flap') ? $('flap').getBoundingClientRect() : null);
  let act2Fired = false;
  const triggerAct2 = () => {
    if (act2Fired) return;
    act2Fired = true;
    const heroCaseTop = winSettledTop();
    $('lidWrap').classList.remove('winTremble');
    $('lidWrap').classList.add('winPop');
    $('rays').classList.remove('soft');
    $('rays').classList.add('on');
    const cr = liveCaseRect();
    const cx = cr && cr.width ? cr.left + cr.width * 0.5 : innerWidth * 0.5;
    const cy = cr && cr.height ? cr.top + cr.height * 0.5 : innerHeight * 0.36;
    if (typeof FX !== 'undefined' && FX.starRaysBurst) FX.starRaysBurst(cx, cy, cr, SHAPE);
    winFlash();
    winPunch();
    if (typeof SFX !== 'undefined' && SFX.starBurstFanfare) SFX.starBurstFanfare();
    if (NATIVE.haptic) NATIVE.haptic('success');
    showWinEmblem(line1, line2, stars, heroCaseTop);

    // Towering volumetric molten-gold light pillar + soft rising dust motes (ZERO cheesy fireworks/confetti!)
    if ($('winPillar')) $('winPillar').classList.add('on');
    spawnWinMotes();

    // Act 3: Dock unframed rewards smoothly underneath the already-settled emblem (ZERO second Level Complete pop!)
    if (typeof onDockCard === 'function') {
      setTimeout(onDockCard, REDUCED ? 420 : (big ? 1150 : 950));
    }
  };

  setTimeout(() => {
    clearGameplayFx();
    winPhase = 1;
    const heroCaseTop = winSettledTop();
    $('stage').classList.add('ended');
    if ($('winSpotlight')) $('winSpotlight').style.setProperty('--spotY', '42%');
    if ($('winFlash')) $('winFlash').style.setProperty('--spotY', '42%');
    winSpotlight(true);
    glideClosedCaseTo(heroCaseTop);
    $('lidWrap').classList.add('goldCharge');
    $('glowFx').classList.add('on');
    $('rays').classList.add('soft');

    // Once the box has glided gracefully toward screen center and HUD has faded out: trace exact-bezel golden comets!
    setTimeout(() => {
      if (REDUCED) { triggerAct2(); return; }
      if (typeof SFX !== 'undefined' && SFX.chargeShimmer) SFX.chargeShimmer();
      if (typeof FX !== 'undefined' && FX.caseRimCharge) FX.caseRimCharge(liveCaseRect, SHAPE, triggerAct2);
      // Coiled anticipation tremble right as the twin comets converge on the bottom clasp
      setTimeout(() => { if (!act2Fired) $('lidWrap').classList.add('winTremble'); }, 320);
      // Deterministic safety fallback in case canvas RAF was background-throttled
      setTimeout(triggerAct2, 920);
    }, REDUCED ? 120 : 520);
  }, REDUCED ? 260 : 920);
}
// DAILY win: best time for today's date, coins for the first solve of the day (more on a streak)
const DAILY_COINS = 12, STREAK_COINS = 2, STREAK_CAP = 7;
function dailyWin(secs) {
  const prev = STORE.dailyBest(DAILY_DATE), first = prev === null;
  if (first || secs < prev) localStorage.setItem('np_daily_' + DAILY_DATE, String(secs));
  const streak = STORE.dailyStreak();
  const earned = first ? DAILY_COINS + (DAILY_DATE === TODAY ? STREAK_COINS * Math.min(STREAK_CAP, Math.max(0, streak - 1)) : 0) : 0;
  let lifeTag = '';
  if (first) {
    if (streak >= 3) { STORE.grantInfiniteHearts(15); lifeTag = ' · 15m ∞ ❤️'; }
    else { STORE.addHearts(1); lifeTag = ' · +1 ❤️'; }
  }
  STORE.addCoins(earned); clearSave();
  const sub = T('time', { t: mmss(secs) }) + (!first && prev <= secs ? T('best', { t: mmss(prev) }) : first ? '' : T('newBest')) + '\n' + (streak === 1 ? T('streak1') : T('streak', { n: streak })) + lifeTag;
  if (DAILY_DATE === TODAY) NATIVE.submitDaily(secs);
  NATIVE.notif(); NATIVE.save();   // iPhone app: Game Center daily board (today only) + tomorrow's reminder
  NATIVE.track('daily_solved', { secs, first: first ? 1 : 0, streak });
  NATIVE.bumpWins();
  runGoldenCelebration('DAILY', 'COMPLETE!', 3, false, () => {
    result(T('dailySolved'), 0, sub, 'levels', earned);
    const rvTag = streak >= 7 ? 'streak7' : streak >= 3 ? 'streak3' : null;
    setTimeout(() => NATIVE.maybeReview(rvTag), 450);
  });
}
const ballSrc = id => EXTRA_MATCAP[id] ? '' : `sprites/${STORE.equipped('ball').prefix.replace('mc', 'ball')}${SPR[id]}.webp`;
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
  // coins: 4 per NEW star on this level (replays only pay for a better result), +streak momentum bonus, +80 the first time a difficulty is finished
  const wStreak = firstTime && typeof STORE.bumpWinStreak === 'function' ? STORE.bumpWinStreak() : (typeof STORE.winStreak === 'function' ? STORE.winStreak() : 0);
  const sBonus = firstTime && typeof STORE.streakBonus === 'function' ? STORE.streakBonus(wStreak) : 0;
  const sPerks = typeof STORE.streakPerks === 'function' ? STORE.streakPerks(wStreak) : { coinMult: 1 };
  const baseStarCoins = Math.round(Math.max(0, st - prevStars) * 4 * (firstTime ? (sPerks.coinMult || 1) : 1));
  const earned = baseStarCoins + sBonus + (lastLevel && firstTime ? 50 : 0);
  const piggyAdd = firstTime && typeof STORE.bankPiggy === 'function' ? ((LEVEL % 10 === 0 || wStreak >= 3) ? 40 : 20) : 0;
  const piggyNow = piggyAdd ? STORE.bankPiggy(piggyAdd) : STORE.piggyCoins();
  STORE.addCoins(earned); clearSave();
  localStorage.setItem(LS.solved(D_SEL), String(STORE.solvedRun(D_SEL)));
  NATIVE.save();   // Persist win immediately before celebration so progress can never be lost!
  const allDone = DIFFS.every(d => STORE.solvedRun(d) >= LEVELS_PER);
  const cap = T(D_SEL), big = lastLevel;
  try { sessionStorage.setItem('np_just_solved', JSON.stringify({ d: D_SEL, n: LEVEL })); } catch (e) {}
  NATIVE.bumpWins();
  // Run the full 10x golden celebration, docking the Victory Card cleanly once Act 2 completes!
  runGoldenCelebration(big ? cap.toUpperCase() : 'LEVEL', 'COMPLETE!', st, big, () => {
    if (big) result(allDone ? T('beatAll') : T('diffComplete', { d: cap }), 3, T('allSolved', { n: allDone ? LEVELS_PER * DIFFS.length : LEVELS_PER }), 'done', earned, true, wStreak, sBonus, piggyAdd, piggyNow);
    else result(T('solved'), st, T('time', { t: mmss(secs) }), 'next', earned, false, wStreak, sBonus, piggyAdd, piggyNow);
    setTimeout(() => NATIVE.maybeReview(), 450);   // fires right after card settles, before the player taps Next!
    // the daily reminder is offered once, after the 3rd solved level (or after a first daily solve, as before)
    let wins = 0; try { wins = +localStorage.getItem('np_wins') || 0; } catch (e) {}
    if (wins >= 3 && !localStorage.getItem('np_notif_ask')) { localStorage.setItem('np_notif_ask', '1'); setTimeout(() => NATIVE.notif(true), 2200); }
  });
}

// OUT OF TIME: Escalating Continue Ladder (90 -> 180 -> 320 coins) + Fixed Full-SKU Rescue IAP!
const TIME_COINS_LADDER = [50, 100, 180];
const timeCoinsCost = () => TIME_COINS_LADDER[Math.min(extraTimeCount, TIME_COINS_LADDER.length - 1)];
let timeAsking = false, extraTimeCount = 0, pendingTimeRescue = false, rescueSku = (NATIVE.PACKS && NATIVE.PACKS[0] ? NATIVE.PACKS[0].sku : 'com.atakankartli.noodlepop.coins500');
function timeOfferText() {
  const cost = timeCoinsCost();
  const c500Sku = NATIVE.PACKS && NATIVE.PACKS[0] ? NATIVE.PACKS[0].sku : 'com.atakankartli.noodlepop.coins500';
  const h15Sku = NATIVE.HINT_PACKS && NATIVE.HINT_PACKS[0] ? NATIVE.HINT_PACKS[0].sku : 'com.atakankartli.noodlepop.hints15';
  const canAd = NATIVE.ads, canCoins = STORE.coins() >= cost;
  const c500Price = NATIVE.prices[c500Sku], h15Price = NATIVE.prices[h15Sku], supPrice = NATIVE.prices[NATIVE.SUPPORTER];
  rescueSku = c500Price ? c500Sku : h15Sku;
  const rPrice = c500Price || h15Price || '$0.99';
  const showRescue = !canCoins && (!NATIVE.iap || !!(c500Price || h15Price));
  const showBossPack = !canCoins && !NATIVE.supporter && !NATIVE.plus && (!NATIVE.iap || !!supPrice);
  $('timeWatch').style.display = canAd ? '' : 'none';
  if ($('timeRescue')) {
    $('timeRescue').style.display = showRescue ? '' : 'none';
    $('timeRescueLbl').textContent = `+45s + Hint · ${rPrice}`;
  }
  (canAd ? $('timeCoinRow') : $('timeGiveUp').parentNode).appendChild($('timeCoins'));
  $('timeCoins').style.display = canCoins ? '' : 'none';
  if ($('timeBossPack')) {
    $('timeBossPack').style.display = showBossPack ? '' : 'none';
    $('timeBossPackLbl').textContent = `Boss Rescue · ${supPrice || '$1.99'}`;
  }
  $('timeCoinRow').style.display = ((canAd && canCoins) || showBossPack) ? '' : 'none';
  $('timeTxt').textContent = canAd && canCoins ? T('adTimeOr', { p: cost })
    : canAd ? T('adTime')
    : canCoins ? T('coinTime', { p: cost })
    : 'Save your board! Continue with +45s, 1 auto-placed piece & bonus coins!';
}
function outOfTime() {
  timeLeft = 0;
  if (extraTimeCount >= TIME_COINS_LADDER.length || DAILY || ZEN) return timesUp();
  timeAsking = true; sel = null; tip(false); updateHud();
  $('timeCoinsLbl').textContent = String(timeCoinsCost());
  const sw = $('timeStreakWarn');
  if (sw) {
    const ws = typeof STORE.winStreak === 'function' ? STORE.winStreak() : 0;
    const infH = typeof STORE.hasInfiniteHearts === 'function' && STORE.hasInfiniteHearts();
    sw.style.display = 'inline-block';
    if (ws >= 2 && !infH) sw.textContent = `Don't lose 1 ❤️ Life & your ${ws}× Win Streak!`;
    else if (ws >= 2) sw.textContent = `Don't lose your ${ws}× Win Streak!`;
    else if (!infH) sw.textContent = `Save your ❤️ Life & keep playing!`;
    else sw.style.display = 'none';
  }
  NATIVE.track('rescue_open', { coins: STORE.coins(), cost: timeCoinsCost(), step: extraTimeCount + 1, difficulty: D_SEL, level: LEVEL });
  timeOfferText();
  $('timeAsk').classList.add('on');
}
function extraTime(secs = 30) {
  extraTimeCount++; timeLeft = secs; lastSec = -1;
  _prevStarLost = [false, false, false];
  $('timeAsk').classList.remove('on'); timeAsking = false;
  $('timer').classList.remove('up');
  updateHud(); saveGame();
}
async function completeTimeRescue(sku) {
  pendingTimeRescue = false;
  if ($('timeRescue')) $('timeRescue').disabled = false;
  if ($('timeBossPack')) $('timeBossPack').disabled = false;
  NATIVE.track('rescue_buy', { sku, difficulty: D_SEL, level: LEVEL });
  extraTime(45);
  SFX.win && SFX.win();
  showStreakToast('⚡ Rescued! +45s & +1 Piece Placed!');
  const p = puzzle.solution.find(q => !placed[q.id] || placed[q.id].ox !== q.ox || placed[q.id].oy !== q.oy || keyOf(placed[q.id].cells) !== keyOf(q.cells));
  if (p) {
    liftOff(p.id);
    for (const [cx, cy] of p.cells) { const o = board[(p.oy + cy) * COLS + p.ox + cx]; if (o && o !== '#') liftOff(o); }
    orient[p.id] = p.cells; setBalls(pieces[p.id], p.cells);
    setCells(board, p.cells, p.ox, p.oy, p.id);
    placed[p.id] = { cells: p.cells, ox: p.ox, oy: p.oy, locked: false };
    busy = true; pieces[p.id].userData.lift = 26;
    await seat(pieces[p.id], p.cells, p.ox, p.oy, 420);
    busy = false; settleTray(); updateHud(); checkWin();
  }
}
$('timeCoins').onclick = () => {
  if ($('timeWatch').disabled || $('timeCoins').disabled || pendingTimeRescue) return;
  const cost = timeCoinsCost();
  if (STORE.coins() < cost) { SFX.deny(); timeOfferText(); return; }
  STORE.addCoins(-cost); NATIVE.save();
  NATIVE.track('extra_time_coins', { coins: cost, step: extraTimeCount + 1, difficulty: D_SEL, level: LEVEL });
  extraTime(30);
};
if ($('timeRescue')) $('timeRescue').onclick = () => {
  if (pendingTimeRescue) return;
  if (!NATIVE.iap) { STORE.addCoins(500); completeTimeRescue(rescueSku); return; }
  if (!NATIVE.prices[rescueSku]) { SFX.deny(); return; }
  pendingTimeRescue = true; $('timeRescue').disabled = true;
  NATIVE.track('iap_tap', { sku: rescueSku, src: 'time_rescue' });
  NATIVE.buy(rescueSku);
};
if ($('timeBossPack')) $('timeBossPack').onclick = () => {
  if (pendingTimeRescue) return;
  if (!NATIVE.iap) { STORE.addCoins(1000); STORE.addHints(30); hints = STORE.hints(); completeTimeRescue(NATIVE.SUPPORTER); return; }
  if (!NATIVE.prices[NATIVE.SUPPORTER]) { SFX.deny(); return; }
  pendingTimeRescue = true; $('timeBossPack').disabled = true;
  NATIVE.track('iap_tap', { sku: NATIVE.SUPPORTER, src: 'boss_rescue' });
  NATIVE.buy(NATIVE.SUPPORTER);
};
$('timeGiveUp').onclick = () => { if ($('timeWatch').disabled || pendingTimeRescue) return; $('timeAsk').classList.remove('on'); timeAsking = false; timesUp(); };
addEventListener('np-coins', () => {
  if (pendingTimeRescue) completeTimeRescue(rescueSku);
});
addEventListener('np-supporter', () => {
  hints = STORE.hints(); updateHud();
  if (pendingTimeRescue) completeTimeRescue(NATIVE.SUPPORTER);
});
addEventListener('np-hints', e => {
  if (pendingTimeRescue) { hints = STORE.hints(); completeTimeRescue('hints15'); return; }
  const was = pendingHintBuy; pendingHintBuy = false;
  $('adBuy').disabled = false;
  hints = STORE.hints(); updateHud();
  if (was) {
    NATIVE.track('hint_pack_buy', { hints: (e.detail && e.detail.hints) || 15, difficulty: D_SEL, level: LEVEL });
    closeHintAsk(); $('hint').onclick();
  }
});
addEventListener('np-iap', () => {
  pendingHintBuy = false; pendingTimeRescue = false;
  $('adBuy').disabled = false;
  if ($('timeRescue')) $('timeRescue').disabled = false;
  if ($('timeBossPack')) $('timeBossPack').disabled = false;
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

// Cozy Playful Pixar-Toy TIME'S UP: loose pieces tuck smoothly into lid as it closes -> closed case glides to EXACT Victory winSettledTop() -> bouncy Time's Up! stays visible -> frameless Retry slides in below!
function timesUp() {
  timeLeft = 0; done = true; busy = true; clearSave(); quitSent = true;
  if (typeof STORE.resetWinStreak === 'function') STORE.resetWinStreak();
  if (typeof STORE.loseHeart === 'function') STORE.loseHeart();
  NATIVE.track('level_failed', { difficulty: D_SEL, level: LEVEL });
  returnHome(); sel = null; tip(false); updateHud();
  const tm = $('timer'); tm.classList.remove('low'); tm.classList.add('up');
  SFX.alarm();
  if (typeof NATIVE !== 'undefined' && NATIVE.haptic) NATIVE.haptic('medium');
  const st = $('stage');
  if (st) st.classList.add('ended');
  // Smoothly tuck loose pieces down into the lid right as it begins closing so nothing floats above the closed case!
  for (const id in slots) {
    const u = pieces[id].userData, s0 = u.s;
    tween(240, k => { u.s = Math.max(0.001, s0 * (1 - k)); u.lift = -k * 8; }, ease.in);
  }
  setTimeout(async () => {
    hideLoose();
    await moveLid(1, 380);
    if (typeof clearGameplayFx === 'function') clearGameplayFx();
    thud(); shakeCase(240, 0.45);
    // Glide closed case to the EXACT SAME Y position as Victory!
    winPhase = 2;
    const topTarget = winSettledTop();
    glideClosedCaseTo(topTarget);
    if (typeof winSpotlight === 'function') winSpotlight(true);
    const tu = $('tuOmni');
    if (tu) {
      tu.classList.remove('on', 'hit'); void tu.offsetWidth;
      tu.classList.add('on');
      setTimeout(() => {
        if (!tu.classList.contains('on')) return;
        tu.classList.add('hit');
        SFX.deflate && SFX.deflate();
      }, 150);
    }
  }, 200);
  // Keep Time's Up! visible (ZERO blank frame!) while frameless Retry + Map slide in right beneath it
  setTimeout(() => {
    tm.classList.remove('up');
    result(T('timesUp'), 0, T('soClose'), 'retry');
  }, 1150);
}

// ---------------- loop ----------------
let last = 0, lastSec = -1;
function frame(now) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
  runTweens(now);
  if (!done && !timeAsking && !hintAsking && loaded && lidT < 0.02 && !document.hidden && !window.__adPlaying) {   // the clock stops while an ad or an in-level offer is on screen
    if (frozenLeft > 0) { frozenLeft = Math.max(0, frozenLeft - dt); }
    else if (!coachOn) { timeLeft -= dt; }   // the first-level coach has no countdown
    used += dt;
    if (timeLeft <= 0) outOfTime();
    const s = (DAILY || ZEN) ? Math.floor(used) : Math.ceil(timeLeft); if (s !== lastSec) { lastSec = s; updateHud(); }
  }
  runFx(dt);
  let moved = false;
  for (const id in pieces) if (sync(pieces[id], now)) moved = true;
  // Strictly render-on-demand: 0 WebGL draw calls when board is idle!
  if (moved || sceneDirty || drag || tweens.size > 0) {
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
  // Preserve active/settled golden win celebration layout on viewport resize (orientation, URL bar, split-screen)!
  if (winPhase === 1) {
    const mid = winMidCaseTop();
    glideClosedCaseTo(mid);
    if ($('winEmblem') && $('winEmblem').classList.contains('show')) $('winEmblem').style.top = (mid + EMB()) + 'px';
  } else if (winPhase === 2) {
    const topTarget = winSettledTop();
    glideClosedCaseTo(topTarget);
    if ($('winEmblem')) $('winEmblem').style.top = (topTarget + EMB()) + 'px';
  }
  const dy = CASE_TOP - ct0;   // stamps on the lid move with the case
  if (dy) for (const el of $('stamps').children) el.style.top = (parseFloat(el.style.top) + dy) + 'px';
  placeCard();
  if (typeof FX !== 'undefined' && FX.resize) FX.resize();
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
// Teaches ALL 3 core moves seamlessly: 1) Drag into holes, 2) Tap Turn, 3) Tap Flip!
const norm = c => { let r = c; for (let i = 0; i < 4; i++) r = xform(r, 'rot')[0]; return keyOf(r); };
const rotKeys = c => { const s = new Set(); let r = c; for (let i = 0; i < 4; i++) { s.add(keyOf(r)); r = xform(r, 'rot')[0]; } return s; };
const isChiral = c => !rotKeys(c).has(keyOf(xform(c, 'flip')[0]));
let coachOn = false, coachStep = 0, coachT0 = 0, coachTurnId = null, coachFlipId = null, coachKey = '', coachIv = 0, coachAnim = null;
function coachDeal() {
  const free = puzzle.solution.filter(p => !placed[p.id]);
  for (const p of free) { orient[p.id] = p.cells; setBalls(pieces[p.id], p.cells); }
  // 1) Pick a chiral piece to teach FLIP (1 tap of Flip mirrors it right into solution!)
  const f = [...free].find(p => isChiral(p.cells));
  if (f) {
    const fl = xform(f.cells, 'flip')[0];
    orient[f.id] = fl; setBalls(pieces[f.id], fl); coachFlipId = f.id;
  }
  // 2) Pick another rotating piece to teach TURN (1 tap of Turn rotates it right into solution!)
  const t = [...free].reverse().find(p => p.id !== coachFlipId && rotKeys(p.cells).size > 1);
  if (t) {
    let r = t.cells; for (let i = 0; i < 3; i++) r = xform(r, 'rot')[0];
    orient[t.id] = r; setBalls(pieces[t.id], r); coachTurnId = t.id;
  }
}
function coachStart() {
  if (done || coachOn) return;
  coachOn = true; coachT0 = Date.now();
  document.body.classList.add('coaching');
  const st = document.createElement('style');
  st.textContent = `
    #coachBub{position:fixed;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;box-sizing:border-box;
      pointer-events:none;text-align:center;animation:coachIn .3s cubic-bezier(.22,1.35,.36,1)}
    #coachTxt{font-family:Fredoka,system-ui,sans-serif;font-size:21px;font-weight:800;line-height:1.15;color:#FFFDF5;letter-spacing:0.2px;
      -webkit-text-stroke:3.5px #3D1A04;paint-order:stroke fill;text-shadow:0 3px 0 #3D1A04,0 6px 14px rgba(24,8,2,0.52)}
    #coachSkip{pointer-events:auto;font-family:Fredoka,system-ui,sans-serif;font-size:13px;font-weight:800;letter-spacing:0.4px;
      padding:3px 13px;border-radius:999px;border:1.5px solid rgba(255,250,235,0.45);
      background:rgba(48,22,6,0.42);color:#FFF8E2;text-shadow:0 1.5px 2px rgba(20,8,2,0.65);cursor:pointer;
      transition:transform 100ms ease}
    #coachSkip:active{transform:scale(0.92)}
    #coachHand{position:fixed;left:0;top:0;z-index:51;width:74px;height:74px;pointer-events:none;display:none;
      filter:drop-shadow(0 8px 12px rgba(20,8,2,0.48))}
    #coachHand img{width:100%;height:100%;object-fit:contain;display:block}
    .coachPulse{animation:coachGlow 900ms ease-in-out infinite !important}
    @keyframes coachGlow{50%{transform:scale(1.045);filter:drop-shadow(0 0 22px rgba(255,240,130,0.95)) brightness(1.12)}}
    @keyframes coachIn{from{opacity:0;transform:translateY(-8px) scale(0.94)}}`;
  document.head.appendChild(st);
  const b = document.createElement('div'); b.id = 'coachBub'; b.innerHTML = `<span id="coachTxt"></span><button id="coachSkip">${T('coachSkip')}</button>`;
  document.body.appendChild(b);
  const h = document.createElement('div'); h.id = 'coachHand'; h.innerHTML = '<img src="sprites/ic-hand-3d.webp" alt="">'; document.body.appendChild(h);
  $('coachSkip').onclick = e => { e.stopPropagation(); SFX.tap(); coachEnd('skip'); };
  NATIVE.track('tutorial_start');
  coachIv = setInterval(coachTick, 150); coachTick();
}
function coachEnd(how) {
  if (!coachOn) return;
  coachOn = false; clearInterval(coachIv);
  document.body.classList.remove('coaching');
  const secs = Math.round((Date.now() - coachT0) / 1000);
  try { localStorage.setItem('np_coach', how); } catch (e) {}
  if (how === 'skip') NATIVE.track('tutorial_skip', { step: coachStep, seconds: secs });
  else NATIVE.track('tutorial_done', { seconds: secs });
  if (coachAnim) coachAnim.cancel();
  $('rot').classList.remove('coachPulse');
  $('flip').classList.remove('coachPulse');
  for (const id of ['coachBub', 'coachHand']) { const el = $(id); if (el) el.remove(); }
  lastSec = -1; updateHud();
}
function coachShow(text, mode, from, to) {
  $('coachTxt').textContent = text;
  // Frameless bold prompt centered cleanly between Back and Reset orbs
  const bk = $('back').getBoundingClientRect(), rs = $('reset').getBoundingClientRect(), b = $('coachBub'), bb = b.style;
  bb.left = Math.round(bk.right + 6) + 'px';
  bb.width = Math.round(Math.max(150, rs.left - bk.right - 12)) + 'px';
  const bh = b.offsetHeight || 52;
  bb.top = Math.round(Math.max(6, (bk.top + bk.bottom - bh) / 2 + 2)) + 'px';
  $('rot').classList.toggle('coachPulse', mode === 'turn');
  $('flip').classList.toggle('coachPulse', mode === 'flip');
  const h = $('coachHand'), key = mode + (from ? from.map(Math.round) : '') + (to ? to.map(Math.round) : '');
  if (key === coachKey) return; coachKey = key;
  if (coachAnim) { coachAnim.cancel(); coachAnim = null; }
  if (!from) { h.style.display = 'none'; return; }
  h.style.display = 'block'; h.style.left = Math.round(from[0] - 24) + 'px'; h.style.top = Math.round(from[1] - 8) + 'px';
  const at = p => `translate(${Math.round(p[0] - from[0])}px, ${Math.round(p[1] - from[1])}px)`;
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
  const exactRight = id => keyOf(orient[id]) === keyOf(sol(id).cells);
  const needsFlip = id => !rotKeys(sol(id).cells).has(keyOf(orient[id]));
  let id = drag ? drag.id : sel && !placed[sel] ? sel : null;
  // Guide order: 1) ready-to-drag piece, 2) Turn piece, 3) Flip piece!
  if (!id) id = (free.find(p => exactRight(p.id)) || free.find(p => !needsFlip(p.id)) || free[0]).id;
  const p = sol(id), u = pieces[id].userData, here = toScreen(u.x, u.y), there = toScreen(...boardXY(p.cells, p.ox, p.oy));
  const say = (id === coachTurnId || id === coachFlipId) ? T('coachIn') : n ? T('coachNext') : T('coachDrag');
  if (exactRight(id)) {
    if (drag && !drag.parked) coachShow(say, 'hold', there);
    else coachShow(say, 'drag', here, there);
  } else if (needsFlip(id)) {
    if (drag || sel === id) {
      const r = $('flip').getBoundingClientRect();
      coachShow(T('coachFlip') || 'Tap Flip to mirror it', 'flip', [r.left + r.width / 2, r.top + r.height * 0.45]);
    } else {
      coachShow(T('coachTapFlip') || 'Tap this piece, then press Flip', 'tap', here);
    }
  } else {
    if (drag || sel === id) {
      const r = $('rot').getBoundingClientRect();
      coachShow(T('coachTurn'), 'turn', [r.left + r.width / 2, r.top + r.height * 0.45]);
    } else {
      coachShow(T('coachTap'), 'tap', here);
    }
  }
}

const _ca = STORE.caseArt();
document.documentElement.style.setProperty('--skin', _ca.lidFilter);
if (!SHAPED_11X5 && !CUSTOM_CASE && _ca.base !== 'sprites/case-base.webp') {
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
