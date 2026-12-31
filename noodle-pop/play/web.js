// The game on kanoodlegame.app: there is no menu, shop or map here, so every way out of a level is answered below.
const leave = (() => {
  const APP = 'https://apps.apple.com/app/id6840720813', framed = parent !== window, host = framed ? parent : window;
  // never run dry: at least two hints, one freeze and one magnet at the start of a level
  const refill = () => { STORE.addHints(Math.max(0, 2 - STORE.hints())); STORE.addFreezes(Math.max(0, 1 - STORE.freezes())); STORE.addMagnets(Math.max(0, 1 - STORE.magnets())); };
  refill();
  STORE.firstReadyBox = STORE.nextBoxInfo = () => null;   // reward boxes live on the app's map
  const open = STORE.levelOpen; STORE.levelOpen = (d, n) => n <= 5 || open(d, n);   // the site has pages for levels 1 to 5
  NATIVE.track = (name, props) => { if (/^(level_(start|solved|failed)|daily_solved)$/.test(name) && host.npTrack) host.npTrack('game_' + name, props); };
  // a puzzle page lays its menu over the top of the table: keep that strip free, and the wave's strip at the bottom
  const bar = framed && host.document.querySelector('.play .topbar');
  const room = () => { if (bar) { const r = document.documentElement.style; r.setProperty('--sat', bar.offsetHeight + 'px'); r.setProperty('--sab', '24px'); } };
  room(); addEventListener('resize', room, true);
  document.addEventListener('DOMContentLoaded', () => {
    // a page cuts the table off at the bottom, so there the crochet mat is left out
    if (framed) document.querySelector('#bg img').src = 'sprites/bg-table-page.webp';
    if (framed) document.getElementById('back').style.display = 'none';
    const b = document.getElementById('resMenu'); b.innerHTML = '<span style="color:#fff;font-size:38px;white-space:nowrap">Get the app</span>'; b.removeAttribute('aria-label'); b.style.flex = '1.3';
    b.onclick = () => window.open(APP, '_blank', 'noopener');
    // nothing is sold here: when the clock runs out, more time is free
    const offer = window.timeOfferText;
    window.timeOfferText = () => {
      offer(); for (const id of ['timeStreakWarn', 'timeCoins', 'timeBossPack', 'timeCoinRow']) document.getElementById(id).style.display = 'none';
      document.getElementById('timeRescue').style.display = ''; document.getElementById('timeRescueLbl').textContent = '+45 seconds'; document.getElementById('timeTxt').textContent = 'Take 45 more seconds, and one piece is placed for you.';
    };
    // the shine on the win title: a mask wider than the shine's path, or its edge shows as a thin line
    const mask = document.getElementById('emTxtMask');
    for (const [k, v] of Object.entries({ maskUnits: 'userSpaceOnUse', x: -700, y: -100, width: 2000, height: 420 })) mask.setAttribute(k, v);
    document.head.insertAdjacentHTML('beforeend', `<style>
      #topDock{left:-1500px!important;right:-1500px!important} #tuDim{left:-1500px;right:-1500px} #result{background:none!important} #resPiggy{display:none!important}
      #caseBase,#lidWrap{transition:top 940ms cubic-bezier(.38,.02,.22,1),left 940ms cubic-bezier(.38,.02,.22,1)}
      #timer,#labelWrap,#reset,#back,#actions,#tip{margin-left:var(--hx,0)}
      #glowFx,#winFlash{left:-1500px;right:-1500px;top:-400px;bottom:-400px}
      #glowFx{background:radial-gradient(ellipse 617px 645px,rgba(255,222,132,.34),rgba(255,204,88,.12) 44%,rgba(255,226,150,0) 72%)}
      #winFlash{background:radial-gradient(circle 829px at 50% 44%,rgba(255,252,226,.72),rgba(255,214,72,.42) 40%,transparent 74%)}
      #rays{-webkit-mask:radial-gradient(closest-side,#000 35%,transparent 92%);mask:radial-gradient(closest-side,#000 35%,transparent 92%)}
      #result.won .card .row,#result.lost .card .row{justify-content:center} #resMenu[style*=none]+#resNext{flex:0 1 360px}
      body:not(.wide) #lidWrap.winPop{scale:.95}   /* the six-sided lid is as wide as the phone */
      /* computers: the same table, as wide as the window */
      body.wide #bg img{display:none} body.wide #bg{background:url(sprites/table-left.webp) 0 0/auto 64vh no-repeat,url(sprites/table-plant.webp) 27% 0/auto 34vh no-repeat,url(sprites/table-tea.webp) 100% 8.5vh/auto 27vh no-repeat,url(sprites/wood.webp) 50% 0/1500px}
      body.wide #topDock{opacity:.45}
      body.wide #result{left:var(--bx)} body.wide #winEmblem{left:calc(var(--bx) + 376px)} body.wide #winPillar{left:396px}
      body.wide #tuOmni .tuWordWrap{left:50%;top:31%} body.wide #tuOmni .tuHalo{left:75%;top:31%} body.wide #tuOmni .tuLine1{font-size:9vh} body.wide #tuOmni .tuLine2{font-size:11vh}</style>`);
    if (framed && bar) b.style.display = 'none';   // the page's menu has Get the app already
  });
  return url => {
    if (!url) return PAGE.leave();
    if (url.includes('#shop')) { refill(); return PAGE.leave(); }   // the level was saved: it comes back with the boosters filled
    if (url !== 'index.html' && host.npNext) return host.npNext();   // a puzzle page goes to the next puzzle's page
    if (/[?&]n=\d/.test(url)) return PAGE.leave(`play.html?d=${D_SEL}&n=${LEVEL + 1}`);
    window.top.location.href = '../../puzzles/';
  };
})();
