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
        : a.closest('.np-sticky-bar') ? 'sticky_mobile_bar'
        : a.closest('.hero-wrap') ? 'hero'
        : a.closest('.np-modal') ? 'play_modal'
        : a.closest('.cta') ? 'cta_card'
        : a.closest('footer') ? 'footer'
        : 'page_body';
      window.npTrack('app_store_click', { location: loc, href, label: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 80) });
    } else if (a.hasAttribute('data-np-open')) {
      window.npTrack('play_free_open', { location: a.closest('header') ? 'topbar' : 'page' });
    } else if (a.classList.contains('np-modal-play')) {
      window.npTrack('play_demo_start', {});
    } else if (a.classList.contains('solver-card') || /kanoodle-.*solver/.test(href)) {
      window.npTrack('solver_nav_click', { target: href });
    }
  }, { passive: true });

  // Daily puzzle solve event (from np-play.js)
  document.addEventListener('npd:solved', e => {
    window.npTrack('daily_puzzle_solved', (e && e.detail) ? { seconds: e.detail.seconds, day: e.detail.day } : {});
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

  // Mobile sticky App Store bar (clean non-truncated copy; on home page appears after hero scroll) + Mobile Hamburger Drawer
  function mountMobileUI() {
    const p = location.pathname;
    if (/\/(times-tables|mechazilla|preview)\//.test(p)) return;
    const scriptEl = document.querySelector('script[src*="analytics.js"]');
    const rootUrl = scriptEl ? new URL('./', scriptEl.src).href : '/';
    const iconUrl = new URL('noodle-pop/img/icon.png', rootUrl).href;

    // 1. Mobile Hamburger Menu inside .topbar-in
    const topbarIn = document.querySelector('.topbar-in');
    if (topbarIn && !document.querySelector('.mob-menu-btn')) {
      const btn = document.createElement('button');
      btn.className = 'mob-menu-btn';
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Open navigation menu');
      btn.innerHTML = '&#9776;';
      const drawer = document.createElement('nav');
      drawer.className = 'mob-drawer';
      drawer.setAttribute('aria-label', 'Mobile navigation');
      drawer.innerHTML = `
        <a href="${rootUrl}kanoodle-solver/">2D Classic Solver</a>
        <a href="${rootUrl}kanoodle-pyramid-solver/">3D Pyramid Solver</a>
        <a href="${rootUrl}kanoodle-diagonal-solver/">45° Diagonal Solver</a>
        <a href="${rootUrl}kanoodle-triangle-solver/">Triangle Solver</a>
        <a href="${rootUrl}kanoodle-hexagon-solver/">Hexagon &amp; Heart</a>
        <a href="${rootUrl}kanoodle-jr-solver/">Jr &amp; Beginner</a>
        <a href="${rootUrl}puzzles/">40 Puzzles &amp; Solutions</a>
        <a href="${rootUrl}kanoodle-pieces/">12 Pieces Chart</a>
        <a href="${rootUrl}blog/">All Guides</a>
        <a href="${rootUrl}noodle-pop/">Noodle Pop App</a>
        <a class="mob-cta" href="https://apps.apple.com/app/id6840720813">Download Noodle Pop Free (iPhone)</a>
      `;
      btn.onclick = () => drawer.classList.toggle('open');
      document.addEventListener('click', e => { if (!drawer.contains(e.target) && e.target !== btn) drawer.classList.remove('open'); });
      topbarIn.appendChild(btn);
      document.body.appendChild(drawer);
    }

    // 2. Mobile Sticky Bar
    try { if (sessionStorage.getItem('np_sticky_off') === '1') return; } catch (_) {}
    if (document.querySelector('.np-sticky-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'np-sticky-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Download Noodle Pop on iPhone');
    bar.innerHTML = `<img src="${iconUrl}" alt="Noodle Pop" width="42" height="42"><div class="np-sticky-info"><strong>Noodle Pop · iPhone</strong><span>290+ Levels · Zero Ads · Offline</span></div><a class="np-sticky-get" href="https://apps.apple.com/app/id6840720813">Get Free</a><button class="np-sticky-x" type="button" aria-label="Dismiss">&times;</button>`;
    bar.querySelector('.np-sticky-x').onclick = () => {
      bar.remove();
      document.body.classList.remove('has-sticky');
      try { sessionStorage.setItem('np_sticky_off', '1'); } catch (_) {}
    };
    const isHome = p === '/' || p === '/index.html';
    if (isHome) {
      bar.style.display = 'none';
      const toggle = () => {
        if (!bar.isConnected) return;
        bar.style.display = (innerWidth <= 780 && scrollY > 340) ? 'flex' : 'none';
      };
      addEventListener('scroll', toggle, { passive: true });
      addEventListener('resize', toggle, { passive: true });
    }
    document.body.appendChild(bar);
    document.body.classList.add('has-sticky');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountMobileUI);
  else mountMobileUI();
})();
