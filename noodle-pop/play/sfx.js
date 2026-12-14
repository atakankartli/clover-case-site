// Noodle Pop sounds: tiny synthesized blips (no audio files). Every call is safe to fail silently.
const SFX = (() => {
  let ac = null, on = localStorage.getItem('np_sound') !== '0';
  const ctx = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
  function tone(f, t, d, type = 'sine', v = 0.15, slide = 0) {
    if (!on) return;
    try {
      const a = ctx(); if (a.state === 'suspended') a.resume();
      const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t;
      o.type = type; o.frequency.setValueAtTime(f, s); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, s + d);
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
      o.connect(g).connect(a.destination); o.start(s); o.stop(s + d + 0.03);
    } catch (e) {}
  }
  return {
    get on() { return on; }, toggle() { on = !on; localStorage.setItem('np_sound', on ? '1' : '0'); return on; },
    tap() { tone(520, 0, 0.07, 'sine', 0.12, 1.3); },
    pick() { tone(380, 0, 0.09, 'sine', 0.12, 1.6); },
    place() { tone(300, 0, 0.13, 'sine', 0.22, 0.5); tone(900, 0, 0.05, 'triangle', 0.06); },
    turn() { tone(600, 0, 0.1, 'triangle', 0.08, 1.25); },
    flip() { tone(420, 0, 0.16, 'triangle', 0.08, 1.8); },
    deny() { tone(180, 0, 0.12, 'square', 0.04, 0.8); },
    open() { tone(240, 0, 0.22, 'sine', 0.12, 2); },
    shut() { tone(120, 0, 0.2, 'sine', 0.3, 0.5); tone(1400, 0.01, 0.04, 'triangle', 0.05); },
    pop() { tone(700, 0, 0.06, 'sine', 0.07, 1.5); },
    star(i) { tone([880, 1109, 1319][i] || 1319, 0, 0.2, 'triangle', 0.12); },
    coin() { tone(1500, 0, 0.04, 'square', 0.025); },
    fanfare() { [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.13, 0.42, 'triangle', 0.13)); },
    // beads tumbling in a plastic case: short filtered noise ticks in clusters that die down
    rattle() {
      if (!on) return;
      try {
        const a = ctx(); if (a.state === 'suspended') a.resume();
        const buf = a.createBuffer(1, Math.ceil(a.sampleRate * 0.03), a.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        [0, 0.09, 0.18, 0.27, 0.36, 0.45].forEach((ct, ci) => { for (let i = 0; i < 9 - ci; i++) {
          const s = a.currentTime + ct + Math.pow(Math.random(), 1.6) * 0.07, src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
          src.buffer = buf; src.playbackRate.value = 0.7 + Math.random() * 0.8; bp.type = 'bandpass'; bp.frequency.value = 1600 + Math.random() * 3200; bp.Q.value = 5;
          g.gain.value = (0.05 + Math.random() * 0.12) * (1 - ci * 0.13); src.connect(bp).connect(g).connect(a.destination); src.start(s);
        } });
      } catch (e) {}
    },
    alarm() { for (let i = 0; i < 6; i++) { tone(i % 2 ? 1180 : 1480, i * 0.13, 0.11, 'square', 0.05); } },
    deflate() { tone(420, 0, 0.55, 'triangle', 0.13, 0.35); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.32, 'triangle', 0.12)); },
  };
})();
