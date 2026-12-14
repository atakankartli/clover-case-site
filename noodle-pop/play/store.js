// Noodle Pop store: coins, hint inventory, owned + equipped cosmetics. Shared by the menu and the play screen.
// Coins are earned by solving levels (10 per star). Nothing here charges real money.
const STORE = (() => {
  const num = (k, d) => { const v = parseInt(localStorage.getItem(k) || '', 10); return Number.isFinite(v) ? v : d; };
  const CASES = [   // crafted Designer Material cases + classic colour cases
    { id: 'lime', name: 'Lime', hue: 0, sat: 1, price: 0 },
    { id: 'donut', name: 'Frosted Donut', closed: 'sprites/case-closed-donut.png', base: 'sprites/case-base-donut.png', lid: 'sprites/case-lid-donut.png', lidF: 'hue-rotate(-105deg) saturate(0.65) brightness(1.12)', price: 350 },
    { id: 'heart', name: 'Sweetheart', closed: 'sprites/case-closed-heart.png', base: 'sprites/case-base-heart.png', lid: 'sprites/case-lid-heart.png', lidF: 'hue-rotate(-118deg) saturate(0.85) brightness(1.08)', price: 450 },
    { id: 'wood', name: 'Walnut Wood', closed: 'sprites/case-closed-wood.png', base: 'sprites/case-base-wood.png', lid: 'sprites/case-lid-wood.png', lidF: 'sepia(1) saturate(1.4) brightness(0.55) hue-rotate(-14deg)', price: 300 },
    { id: 'sakura', name: 'Sakura Porcelain', closed: 'sprites/case-closed-sakura.png', base: 'sprites/case-base-sakura.png', lid: 'sprites/case-lid-sakura.png', lidF: 'hue-rotate(-118deg) saturate(0.42) brightness(1.22)', price: 450 },
    { id: 'galaxy', name: 'Nebula Crystal', closed: 'sprites/case-closed-galaxy.png', base: 'sprites/case-base-galaxy.png', lid: 'sprites/case-lid-galaxy.png', lidF: 'hue-rotate(155deg) saturate(1.35) brightness(0.58)', price: 600 },
    { id: 'mint', name: 'Mint', hue: 62, sat: 0.95, price: 120 },
    { id: 'sky', name: 'Sky', hue: 112, sat: 1.05, price: 150 },
    { id: 'grape', name: 'Grape', hue: 168, sat: 0.9, price: 200 },
    { id: 'berry', name: 'Berry', hue: 222, sat: 1, price: 200 },
    { id: 'peach', name: 'Peach', hue: -62, sat: 1.15, price: 250 },
    { id: 'cherry', name: 'Cherry', f: 'hue-rotate(-95deg) saturate(3) brightness(0.68) contrast(1.1)', price: 300 },
    { id: 'gold', name: 'Gold', f: 'sepia(1) saturate(2.4) hue-rotate(-8deg) brightness(0.98)', price: 300 },
    { id: 'forest', name: 'Forest', f: 'hue-rotate(30deg) saturate(0.9) brightness(0.62)', price: 350 },
    { id: 'midnight', name: 'Midnight', f: 'hue-rotate(125deg) saturate(0.9) brightness(0.62)', price: 350 },
    { id: 'snow', name: 'Snow', f: 'grayscale(0.92) brightness(1.22) contrast(0.95)', price: 400 },
    { id: 'onyx', name: 'Onyx', f: 'grayscale(1) brightness(0.48) contrast(1.35)', price: 450 },
    { id: 'rosegold', name: 'Rose Gold', f: 'sepia(0.75) hue-rotate(-38deg) saturate(1.9) brightness(1.04)', price: 500 },
  ];
  const BALLS = [   // ball art sets: sprites/<prefix><colour>.png
    { id: 'candy', name: 'Candy', prefix: 'mc-', price: 0 },
    { id: 'clay', name: 'Pastel Clay', prefix: 'mc6-', price: 350 },
    { id: 'gummy', name: 'Sugar Gummy', prefix: 'mc7-', price: 450 },
    { id: 'starry', name: 'Starry Gloss', prefix: 'mc8-', price: 550 },
    { id: 'marble', name: 'Marbles', prefix: 'mc2-', price: 300 },
    { id: 'pearl', name: 'Pearls', prefix: 'mc3-', price: 400 },
    { id: 'jelly', name: 'Jelly', prefix: 'mc4-', price: 500 },
    { id: 'galaxy', name: 'Galaxy', prefix: 'mc5-', price: 750 },
  ];
  const ROOMS = [   // cozy animated home rooms: bg image + ambient FX
    { id: 'sunset', name: 'Sunset', bg: 'sprites/menu-bg.jpg', price: 0 },
    { id: 'rainy', name: 'Rainy Night', bg: 'sprites/room-rainy.jpg', price: 350 },
    { id: 'sakura', name: 'Sakura', bg: 'sprites/room-sakura.jpg', price: 500 },
    { id: 'snowy', name: 'Snowy Cabin', bg: 'sprites/room-snowy.jpg', price: 650 },
    { id: 'greenhouse', name: 'Greenhouse', bg: 'sprites/room-greenhouse.jpg', price: 800 },
  ];
  const CATS = [    // sleeping cat companions on the cat tree
    { id: 'ginger', name: 'Ginger', img: 'sprites/cat-ginger.png', price: 0 },
    { id: 'tuxedo', name: 'Tuxedo', img: 'sprites/cat-tuxedo.png', price: 250 },
    { id: 'calico', name: 'Calico', img: 'sprites/cat-calico.png', price: 350 },
    { id: 'siamese', name: 'Siamese', img: 'sprites/cat-siamese.png', price: 450 },
    { id: 'mochi', name: 'Mochi', img: 'sprites/cat-mochi.png', price: 600 },
  ];
  const BOOSTS = [
    { id: 'shield1', name: 'Streak Shield', shields: 1, price: 120 },
    { id: 'hints3', name: '3 Hints', hints: 3, price: 140 },
    { id: 'hints10', name: '10 Hints', hints: 10, price: 380 },
  ];
  // level set 2 (200 Noodle Pop levels) replaced the 160 shared ones: old level progress points at boards that no longer exist
  if (localStorage.getItem('np_lv_ver') !== '2') {
    for (const k of Object.keys(localStorage)) if (/^np_(best|solved|save|unlock)_/.test(k)) localStorage.removeItem(k);
    localStorage.setItem('np_lv_ver', '2');
  }
  const owned = kind => (localStorage.getItem('np_own_' + kind) || '').split(',').filter(Boolean);
  const list = kind => kind === 'case' ? CASES : kind === 'room' ? ROOMS : kind === 'cat' ? CATS : BALLS;
  const api = {
    CASES, BALLS, ROOMS, CATS, BOOSTS,
    HINT_COINS: 60,
    coins: () => num('np_coins', 0),
    addCoins(n) { localStorage.setItem('np_coins', String(api.coins() + n)); return api.coins(); },
    hints: () => num('np_hints', 3),
    addHints(n) { localStorage.setItem('np_hints', String(api.hints() + n)); },
    shields: () => num('np_shields', 0),
    addShields(n) { localStorage.setItem('np_shields', String(Math.max(0, api.shields() + n))); },
    hasAutoShield: () => typeof NATIVE !== 'undefined' && !!NATIVE.plus,
    useHint() { const h = Math.max(0, api.hints() - 1); localStorage.setItem('np_hints', String(h)); return h; },
    buyHint() { if (api.coins() < api.HINT_COINS) return false; api.addCoins(-api.HINT_COINS); return true; },
    owns: (kind, id) => list(kind).find(x => x.id === id)?.price === 0 || owned(kind).includes(id),
    equipped(kind) { const id = localStorage.getItem('np_use_' + kind), l = list(kind); return (l.find(x => x.id === id && api.owns(kind, id)) || l[0]); },
    equip(kind, id) { if (api.owns(kind, id)) localStorage.setItem('np_use_' + kind, id); },
    buy(kind, id) {   // returns true when the purchase went through
      const it = (kind === 'boost' ? BOOSTS : list(kind)).find(x => x.id === id); if (!it || api.coins() < it.price) return false;
      if (kind !== 'boost' && api.owns(kind, id)) return false;
      localStorage.setItem('np_coins', String(api.coins() - it.price));
      if (kind === 'boost') { if (it.shields) api.addShields(it.shields); else api.addHints(it.hints); }
      else { localStorage.setItem('np_own_' + kind, owned(kind).concat(id).join(',')); api.equip(kind, id); }
      return true;
    },
    caseFilter(c = api.equipped('case')) { return c.base ? 'none' : c.f ? c.f : c.hue ? `hue-rotate(${c.hue}deg) saturate(${c.sat})` : 'none'; },
    caseArt(c = api.equipped('case')) { return { closed: c.closed || 'sprites/case-closed.png', base: c.base || 'sprites/case-base.png', lid: c.lid || 'sprites/case-lid.png?v=2', filter: api.caseFilter(c), lidFilter: c.lidF || api.caseFilter(c) }; },

    // ---- levels: solved = has a best time; open = solved, the next one in order, or bought with coins ----
    UNLOCK_PRICE: { easy: 40, medium: 60, hard: 90, expert: 120, triangle: 80, hexagon: 90 },
    DAILY_ARCHIVE_PRICE: 40,
    levelSolved: (d, n) => localStorage.getItem(`np_best_${d}_${n}`) !== null,
    solvedRun(d) { const tot = typeof levelsIn === 'function' ? levelsIn(d) : LEVELS_PER; let n = 0; while (n < tot && api.levelSolved(d, n + 1)) n++; return Math.max(n, num('np_solved_' + d, 0)); },   // first unbroken run from level 1
    bought: d => (localStorage.getItem('np_unlock_' + d) || '').split(',').filter(Boolean).map(Number),
    levelNeedsPlus: (d, n) => typeof isShaped === 'function' && isShaped(d) && n > SHAPED_FREE && !(typeof NATIVE !== 'undefined' && NATIVE.plus),
    levelOpen(d, n) {
      if (api.levelNeedsPlus(d, n)) return false;
      return n <= api.solvedRun(d) + 1 || api.levelSolved(d, n) || api.bought(d).includes(n);
    },
    unlockLevel(d, n) {   // returns true when the coins were taken and the level opened
      if (api.levelNeedsPlus(d, n)) return false;
      const p = api.UNLOCK_PRICE[d] || 60;
      if (api.levelOpen(d, n) || api.coins() < p) return false;
      localStorage.setItem('np_coins', String(api.coins() - p));
      localStorage.setItem('np_unlock_' + d, api.bought(d).concat(n).join(','));
      return true;
    },

    // ---- Zen Mode (No Timer): unlocked with Noodle Pop Plus ----
    zen: () => localStorage.getItem('np_zen') === '1',
    setZen(v) { localStorage.setItem('np_zen', v ? '1' : '0'); },

    // ---- daily puzzle & 30-day archive ----
    todayKey: () => new Date().toISOString().slice(0, 10),
    pastDays(count = 30) {
      const out = [], d = new Date();
      for (let i = 0; i < count; i++) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() - 1); }
      return out;
    },
    dailyBest: (date = api.todayKey()) => { const v = parseInt(localStorage.getItem('np_daily_' + date) || '', 10); return Number.isFinite(v) ? v : null; },
    dailyUnlocked(date) {
      if (date === api.todayKey() || api.dailyBest(date) !== null) return true;
      if (typeof NATIVE !== 'undefined' && NATIVE.plus) return true;
      return (localStorage.getItem('np_daily_open') || '').split(',').includes(date);
    },
    unlockDaily(date) {
      if (api.dailyUnlocked(date)) return true;
      if (api.coins() < api.DAILY_ARCHIVE_PRICE) return false;
      api.addCoins(-api.DAILY_ARCHIVE_PRICE);
      const list = (localStorage.getItem('np_daily_open') || '').split(',').filter(Boolean);
      if (!list.includes(date)) localStorage.setItem('np_daily_open', list.concat(date).slice(-60).join(','));
      return true;
    },
    dailyStreak() {   // days in a row solved; an unplayed today doesn't break it; Plus or Streak Shield bridges 1 missed day
      const d = new Date(); let n = 0, usedGap = false;
      const savedDates = (localStorage.getItem('np_shield_dates') || '').split(',').filter(Boolean);
      if (api.dailyBest() === null) d.setUTCDate(d.getUTCDate() - 1);
      while (true) {
        const key = d.toISOString().slice(0, 10);
        if (api.dailyBest(key) !== null) { n++; d.setUTCDate(d.getUTCDate() - 1); continue; }
        if (savedDates.includes(key)) { d.setUTCDate(d.getUTCDate() - 1); continue; }
        // Check if yesterday was missed once while the day before was solved
        if (!usedGap) {
          const prev = new Date(d.getTime() - 86400000).toISOString().slice(0, 10);
          if (api.dailyBest(prev) !== null && (api.hasAutoShield() || api.shields() > 0)) {
            usedGap = true;
            if (!api.hasAutoShield()) api.addShields(-1);
            localStorage.setItem('np_shield_dates', savedDates.concat(key).slice(-30).join(','));
            d.setUTCDate(d.getUTCDate() - 1);
            continue;
          }
        }
        break;
      }
      if (n > num('np_best_streak', 0)) localStorage.setItem('np_best_streak', String(n));
      return n;
    },
    bestStreak() { return Math.max(num('np_best_streak', 0), api.dailyStreak()); },
    dailySolvedCount(days = 30) { return api.pastDays(days).filter(d => api.dailyBest(d) !== null).length; },
    dailyWeek() {   // rolling 7-day window ending today (UTC, matching todayKey) so streaks visibly fill toward the chest
      const now = new Date(), today = api.todayKey();
      const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
      const out = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(base - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        const dow = (d.getUTCDay() + 6) % 7; // 0 = Mon .. 6 = Sun
        out.push({ date: key, dow, done: api.dailyBest(key) !== null, isToday: key === today, isFuture: false });
      }
      return out;
    },
    dailyChestState() {   // 7-day streak chest: +3 hints & +1 streak shield (2x with Noodle Pop Plus!)
      const streak = api.dailyStreak();
      const mult = api.hasAutoShield() ? 2 : 1;
      let tier = num('np_chest_tier', 0);
      if (streak < 7 && tier > 0) { tier = 0; localStorage.setItem('np_chest_tier', '0'); }
      const ready = streak >= 7 && Math.floor(streak / 7) > tier;
      const step = ready ? 7 : (streak % 7);
      return { streak, step, ready, mult, hints: 3 * mult, shields: 1 * mult };
    },
    claimDailyChest() {
      const st = api.dailyChestState();
      if (!st.ready) return null;
      localStorage.setItem('np_chest_tier', String(Math.floor(st.streak / 7)));
      api.addHints(st.hints);
      api.addShields(st.shields);
      return { hints: st.hints, shields: st.shields };
    },
  };
  return api;
})();
