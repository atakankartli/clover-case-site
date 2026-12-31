/* The game's own sounds (www/sfx.js), made on the spot: nothing to download. */
let ac = null, out, off = false, silence = null;
const IPHONE = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/* An iPhone with its side switch on silent mutes a page, but not while a media file plays: so two seconds of nothing play along. */
function aloud(on) {
  if (!IPHONE) return;
  if (!on) { silence?.pause(); return; }
  if (!silence) {
    const n = 16000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), text = (at, s) => { for (let i = 0; i < 4; i++) b[at + i] = s.charCodeAt(i); };
    text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVE'); text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, 'data'); v.setUint32(40, n, true);
    silence = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); silence.loop = true; silence.setAttribute('playsinline', ''); silence.setAttribute('x-webkit-airplay', 'deny');
  }
  if (silence.paused) silence.play().catch(() => {});
}
/** From every touch on. */
export function wake() {
  if (off) return;
  if (!ac) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const limit = ac.createDynamicsCompressor(); limit.connect(ac.destination); out = ac.createGain(); out.gain.value = 1.5; out.connect(limit);
  }
  aloud(true); if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function toggle() { off = !off; if (off) { aloud(false); ac?.suspend().catch(() => {}); } else wake(); return !off; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { aloud(false); ac?.suspend().catch(() => {}); } else if (ac) wake(); });

const ready = () => ac && !off && ac.state !== 'suspended';
function tone(f, t, d, type = 'sine', v = 0.15, slide = 0) {
  if (!ready()) return;
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, s + d);
  g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(g).connect(out); o.start(s); o.stop(s + d + 0.03);
}
function noise(t, d, freq, q = 3, v = 0.08, slideFreq = 0) {
  if (!ready()) return;
  const len = Math.ceil(ac.sampleRate * d), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 1.4;
  const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + t;
  src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(freq, s); if (slideFreq) bp.frequency.exponentialRampToValueAtTime(slideFreq, s + d);
  g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  src.connect(bp).connect(g).connect(out); src.start(s); src.stop(s + d + 0.02);
}
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
export const pick = () => { tone(380, 0, 0.09, 'sine', 0.12, 1.6); noise(0, 0.16, 900, 1.4, 0.05, 1900); };
export const plip = (v = 0.05) => tone(420 + Math.random() * 260, 0, 0.09, 'sine', v, 1.7);
/** One bead goes into its hole. */
export const bead = (i) => { tone(300 + i * 34, 0, 0.12, 'sine', 0.2, 0.5); tone(900 + i * 90, 0, 0.05, 'triangle', 0.05); };
export const piece = (n) => { const f = NOTES[Math.min(7, n * 2)]; tone(f, 0, 0.3, 'sine', 0.13, 1.02); tone(f * 1.5, 0.05, 0.3, 'triangle', 0.06); };
export const wave = () => NOTES.forEach((f, i) => { tone(f, i * 0.055, 0.22, 'sine', 0.1, 1.015); tone(f * 2, i * 0.055 + 0.008, 0.14, 'triangle', 0.035); });
export const shut = () => { tone(120, 0, 0.2, 'sine', 0.34, 0.5); tone(1400, 0.01, 0.04, 'triangle', 0.07); noise(0, 0.05, 2600, 2, 0.12); };
export const leap = () => { tone(240, 0, 0.45, 'sine', 0.12, 2.4); noise(0, 0.35, 700, 1.2, 0.09, 2200); };
export const splash = (v = 1) => { noise(0, 0.5, 950, 1.1, 0.2 * v, 340); tone(210, 0, 0.26, 'sine', 0.17 * v, 0.34); [340, 460, 580, 420].forEach((f, i) => tone(f, 0.14 + i * 0.065, 0.09, 'sine', 0.05 * v, 1.38)); };
export const win = () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(f, i * 0.085, 0.4, 'triangle', 0.12); tone(f * 2, i * 0.085 + 0.012, 0.22, 'sine', 0.04); }); [523.25, 659.25, 783.99, 1174.66, 1567.98].forEach((f) => tone(f, 0.36, 0.9, 'sine', 0.045)); };
/** Beads tumbling in the shut case. */
export const rattle = () => { for (let c = 0; c < 5; c++) for (let i = 0; i < 5 - c; i++) noise(c * 0.085 + Math.random() * 0.05, 0.03, 1600 + Math.random() * 3000, 5, 0.14 * (1 - c * 0.16)); };
