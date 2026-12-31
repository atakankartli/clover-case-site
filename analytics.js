/* Noodle Pop & kanoodlegame.app — Unified Web Analytics Suite
 * Active out-of-the-box: PostHog Web Analytics (EU cloud, same project as Noodle Pop iOS)
 * Ready-to-enable: Google Analytics 4 (ga4Id) + Microsoft Clarity (clarityId)
 */
(() => {
  if (window.__npAnalyticsInit) return;
  window.__npAnalyticsInit = true;

  const CFG = Object.assign({
    site: 'kanoodlegame.app',
    posthogKey: 'phc_yzAMPjDAEMWFrGzKufdeLb87r23Ws4nbyJHUScuF4NTd',
    posthogHost: 'https://eu.i.posthog.com',
    posthogAssets: 'https://eu-assets.i.posthog.com',
    ga4Id: '',       // Set e.g. 'G-XXXXXXXXXX' to activate Google Analytics 4 site-wide
    clarityId: '',   // Set e.g. 'xxxxxxxxxx' to activate Microsoft Clarity heatmaps & replays
  }, window.__NP_ANALYTICS || {});

  const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname) || location.protocol === 'file:';

  function inferPageType(p) {
    if (p === '/' || p === '/index.html') return 'home';
    if (/solver/.test(p)) return 'solver';
    if (/\/blog\//.test(p)) return 'blog';
    if (/\/noodle-pop\//.test(p)) return 'landing';
    if (/\/times-tables\//.test(p)) return 'times-tables';
    if (/\/mechazilla\//.test(p)) return 'mechazilla';
    return 'page';
  }

  function getUtms() {
    const out = {};
    try {
      const sp = new URLSearchParams(location.search);
      for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) {
        const v = sp.get(k);
        if (v) out[k] = v;
      }
    } catch (_) {}
    return out;
  }

  const baseProps = () => Object.assign({
    site: CFG.site,
    platform: 'web',
    page_type: inferPageType(location.pathname),
    page_path: location.pathname,
    lang: document.documentElement.lang || 'en',
  }, getUtms());

  // 1. PostHog EU snippet (non-blocking)
  if (CFG.posthogKey && !isLocal) {
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing reset isFeatureEnabled getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags resetPeoplePropertiesForFlags identify alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing_by_default isFeatureEnabled".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    window.posthog.init(CFG.posthogKey, {
      api_host: CFG.posthogHost,
      person_profiles: 'identified_only',
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: true,
    });
    window.posthog.register(baseProps());
  }

  // 2. Google Analytics 4 (when ga4Id is set)
  if (CFG.ga4Id && !isLocal) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', CFG.ga4Id, { send_page_view: true, transport_type: 'beacon' });
    const gs = document.createElement('script');
    gs.async = true;
    gs.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(CFG.ga4Id)}`;
    document.head.appendChild(gs);
  }

  // 3. Microsoft Clarity (when clarityId is set)
  if (CFG.clarityId && !isLocal) {
    (function(c,l,a,r,i,t,y){
      c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
      t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
      y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", CFG.clarityId);
  }

  // Unified event tracker
  window.npTrack = function(name, props) {
    if (!name) return;
    const payload = Object.assign(baseProps(), props || {});
    if (window.posthog && typeof window.posthog.capture === 'function') {
      try { window.posthog.capture(name, payload); } catch (_) {}
    }
    if (typeof window.gtag === 'function') {
      try { window.gtag('event', name, payload); } catch (_) {}
    }
    if (typeof window.clarity === 'function') {
      try { window.clarity('event', name); } catch (_) {}
    }
  };

  // Automatic CTA & engagement listeners
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest ? e.target.closest('a,button') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.includes('apps.apple.com/app/id6840720813')) {
      const loc = a.closest('header') ? 'topbar'
        : a.closest('.np-mob-dock') ? 'mobile_thumb_dock'
        : a.closest('.np-sheet') ? 'mobile_bottom_sheet'
        : a.closest('.np-sticky-bar') ? 'sticky_mobile_bar'
        : a.closest('.hero-wrap') ? 'hero'
        : a.closest('.np-modal') ? 'play_modal'
        : a.closest('.cta') ? 'cta_card'
        : a.closest('footer') ? 'footer'
        : 'page_body';
      window.npTrack('app_store_click', { location: loc, href, label: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 80) });
    } else if (a.hasAttribute('data-np-open')) {
      window.npTrack('play_free_open', { location: a.closest('header') ? 'topbar' : a.closest('.mob-quick-rail') ? 'mobile_quick_rail' : 'page' });
    } else if (a.classList.contains('np-modal-play')) {
      window.npTrack('play_demo_start', {});
    } else if (a.classList.contains('solver-card') || /kanoodle-.*solver/.test(href)) {
      window.npTrack('solver_nav_click', { target: href });
    }
  }, { passive: true });

  // Daily puzzle solve event (from np-play.js)
  document.addEventListener('npd:solved', e => {
    window.npTrack('daily_puzzle_solved', (e && e.detail) ? { seconds: e.detail.seconds, day: e.detail.day } : {});
    document.querySelectorAll('.np-dock-dot').forEach(d => d.remove());
  });

  // Scroll depth milestones (50% and 90%)
  const firedScroll = {};
  let scrollTick = false;
  addEventListener('scroll', () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(() => {
      scrollTick = false;
      const doc = document.documentElement;
      const max = doc.scrollHeight - innerHeight;
      if (max <= 120) return;
      const pct = Math.round((scrollY / max) * 100);
      if (pct >= 50 && !firedScroll[50]) { firedScroll[50] = 1; window.npTrack('scroll_milestone', { depth: 50 }); }
      if (pct >= 90 && !firedScroll[90]) { firedScroll[90] = 1; window.npTrack('scroll_milestone', { depth: 90 }); }
    });
  }, { passive: true });

  // Mobile-Special Experience: Floating Thumb Dock, Swipeable Bottom Sheet, Carousel Dots & Reading Progress
  function mountMobileUI() {
    const p = location.pathname;
    if (/\/(times-tables|mechazilla|preview)\//.test(p)) return;
    const scriptEl = document.querySelector('script[src*="analytics.js"]');
    const rootUrl = scriptEl ? new URL('./', scriptEl.src).href : '/';
    const iconUrl = new URL('noodle-pop/img/icon.png', rootUrl).href;
    const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };

    // 0. Ensure safe-area viewport-fit=cover & warm cream theme-color on all pages
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp && !/viewport-fit/.test(vp.content)) vp.content += ', viewport-fit=cover';
    if (!document.querySelector('meta[name="theme-color"]')) {
      const tc = document.createElement('meta');
      tc.name = 'theme-color';
      tc.content = '#FFF8EB';
      document.head.appendChild(tc);
    }

    // 1. Native-Style Swipeable Bottom Sheet (Solvers + Puzzles + Guides + App CTA)
    let openSheet = () => {}, closeSheet = () => {};
    if (!document.querySelector('.np-sheet')) {
      const backdrop = document.createElement('div');
      backdrop.className = 'np-sheet-backdrop';
      const sheet = document.createElement('aside');
      sheet.className = 'np-sheet';
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      sheet.setAttribute('aria-label', 'Kanoodle Solvers and Menu');
      sheet.innerHTML = `
        <div class="np-sheet-handle" aria-hidden="true"></div>
        <div class="np-sheet-head">
          <strong>🧩 Kanoodle Solvers &amp; Tools</strong>
          <button class="np-sheet-close" type="button" aria-label="Close menu">&times;</button>
        </div>
        <div class="np-sheet-grid">
          <a class="np-sheet-card" href="${rootUrl}kanoodle-solver/"><b>🟨 2D Classic</b><span>11×5 tray · 12 pieces</span></a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-pyramid-solver/"><b>🔺 3D Pyramid</b><span>5×5×5 · Spin in 3D</span></a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-diagonal-solver/"><b>💎 45° Diagonal</b><span>IQ Puzzler &amp; Extreme</span></a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-triangle-solver/"><b>📐 Triangle</b><span>16-piece pentominoes</span></a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-hexagon-solver/"><b>⬡ Hex &amp; Heart</b><span>43-ball Hex · 40 Heart</span></a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-jr-solver/"><b>🧸 Kanoodle Jr</b><span>6×4 &amp; 7×5 kids</span></a>
        </div>
        <div class="np-sheet-links">
          <a href="${rootUrl}puzzles/">40 Puzzles</a>
          <a href="${rootUrl}kanoodle-pieces/">12 Pieces</a>
          <a href="${rootUrl}printable-kanoodle-board/">Printable PDF</a>
          <a href="${rootUrl}blog/">Guides</a>
        </div>
        <a class="np-sheet-cta" href="https://apps.apple.com/app/id6840720813">
          <img src="${iconUrl}" alt="" width="28" height="28">
          <span>Download Noodle Pop Free (iPhone)</span>
        </a>
      `;
      openSheet = () => {
        buzz(8);
        backdrop.classList.add('open');
        sheet.classList.add('open');
        sheet.style.transform = '';
      };
      closeSheet = () => {
        backdrop.classList.remove('open');
        sheet.classList.remove('open');
        sheet.style.transform = '';
      };
      backdrop.addEventListener('click', closeSheet);
      sheet.querySelector('.np-sheet-close').addEventListener('click', closeSheet);
      addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

      // Touch swipe-down-to-dismiss on bottom sheet
      let sy = 0, dy = 0, dragging = false;
      sheet.addEventListener('touchstart', e => {
        if (sheet.scrollTop > 2) return;
        sy = e.touches[0].clientY; dy = 0; dragging = true;
        sheet.style.transition = 'none';
      }, { passive: true });
      sheet.addEventListener('touchmove', e => {
        if (!dragging) return;
        dy = e.touches[0].clientY - sy;
        if (dy > 0) sheet.style.transform = `translateY(${dy}px)`;
      }, { passive: true });
      sheet.addEventListener('touchend', () => {
        if (!dragging) return;
        dragging = false;
        sheet.style.transition = '';
        if (dy > 75) closeSheet(); else sheet.style.transform = '';
      });

      document.body.appendChild(backdrop);
      document.body.appendChild(sheet);
    }

    // 2. Mobile Topbar: quick Play 3D pill + Sheet Trigger Button
    const topbarIn = document.querySelector('.topbar-in');
    if (topbarIn && !document.querySelector('.mob-menu-btn')) {
      const existingPlay = document.querySelector('[data-np-open]');
      if (existingPlay && !topbarIn.querySelector('.mob-play-pill')) {
        const playPill = document.createElement('button');
        playPill.type = 'button';
        playPill.className = 'mob-play-pill';
        playPill.textContent = '▶ 3D';
        playPill.setAttribute('aria-label', 'Play Noodle Pop 3D Demo');
        playPill.onclick = () => { buzz(10); existingPlay.click(); };
        const nav = topbarIn.querySelector('.topbar-nav');
        if (nav) nav.insertBefore(playPill, nav.firstChild);
      }
      const btn = document.createElement('button');
      btn.className = 'mob-menu-btn';
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Open solvers and menu');
      btn.innerHTML = '&#9776;';
      btn.onclick = openSheet;
      topbarIn.appendChild(btn);
    }

    // 3. Floating iOS-Style Bottom Thumb Dock
    if (!document.querySelector('.np-mob-dock')) {
      const isHome = p === '/' || p === '/index.html';
      const isSolver = /solver/.test(p);
      const isPuzzles = /\/puzzles\//.test(p);
      const now = new Date();
      const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
      let dailySolved = false;
      try { dailySolved = localStorage.getItem('npd-solved') === dayKey; } catch (_) {}

      const dock = document.createElement('nav');
      dock.className = 'np-mob-dock';
      dock.setAttribute('aria-label', 'Mobile quick navigation');
      dock.innerHTML = `
        <a class="np-dock-item${isHome ? ' active' : ''}" href="${rootUrl}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>
          <span>Home</span>
        </a>
        <button class="np-dock-item${isSolver ? ' active' : ''}" type="button" data-dock-solvers>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/></svg>
          <span>Solvers</span>
        </button>
        <a class="np-dock-item" href="${isHome ? '#daily' : rootUrl + '#daily'}">
          ${dailySolved ? '' : '<i class="np-dock-dot" aria-hidden="true"></i>'}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/><circle cx="12" cy="15" r="2" fill="currentColor" stroke="none"/></svg>
          <span>Daily</span>
        </a>
        <a class="np-dock-item${isPuzzles ? ' active' : ''}" href="${rootUrl}puzzles/">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18" cy="18" r="2.2" fill="currentColor" stroke="none"/></svg>
          <span>Puzzles</span>
        </a>
        <a class="np-dock-item dock-cta" href="https://apps.apple.com/app/id6840720813">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M5 19h14"/></svg>
          <span>Get App</span>
        </a>
      `;
      dock.querySelector('[data-dock-solvers]').addEventListener('click', openSheet);
      dock.querySelectorAll('a').forEach(a => a.addEventListener('click', () => buzz(8)));
      document.body.appendChild(dock);
      document.body.classList.add('has-mob-dock');
    }

    // 4. Swipeable Screenshot Carousel Dots + Active Center Highlight
    document.querySelectorAll('.strip.strip-v115').forEach(strip => {
      const tiles = Array.from(strip.querySelectorAll('.tile.tile-v115'));
      if (tiles.length < 2 || strip.parentNode.querySelector('.strip-dots')) return;
      const dotsWrap = document.createElement('div');
      dotsWrap.className = 'strip-dots';
      dotsWrap.setAttribute('aria-hidden', 'true');
      const dots = tiles.map(() => { const i = document.createElement('i'); dotsWrap.appendChild(i); return i; });
      strip.parentNode.insertBefore(dotsWrap, strip.nextSibling);
      let raf = 0;
      const sync = () => {
        raf = 0;
        const mid = strip.scrollLeft + strip.clientWidth / 2;
        let best = 0, bestDist = Infinity;
        tiles.forEach((t, idx) => {
          const d = Math.abs((t.offsetLeft + t.offsetWidth / 2) - mid);
          if (d < bestDist) { bestDist = d; best = idx; }
        });
        tiles.forEach((t, idx) => t.classList.toggle('is-center', idx === best));
        dots.forEach((d, idx) => d.classList.toggle('active', idx === best));
      };
      strip.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(sync); }, { passive: true });
      sync();
    });

    // 5. Auto-scroll active solver tab or puzzle filter chip into center view on mobile
    document.querySelectorAll('.solver-tabs .solver-tab.active, .puz-filters .puz-filter.active').forEach(el => {
      try { el.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' }); } catch (_) {}
    });

    // 6. Mobile Article Reading Progress Bar (blog & guide pages)
    if (document.querySelector('.article-card') && !document.querySelector('.np-read-prog')) {
      const bar = document.createElement('div');
      bar.className = 'np-read-prog';
      document.body.appendChild(bar);
      let rRaf = 0;
      const updateProg = () => {
        rRaf = 0;
        const tb = document.querySelector('.topbar');
        if (tb) bar.style.top = tb.getBoundingClientRect().height + 'px';
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.width = max > 0 ? Math.min(100, Math.max(0, (scrollY / max) * 100)) + '%' : '0%';
      };
      addEventListener('scroll', () => { if (!rRaf) rRaf = requestAnimationFrame(updateProg); }, { passive: true });
      addEventListener('resize', updateProg, { passive: true });
      updateProg();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountMobileUI);
  else mountMobileUI();
})();
