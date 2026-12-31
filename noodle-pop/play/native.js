// Noodle Pop <-> iPhone app bridge (the iOS app is built from Clover Case's native shell: StoreKit coin packs,
// Game Center daily leaderboard, daily reminder, haptics, progress backup). In a browser or the Android test
// shell there is no window.ReactNativeWebView, so every call here quietly does nothing.
// Load after sfx.js and store.js.
const NATIVE = (() => {
  const rn = window.ReactNativeWebView;
  const on = !!rn;
  const send = m => { if (on) try { rn.postMessage(JSON.stringify(m)); } catch (e) {} };
  const PACKS = [
    { sku: 'com.atakankartli.noodlepop.coins500', coins: 500 },
    { sku: 'com.atakankartli.noodlepop.coins3000', coins: 3000 },
    { sku: 'com.atakankartli.noodlepop.coins7000', coins: 7000 },
  ];
  const HINT_PACKS = [
    { sku: 'com.atakankartli.noodlepop.hints15', hints: 15 },
    { sku: 'com.atakankartli.noodlepop.hints50', hints: 50 },
  ];
  const api = {
    on, PACKS, HINT_PACKS, prices: {},
    iap: on && !!window.__nativeIap,
    gc: on && !!window.__nativeGC,
    send,
    haptic(kind) { send({ type: 'haptic', kind }); },
    // anonymous play analytics (Aptabase in the iPhone app; the app only accepts a fixed list of event names)
    track(name, props) { send({ type: 'track', name, props }); },
    // progress backup: iOS may purge a WebView's localStorage; the app keeps a copy in a file and restores it
    save() {
      if (!on) return;
      const d = {};
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('np_')) d[k] = localStorage.getItem(k); }
      const s = JSON.stringify(d); if (s === api._lastSave) return; api._lastSave = s;   // unchanged: no bridge message, no file write in the app
      send({ type: 'save', data: d });
    },
    submitDaily(secs) { send({ type: 'gc', action: 'submit', score: Math.max(5, Math.round(secs)) }); },
    showLeaderboard() { send({ type: 'gc', action: 'show' }); },
    // the app aims ONE 19:00 reminder at the next day whose daily is still open; it asks for the
    // notification permission only after a first daily solve, or when ask is true (sent once, after the 3rd solved level)
    notif(ask) { if (typeof STORE !== 'undefined') send({ type: 'notif', solvedToday: STORE.dailyBest() !== null, streak: STORE.dailyStreak(), ask: !!ask }); },
    buy(sku) { send({ type: 'iap', sku }); },
    // App Store rating. review(): Apple's own "Enjoying Noodle Pop?" stars sheet (Apple decides whether it really shows,
    // at most 3 times a year). rate(): opens the app's App Store page on "Write a Review" (the menu's star button).
    // Google AdMob (iPhone app only, same setup as Clover Case). interstitial(): a full-screen ad between levels;
    // resolves when it closed, or at once when none is ready / the 3-minute cap holds. rewarded(): a video the player
    // chose to watch; resolves true when it was watched to the end. The level clock pauses while either is up.
    ads: false,   // no ads in Noodle Pop since 1.0.4 (the app no longer has the AdMob SDK)
    // Non-consumables: Remove Ads (retired), Supporter Pack ($1.99), Noodle Pop Plus ($1.99)
    REMOVE_ADS: 'com.atakankartli.noodlepop.removeads',
    SUPPORTER: 'com.atakankartli.noodlepop.supporter',
    PLUS: 'com.atakankartli.noodlepop.plus',
    adsOff: on && !!window.__npAdsOff,
    supporter: on && (!!window.__npSupporter || !!window.__npAdsOff || !!window.__npPlus),
    plus: on && !!window.__npPlus,
    restore() { send({ type: 'restore' }); },
    // Apple's tracking question: the app shows it once, after the first solved level (never at launch)
    askTracking() {},   // no ads, so no tracking question any more
    interstitial() {
      if (!api.ads || api.adsOff) return Promise.resolve();
      return new Promise(res => {
        const done = () => { window.__adPlaying = false; window.__adDone = null; res(); };
        window.__adPlaying = true; window.__adDone = done; send({ type: 'ad', kind: 'interstitial' });
        setTimeout(() => window.__adDone === done && done(), 60000);
      });
    },
    rewarded(slot = 'hint') {
      if (!api.ads) return Promise.resolve(false);
      return new Promise(res => {
        let over = false;
        const end = ok => { if (over) return; over = true; window.__adPlaying = false; res(ok); };
        window.__adPlaying = true;
        window.__adGranted = s => end(true); window.__adDenied = s => end(false);
        send({ type: 'ad', kind: 'rewarded', slot });
        setTimeout(() => end(false), 120000);
      });
    },
    review(reason) { if (reason) api.track('rating_trigger', { reason }); send({ type: 'review' }); },
    rate() { send({ type: 'rate' }); },
    // Increment win counter without burning the review slot yet
    bumpWins() {
      let n = 0;
      try { n = (parseInt(localStorage.getItem('np_wins') || '0', 10) || 0) + 1; localStorage.setItem('np_wins', String(n)); } catch (e) {}
      return n;
    },
    // Fire Apple's native rating sheet ONLY when actually ready to display (never pre-burned before a timeout).
    // Triggers at peak-joy moments: 2nd/6th/15th/40th win, 3-day or 7-day daily streak, or 7-day chest claim.
    maybeReview(tag) {
      if (!on) return false;
      let n = 0, asked = [];
      try { n = parseInt(localStorage.getItem('np_wins') || '0', 10) || 0; asked = JSON.parse(localStorage.getItem('np_rv2') || '[]'); } catch (e) {}
      const key = tag && !asked.includes(tag) ? tag : [2, 6, 15, 40].find(k => n >= k && !asked.includes(k));
      if (!key) return false;
      asked.push(key); try { localStorage.setItem('np_rv2', JSON.stringify(asked)); } catch (e) {}
      api.review(String(key));
      return true;
    },
    wonLevel() { api.bumpWins(); return false; },
  };

  // ---- answers from the app ----
  const fire = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  window.__npPrices = p => { api.prices = p || {}; fire('np-prices', api.prices); };
  window.__iapResult = (r, why) => fire('np-iap', { r, why });
  window.__gcDenied = () => fire('np-gc-denied');
  // Supporter / Plus perks (also granted to earlier Remove Ads buyers on restore):
  // Rose Gold + Gold + Onyx + Midnight cases, Galaxy balls, +1,000 coins, +30 hints, +3 freezes (once per device)
  const RA_HINTS = 30, SUPPORTER_COINS = 1000, SUPPORTER_FREEZES = 3;
  const grantSupporterBundle = () => {
    try {
      if (typeof STORE === 'undefined') return false;
      const fresh = !localStorage.getItem('np_supporter_granted');
      for (const [kind, id] of [['case', 'rosegold'], ['case', 'gold'], ['case', 'onyx'], ['case', 'midnight'], ['ball', 'galaxy']]) {
        const k = 'np_own_' + kind, own = (localStorage.getItem(k) || '').split(',').filter(Boolean);
        if (!own.includes(id)) localStorage.setItem(k, own.concat(id).join(','));
      }
      if (fresh) {
        if (!localStorage.getItem('np_rahints')) { STORE.addHints(RA_HINTS); localStorage.setItem('np_rahints', '1'); }
        STORE.addCoins(SUPPORTER_COINS);
        if (STORE.addFreezes) STORE.addFreezes(SUPPORTER_FREEZES);
        localStorage.setItem('np_supporter_granted', '1');
      }
      api.save(); return fresh;
    } catch (e) { return false; }
  };
  // the app re-confirms non-consumables at every launch: only a new grant is announced
  window.__npRemoveAds = () => { const was = api.adsOff; api.adsOff = true; api.supporter = true; const fresh = grantSupporterBundle(); if (!was || fresh) fire('np-removeads', { hints: fresh ? RA_HINTS : 0, coins: fresh ? SUPPORTER_COINS : 0 }); };
  window.__npSupporterGrant = () => { const was = api.supporter; api.supporter = true; const fresh = grantSupporterBundle(); if (!was || fresh) fire('np-supporter', { hints: fresh ? RA_HINTS : 0, coins: fresh ? SUPPORTER_COINS : 0 }); };
  window.__npPlusGrant = () => {
    const was = api.plus; api.plus = true; api.supporter = true;
    const fresh = grantSupporterBundle();
    if (!was || fresh) {
      try { if (typeof STORE !== 'undefined' && STORE.equip) { STORE.equip('ball', 'galaxy'); api.save(); } } catch (e) {}
      fire('np-plus', { hints: fresh ? RA_HINTS : 0, coins: fresh ? SUPPORTER_COINS : 0 });
    }
  };
  if (api.supporter || api.plus) grantSupporterBundle();   // bought before this page loaded: make sure the bundle arrived
  window.__npRestored = found => fire('np-restored', { found: !!found });
  // a paid coin pack or hint pack: credited once per store transaction, then acknowledged so the app can drop it
  window.__npGrant = (sku, tx) => {
    const p = PACKS.find(x => x.sku === sku);
    const hp = !p && HINT_PACKS.find(x => x.sku === sku);
    if ((p || hp) && typeof STORE !== 'undefined') {
      let seen = [];
      try { seen = JSON.parse(localStorage.getItem('np_tx') || '[]'); } catch (e) {}
      if (!tx || !seen.includes(tx)) {
        if (p) STORE.addCoins(p.coins);
        else STORE.addHints(hp.hints);
        if (tx) { seen.push(tx); localStorage.setItem('np_tx', JSON.stringify(seen.slice(-100))); }
        fire(p ? 'np-coins' : 'np-hints', p || hp);
      }
    }
    send({ type: 'granted', tx });
    api.save();
  };

  if (on) {
    // haptics follow the existing sounds
    if (typeof SFX !== 'undefined') {
      const wrap = (name, kind) => { const f = SFX[name]; if (typeof f === 'function') SFX[name] = function () { api.haptic(kind); return f.apply(this, arguments); }; };
      wrap('place', 'light'); wrap('pick', 'selection'); wrap('deny', 'error'); wrap('win', 'success'); wrap('fanfare', 'success'); wrap('shut', 'medium');
    }
    addEventListener('pagehide', api.save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) api.save(); });
    addEventListener('load', () => { api.save(); api.notif(); send({ type: 'ready' }); });
  }
  return api;
})();

