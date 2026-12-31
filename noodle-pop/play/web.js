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
    // computers get the same table, made wide
    const table = document.querySelector('#bg img'), wide = matchMedia('(min-aspect-ratio: 1/1)'), lay = () => { table.src = `sprites/bg-table${wide.matches ? '-wide' : ''}.webp`; };
    lay(); wide.addEventListener('change', lay);
    if (framed) document.getElementById('back').style.display = 'none';
    const b = document.getElementById('resMenu'); b.innerHTML = '<span style="color:#fff;font-size:38px;white-space:nowrap">Get the app</span>'; b.removeAttribute('aria-label'); b.style.flex = '1.3';
    b.onclick = () => window.open(APP, '_blank', 'noopener');
    // nothing is sold here: when the clock runs out, more time is free
    const offer = window.timeOfferText;
    window.timeOfferText = () => {
      offer(); for (const id of ['timeStreakWarn', 'timeCoins', 'timeBossPack', 'timeCoinRow']) document.getElementById(id).style.display = 'none';
      document.getElementById('timeRescue').style.display = ''; document.getElementById('timeRescueLbl').textContent = '+45 seconds'; document.getElementById('timeTxt').textContent = 'Take 45 more seconds, and one piece is placed for you.';
    };
    document.head.insertAdjacentHTML('beforeend', '<style>#topDock{left:-1500px!important;right:-1500px!important}@media (min-aspect-ratio:3/4){#tuDim{left:-1500px;right:-1500px}#result{background:none}#fxBack{-webkit-mask:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent);mask:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent)}}</style>');   // computers are wider than the app
  });
  return url => {
    if (!url) return PAGE.leave();
    if (url.includes('#shop')) { refill(); return PAGE.leave(); }   // the level was saved: it comes back with the boosters filled
    if (url !== 'index.html' && host.npNext) return host.npNext();   // a puzzle page goes to the next puzzle's page
    if (/[?&]n=\d/.test(url)) return PAGE.leave(`play.html?d=${D_SEL}&n=${LEVEL + 1}`);
    window.top.location.href = '../../puzzles/';
  };
})();
