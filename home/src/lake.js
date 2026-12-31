import * as THREE from 'three';
import * as sound from './sound.js';
import { Water } from './water.js';

/* The front page is the last three pieces of a level. The case floats: every piece you put in weighs it down on that side. */

const $ = (s) => document.querySelector(s), { clamp, lerp, smoothstep } = THREE.MathUtils, rnd = (a, b) => a + Math.random() * (b - a), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** The board, solved. A capital is still outside the case. */
const BOARD = ['ccbbEEjddHH', 'KcbbiEjjddH', 'KciiiEljjHH', 'KKiffElggaa', 'Kffflllggga'];
const COLOURS = 'ABCDEFGHIJKL', SWATCH = { K: 0xff9a2e, E: 0x3f6cff, H: 0xffd82e };
/** Outline of the case, height of the holes, how far the lid stands open. */
const HALF = { x: 6.55, z: 3.55, r: 1.75 }, HOLES = 0.55, HINGE = v3(0, 1.08, -3.42), OPEN = 1.5, R = 0.495;
const SHORE = -4.5;
/** The same grain every time, so that the picture that stands there first looks like the real thing. */
let seed = 7; const grain = (a, b) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);

const mobile = matchMedia('(pointer: coarse)').matches;

/** A rounded box drawn as rings: each step of the profile is [how far in, how high]. */
function rings(profile, half = HALF, n = 9) {
  const pos = [], idx = [], per = (n + 1) * 4;
  for (const [inn, y] of profile) { const r = Math.max(half.r - inn, 0.02); for (let c = 0; c < 4; c++) for (let k = 0; k <= n; k++) { const a = (c + k / n) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1; pos.push(sx * (half.x - inn - r) + Math.cos(a) * r, y, sz * (half.z - inn - r) + Math.sin(a) * r); } }
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < per; i++) { const a = j * per + i, b = j * per + (i + 1) % per; idx.push(a, a + per, b, b, a + per, b + per); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function plate(inn, holes = []) {
  const s = new THREE.Shape(), x = HALF.x - inn, z = HALF.z - inn, r = HALF.r - inn;
  s.absarc(x - r, z - r, r, 0, Math.PI / 2); s.absarc(r - x, z - r, r, Math.PI / 2, Math.PI); s.absarc(r - x, r - z, r, Math.PI, Math.PI * 1.5); s.absarc(x - r, r - z, r, Math.PI * 1.5, Math.PI * 2);
  for (const [hx, hz] of holes) { const h = new THREE.Path(); h.absarc(hx, -hz, 0.45, 0, Math.PI * 2, true); s.holes.push(h); }
  return new THREE.ShapeGeometry(s, 9).rotateX(-Math.PI / 2);
}

class Lake {
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 1, 200); water = new Water(HALF);
  boat = new THREE.Group(); lid = new THREE.Group(); bob = { y: 0, v: 0, rx: 0, rz: 0, vx: 0, vz: 0 };
  beads = []; pieces = []; drops = []; t = 0; last = 0; since = 0; mode = 'play'; open = 1; end = 0; shake = 0; count = 0; touched = false; idle = 0; tick0 = 0; drag = null; cat = { y: 0, v: 0, face: '' };

  constructor() {
    const { gl, scene, boat, water } = this; $('#view').append(gl.domElement); gl.setPixelRatio(this.sharp); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.debug.checkShaderErrors = location.hash === '#check';
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.1); sun.position.set(-9, 20, -4); sun.castShadow = true; sun.shadow.mapSize.setScalar(1024); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 4, far: 42 }); sun.shadow.normalBias = 0.06; sun.shadow.radius = 3; sun.shadow.intensity = 0.6;
    scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x9fd6c4, 1.15), water.mesh, boat); scene.environment = this.sky(); scene.environmentIntensity = 0.55;
    this.case(); this.jetty(); this.fill(); this.spray();
  }
  sharp = Math.min(mobile ? 2 : 2, devicePixelRatio);
  /** What the plastic mirrors: a pale sky with one bright window in it. */
  sky() {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 24, 12), c = [], p = g.attributes.position, a = new THREE.Color(0x5b8f7c), b = new THREE.Color(0xdff2ff), m = new THREE.Color(); for (let i = 0; i < p.count; i++) { m.lerpColors(a, b, smoothstep(p.getY(i), -8, 10)); c.push(m.r, m.g, m.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const w = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9, 8.6), side: THREE.DoubleSide })); w.position.set(-3, 13, -9); w.lookAt(0, 0, 0); s.add(w);
    const gen = new THREE.PMREMGenerator(this.gl), map = gen.fromScene(s, 0.02).texture; gen.dispose(); return map;
  }
  plastic(c, rough = 0.3) { return new THREE.MeshStandardMaterial({ color: c, roughness: rough, side: THREE.DoubleSide }); }

  case() {
    const { boat, lid } = this, add = (to, g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; to.add(o); return o; };
    const green = this.plastic(0x7ed130), inside = this.plastic(0x93d84a, 0.42), spots = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 11; i++) spots.push([i - 5, j - 2]);
    add(boat, rings([[1.3, -1], [0.6, -1], [0.2, -0.82], [0.02, -0.4], [0, 0.7], [0.05, 0.92], [0.18, 1.04], [0.36, 1.06], [0.52, 0.98], [0.6, 0.84], [0.64, 0.66], [0.72, 0.57], [0.84, HOLES]]), green);
    add(boat, plate(0.83, spots), inside, false).position.y = HOLES; add(boat, plate(1.2), green, false).position.y = -1;
    const at = new THREE.Matrix4(), many = (g, m, y) => { const o = new THREE.InstancedMesh(g, m, 55); spots.forEach(([x, z], k) => o.setMatrixAt(k, at.makeTranslation(x, y, z))); o.receiveShadow = true; boat.add(o); return o; };
    many(new THREE.SphereGeometry(0.47, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), this.plastic(0x4f9a1c, 0.5), HOLES + 0.02);
    many(new THREE.TorusGeometry(0.455, 0.04, 6, 24).rotateX(Math.PI / 2), this.plastic(0xa6e35c, 0.25), HOLES);
    const tab = (to, y, z, h) => add(to, new THREE.CapsuleGeometry(0.4, 1.2, 8, 20).rotateZ(Math.PI / 2).scale(1, h / 0.8, 0.95), green).position.set(0, y, z);
    tab(boat, 0.5, HALF.z + 0.26, 0.74);
    for (const x of [-3.6, 3.6]) { const o = add(boat, new THREE.CapsuleGeometry(0.2, 1.3, 4, 12).rotateZ(Math.PI / 2), green); o.position.set(x, HINGE.y - 0.03, HINGE.z - 0.16); }
    // The lid, as it lies when it is shut, turning around its back edge.
    lid.position.copy(HINGE); boat.add(lid); const in_ = new THREE.Group(); in_.position.z = -HINGE.z; lid.add(in_);
    add(in_, rings([[0.95, 0.52], [0.8, 0.5], [0.66, 0.4], [0.58, 0.1], [0.44, 0], [0.12, 0], [0.02, 0.1], [0, 0.5], [0.1, 0.76], [0.3, 0.92], [0.55, 0.95], [0.74, 0.88], [0.84, 0.78], [1, 0.75]]), green);
    add(in_, plate(0.94), Object.assign(this.plastic(0x93d84a, 0.42), { emissive: new THREE.Color(0x3c6a12) }), false).position.y = 0.52; add(in_, plate(0.99), new THREE.MeshBasicMaterial({ color: 0x7fd72a, side: THREE.DoubleSide })).position.y = 0.75;
    tab(in_, 0.42, HALF.z + 0.26, 0.62);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(9.9, 5.66).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.art('lid.webp'), transparent: true, depthWrite: false })); face.position.set(0, 0.79, 0.05); in_.add(face); this.face = face;
  }
  loads = [];
  art(name) { let done; this.loads.push(new Promise((r) => { done = r; })); const t = new THREE.TextureLoader().load(new URL(`art/${name}`, import.meta.url).href, done, undefined, done); t.colorSpace = THREE.SRGBColorSpace; return t; }

  /** The landing stage the case is tied to, and the cat on it. */
  jetty() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#c98d55'; x.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${i % 3 ? '96,52,22' : '255,214,160'},${grain(0.05, 0.2)})`; x.lineWidth = grain(1, 3.5); const a = grain(0, 128); x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + grain(-9, 9), 170, a + grain(-9, 9), 340, a + grain(-5, 5), 512); x.stroke(); }
    for (let i = 0; i < 2; i++) { const a = grain(30, 100), b = grain(60, 450); for (let k = 5; k > 0; k--) { x.strokeStyle = `rgba(92,48,20,${0.28 - k * 0.03})`; x.beginPath(); x.ellipse(a, b, k * 2.6, k * 6, 0, 0, 7); x.stroke(); } }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const wood = new THREE.MeshStandardMaterial({ map, roughness: 0.85, envMapIntensity: 0.4 }), n = 30, o = new THREE.InstancedMesh(new THREE.BoxGeometry(1.86, 0.5, 26), wood, n), m = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < n; i++) { const w = Math.sin(i * 12.9898) * 43758.5453 % 1; o.setMatrixAt(i, m.makeTranslation((i - n / 2 + 0.5) * 1.98, 1.1 + w * 0.05, SHORE - 13 + w * 0.32)); o.setColorAt(i, col.setHSL(0.075 + w * 0.008, 0.3, 0.8 + w * 0.13)); } o.receiveShadow = true; this.scene.add(o);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(64, 0.9, 0.5), new THREE.MeshStandardMaterial({ color: 0x5c3519, roughness: 1 })); beam.position.set(0, 0.35, SHORE - 0.75); this.scene.add(beam);
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.68, 4.2, 18), new THREE.MeshStandardMaterial({ map, color: 0xd9b08c, roughness: 0.9 }), 6), rope = new THREE.InstancedMesh(new THREE.TorusGeometry(0.7, 0.15, 8, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf3e2c0, roughness: 0.95 }), 18);
    [-25, -16, -8.3, 8.3, 16, 25].forEach((px, k) => { post.setMatrixAt(k, m.makeTranslation(px, 0.5, SHORE - 0.1)); for (let i = 0; i < 3; i++) rope.setMatrixAt(k * 3 + i, m.makeTranslation(px, 1.62 + i * 0.25, SHORE - 0.1)); }); post.castShadow = rope.castShadow = true; this.scene.add(post, rope);
    // Lily pads, for the waves to play with.
    const pad = new THREE.CircleGeometry(1, 26, 0.3, 5.7).rotateX(-Math.PI / 2); this.pads = new THREE.InstancedMesh(pad, new THREE.MeshStandardMaterial({ color: 0x3f9a3a, roughness: 0.55, side: THREE.DoubleSide }), 9); this.padAt = [[-6.3, 13.4, 1.3], [-8.6, 11.6, 0.9], [6.7, 14.2, 1.15], [8.7, 11, 1.4], [-12.5, 5, 1.5], [-14.4, 7, 1], [-17.5, 2.5, 1.3], [19, 4, 1.2], [17.6, 7.6, 1.6]]; this.scene.add(this.pads);
    this.catPictures = Object.fromEntries(['idle', 'blink', 'think', 'cheer'].map((k) => [k, this.art(`cat-${k}.webp`)]));
    this.puss = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4).translate(0, 2.55, 0), new THREE.MeshBasicMaterial({ map: this.catPictures.idle, transparent: true, alphaTest: 0.02 })); this.scene.add(this.puss);
    this.catShade = this.blob(1); this.scene.add(this.catShade);
  }
  soft() { if (!this.softMap) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(24,30,40,.7)'); g.addColorStop(0.5, 'rgba(24,30,40,.38)'); g.addColorStop(1, 'rgba(24,30,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.softMap = new THREE.CanvasTexture(c); } return this.softMap; }
  blob(n) { return new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.soft(), transparent: true, depthWrite: false }), n); }

  /** All 55 beads in one go: the game's painted beads, one picture for all colours. */
  fill() {
    const g = new THREE.SphereGeometry(1, 26, 18), tile = new Float32Array(60), out = {}; BOARD.forEach((row, j) => [...row].forEach((ch, i) => {
      const k = this.beads.length, id = ch.toUpperCase(), b = { k, id, home: v3(i - 5, HOLES + 0.17, j - 2), p: v3(), v: v3(), sq: 0, sv: 0, hop: 0, hv: 0, in: ch !== id }; tile[k] = COLOURS.indexOf(id); this.beads.push(b); if (!b.in) (out[id] ??= []).push(b);
    }));
    'KEH'.split('').forEach((id, n) => { const all = out[id], mid = v3(); all.forEach((b) => mid.add(b.home)); mid.divideScalar(all.length); all.sort((a, b) => a.home.z - b.home.z || a.home.x - b.home.x); all.forEach((b) => { b.off = b.home.clone().sub(mid).setY(0); });
      const glow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: SWATCH[id], transparent: true, opacity: 0, depthWrite: false }), all.length), m = new THREE.Matrix4(); all.forEach((b, i) => glow.setMatrixAt(i, m.makeTranslation(b.home.x, HOLES + 0.015, b.home.z))); glow.renderOrder = 2; this.boat.add(glow);
      this.pieces.push({ id, n, beads: all, mid: mid.setY(0), at: v3(), to: v3(), yaw: [0.16, -0.1, 0.2][n], rest: [0.16, -0.1, 0.2][n], state: 'float', glow, lit: 0, up: 0 }); });
    const paint = (extra) => { const m = new THREE.MeshMatcapMaterial({ matcap: this.beadMap ??= Object.assign(this.art('beads.webp'), { generateMipmaps: false, minFilter: THREE.LinearFilter }), ...extra });
      m.onBeforeCompile = (s) => { s.uniforms.shade = this.shade; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float tile; varying float vTile; void main() { vTile = tile;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vTile; uniform float shade; void main() {').replace('* 0.495 + 0.5;', '* 0.485 + 0.5; float tx = mod(vTile + .5, 4.) - .5, ty = floor((vTile + .5) / 4.); uv = vec2((uv.x + tx) / 4., (uv.y + 3. - ty) / 4.);').replace('#include <opaque_fragment>', 'outgoingLight *= shade;\n#include <opaque_fragment>'); }; return m; };
    this.shade = { value: 1 }; g.setAttribute('tile', new THREE.InstancedBufferAttribute(tile.slice(0, 55), 1)); this.balls = new THREE.InstancedMesh(g, paint({}), 55); this.balls.castShadow = true; this.balls.frustumCulled = false; this.scene.add(this.balls);
    // The one that shows the way.
    const g2 = new THREE.SphereGeometry(1, 20, 14); this.ghostTile = new THREE.InstancedBufferAttribute(new Float32Array(5), 1); g2.setAttribute('tile', this.ghostTile); this.ghost = new THREE.InstancedMesh(g2, paint({ transparent: true, opacity: 0.5 }), 5); this.ghost.frustumCulled = false; this.ghost.renderOrder = 4; this.scene.add(this.ghost);
    this.shadows = this.blob(15); this.shadows.frustumCulled = false; this.shadows.renderOrder = 1; this.scene.add(this.shadows);
  }
  spray() { this.wet = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xe9fbff, transparent: true, opacity: 0.8 }), 200); this.wet.frustumCulled = false; this.wet.count = 0; this.scene.add(this.wet); }
  splash(x, z, n, fast, wide = 0.4) { for (let i = 0; i < n && this.drops.length < 200; i++) { const a = rnd(0, 6.283), s = rnd(0.3, 1) * fast; this.drops.push({ p: v3(x + Math.cos(a) * wide * rnd(0.6, 1), 0.1, z + Math.sin(a) * wide * rnd(0.6, 1)), v: v3(Math.cos(a) * s * 0.6, s * rnd(0.8, 1.7), Math.sin(a) * s * 0.6), r: rnd(0.06, 0.17) }); } }
  /** A splash all around the case. */
  crown(n, fast) { for (let i = 0; i < n && this.drops.length < 200; i++) { const a = rnd(0, 6.283), c = Math.cos(a), s = Math.sin(a), f = rnd(0.5, 1) * fast; this.drops.push({ p: v3(c * HALF.x * 1.02, 0.1, s * HALF.z * 1.05), v: v3(c * f * 0.55, f * rnd(0.8, 1.5), s * f * 0.55), r: rnd(0.05, 0.17) }); } }

  /** Where the pieces wait depends on the shape of the screen. The numbers match the picture in style.css. */
  resize() {
    const e = $('#view'), w = e.clientWidth, h = e.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.tall = w < h; const { tall } = this;
    this.s = tall ? Math.min(w / 13.7, h / 28) : Math.min(h / 16.4, w / 30); this.cy = tall ? 0.51 : 0.645; this.cx = tall ? 0.5 : 0.5;
    this.pose(w, h);
    this.water.span(w / this.s * 0.6 + 3); const homes = tall ? [[-4.3, 6.6], [0, 6.5], [4.3, 6.3]] : [[-9.2, -1], [9.2, -0.4], [12, 1.8]]; this.pieces.forEach((p, i) => { p.home = v3(homes[i][0], 0, homes[i][1]); if (p.state === 'float') { p.at.copy(p.home); } });
    this.side = tall ? 3.7 : 2.6; this.puss.position.set(this.side, 1.4, SHORE - 2.9); this.puss.quaternion.copy(this.cam.quaternion);
    if (!this.placed) { this.placed = true; for (const p of this.pieces) for (const b of p.beads) b.p.copy(this.floatAt(p, b)); }
  }
  pose(w, h) {
    this.gl.setPixelRatio(this.sharp); this.gl.setSize(w, h, false); const full = this.s * 60, D = 44, a = 0.97; this.cam.fov = 2 * Math.atan(30 / D) * 180 / Math.PI; this.cam.aspect = 1; this.cam.setViewOffset(full, full, full / 2 - w * this.cx, full / 2 - h * this.cy, w, h);
    this.cam.position.set(0, Math.sin(a) * D, Math.cos(a) * D); this.cam.lookAt(0, 0, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  tmp = v3(); tmp2 = v3(); mat = new THREE.Matrix4(); q = new THREE.Quaternion(); noTurn = new THREE.Quaternion(); size = v3();
  floatAt(p, b, out = v3()) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); out.set(p.at.x + b.off.x * c + b.off.z * s, 0, p.at.z - b.off.x * s + b.off.z * c); out.y = p.up || 0.08 + this.water.at(out.x, out.z) * 1.1 + Math.sin(this.t * 1.7 + out.x * 1.3 + out.z) * 0.05; return out; }
  /** From the finger to the height at which a piece hangs. */
  ground(x, y, high) { const r = $('#view').getBoundingClientRect(), a = this.tmp.set(((x - r.left) / this.w) * 2 - 1, 1 - ((y - r.top) / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position); const k = (high - this.cam.position.y) / a.y; return a.multiplyScalar(k).add(this.cam.position).clone(); }
  hit(x, y) {
    if (this.mode !== 'play') return null; const r = $('#view').getBoundingClientRect(); let best = null, near = Math.max(30, this.s * 1.15);
    for (const p of this.pieces) if (p.state === 'float') for (const b of p.beads) { const a = this.tmp.copy(b.p).project(this.cam), d = Math.hypot((a.x + 1) / 2 * this.w + r.left - x, (1 - a.y) / 2 * this.h + r.top - y); if (d < near) { near = d; best = p; } }
    return best;
  }

  grab(p, x, y, touch) {
    this.untouched(); sound.wake(); sound.pick(); const g = this.ground(x, y, 1.7); this.drag = { p, dx: p.at.x - g.x, dz: p.at.z - g.z, carry: touch ? 1.7 : 0, x, y, from: performance.now(), far: 0, lift: 0 }; p.state = 'drag'; this.water.drop(p.at.x, p.at.z, 1.8, -0.35); this.splash(p.at.x, p.at.z, 6, 4, 1);
    document.documentElement.classList.add('dragging'); navigator.vibrate?.(8);
  }
  move(x, y) { const d = this.drag; d.far = Math.max(d.far, Math.hypot(x - d.x, y - d.y)); d.nx = x; d.ny = y; }
  gap(p) { return Math.hypot(p.to.x - p.mid.x, p.to.z - p.mid.z); }
  drop() {
    const d = this.drag; if (!d) return; this.drag = null; document.documentElement.classList.remove('dragging'); const { p } = d;
    // A tap and nothing else: the piece finds its own way.
    if (this.gap(p) < 2.6 || (d.far < 9 && performance.now() - d.from < 450)) return this.put(p);
    p.state = 'float'; p.up = 0; this.water.drop(p.at.x, p.at.z, 2, 0.9); this.splash(p.at.x, p.at.z, 12, 6, 0.9); sound.splash(0.5);
  }
  /** Bead after bead into its hole. */
  put(p) {
    if (p.state === 'fly' || p.state === 'in') return; if (this.drag?.p === p) { this.drag = null; document.documentElement.classList.remove('dragging'); } p.state = 'fly'; p.t = 0; p.beads.forEach((b, i) => { b.from = b.p.clone(); b.start = i * 0.06; b.in = false; }); p.took = 0;
  }
  untouched() { if (this.touched) return; this.touched = true; window.npTrack?.('front_play_start', {}); }
  skip() { sound.wake(); this.untouched(); this.pieces.filter((p) => p.state !== 'in').forEach((p, i) => setTimeout(() => this.put(p), i * 330)); }
  again() { this.go('play'); this.pieces.forEach((p) => { p.state = 'float'; p.up = 0; p.at.copy(p.home); p.at.z += 9; p.beads.forEach((b) => { b.in = false; this.floatAt(p, b, b.p); b.v.set(0, 0, 0); }); }); this.count = 0; sound.leap(); }
  go(mode) { this.mode = mode; this.since = 0; document.documentElement.classList.toggle('done', mode === 'done'); document.documentElement.classList.toggle('closing', mode !== 'play'); }

  landed(p) {
    p.state = 'in'; this.count++; sound.piece(this.count); this.bob.v -= 1.5; this.water.push(0.28); this.splash(p.mid.x, HALF.z + 0.2, 8, 4, 0.8); navigator.vibrate?.(14); this.cat.v = 5; this.cat.until = this.t + 0.8;
    for (const b of this.beads) if (b.in) { const d = b.home.distanceTo(this.tmp.set(p.mid.x, b.home.y, p.mid.z)); if (d < 4.5) b.wait = this.t + d * 0.035, b.kick = 2.6 * (1 - d / 5); }
    if (this.count === 3) { this.go('wave'); window.npTrack?.('front_case_full', {}); }
  }

  /** What happens by itself once the case is full: a wave runs over the beads, the lid falls, the case leaps. */
  story(dt) {
    const s = this.since; const at = (when, f) => { if (s >= when && s - dt < when) f(); };
    if (this.mode === 'wave') {
      at(0.35, () => { sound.wave(); for (const b of this.beads) { b.wait = this.t + (b.home.x + 5) * 0.045 + (b.home.z + 2) * 0.012; b.kick = 4.4; } });
      this.open = s < 1 ? 1 : 1 - clamp((s - 1) / 0.42, 0, 1) ** 2;
      if (s >= 1.42) { this.go('shut'); sound.shut(); this.shake = 0.3; this.bob.v = -4; this.water.push(0.4); this.crown(40, 7); this.squash = -4; navigator.vibrate?.([20, 40, 12]); }
    } else if (this.mode === 'shut') {
      this.open = Math.max(0, Math.sin(clamp(s / 0.2, 0, 1) * Math.PI) * 0.045);
      if (s > 0.5) { this.go('leap'); sound.leap(); this.crown(60, 10); this.water.push(-0.6); this.squash = 5; }
    } else if (this.mode === 'leap') {
      const T = 1.05, k = clamp(s / T, 0, 1); this.air = 4 * 5.4 * k * (1 - k); this.flip = -Math.PI * 2 * smoothstep(k, 0.04, 0.93);
      if (k >= 1) { this.air = 0; this.flip = 0; this.go('done'); sound.splash(1.2); sound.win(); this.shake = 0.5; this.bob.v = -7; this.water.push(0.8); this.crown(150, 12); this.squash = -6; this.cat.v = 9; navigator.vibrate?.(30); window.npTrack?.('front_case_shut', {}); }
    }
    if (this.mode === 'play' && this.open < 1) { this.open = Math.min(1, this.open + dt * 2.2); }
  }
  air = 0; flip = 0; squash = 0; sq = 0;

  step(dt) {
    const { water, bob, t } = this; this.story(dt); this.acc = Math.min(3 / 60, (this.acc ?? 0) + dt); while (this.acc >= 1 / 60) { water.step(); this.acc -= 1 / 60; }
    // The case rides the waves and leans to where the beads are.
    let wx = 0, wz = 0; for (const b of this.beads) if (b.in) { wx += b.home.x; wz += b.home.z; }
    const ride = (x, z) => water.at(x, z), left = ride(-7.2, 0), right = ride(7.2, 0), back = ride(0, -4), front = ride(0, 4.3), calm = this.mode === 'play' || this.mode === 'wave' ? 1 : 0.4;
    const ry = (left + right + front) * 0.12 + Math.sin(t * 1.3) * 0.05 - this.count * 0.05, rz = (-wx * 0.0052 + (right - left) * 0.03 + Math.sin(t * 0.9) * 0.012) * calm, rx = (wz * 0.004 + (back - front) * 0.03 + Math.sin(t * 1.1 + 1) * 0.012) * calm + (this.mode === 'done' ? 0.16 : 0);
    bob.v += ((ry - bob.y) * 60 - bob.v * 5) * dt; bob.vz += ((rz - bob.rz) * 34 - bob.vz * 2.6) * dt; bob.vx += ((rx - bob.rx) * 34 - bob.vx * 3) * dt; bob.y += bob.v * dt; bob.rz += bob.vz * dt; bob.rx += bob.vx * dt;
    if (Math.abs(bob.v) > 0.6 && !this.air) water.push(-bob.v * dt * 0.5);
    this.squash += (-this.sq * 260 - this.squash * 11) * dt; this.sq += this.squash * dt; const q = clamp(this.sq, -0.25, 0.3);
    this.boat.position.set(0, bob.y + this.air, 0); this.boat.rotation.set(bob.rx + this.flip, 0, bob.rz); this.boat.scale.set(1 - q * 0.35, 1 + q, 1 - q * 0.35); this.lid.rotation.x = -this.open * OPEN; this.boat.updateMatrixWorld(true);
    water.uniforms.boat.value.set(0, this.air, 0); water.uniforms.t.value = t; this.shade.value = lerp(0.35, 1, smoothstep(this.open, 0.1, 0.75));

    const d = this.drag; if (d) {
      const { p } = d; d.lift = Math.min(1, d.lift + dt * 6); const g = this.ground(d.nx ?? d.x, d.ny ?? d.y, 1.7), keep = 1 - d.lift; p.to.set(g.x + d.dx * keep, 0, g.z + d.dz * keep - d.carry * d.lift);
      const gap = this.gap(p), pull = smoothstep(2.4 - gap, 0, 2.2) * 0.75; p.at.x = lerp(p.to.x, p.mid.x, pull); p.at.z = lerp(p.to.z, p.mid.z, pull); p.up = 1.7 * d.lift - pull * 0.35; p.yaw = lerp(p.yaw, 0, Math.min(1, dt * 12));
      if ((this.wake = (this.wake ?? 0) + dt) > 0.07) { this.wake = 0; water.drop(p.at.x, p.at.z, 1.2, 0.05); }
      if (gap < 0.75 && d.lift === 1) this.put(p);
    }
    for (const p of this.pieces) {
      const want = p === this.drag?.p ? 0.62 + 0.25 * Math.sin(t * 7) : this.hint?.p === p ? this.hint.a : 0; p.lit += (want - p.lit) * Math.min(1, dt * 9); p.glow.material.opacity = p.lit; p.glow.visible = p.lit > 0.01;
      if (p.state === 'float') { p.at.x += (p.home.x + Math.sin(t * 0.5 + p.n * 2) * 0.22 - p.at.x) * Math.min(1, dt * 1.6); p.at.z += (p.home.z + Math.cos(t * 0.6 + p.n) * 0.16 - p.at.z) * Math.min(1, dt * 1.6); p.yaw += (p.rest + Math.sin(t * 0.4 + p.n * 3) * 0.07 - p.yaw) * Math.min(1, dt * 2); }
      if (p.state === 'fly') { p.t += dt; }
      p.beads.forEach((b, i) => {
        if (p.state === 'in') return;
        if (p.state === 'fly') {
          const k = clamp((p.t - b.start) / 0.3, 0, 1); if (b.in) return; const to = this.tmp.copy(b.home).applyMatrix4(this.boat.matrixWorld), e = k * k * (3 - 2 * k); b.p.lerpVectors(b.from, to, e); b.p.y += Math.sin(k * Math.PI) * 1.5 * (1 - k * 0.4);
          if (k >= 1) { b.in = true; b.sq = 0.1; b.sv = 7; b.hop = b.hv = 0; sound.bead(p.took++); this.bob.v -= 0.5; if (p.took === p.beads.length) this.landed(p); } return;
        }
        // Each bead hangs on its own spring: the further from the front, the later it follows.
        const to = this.floatAt(p, b, this.tmp), k = p.state === 'drag' ? 330 / (1 + i * 0.32) : 70, c = p.state === 'drag' ? 0.95 : 0.8; b.v.addScaledVector(this.tmp2.copy(to).sub(b.p), k * dt).multiplyScalar(Math.exp(-2 * c * Math.sqrt(k) * 0.62 * dt)); b.p.addScaledVector(b.v, dt);
      });
    }
    for (const b of this.beads) {
      if (b.wait && t >= b.wait) { b.wait = 0; b.hv = b.kick; b.sv = -3; }
      if (b.in) { b.hv -= 26 * dt; b.hop += b.hv * dt; if (b.hop < 0) { if (b.hv < -1.4) b.sv += 4; b.hop = 0; b.hv = Math.max(0, -b.hv * 0.25); if (b.hv < 0.6) b.hv = 0; } b.p.copy(b.home); b.p.y += b.hop; b.p.applyMatrix4(this.boat.matrixWorld); }
      else { const v = clamp(-b.v.y * 0.012, -0.12, 0.12); b.sq += (v - b.sq) * Math.min(1, dt * 10); }
      b.sv += (-b.sq * 420 - b.sv * 13) * dt; b.sq = clamp(b.sq + b.sv * dt, -0.3, 0.42);
    }
    for (let i = this.drops.length; i--;) { const o = this.drops[i]; o.v.y -= 24 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < 0) { if (Math.random() < 0.35) water.drop(o.p.x, o.p.z, 0.6, 0.12); this.drops.splice(i, 1); } }
    this.show(dt); this.shake = Math.max(0, this.shake - dt * 1.3);
  }
  /** Until the first touch a see-through piece shows the way, again and again. */
  show(dt) {
    const p = this.pieces.find((x) => x.state === 'float'); this.idle = this.drag || this.mode !== 'play' || !p || this.pieces.some((x) => x.state === 'fly') ? 0 : this.idle + dt; const from = this.touched ? 5 : 1.3, s = this.idle - from; this.hint = null; this.ghost.visible = false;
    if (s < 0 || !p) return; const k = (s % 3.4) / 1.5, a = k < 1 ? Math.min(1, k * 5) : clamp(1 - (k - 1.25) * 3, 0, 1); if (a <= 0) return; this.hint = { p, a: a * 0.8 }; this.ghost.visible = true; this.ghost.material.opacity = a * 0.55; this.ghost.count = p.beads.length;
    const e = smoothstep(k, 0.12, 0.95); p.beads.forEach((b, i) => { const to = this.tmp.copy(b.home).applyMatrix4(this.boat.matrixWorld); this.tmp2.copy(b.p).lerp(to, e); this.tmp2.y += Math.sin(e * Math.PI) * 2.2 + 0.05; this.ghost.setMatrixAt(i, this.mat.compose(this.tmp2, this.noTurn, this.size.setScalar(R))); this.ghostTile.setX(i, COLOURS.indexOf(p.id)); }); this.ghost.instanceMatrix.needsUpdate = this.ghostTile.needsUpdate = true;
  }

  draw(dt) {
    const { t, cat, mat } = this; let n = 0; const hide = this.mode === 'shut' || this.mode === 'leap' || this.mode === 'done';
    for (const b of this.beads) { const y = R * (1 - b.sq), x = R * (1 + b.sq * 0.45); this.tmp2.copy(b.p); if (b.in) this.tmp2.y -= R * b.sq * 0.6; this.balls.setMatrixAt(b.k, mat.compose(this.tmp2, this.noTurn, this.size.set(x, y, x))); } this.balls.instanceMatrix.needsUpdate = true; this.balls.visible = !hide;
    for (const p of this.pieces) for (const b of p.beads) { const on = !b.in, up = Math.max(0, b.p.y); this.shadows.setMatrixAt(n++, mat.compose(this.tmp2.set(b.p.x + 0.22 + up * 0.4, 0.03, b.p.z + 0.34 + up * 0.3), this.noTurn, this.size.setScalar(on ? 0.72 + up * 0.12 : 0))); } this.shadows.instanceMatrix.needsUpdate = true; this.shadows.visible = !hide;
    this.padAt.forEach(([x, z, r], i) => { const y = 0.05 + this.water.at(x, z) * 0.9; this.q.setFromEuler(new THREE.Euler((this.water.at(x, z + 0.8) - this.water.at(x, z - 0.8)) * -0.45, i * 2.1 + Math.sin(t * 0.3 + i) * 0.12, (this.water.at(x + 0.8, z) - this.water.at(x - 0.8, z)) * 0.45)); this.pads.setMatrixAt(i, mat.compose(this.tmp2.set(x + Math.sin(t * 0.35 + i) * 0.1, y, z), this.q, this.size.set(r, 1, r))); }); this.pads.instanceMatrix.needsUpdate = true;
    this.drops.forEach((o, i) => { const r = o.r * Math.min(1, 0.4 + o.p.y); this.wet.setMatrixAt(i, mat.compose(o.p, this.noTurn, this.size.set(r, r * (1 + Math.abs(o.v.y) * 0.05), r))); }); this.wet.count = this.drops.length; this.wet.instanceMatrix.needsUpdate = true;
    // The cat watches, thinks along, and is glad.
    cat.v -= 30 * dt; cat.y = Math.max(0, cat.y + cat.v * dt); if (!cat.y && cat.v < 0) cat.v = this.mode === 'done' && this.since < 3.2 ? 6.5 : 0; const glad = cat.y > 0.02 || t < (cat.until ?? 0), face = glad ? 'cheer' : this.drag ? 'think' : (t + 1) % 3.7 < 0.16 ? 'blink' : 'idle';
    if (face !== cat.face) { cat.face = face; this.puss.material.map = this.catPictures[face]; } const breath = Math.sin(t * 2.2) * 0.012; this.puss.position.y = 1.4 + cat.y; this.puss.position.x += ((this.mode === 'done' ? 0 : this.side) - this.puss.position.x) * Math.min(1, dt * (cat.y > 0 ? 5 : 1.5)); this.puss.scale.set(1 - breath, 1 + breath, 1); this.catShade.setMatrixAt(0, mat.compose(this.tmp2.set(this.puss.position.x + 0.2, 1.42, SHORE - 2.8), this.noTurn, this.size.set(2.3 - cat.y * 0.15, 1, 1.2))); this.catShade.instanceMatrix.needsUpdate = true;
    const k = this.shake * 0.35; this.scene.position.set(rnd(-k, k), rnd(-k, k), 0); this.gl.render(this.scene, this.cam);
  }
  slow = 0; seen = true;
  tick = (now) => {
    requestAnimationFrame(this.tick); const gap = now - this.last; this.last = now; if (document.hidden || !this.seen) return;
    // A phone that cannot keep up gets a softer picture, twice at most.
    if (gap > 24 && gap < 200) this.slow++; else this.slow = Math.max(0, this.slow - 2); if (this.slow > 45 && this.sharp > 1) { this.slow = -60; this.sharp = Math.max(1, this.sharp * 0.72); this.resize(); }
    const dt = clamp(gap / 1000, 0, 0.034); this.t += dt; this.since += dt; this.step(dt); this.draw(dt);
  };

  listen() {
    const view = $('#stage'), free = (e) => !e.target.closest('a, button'), P = (e) => e.changedTouches?.[0] ?? e;
    // The page scrolls under a finger, except when the finger is on a piece.
    view.addEventListener('touchstart', (e) => { if (free(e) && (this.drag || this.hit(P(e).clientX, P(e).clientY))) e.preventDefault(); }, { passive: false });
    view.addEventListener('pointerdown', (e) => {
      if (!free(e) || this.drag) return; sound.wake(); const p = this.hit(e.clientX, e.clientY); if (p) { this.finger = e.pointerId; this.grab(p, e.clientX, e.clientY, e.pointerType !== 'mouse'); if (e.pointerType === 'mouse') e.preventDefault(); return; }
      const g = this.ground(e.clientX, e.clientY, 0); if (this.mode === 'done' && Math.abs(g.x) < HALF.x && Math.abs(g.z) < HALF.z + 1) { this.squash = -5; this.bob.v = -4; this.water.push(0.8); this.crown(16, 5); sound.rattle(); this.cat.v = 6; return; }
      if (g.z < SHORE) { if (Math.abs(g.x - this.puss.position.x) < 2.6 && g.z > SHORE - 7) { this.cat.v = 7; sound.piece(2); } return; }
      this.water.drop(g.x, g.z, 1.1, 0.7); this.splash(g.x, g.z, 7, 5, 0.3); sound.plip(0.12);
    });
    addEventListener('pointermove', (e) => { if (this.drag && e.pointerId === this.finger) this.move(e.clientX, e.clientY); else if (this.seen && !this.drag && e.target.closest?.('#stage')) { const g = this.ground(e.clientX, e.clientY, 0); if (g.z > SHORE && g.distanceToSquared(this.trail ??= v3(99)) > 0.5) { this.trail.copy(g); this.water.drop(g.x, g.z, 0.8, 0.13); } if (e.pointerType === 'mouse') view.style.cursor = this.hit(e.clientX, e.clientY) ? 'grab' : ''; } });
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { if (e.pointerId === this.finger) this.drop(); }); addEventListener('blur', () => this.drop());
    // An iPhone lets sound begin only when the finger lifts.
    addEventListener('touchend', () => sound.wake(), { passive: true }); view.addEventListener('contextmenu', (e) => { if (free(e)) e.preventDefault(); });
    $('#view').addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); sound.wake(); this.untouched(); const p = this.pieces.find((x) => x.state === 'float'); if (p && this.mode === 'play') this.put(p); });
    $('#skip').addEventListener('click', () => this.skip()); $('#again').addEventListener('click', () => this.again()); $('#loud').addEventListener('click', () => { $('#loud').textContent = sound.toggle() ? 'Sound on' : 'Sound off'; });
  }
  async start(early) {
    this.resize(); await Promise.all(this.loads); this.step(0); this.boat.updateMatrixWorld(true); await this.gl.compileAsync(this.scene, this.cam);
    for (const t of Object.values(this.catPictures)) this.gl.initTexture(t);
    this.listen(); new ResizeObserver(() => { this.resize(); this.draw(0); }).observe($('#view')); new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; }).observe($('#view'));
    this.draw(0); this.last = performance.now(); document.documentElement.classList.add('live'); requestAnimationFrame(this.tick);
    // Whoever pressed before all this was there has pressed.
    const f = early(); if (f.skip) return this.skip(); if (f.x !== undefined) { const p = this.hit(f.x, f.y); if (p) { this.finger = f.id; this.grab(p, f.x, f.y, f.touch); if (!f.down) this.drop(); else if (f.nx !== undefined) this.move(f.nx, f.ny); } }
  }
}
export function start(early) { const l = window.lake = new Lake(); return l.start(early); }
