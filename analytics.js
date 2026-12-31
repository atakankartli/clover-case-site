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

  // Mobile-Special Visual Experience: Full-Bleed Reel, Dark-Glass Dock & Visual Sheet
  function mountMobileUI() {
    const p = location.pathname;
    if (/\/(times-tables|mechazilla|preview)\//.test(p) || document.body.hasAttribute('data-plain')) return;
    const scriptEl = document.querySelector('script[src*="analytics.js"]');
    const rootUrl = scriptEl ? new URL('./', scriptEl.src).href : '/';
    const iconUrl = new URL('noodle-pop/img/icon.png', rootUrl).href;
    const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
    const hasStage = !!document.querySelector('.mob-stage');

    if (hasStage) document.body.classList.add('mob-visual-home');

    // 0. Safe-area viewport-fit=cover & matched theme-color
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp && !/viewport-fit/.test(vp.content)) vp.content += ', viewport-fit=cover';
    let tc = document.querySelector('meta[name="theme-color"]');
    if (!tc) { tc = document.createElement('meta'); tc.name = 'theme-color'; document.head.appendChild(tc); }
    tc.content = (hasStage && innerWidth <= 780) ? '#120C1C' : '#FFF8EB';

    // 1. Dark-Glass Visual Bottom Sheet (Geometric SVG Board Icons — Zero Emojis / Zero Spam)
    let openSheet = () => {}, closeSheet = () => {};
    if (!document.querySelector('.np-sheet')) {
      const backdrop = document.createElement('div');
      backdrop.className = 'np-sheet-backdrop';
      const sheet = document.createElement('aside');
      sheet.className = 'np-sheet';
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      sheet.setAttribute('aria-label', 'Solvers');
      sheet.innerHTML = `
        <div class="np-sheet-handle" aria-hidden="true"></div>
        <div class="np-sheet-grid">
          <a class="np-sheet-card" href="${rootUrl}kanoodle-solver/">
            <svg viewBox="0 0 28 28"><rect x="2" y="7" width="24" height="14" rx="4" fill="#2E5A2B"/><circle cx="7" cy="11" r="2.2" fill="#F8D14E"/><circle cx="14" cy="11" r="2.2" fill="#38BDF8"/><circle cx="21" cy="11" r="2.2" fill="#DF4E22"/><circle cx="7" cy="17" r="2.2" fill="#4ADE80"/><circle cx="14" cy="17" r="2.2" fill="#D946EF"/><circle cx="21" cy="17" r="2.2" fill="#FB923C"/></svg>
            <b>Classic</b>
          </a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-pyramid-solver/">
            <svg viewBox="0 0 28 28"><circle cx="14" cy="6" r="2.5" fill="#F8D14E"/><circle cx="11" cy="12" r="2.5" fill="#38BDF8"/><circle cx="17" cy="12" r="2.5" fill="#DF4E22"/><circle cx="8" cy="18" r="2.5" fill="#4ADE80"/><circle cx="14" cy="18" r="2.5" fill="#D946EF"/><circle cx="20" cy="18" r="2.5" fill="#FB923C"/><circle cx="5" cy="24" r="2.2" fill="#60A5FA"/><circle cx="11" cy="24" r="2.2" fill="#A3E635"/><circle cx="17" cy="24" r="2.2" fill="#F9A8D4"/><circle cx="23" cy="24" r="2.2" fill="#EF4444"/></svg>
            <b>Pyramid</b>
          </a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-diagonal-solver/">
            <svg viewBox="0 0 28 28"><polygon points="14,2 26,14 14,26 2,14" fill="rgba(255,255,255,.12)"/><circle cx="14" cy="7" r="2.3" fill="#F8D14E"/><circle cx="9" cy="12" r="2.3" fill="#38BDF8"/><circle cx="19" cy="12" r="2.3" fill="#DF4E22"/><circle cx="14" cy="17" r="2.3" fill="#4ADE80"/><circle cx="14" cy="22" r="2.3" fill="#D946EF"/></svg>
            <b>Diagonal</b>
          </a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-triangle-solver/">
            <svg viewBox="0 0 28 28"><polygon points="14,3 26,24 2,24" fill="rgba(255,255,255,.12)"/><circle cx="14" cy="8" r="2.3" fill="#DF4E22"/><circle cx="10.5" cy="15" r="2.3" fill="#F8D14E"/><circle cx="17.5" cy="15" r="2.3" fill="#38BDF8"/><circle cx="7" cy="21" r="2.3" fill="#4ADE80"/><circle cx="14" cy="21" r="2.3" fill="#A78BFA"/><circle cx="21" cy="21" r="2.3" fill="#FB923C"/></svg>
            <b>Triangle</b>
          </a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-hexagon-solver/">
            <svg viewBox="0 0 28 28"><polygon points="14,2 25,8 25,20 14,26 3,20 3,8" fill="rgba(255,255,255,.12)"/><circle cx="14" cy="7" r="2.2" fill="#D946EF"/><circle cx="9" cy="11" r="2.2" fill="#38BDF8"/><circle cx="19" cy="11" r="2.2" fill="#F8D14E"/><circle cx="14" cy="14" r="2.2" fill="#DF4E22"/><circle cx="9" cy="18" r="2.2" fill="#4ADE80"/><circle cx="19" cy="18" r="2.2" fill="#FB923C"/><circle cx="14" cy="21" r="2.2" fill="#A78BFA"/></svg>
            <b>Hexagon</b>
          </a>
          <a class="np-sheet-card" href="${rootUrl}kanoodle-jr-solver/">
            <svg viewBox="0 0 28 28"><rect x="4" y="6" width="20" height="16" rx="5" fill="rgba(255,255,255,.12)"/><circle cx="10" cy="11" r="2.7" fill="#FB923C"/><circle cx="18" cy="11" r="2.7" fill="#A3E635"/><circle cx="10" cy="17" r="2.7" fill="#38BDF8"/><circle cx="18" cy="17" r="2.7" fill="#F9A8D4"/></svg>
            <b>Junior</b>
          </a>
        </div>
        <div class="np-sheet-links">
          <a href="${rootUrl}puzzles/">Puzzles</a>
          <a href="${rootUrl}kanoodle-pieces/">Pieces</a>
          <a href="${rootUrl}blog/">Guides</a>
        </div>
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

    // 2. Minimal Topbar Menu Trigger
    const topbarIn = document.querySelector('.topbar-in');
    if (topbarIn && !document.querySelector('.mob-menu-btn')) {
      const btn = document.createElement('button');
      btn.className = 'mob-menu-btn';
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Menu');
      btn.innerHTML = '&#9776;';
      btn.onclick = openSheet;
      topbarIn.appendChild(btn);
    }

    // 3. Sleek Dark-Glass Bottom Game Dock
    if (!document.querySelector('.np-mob-dock')) {
      const isHome = p === '/' || p === '/index.html';
      const isSolver = /solver/.test(p);
      const isPuzzles = /\/puzzles\//.test(p);

      const dock = document.createElement('nav');
      dock.className = 'np-mob-dock';
      dock.setAttribute('aria-label', 'Navigation');
      dock.innerHTML = `
        <a class="np-dock-item${isHome ? ' active' : ''}" href="${rootUrl}" aria-label="Home">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>
        </a>
        <button class="np-dock-item${isSolver ? ' active' : ''}" type="button" data-dock-solvers aria-label="Solvers">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/></svg>
        </button>
        <a class="np-dock-item" href="${isHome ? '#daily' : rootUrl + '#daily'}" aria-label="Daily Puzzle">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/><circle cx="12" cy="15" r="2" fill="currentColor" stroke="none"/></svg>
        </a>
        <a class="np-dock-item${isPuzzles ? ' active' : ''}" href="${rootUrl}puzzles/" aria-label="Puzzles">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><circle cx="8" cy="16" r="3"/><circle cx="16" cy="16" r="3"/></svg>
        </a>
        <a class="np-dock-item dock-app" href="https://apps.apple.com/app/id6840720813" aria-label="Noodle Pop App Store">
          <img src="${iconUrl}" alt="Noodle Pop" width="36" height="36">
        </a>
      `;
      dock.querySelector('[data-dock-solvers]').addEventListener('click', openSheet);
      dock.querySelectorAll('a').forEach(a => a.addEventListener('click', () => buzz(8)));
      document.body.appendChild(dock);
      document.body.classList.add('has-mob-dock');
    }

    // 4. Full-Bleed Mobile Story Poster Reel Sync + Tap Advance
    const reel = document.getElementById('mobReel');
    const bars = Array.from(document.querySelectorAll('.mob-reel-bars span'));
    if (reel && bars.length) {
      let idx = 0, raf = 0, autoTimer = 0;
      const syncBars = () => {
        raf = 0;
        const w = reel.clientWidth || 1;
        idx = Math.max(0, Math.min(bars.length - 1, Math.round(reel.scrollLeft / w)));
        bars.forEach((b, i) => {
          b.classList.toggle('done', i < idx);
          b.classList.toggle('active', i === idx);
        });
      };
      const goSlide = n => {
        const next = (n + bars.length) % bars.length;
        reel.scrollTo({ left: next * reel.clientWidth, behavior: 'smooth' });
      };
      reel.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(syncBars); }, { passive: true });
      reel.addEventListener('click', e => {
        clearInterval(autoTimer);
        const x = e.clientX / (reel.clientWidth || 1);
        if (x < 0.3) goSlide(idx - 1);
        else goSlide(idx + 1);
      });
      reel.addEventListener('touchstart', () => clearInterval(autoTimer), { passive: true, once: true });
      autoTimer = setInterval(() => {
        if (innerWidth <= 780 && scrollY < 100) goSlide(idx + 1);
      }, 4200);
      syncBars();
    }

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
