// Noodle Pop store: coins, hint inventory, owned + equipped cosmetics. Shared by the menu and the play screen.
// Coins are earned by solving levels (4 per star + streak & milestone boxes). Nothing here charges real money.
const STORE = (() => {
  const num = (k, d) => { const v = parseInt(localStorage.getItem(k) || '', 10); return Number.isFinite(v) ? v : d; };
  const CASES = [   // crafted Designer Material cases + classic colour cases
    { id: 'lime', name: 'Lime', hue: 0, sat: 1, price: 0 },
    { id: 'donut', name: 'Frosted Donut', closed: 'sprites/case-closed-donut.webp', base: 'sprites/case-base-donut.webp', lid: 'sprites/case-lid-donut.webp', lidF: 'hue-rotate(-105deg) saturate(0.65) brightness(1.12)', price: 190 },
    { id: 'heart', name: 'Sweetheart', closed: 'sprites/case-closed-heart.webp', base: 'sprites/case-base-heart.webp', lid: 'sprites/case-lid-heart.webp', lidF: 'hue-rotate(-118deg) saturate(0.85) brightness(1.08)', price: 240 },
    { id: 'wood', name: 'Walnut Wood', closed: 'sprites/case-closed-wood.webp', base: 'sprites/case-base-wood.webp', lid: 'sprites/case-lid-wood.webp', lidF: 'sepia(1) saturate(1.4) brightness(0.55) hue-rotate(-14deg)', price: 160 },
    { id: 'sakura', name: 'Sakura Porcelain', closed: 'sprites/case-closed-sakura.webp', base: 'sprites/case-base-sakura.webp', lid: 'sprites/case-lid-sakura.webp', lidF: 'hue-rotate(-118deg) saturate(0.42) brightness(1.22)', price: 240 },
    { id: 'galaxy', name: 'Nebula Crystal', closed: 'sprites/case-closed-galaxy.webp', base: 'sprites/case-base-galaxy.webp', lid: 'sprites/case-lid-galaxy.webp', lidF: 'hue-rotate(155deg) saturate(1.35) brightness(0.58)', price: 320 },
    { id: 'mint', name: 'Mint', hue: 62, sat: 0.95, price: 70 },
    { id: 'sky', name: 'Sky', hue: 112, sat: 1.05, price: 85 },
    { id: 'grape', name: 'Grape', hue: 168, sat: 0.9, price: 110 },
    { id: 'berry', name: 'Berry', hue: 222, sat: 1, price: 110 },
    { id: 'peach', name: 'Peach', hue: -62, sat: 1.15, price: 140 },
    { id: 'cherry', name: 'Cherry', f: 'hue-rotate(-95deg) saturate(3) brightness(0.68) contrast(1.1)', price: 160 },
    { id: 'gold', name: 'Gold', f: 'sepia(1) saturate(2.4) hue-rotate(-8deg) brightness(0.98)', price: 160 },
    { id: 'forest', name: 'Forest', f: 'hue-rotate(30deg) saturate(0.9) brightness(0.62)', price: 190 },
    { id: 'midnight', name: 'Midnight', f: 'hue-rotate(125deg) saturate(0.9) brightness(0.62)', price: 190 },
    { id: 'snow', name: 'Snow', f: 'grayscale(0.92) brightness(1.22) contrast(0.95)', price: 220 },
    { id: 'onyx', name: 'Onyx', f: 'grayscale(1) brightness(0.48) contrast(1.35)', price: 240 },
    { id: 'rosegold', name: 'Rose Gold', f: 'sepia(0.75) hue-rotate(-38deg) saturate(1.9) brightness(1.04)', price: 270 },
  ];
  const BALLS = [   // ball art sets: sprites/<prefix><colour>.webp
    { id: 'candy', name: 'Candy', prefix: 'mc-', price: 0 },
    { id: 'clay', name: 'Pastel Clay', prefix: 'mc6-', price: 190 },
    { id: 'gummy', name: 'Sugar Gummy', prefix: 'mc7-', price: 240 },
    { id: 'starry', name: 'Starry Gloss', prefix: 'mc8-', price: 300 },
    { id: 'marble', name: 'Marbles', prefix: 'mc2-', price: 160 },
    { id: 'pearl', name: 'Pearls', prefix: 'mc3-', price: 220 },
    { id: 'jelly', name: 'Jelly', prefix: 'mc4-', price: 270 },
    { id: 'galaxy', name: 'Galaxy', prefix: 'mc5-', price: 400 },
  ];
  const ROOMS = [   // cozy animated home rooms: bg image + ambient FX
    { id: 'sunset', name: 'Garden Terrace', bg: 'sprites/menu-bg.webp', price: 0 },
    { id: 'rainy', name: 'Rainy Night', bg: 'sprites/room-rainy.webp', price: 190 },
    { id: 'sakura', name: 'Sakura', bg: 'sprites/room-sakura.webp', price: 260 },
    { id: 'snowy', name: 'Snowy Cabin', bg: 'sprites/room-snowy.webp', price: 340 },
    { id: 'greenhouse', name: 'Greenhouse', bg: 'sprites/room-greenhouse.webp', price: 420 },
  ];
  const CATS = [    // sleeping cat companions on the cat tree
    { id: 'ginger', name: 'Ginger', img: 'sprites/cat-ginger.webp', price: 0 },
    { id: 'tuxedo', name: 'Tuxedo', img: 'sprites/cat-tuxedo.webp', price: 140 },
    { id: 'calico', name: 'Calico', img: 'sprites/cat-calico.webp', price: 190 },
    { id: 'siamese', name: 'Siamese', img: 'sprites/cat-siamese.webp', price: 240 },
    { id: 'mochi', name: 'Mochi', img: 'sprites/cat-mochi.webp', price: 320 },
  ];
  const BOOSTS = [
    { id: 'freeze3', name: '3 Time Freezes', freezes: 3, price: 110 },
    { id: 'magnet3', name: '3 Magnets', magnets: 3, price: 190 },
    { id: 'shield1', name: 'Streak Shield', shields: 1, price: 85 },
    { id: 'hints3', name: '3 Hints', hints: 3, price: 120 },
    { id: 'hints10', name: '10 Hints', hints: 10, price: 360 },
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
    HINT_COINS: 45,
    FREEZE_COINS: 40,
    MAGNET_COINS: 75,
    ANCHOR_COINS: 40,
    PIGGY_MIN: 300,
    PIGGY_MAX: 1200,
    MAX_HEARTS: 5,
    HEART_REGEN_MS: 30 * 60 * 1000,
    HEART_REFILL_COINS: 80,
    coins: () => num('np_coins', 0),
    addCoins(n) { localStorage.setItem('np_coins', String(api.coins() + n)); return api.coins(); },
    hints: () => num('np_hints', 2),
    addHints(n) { localStorage.setItem('np_hints', String(Math.max(0, api.hints() + n))); },
    freezes: () => num('np_freezes', 1),
    addFreezes(n) { localStorage.setItem('np_freezes', String(Math.max(0, api.freezes() + n))); },
    useFreeze() { const f = Math.max(0, api.freezes() - 1); localStorage.setItem('np_freezes', String(f)); return f; },
    buyFreeze() { if (api.coins() < api.FREEZE_COINS) return false; api.addCoins(-api.FREEZE_COINS); return true; },
    magnets: () => num('np_magnets', 1),
    addMagnets(n) { localStorage.setItem('np_magnets', String(Math.max(0, api.magnets() + n))); },
    useMagnet() { const m = Math.max(0, api.magnets() - 1); localStorage.setItem('np_magnets', String(m)); return m; },
    buyMagnet() { if (api.coins() < api.MAGNET_COINS) return false; api.addCoins(-api.MAGNET_COINS); return true; },
    anchors: () => num('np_anchors', 1),
    addAnchors(n) { localStorage.setItem('np_anchors', String(Math.max(0, api.anchors() + n))); },
    useAnchor() { const a = Math.max(0, api.anchors() - 1); localStorage.setItem('np_anchors', String(a)); return a; },
    buyAnchor() { if (api.coins() < api.ANCHOR_COINS) return false; api.addCoins(-api.ANCHOR_COINS); return true; },
    // ---- Cozy Coin Jar (Piggy Bank — banks +25/win, +50 on Boss/3x Streak; never reduces normal payout!) ----
    piggyCoins: () => Math.min(api.PIGGY_MAX, Math.max(0, num('np_piggy', 0))),
    bankPiggy(n) {
      const next = Math.min(api.PIGGY_MAX, api.piggyCoins() + n);
      localStorage.setItem('np_piggy', String(next));
      return next;
    },
    piggyReady: () => api.piggyCoins() >= api.PIGGY_MIN,
    piggyFull: () => api.piggyCoins() >= api.PIGGY_MAX,
    smashPiggy() {
      const amt = api.piggyCoins();
      if (amt < api.PIGGY_MIN) return 0;
      localStorage.setItem('np_piggy', '0');
      return amt;
    },
    // ---- Pre-Level Armed Boosters (toggled in #prePlayModal, consumed on level start) ----
    getArmed() { try { return JSON.parse(sessionStorage.getItem('np_armed') || '{}') || {}; } catch (e) { return {}; } },
    setArmed(obj) { try { sessionStorage.setItem('np_armed', JSON.stringify(obj || {})); } catch (e) {} },
    // ---- 48h Starter Bundle Window + UTC Weekend Star Rush ----
    starterLeftMs() {
      let t0 = num('np_starter_t0', 0);
      if (!t0) {
        const wins = num('np_wins', 0);
        if (wins >= 5 || (api.hints() === 0 && api.coins() < 60)) {
          t0 = Date.now();
          localStorage.setItem('np_starter_t0', String(t0));
        } else return 0;
      }
      return Math.max(0, t0 + 48 * 3600 * 1000 - Date.now());
    },
    isWeekendRush() {
      const d = new Date(), day = d.getUTCDay(), hr = d.getUTCHours();
      return (day === 5 && hr >= 16) || day === 6 || day === 0;
    },
    // ---- Noodle Pass (Free vs Plus Dual-Track across Tiers) ----
    passState() {
      let totalSolved = 0;
      for (const d of ['easy', 'medium', 'hard', 'expert', 'triangle', 'hexagon', 'heart']) totalSolved += api.solvedRun(d);
      const isPlus = api.hasAutoShield();
      const milestones = [
        {
          id: 1, req: 1, icon: 'sprites/coin.webp',
          free: '45 Coins + 1 Hint', plus: '1,000 Coins + 30 Hints + 4 Cases',
          freeItems: [{ img: 'sprites/coin.webp', qty: '45' }, { img: 'sprites/ic-bulb.webp', qty: '1' }],
          plusItems: [{ img: 'sprites/coin.webp', qty: '1K' }, { img: 'sprites/ic-bulb.webp', qty: '30' }, { img: 'sprites/case-closed.webp', qty: '4' }]
        },
        {
          id: 2, req: 3, icon: 'sprites/ic-heart-3d.webp',
          free: '15m ∞ Lives', plus: '∞ Lives + Zen',
          freeItems: [{ img: 'sprites/ic-heart-3d.webp', qty: '15m' }],
          plusItems: [{ img: 'sprites/ic-heart-3d.webp', qty: '∞' }, { img: 'sprites/ic-clock-3d.webp', qty: 'ZEN' }]
        },
        {
          id: 3, req: 6, icon: 'sprites/ic-map-3d.webp',
          free: '85 Coins + 1 Freeze', plus: '90 Bonus Boards (3 Special Shapes)',
          freeItems: [{ img: 'sprites/coin.webp', qty: '85' }, { img: 'sprites/ic-freeze-3d.webp', qty: '1' }],
          plusItems: [{ img: 'sprites/ic-map-3d.webp', qty: '+90' }, { img: 'sprites/case-closed-heart.webp', qty: 'MODES' }]
        },
        {
          id: 4, req: 10, icon: 'sprites/ic-shield.webp',
          free: '160 Coins + 2 Freezes', plus: 'Galaxy + Shield',
          freeItems: [{ img: 'sprites/coin.webp', qty: '160' }, { img: 'sprites/ic-freeze-3d.webp', qty: '2' }],
          plusItems: [{ img: 'sprites/ball5-magenta.webp', qty: 'SKIN' }, { img: 'sprites/ic-shield.webp', qty: '∞' }]
        },
        {
          id: 5, req: 15, icon: 'sprites/ic-magnet-3d.webp',
          free: '200 Coins + 1 Magnet', plus: '2× Chest + Archive',
          freeItems: [{ img: 'sprites/coin.webp', qty: '200' }, { img: 'sprites/ic-magnet-3d.webp', qty: '1' }],
          plusItems: [{ img: 'sprites/chest-star.webp', qty: '2×' }, { img: 'sprites/ic-map-3d.webp', qty: 'ALL' }]
        },
      ];
      const rows = milestones.map(m => ({ ...m, unlocked: totalSolved >= m.req }));
      const waiting = isPlus ? 0 : rows.filter(r => r.unlocked).length;
      return { totalSolved, isPlus, rows, waiting };
    },
    shields: () => num('np_shields', 0),
    addShields(n) { localStorage.setItem('np_shields', String(Math.max(0, api.shields() + n))); },
    hasAutoShield: () => typeof NATIVE !== 'undefined' && !!NATIVE.plus,
    // ---- Hearts / Lives System (Royal Match style: 5 max, 30m regen, plus timed ∞ Hearts buffs & Plus ∞) ----
    hasInfiniteHearts() {
      if (api.hasAutoShield()) return true;
      return num('np_inf_hearts', 0) > Date.now();
    },
    grantInfiniteHearts(mins) {
      const base = Math.max(Date.now(), num('np_inf_hearts', 0));
      localStorage.setItem('np_inf_hearts', String(base + Math.round(mins * 60000)));
    },
    heartState() {
      const now = Date.now(), max = api.MAX_HEARTS;
      const permInf = api.hasAutoShield();
      const infUntil = num('np_inf_hearts', 0);
      const infLeftMs = permInf ? Infinity : Math.max(0, infUntil - now);
      const infinite = permInf || infLeftMs > 0;
      let h = Math.max(0, Math.min(max, num('np_hearts', max)));
      let ts = num('np_heart_ts', 0);
      if (h < max && ts > 0) {
        const gained = Math.floor((now - ts) / api.HEART_REGEN_MS);
        if (gained > 0) {
          h = Math.min(max, h + gained);
          ts = h >= max ? 0 : ts + gained * api.HEART_REGEN_MS;
          localStorage.setItem('np_hearts', String(h));
          localStorage.setItem('np_heart_ts', String(ts));
        }
      } else if (h >= max && ts !== 0) {
        ts = 0; localStorage.setItem('np_heart_ts', '0');
      }
      const nextInMs = h < max && ts > 0 ? Math.max(0, api.HEART_REGEN_MS - (now - ts)) : 0;
      return { hearts: h, max, infinite, permInf, infLeftMs, nextInMs, full: h >= max, canPlay: infinite || h > 0 };
    },
    loseHeart() {
      const st = api.heartState();
      if (st.infinite || api.zen()) return st.hearts;
      const next = Math.max(0, st.hearts - 1);
      localStorage.setItem('np_hearts', String(next));
      if (st.hearts >= api.MAX_HEARTS && next < api.MAX_HEARTS) localStorage.setItem('np_heart_ts', String(Date.now()));
      return next;
    },
    addHearts(n) {
      const st = api.heartState();
      const next = Math.min(api.MAX_HEARTS, st.hearts + n);
      localStorage.setItem('np_hearts', String(next));
      if (next >= api.MAX_HEARTS) localStorage.setItem('np_heart_ts', '0');
      return next;
    },
    refillHearts() {
      localStorage.setItem('np_hearts', String(api.MAX_HEARTS));
      localStorage.setItem('np_heart_ts', '0');
      return api.MAX_HEARTS;
    },
    buyHearts() {
      if (api.coins() < api.HEART_REFILL_COINS) return false;
      api.addCoins(-api.HEART_REFILL_COINS);
      api.refillHearts();
      return true;
    },
    useHint() { const h = Math.max(0, api.hints() - 1); localStorage.setItem('np_hints', String(h)); return h; },
    buyHint() { if (api.coins() < api.HINT_COINS) return false; api.addCoins(-api.HINT_COINS); return true; },
    owns: (kind, id) => list(kind).find(x => x.id === id)?.price === 0 || owned(kind).includes(id),
    equipped(kind) { const id = localStorage.getItem('np_use_' + kind), l = list(kind); return (l.find(x => x.id === id && api.owns(kind, id)) || l[0]); },
    equip(kind, id) { if (api.owns(kind, id)) localStorage.setItem('np_use_' + kind, id); },
    buy(kind, id) {   // returns true when the purchase went through
      const it = (kind === 'boost' ? BOOSTS : list(kind)).find(x => x.id === id); if (!it || api.coins() < it.price) return false;
      if (kind !== 'boost' && api.owns(kind, id)) return false;
      localStorage.setItem('np_coins', String(api.coins() - it.price));
      if (kind === 'boost') { if (it.shields) api.addShields(it.shields); else if (it.freezes) api.addFreezes(it.freezes); else if (it.magnets) api.addMagnets(it.magnets); else api.addHints(it.hints); }
      else { localStorage.setItem('np_own_' + kind, owned(kind).concat(id).join(',')); api.equip(kind, id); }
      return true;
    },
    caseFilter(c = api.equipped('case')) { return c.base ? 'none' : c.f ? c.f : c.hue ? `hue-rotate(${c.hue}deg) saturate(${c.sat})` : 'none'; },
    caseArt(c = api.equipped('case')) { return { closed: c.closed || 'sprites/case-closed.webp', base: c.base || 'sprites/case-base.webp', lid: c.lid || 'sprites/case-lid.webp?v=2', filter: api.caseFilter(c), lidFilter: c.lidF || api.caseFilter(c) }; },

    // ---- levels: solved = has a best time; open = solved, the next one in order, or bought with coins ----
    UNLOCK_PRICE: { easy: 40, medium: 60, hard: 90, expert: 120, triangle: 80, hexagon: 90, heart: 90 },
    DAILY_ARCHIVE_PRICE: 40,
    levelSolved: (d, n) => localStorage.getItem(`np_best_${d}_${n}`) !== null || n <= num('np_solved_' + d, 0),
    boatEpisodeFor(d, n) {
      if (!n || n % 10 !== 5) return null;
      const eps = ['boat1', 'boat2', 'boat3'];
      return eps[Math.floor((n - 5) / 10) % eps.length];
    },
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

    // ---- hypercasual saga roadmap: 20 tiers (10 levels each) + milestone reward boxes ----
    TIERS: [
      { id: 1,  title: 'Cozy Meadow',    diff: 'easy',   start: 1,  end: 10, theme: 'day' },
      { id: 2,  title: 'Sunny Cafe',     diff: 'easy',   start: 11, end: 20, theme: 'day' },
      { id: 3,  title: 'Clover Hills',   diff: 'easy',   start: 21, end: 30, theme: 'day' },
      { id: 4,  title: 'Honey Orchard',  diff: 'easy',   start: 31, end: 40, theme: 'day' },
      { id: 5,  title: 'Golden Glade',   diff: 'easy',   start: 41, end: 50, theme: 'day' },
      { id: 6,  title: 'Sakura Ridge',   diff: 'medium', start: 1,  end: 10, theme: 'day' },
      { id: 7,  title: 'Breeze Terrace', diff: 'medium', start: 11, end: 20, theme: 'day' },
      { id: 8,  title: 'Lantern Trail',  diff: 'medium', start: 21, end: 30, theme: 'night' },
      { id: 9,  title: 'Misty Bridge',   diff: 'medium', start: 31, end: 40, theme: 'night' },
      { id: 10, title: 'Starlight Loft', diff: 'medium', start: 41, end: 50, theme: 'night' },
      { id: 11, title: 'Velvet Valley',  diff: 'hard',   start: 1,  end: 10, theme: 'night' },
      { id: 12, title: 'Moonlit Spire',  diff: 'hard',   start: 11, end: 20, theme: 'night' },
      { id: 13, title: 'Crystal Peak',   diff: 'hard',   start: 21, end: 30, theme: 'night' },
      { id: 14, title: 'Aurora Gate',    diff: 'hard',   start: 31, end: 40, theme: 'night' },
      { id: 15, title: 'Royal Citadel',  diff: 'hard',   start: 41, end: 50, theme: 'night' },
      { id: 16, title: 'Nebula Path',    diff: 'expert', start: 1,  end: 10, theme: 'night' },
      { id: 17, title: 'Comet Crest',    diff: 'expert', start: 11, end: 20, theme: 'night' },
      { id: 18, title: 'Astral Crown',   diff: 'expert', start: 21, end: 30, theme: 'night' },
      { id: 19, title: 'Celestial Keep', diff: 'expert', start: 31, end: 40, theme: 'night' },
      { id: 20, title: 'Grand Master',   diff: 'expert',   start: 41, end: 50, theme: 'night' },
      { id: 21, title: 'Prism Peak',     diff: 'triangle', start: 1,  end: 10, theme: 'day' },
      { id: 22, title: 'Triangle Cove',  diff: 'triangle', start: 11, end: 20, theme: 'day' },
      { id: 23, title: 'Apex Spire',     diff: 'triangle', start: 21, end: 30, theme: 'night' },
      { id: 24, title: 'Honeycomb Bay',  diff: 'hexagon',  start: 1,  end: 10, theme: 'day' },
      { id: 25, title: 'Hexa Gardens',   diff: 'hexagon',  start: 11, end: 20, theme: 'night' },
      { id: 26, title: 'Crystal Hive',   diff: 'hexagon',  start: 21, end: 30, theme: 'night' },
      { id: 27, title: 'Berry Heart',    diff: 'heart',    start: 1,  end: 10, theme: 'day' },
      { id: 28, title: 'Rose Garden',    diff: 'heart',    start: 11, end: 20, theme: 'day' },
      { id: 29, title: 'Velvet Heart',   diff: 'heart',    start: 21, end: 30, theme: 'night' },
    ],
    claimedBoxes: () => (localStorage.getItem('np_map_boxes') || '').split(',').filter(Boolean),
    tierBoxes(tier) {
      const mult = tier.diff === 'expert' ? 1.6 : tier.diff === 'hard' ? 1.35 : tier.diff === 'medium' ? 1.15 : 1;
      const done = api.claimedBoxes();
      const specs = [
        { idx: 1, after: 3,  kind: 'cozy',  label: 'Cozy Box',   coins: Math.round(25 * mult),  hints: 1, freezes: 0, infMins: 10, shields: 0 },
        { idx: 2, after: 6,  kind: 'star',  label: 'Star Box',   coins: Math.round(45 * mult),  hints: 1, freezes: 1, infMins: 15, shields: 0 },
        { idx: 3, after: 10, kind: 'boss',  label: 'Boss Chest', coins: Math.round(90 * mult),  hints: 2, freezes: 1, magnets: 1, infMins: 30, shields: 1 },
      ];
      return specs.map(s => {
        const id = `t${tier.id}_b${s.idx}`;
        const reqLevel = tier.start + s.after - 1;
        // unlocked once the milestone level itself is solved (or solvedRun passed it)
        const unlocked = api.levelSolved(tier.diff, reqLevel) || api.solvedRun(tier.diff) >= reqLevel;
        const claimed = done.includes(id);
        return { ...s, id, tierId: tier.id, diff: tier.diff, reqLevel, unlocked, claimed, ready: unlocked && !claimed };
      });
    },
    claimMapBox(boxId) {
      for (const tier of api.TIERS) {
        const box = api.tierBoxes(tier).find(b => b.id === boxId);
        if (!box) continue;
        if (!box.ready) return null;
        const done = api.claimedBoxes();
        localStorage.setItem('np_map_boxes', done.concat(boxId).join(','));
        api.addCoins(box.coins);
        if (box.hints) api.addHints(box.hints);
        if (box.freezes) api.addFreezes(box.freezes);
        if (box.magnets) api.addMagnets(box.magnets);
        if (box.infMins) api.grantInfiniteHearts(box.infMins);
        if (box.shields) api.addShields(box.shields);
        return box;
      }
      return null;
    },
    readyMapBoxCount() {
      let c = 0;
      for (const t of api.TIERS) for (const b of api.tierBoxes(t)) if (b.ready) c++;
      return c;
    },
    firstReadyBox() {
      for (const t of api.TIERS) for (const b of api.tierBoxes(t)) if (b.ready) return { ...b, tierId: t.id };
      return null;
    },
    tierFor(d, n) {
      return api.TIERS.find(t => t.diff === d && n >= t.start && n <= t.end) || api.TIERS[0];
    },
    activeTier(d) {
      const nextN = Math.min(50, api.solvedRun(d) + 1);
      return api.tierFor(d, nextN);
    },
    // Returns the very next unclaimed milestone box at or after level n in difficulty d
    nextBoxInfo(d, n = api.solvedRun(d) + 1) {
      const curT = api.tierFor(d, Math.min(50, Math.max(1, n)));
      for (const b of api.tierBoxes(curT)) {
        if (!b.claimed) {
          const left = Math.max(0, b.reqLevel - api.solvedRun(d));
          return { ...b, tierTitle: curT.title, left };
        }
      }
      const nextT = api.TIERS.find(t => t.id === curT.id + 1 && t.diff === d);
      if (nextT) {
        const b = api.tierBoxes(nextT)[0];
        if (b && !b.claimed) return { ...b, tierTitle: nextT.title, left: Math.max(0, b.reqLevel - api.solvedRun(d)) };
      }
      return null;
    },
    // Session/consecutive win streak (resets on Give Up / Time's Up, never on quitting to menu mid-solve)
    winStreak: () => num('np_win_streak', 0),
    bumpWinStreak() {
      const n = api.winStreak() + 1;
      localStorage.setItem('np_win_streak', String(n));
      if (n > num('np_best_win_streak', 0)) localStorage.setItem('np_best_win_streak', String(n));
      return n;
    },
    resetWinStreak() { localStorage.setItem('np_win_streak', '0'); },
    streakBonus(streak = api.winStreak()) {
      return streak >= 4 ? 6 : streak === 3 ? 4 : streak === 2 ? 2 : 0;
    },
    // Royal Match Win-Streak Bonus Ladder (balanced: keeps Hard levels exciting without flooding coins)
    streakPerks(streak = api.winStreak()) {
      if (streak >= 3) return { tier: 3, extraSec: 10, freePieces: 1, coinMult: 1.5, label: '+1 Piece & 1.5× Coins' };
      if (streak === 2) return { tier: 2, extraSec: 8,  freePieces: 1, coinMult: 1, label: '+1 Free Piece & +8s' };
      if (streak === 1) return { tier: 1, extraSec: 5,  freePieces: 0, coinMult: 1, label: '+5s Bonus Time' };
      return { tier: 0, extraSec: 0, freePieces: 0, coinMult: 1, label: '' };
    },
    // Daily 3-Star Goals (4 progressive goals at 3, 6, 9, 12 stars — balanced daily rewards)
    DAILY_STAR_GOALS: [
      { id: 's3',  req: 3,  coins: 20, hints: 0, freezes: 0, magnets: 0, title: 'Warm-Up',      rewardTxt: '+20 Coins',            ic: 'sprites/coin.webp' },
      { id: 's6',  req: 6,  coins: 25, hints: 0, freezes: 0, magnets: 0, title: 'Bright Spark', rewardTxt: '+25 Coins',            ic: 'sprites/coin.webp' },
      { id: 's9',  req: 9,  coins: 30, hints: 1, freezes: 0, magnets: 0, title: 'Cool Streak',  rewardTxt: '+1 Hint & +30 Coins',  ic: 'sprites/ic-bulb.webp' },
      { id: 's12', req: 12, coins: 50, hints: 0, freezes: 1, magnets: 0, title: 'Star Master',  rewardTxt: '+1 Freeze & +50 Coins', ic: 'sprites/chest-boss.webp' },
    ],
    _dayStamp() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },
    dailyStars() {
      try { return Math.max(0, parseInt(localStorage.getItem('np_daily_stars_' + api._dayStamp()) || '0', 10) || 0); }
      catch (e) { return 0; }
    },
    addDailyStars(n) {
      const add = Math.max(0, Math.floor(Number(n) || 0));
      if (!add) return api.dailyStars();
      const next = api.dailyStars() + add;
      try { localStorage.setItem('np_daily_stars_' + api._dayStamp(), String(next)); } catch (e) {}
      return next;
    },
    dailyStarGoalsState() {
      const stamp = api._dayStamp();
      const stars = api.dailyStars();
      let claimedMap = {};
      try { claimedMap = JSON.parse(localStorage.getItem('np_daily_star_claims_' + stamp) || '{}') || {}; } catch (e) {}
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
      const resetMs = Math.max(0, midnight.getTime() - now.getTime());
      const goals = api.DAILY_STAR_GOALS.map(g => {
        const claimed = !!claimedMap[g.id];
        const ready = !claimed && stars >= g.req;
        return Object.assign({}, g, { claimed, ready });
      });
      const readyCount = goals.filter(g => g.ready).length;
      const nextGoal = goals.find(g => !g.claimed);
      const prevReq = nextGoal ? (nextGoal.req - 3) : 9;
      const subStars = readyCount > 0 ? 3 : Math.max(0, Math.min(3, stars - prevReq));
      return { stars, resetMs, goals, readyCount, nextReq: nextGoal ? nextGoal.req : 12, subStars };
    },
    claimDailyStarGoal(id) {
      const st = api.dailyStarGoalsState();
      const g = st.goals.find(x => x.id === id);
      if (!g || g.claimed || st.stars < g.req) return null;
      const stamp = api._dayStamp();
      let claimedMap = {};
      try { claimedMap = JSON.parse(localStorage.getItem('np_daily_star_claims_' + stamp) || '{}') || {}; } catch (e) {}
      claimedMap[g.id] = 1;
      try { localStorage.setItem('np_daily_star_claims_' + stamp, JSON.stringify(claimedMap)); } catch (e) {}
      if (g.coins) api.addCoins(g.coins);
      if (g.hints) api.addHints(g.hints);
      if (g.freezes) api.addFreezes(g.freezes);
      if (g.magnets) api.addMagnets(g.magnets);
      return g;
    },
  };
  return api;
})();
