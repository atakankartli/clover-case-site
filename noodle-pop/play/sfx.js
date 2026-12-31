// Noodle Pop sounds: warm synthesized studio-grade audio (zero external audio files). Every call is safe to fail silently.
const SFX = (() => {
  let ac = null, on = localStorage.getItem('np_sound') !== '0';
  let musicOn = localStorage.getItem('np_music') !== '0';
  let bgmTimer = 0, bgmStep = 0, bgmMode = 'menu';
  const ctx = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
  // Cozy warm lo-fi marimba/kalimba procedural BGM (zero external audio weight, pauses cleanly in background!)
  const BGM_CHORDS = [
    [261.63, 329.63, 392.00, 493.88], // Cmaj7
    [220.00, 261.63, 329.63, 392.00], // Am7
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [196.00, 246.94, 293.66, 392.00], // G6
  ];
  const BGM_MEL_MENU = [523.25, 0, 659.25, 587.33, 523.25, 0, 392.00, 440.00, 523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 0];
  const BGM_MEL_PLAY = [523.25, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 0, 440.00, 523.25, 659.25, 0, 587.33, 493.88, 392.00, 0];
  function bgmNote(f, d, type, v) {
    if (!musicOn || document.hidden) return;
    try {
      const a = ctx(); if (a.state !== 'running') return;
      const o = a.createOscillator(), g = a.createGain(), s = a.currentTime;
      o.type = type; o.frequency.setValueAtTime(f, s);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.linearRampToValueAtTime(v, s + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, s + d);
      o.connect(g).connect(a.destination); o.start(s); o.stop(s + d + 0.04);
    } catch (e) {}
  }
  function bgmTick() {
    if (!musicOn || document.hidden) return;
    const bar = Math.floor(bgmStep / 4) % BGM_CHORDS.length;
    const beat = bgmStep % 4;
    if (beat === 0) {
      const ch = BGM_CHORDS[bar];
      ch.forEach(f => bgmNote(f, 1.55, 'sine', 0.016));
    }
    const mel = bgmMode === 'play' ? BGM_MEL_PLAY : BGM_MEL_MENU;
    const mf = mel[bgmStep % mel.length];
    if (mf) bgmNote(mf, bgmMode === 'play' ? 0.34 : 0.48, 'triangle', bgmMode === 'play' ? 0.028 : 0.022);
    bgmStep = (bgmStep + 1) % 16;
  }
  function startBgm(mode) {
    if (mode) bgmMode = mode;
    if (!musicOn || bgmTimer) return;
    try { const a = ctx(); if (a.state === 'suspended') a.resume(); } catch (e) {}
    bgmTimer = setInterval(bgmTick, bgmMode === 'play' ? 390 : 480);
  }
  function stopBgm() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = 0; }
  }
  document.addEventListener('pointerdown', () => { if (musicOn && !bgmTimer) startBgm(location.pathname.includes('play') || location.pathname.includes('mini') ? 'play' : 'menu'); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopBgm(); else if (musicOn) startBgm(); });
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
  function noise(t, d, freq, q = 3, v = 0.08, slideFreq = 0) {
    if (!on) return;
    try {
      const a = ctx(); if (a.state === 'suspended') a.resume();
      const len = Math.max(1, Math.ceil(a.sampleRate * d));
      const buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
      const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
      const s = a.currentTime + t;
      src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(freq, s);
      if (slideFreq) bp.frequency.exponentialRampToValueAtTime(slideFreq, s + d);
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
      src.connect(bp).connect(g).connect(a.destination); src.start(s); src.stop(s + d + 0.02);
    } catch (e) {}
  }
  return {
    get on() { return on; }, toggle() { on = !on; localStorage.setItem('np_sound', on ? '1' : '0'); return on; },
    get musicOn() { return musicOn; }, toggleMusic() { musicOn = !musicOn; localStorage.setItem('np_music', musicOn ? '1' : '0'); if (musicOn) startBgm(); else stopBgm(); return musicOn; },
    tap() { tone(520, 0, 0.07, 'sine', 0.12, 1.3); },
    pick() { tone(380, 0, 0.09, 'sine', 0.12, 1.6); },
    place() { tone(300, 0, 0.13, 'sine', 0.22, 0.5); tone(900, 0, 0.05, 'triangle', 0.06); },
    turn() { tone(600, 0, 0.1, 'triangle', 0.08, 1.25); },
    flip() { tone(420, 0, 0.16, 'triangle', 0.08, 1.8); },
    deny() { tone(180, 0, 0.12, 'square', 0.04, 0.8); },
    open() { tone(240, 0, 0.22, 'sine', 0.12, 2); },
    shut() { tone(120, 0, 0.2, 'sine', 0.3, 0.5); tone(1400, 0.01, 0.04, 'triangle', 0.05); },
    pop() { tone(700, 0, 0.06, 'sine', 0.07, 1.5); },
    // Rich harmonic bell star chimes rising across the major triad
    star(i) {
      const f = [880, 1108.73, 1318.51][i] || 1318.51;
      tone(f, 0, 0.32, 'triangle', 0.13);
      tone(f * 2, 0.01, 0.22, 'sine', 0.055);
      tone(f * 3, 0.02, 0.14, 'sine', 0.022);
    },
    coin(step = 0) {
      const f = 1480 + Math.min(10, step) * 75;
      tone(f, 0, 0.06, 'triangle', 0.055);
      tone(f * 1.5, 0.012, 0.048, 'sine', 0.032);
    },
    // Ascending pentatonic marimba/celesta wave synchronized with the board balls
    winCascade() {
      const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1318.51];
      notes.forEach((f, i) => {
        const t = i * 0.055;
        tone(f, t, 0.22, 'sine', 0.11, 1.015);
        tone(f * 2, t + 0.008, 0.14, 'triangle', 0.04);
      });
    },
    // Lush rising celesta/harp glissando + warm rising shimmer pad during case rim charge-up
    chargeShimmer() {
      const harp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 1975.53, 2093.0];
      harp.forEach((f, i) => {
        const t = i * 0.062;
        tone(f, t, 0.38, 'sine', 0.064);
        tone(f * 2, t + 0.01, 0.22, 'triangle', 0.024);
      });
      tone(261.63, 0.04, 0.68, 'triangle', 0.052, 1.28);
      noise(0.05, 0.62, 2400, 4, 0.022, 5400);
    },
    // Crystalline clasp ignition ping right as the twin golden rim comets meet
    claspSpark() {
      tone(1567.98, 0, 0.16, 'sine', 0.075, 1.12);
      tone(2349.32, 0.018, 0.2, 'triangle', 0.045);
      noise(0, 0.12, 4200, 3.5, 0.022, 6200);
    },
    // Soft airy golden rocket lift rising from behind the case
    rocketLaunch() {
      noise(0, 0.22, 1400, 4.5, 0.018, 3800);
      tone(520, 0, 0.19, 'sine', 0.024, 2.2);
    },
    // Grand orchestral major-9th burst + crystalline sparkle arpeggio when LEVEL COMPLETE! explodes
    starBurstFanfare() {
      // Warm punchy low sub impact
      tone(130.81, 0, 0.35, 'sine', 0.18, 0.72);
      // Warm brassy-cozy major-9th chord bloom
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1174.66];
      chord.forEach((f, i) => {
        tone(f, i * 0.018, 0.85, i < 3 ? 'triangle' : 'sine', i < 3 ? 0.075 : 0.062);
      });
      // High crystalline sparkle chime waterfall
      [1567.98, 1975.53, 2093.0, 2637.02].forEach((f, i) => {
        tone(f, 0.12 + i * 0.055, 0.42, 'sine', 0.045);
      });
      noise(0, 0.22, 3400, 2.5, 0.05, 1600);
    },
    // Realistic warm distant firework pop + silky golden sparkler crackle sizzle
    fireworkPop() {
      tone(138, 0, 0.18, 'sine', 0.14, 0.34);
      noise(0.01, 0.28, 2200, 2.2, 0.042, 4600);
      // Delicate high sparkler crackle ticks
      for (let i = 0; i < 5; i++) {
        const dt = 0.05 + i * 0.045 + Math.random() * 0.03;
        tone(2200 + Math.random() * 1400, dt, 0.055, 'sine', 0.022);
      }
    },
    cannon() {
      tone(165, 0, 0.13, 'sine', 0.2, 0.38);
      noise(0.01, 0.16, 2600, 2.4, 0.045, 1200);
      [1174.66, 1567.98, 2093.0].forEach((f, i) => tone(f, 0.03 + i * 0.035, 0.16, 'sine', 0.04));
    },
    fanfare() {
      const mel = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51, 1567.98];
      mel.forEach((f, i) => {
        tone(f, i * 0.11, 0.46, 'triangle', 0.13);
        tone(f * 2, i * 0.11 + 0.01, 0.24, 'sine', 0.038);
      });
      [523.25, 659.25, 783.99, 1174.66, 1567.98].forEach(f => tone(f, 0.8, 0.78, 'sine', 0.046));
    },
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
    win() {
      [[523.25, 0], [659.25, 0.085], [783.99, 0.17], [1046.5, 0.26]].forEach(([f, t]) => {
        tone(f, t, 0.38, 'triangle', 0.13);
        tone(f * 2, t + 0.012, 0.22, 'sine', 0.042);
      });
      [523.25, 659.25, 783.99, 1174.66, 1567.98].forEach(f => tone(f, 0.34, 0.68, 'sine', 0.044));
    },
    combo(step) {
      const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
      const f = notes[Math.min(notes.length - 1, Math.max(0, step - 1))];
      tone(f, 0, 0.16, 'sine', 0.16, 1.02);
      tone(f * 2, 0.01, 0.09, 'triangle', 0.05);
      if (step >= 3) tone(f * 1.5, 0.04, 0.18, 'triangle', 0.08);
    },
    shatter() {
      [1760, 2217, 2637, 3136].forEach((f, i) => tone(f, i * 0.028, 0.11, 'triangle', 0.07, 0.85));
      tone(520, 0, 0.09, 'sine', 0.12, 0.5);
    },
    keyhole() {
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.055, 0.22, 'triangle', 0.11));
    },
    tilt() { tone(480, 0, 0.13, 'sine', 0.09, 1.45); },
    // Crisp icy crystalline chime + frost shimmer for Time Freeze booster
    freeze() {
      noise(0, 0.28, 3800, 3.2, 0.048, 7200);
      [1567.98, 2093.0, 2637.02, 3135.96].forEach((f, i) => {
        tone(f, i * 0.036, 0.34, 'sine', 0.075, 1.03);
        tone(f * 1.5, i * 0.036 + 0.01, 0.2, 'triangle', 0.028);
      });
      tone(523.25, 0.02, 0.42, 'sine', 0.06, 0.88);
    },
    // Metallic electromagnetic hum + crisp lock-in snap for Magnet booster
    magnet() {
      tone(220, 0, 0.16, 'sawtooth', 0.045, 2.6);
      tone(440, 0.02, 0.14, 'triangle', 0.07, 1.9);
      tone(145, 0.16, 0.12, 'sine', 0.22, 0.48);
      tone(1180, 0.16, 0.14, 'triangle', 0.095, 0.92);
      noise(0.15, 0.08, 2800, 4.0, 0.045, 1400);
    },
    // Sea-water plunge + bubbling sink for Tippy Boat capsize
    splash() {
      noise(0, 0.42, 950, 1.2, 0.16, 360);
      tone(210, 0, 0.26, 'sine', 0.16, 0.34);
      [340, 460, 580, 420].forEach((f, i) => tone(f, 0.14 + i * 0.065, 0.09, 'sine', 0.055, 1.38));
    },
    // Tension glass fracture crack before Coin Jar smash
    jarCrack() {
      noise(0, 0.08, 4600, 4.5, 0.075, 2400);
      [1980, 2740, 3520].forEach((f, i) => tone(f, i * 0.022, 0.07, 'triangle', 0.065, 0.82));
    },
    // Explosive crystal jar shatter + cascading gold coin shower
    jarShatter() {
      tone(128, 0, 0.24, 'sine', 0.22, 0.44);
      noise(0, 0.34, 4200, 1.6, 0.13, 1800);
      [1860, 2349, 2960, 3520, 4186].forEach((f, i) => {
        tone(f, i * 0.024, 0.18, 'triangle', 0.065, 0.78);
      });
      [1318.5, 1567.98, 1760, 2093, 2349.3, 2637].forEach((f, i) => {
        tone(f, 0.1 + i * 0.048, 0.16, 'sine', 0.055);
      });
    },
  };
})();