// A floating light mote (menu and table backdrops): drifts up with a sideways sway, fading in and out, forever.
// Plain numbers in a Web Animation, so it runs on the compositor. The old CSS keyframes read the sway and opacity
// from CSS variables, which kept all 16 motes on the main thread every frame. Same keyframes, timing and look.
function riseMote(el, o, sway, durS, delayS) {
  try {
    el.animate([
      { offset: 0, transform: 'translate(0px, 0vh)', opacity: 0 },
      { offset: 0.1, opacity: o },
      { offset: 0.5, transform: `translate(${sway}px, -55vh)` },
      { offset: 0.9, opacity: o },
      { offset: 1, transform: 'translate(0px, -112vh)', opacity: 0 },
    ], { duration: durS * 1000, delay: delayS * 1000, iterations: Infinity, easing: 'linear' });
  } catch (e) {}
}

// Height of the notch / camera cut-out at the top, in CSS px. The iPhone app passes --sat; the Android shell passes
// NPAndroid.safeTop(); otherwise the browser's own env(safe-area-inset-top). The largest wins, plus a small gap.
function safeTop() {
  let t = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0;
  try { if (window.NPAndroid) t = Math.max(t, Number(NPAndroid.safeTop()) || 0); } catch (e) {}
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
  document.documentElement.appendChild(p); t = Math.max(t, p.offsetHeight); p.remove();
  return t > 0 ? t + 6 : 0;
}
// Height of the iPhone Home Indicator / Android gesture bar at the bottom, in CSS px.
function safeBottom() {
  let b = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0;
  try { if (window.NPAndroid && NPAndroid.safeBottom) b = Math.max(b, Number(NPAndroid.safeBottom()) || 0); } catch (e) {}
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none';
  document.documentElement.appendChild(p); b = Math.max(b, p.offsetHeight); p.remove();
  return b > 0 ? Math.min(b, 38) : 0;
}
// Smooth Directional Left-to-Right / Right-to-Left Silk Wipe Transition (100% viewport coverage, zero flash, zero leaks!)
const PAGE = (() => {
  const frames = n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); });
  let entered = null, curtainEl = null;

  function ensureCurtain(coveredInitially) {
    if (curtainEl && curtainEl.parentNode) return curtainEl;
    if (!document.getElementById('npCurtainStyle')) {
      const st = document.createElement('style');
      st.id = 'npCurtainStyle';
      st.textContent =
        '#npCurtain{position:fixed;inset:0;z-index:9999;pointer-events:none;overflow:hidden;}' +
        // 150% wide: at -16.7% (=-25% vw), 10% solid stop is at -10% vw and 90% solid stop is at +110% vw -> 100% solid coverage!
        '#npCurtain .npSweep{position:absolute;top:0;bottom:0;left:0;width:150%;will-change:transform;' +
        'background:linear-gradient(90deg,rgba(36,24,62,0) 0%,#24183E 10%,#2E204E 50%,#24183E 90%,rgba(36,24,62,0) 100%);' +
        'transform:translate3d(-100%,0,0);}' +
        '#npCurtain.covered .npSweep{transform:translate3d(-16.7%,0,0);}';
      (document.head || document.documentElement).appendChild(st);
    }
    const el = document.createElement('div');
    el.id = 'npCurtain';
    if (coveredInitially) el.className = 'covered';
    el.innerHTML = '<div class="npSweep"></div>';
    (document.body || document.documentElement).appendChild(el);
    curtainEl = el;
    return el;
  }

  let arrivedDir = '';
  try {
    const c = sessionStorage.getItem('np_curtain');
    if (c === 'fwd' || c === 'back' || c === '1') {
      arrivedDir = c === 'back' ? 'back' : 'fwd';
      sessionStorage.removeItem('np_curtain');
      if (document.body) ensureCurtain(true);
      else document.addEventListener('DOMContentLoaded', () => ensureCurtain(true), { once: true });
    }
  } catch (e) {}

  function leave(url, opts) {
    if (leave.busy) return; leave.busy = true;
    setTimeout(() => { leave.busy = false; }, 2500);
    const onGame = /play\.html|mini\.html/.test(location.pathname);
    const toIndex = typeof url === 'string' && /index\.html/.test(url);
    const dir = (opts && opts.dir) || (onGame && toIndex ? 'back' : 'fwd');
    try {
      sessionStorage.setItem('np_from', /play\.html/.test(location.pathname) ? 'table' : 'menu');
      sessionStorage.setItem('np_curtain', dir);
    } catch (e) {}
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { if (url) location.href = url; else location.reload(); return; }
    const el = ensureCurtain(false);
    el.style.pointerEvents = 'auto';
    const sw = el.querySelector('.npSweep');
    // Forward sweeps Left -> Right (-100% -> -16.7%); Back sweeps Right -> Left (+72% -> -16.7%)
    const fromX = dir === 'back' ? '72%' : '-100%';
    const a = sw.animate(
      [{ transform: `translate3d(${fromX},0,0)` }, { transform: 'translate3d(-16.7%,0,0)' }],
      { duration: 210, easing: 'cubic-bezier(.32,0,.18,1)', fill: 'forwards' }
    );
    Promise.race([a.finished, new Promise(r => setTimeout(r, 320))])
      .then(() => frames(1))
      .then(() => { if (url) location.href = url; else location.reload(); });
  }

  function enter(ms = 240) {
    if (entered) return entered;
    const html = document.documentElement;
    html.classList.remove('loading');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!arrivedDir || reduced) {
      html.classList.remove('np-curtain-hold');
      if (curtainEl) { curtainEl.remove(); curtainEl = null; }
      return (entered = frames(1));
    }
    const el = ensureCurtain(true);
    html.classList.remove('np-curtain-hold');
    const sw = el.querySelector('.npSweep');
    const dur = Math.max(160, ms);
    // Continue seamlessly in the EXACT same direction: fwd -> +72% (off right), back -> -100% (off left)
    const toX = arrivedDir === 'back' ? '-100%' : '72%';
    const a = sw.animate(
      [{ transform: 'translate3d(-16.7%,0,0)' }, { transform: `translate3d(${toX},0,0)` }],
      { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }
    );
    return (entered = Promise.race([a.finished, new Promise(r => setTimeout(r, dur + 120))])
      .then(() => { if (curtainEl) { curtainEl.remove(); curtainEl = null; } }));
  }

  if (arrivedDir) {
    window.addEventListener('load', () => { if (!entered) enter(240); });
  }
  addEventListener('pageshow', e => { if (e.persisted) { leave.busy = false; document.documentElement.classList.remove('np-curtain-hold'); if (curtainEl) { curtainEl.remove(); curtainEl = null; } } });
  return { leave, enter, frames };
})();
// leave() is in web.js
