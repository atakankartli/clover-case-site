import * as THREE from 'three';

/* The lake: a small wave tank worked out on the processor, so that whatever floats can ride the same waves that you see. */
export const CELL = 0.3, NX = 156, NZ = 124, MIDZ = 3;
const W = NX * CELL, D = NZ * CELL;

export class Water {
  h = new Float32Array(NX * NZ); v = new Float32Array(NX * NZ); px = new Uint8Array(NX * NZ * 4).fill(128); hull = []; wet = new Float32Array(NX * NZ).fill(1); rest = 0;
  constructor(half) {
    this.map = new THREE.DataTexture(this.px, NX, NZ); this.map.magFilter = this.map.minFilter = THREE.LinearFilter; this.map.needsUpdate = true;
    for (let k = 0; k < NX * NZ; k++) {
      const i = k % NX, j = k / NX | 0, x = this.x(i), z = this.z(j), d = box(x, z, half.x, half.z, half.r);
      if (d < 0) this.wet[k] = 0; else if (d < 0.7) this.hull.push(k);
    }
    this.uniforms = { map: { value: this.map }, t: { value: 0 }, hull: { value: new THREE.Vector3(half.x, half.z, half.r) }, boat: { value: new THREE.Vector3() }, shore: { value: -4.4 } };
    this.span(W / 2);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG })); this.mesh.position.set(0, 0, 12);
  }
  x(i) { return (i + 0.5) * CELL - W / 2; } z(j) { return (j + 0.5) * CELL - D / 2 + MIDZ; }
  at(x, z) { const i = Math.round((x + W / 2) / CELL - 0.5), j = Math.round((z - MIDZ + D / 2) / CELL - 0.5); return i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : this.h[j * NX + i]; }
  /** Something falls in: a dent this wide and deep. */
  drop(x, z, r, deep) {
    const i0 = Math.round((x + W / 2) / CELL - 0.5), j0 = Math.round((z - MIDZ + D / 2) / CELL - 0.5), n = Math.ceil(r / CELL) + 1; this.rest = 0;
    for (let j = Math.max(1, j0 - n); j <= Math.min(NZ - 2, j0 + n); j++) for (let i = Math.max(1, i0 - n); i <= Math.min(NX - 2, i0 + n); i++) { const d = Math.hypot(i - i0, j - j0) * CELL / r; if (d < 1) this.h[j * NX + i] -= deep * (0.5 + 0.5 * Math.cos(d * Math.PI)); }
  }
  /** The case pushes the water around it away, or lets it flow back. */
  push(much) { this.rest = 0; for (const k of this.hull) this.h[k] += much; }
  /** Only the water that can be seen moves: this far to the left and right. */
  span(half) {
    this.i0 = Math.max(1, Math.floor((W / 2 - half) / CELL)); this.i1 = NX - 1 - this.i0; this.j0 = Math.max(1, Math.floor((this.uniforms.shore.value - 1 - MIDZ + D / 2) / CELL)); const { wet, h, v } = this;
    for (let k = 0; k < wet.length; k++) if (wet[k]) { const i = k % NX, j = k / NX | 0, e = Math.min(i - this.i0, this.i1 - i, NZ - 1 - j); if (e < 0 || j < this.j0) h[k] = v[k] = 0; wet[k] = e < 8 ? 0.92 + Math.max(0, e) * 0.01 : 1; }
  }
  step() {
    if (this.rest > 240) return; const { h, v, wet, px, i0, i1, j0 } = this; let most = 0;
    for (let j = j0; j < NZ - 1; j++) for (let k = j * NX + i0, e = j * NX + i1; k < e; k++) {
      if (!wet[k]) continue; const c = h[k], a = wet[k - 1] ? h[k - 1] : c, b = wet[k + 1] ? h[k + 1] : c, d = wet[k - NX] ? h[k - NX] : c, f = wet[k + NX] ? h[k + NX] : c, q = k * 4;
      v[k] = (v[k] + (a + b + d + f - 4 * c) * 0.22) * 0.984; px[q] = clip(128 + (b - a) * 150); px[q + 1] = clip(128 + (f - d) * 150); px[q + 2] = clip(128 + c * 110);
    }
    for (let j = j0; j < NZ - 1; j++) for (let k = j * NX + i0, e = j * NX + i1; k < e; k++) if (wet[k]) { const n = h[k] = (h[k] + v[k]) * 0.998 * wet[k]; if (n > most) most = n; }
    this.map.needsUpdate = true; this.rest = most < 0.002 ? this.rest + 1 : 0;
  }
}
const clip = (x) => (x < 0 ? 0 : x > 255 ? 255 : x);
const box = (x, z, hx, hz, r) => { const a = Math.abs(x) - hx + r, b = Math.abs(z) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };

const VERT = `varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `precision highp float; varying vec3 p; uniform sampler2D map; uniform float t, shore; uniform vec3 hull, boat;
float box(vec2 q, vec2 b, float r){ vec2 a = abs(q) - b + r; return length(max(a,0.)) + min(max(a.x,a.y),0.) - r; }
// Light through moving water, the old way: a point pushed around a few times.
float light(vec2 u, float t){ vec2 q = mod(u*6.2832, 6.2832) - 250., i = q; float c = 1.; for(int n=0;n<5;n++){ float s = t*(1.-3.5/float(n+1)); i = q + vec2(cos(s-i.x)+sin(s+i.y), sin(s-i.y)+cos(s+i.x)); c += 1./length(vec2(q.x/(sin(i.x+s)/.005), q.y/(cos(i.y+s)/.005))); } c = 1.17 - pow(c/5., 1.4); return pow(abs(c), 8.); }
void main(){
  if (boat.y < .25 && box(p.xz, hull.xy, hull.z) < -.45) discard;
  vec4 m = texture2D(map, vec2(p.x/${W.toFixed(2)} + .5, (p.z - ${MIDZ.toFixed(1)})/${D.toFixed(2)} + .5)); vec2 s = (m.rg - .502) * 1.3;
  vec2 q = p.xz;
  s += .035*vec2(cos(q.x*.9+q.y*.5+t*1.1)+cos(q.x*1.7-q.y*1.1-t*1.4), cos(q.y*1.1-q.x*.4+t*.9)+cos(q.y*1.9+q.x*.8+t*1.6));
  vec2 g = q + s*1.1;
  float deep = smoothstep(.1, .95, .52 + .3*sin(g.x*.13+1.2)*cos(g.y*.12-.4) + .035*(g.y-2.) - .2*exp(-(g.y-shore)*.35));
  vec3 c = mix(vec3(.62,.86,.72), vec3(.18,.76,.78), smoothstep(0.,.5,deep)); c = mix(c, vec3(.06,.64,.76), smoothstep(.5,1.1,deep));
  float l = light(g*.13, t*.42 + 20.); c += (vec3(.97,1.,.94) - c) * min(l,.8) * mix(.4,.5,deep);
  // The shadow of the case lies on the ground, and wanders off when it leaps.
  float up = max(boat.y, 0.), d = box(g - boat.xz - vec2(1.0 + up*.45, 1.5 + up*.35), hull.xy, hull.z); c *= mix(vec3(.38,.58,.66), vec3(1.), smoothstep(-.9 - up*.35, .9 + up*.5, d) * (1. - up*.0) );
  c = mix(c, c*vec3(.45,.6,.66), 1.-smoothstep(-.3,1.8,q.y-shore+s.y));
  vec3 n = normalize(vec3(-s.x*1.5, 1., -s.y*1.5)), e = normalize(cameraPosition - p); float f = pow(1.-max(dot(n,e),0.), 3.); c = mix(c, vec3(.86,.96,1.), f*.55);
  c += vec3(1.,.98,.9) * pow(max(dot(n, normalize(normalize(vec3(-1.,.42,-.75))+e)),0.), 260.) * .9; c += (s.y*-.5 + s.x*-.3)*.5;
  float rim = box(q - boat.xz*.0, hull.xy, hull.z) - .12 - s.x*.35 - s.y*.35 - .05*sin(q.x*3.+t*2.)-.05*sin(q.y*4.-t*1.7); c = mix(c, vec3(.95,1.,1.), (1.-smoothstep(.05,.17,abs(rim-.05))) * .75 * (1.-smoothstep(.15,.8,up)));
  gl_FragColor = vec4(c, 1.);
}`;
