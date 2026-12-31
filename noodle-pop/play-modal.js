(() => {
  const btns = document.querySelectorAll('[data-np-open]');
  if (!btns.length) return;
  const base = btns[0].dataset.base || '../noodle-pop/';
  const APP_URL = 'https://apps.apple.com/app/id6840720813';
  const GAME_URL = `${base}play/play.html?d=easy&n=1&demo=1`;

  const modal = document.createElement('div');
  modal.className = 'np-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Play Noodle Pop Level 1');
  modal.innerHTML = `
    <button class="np-modal-close" type="button" aria-label="Close">&times;</button>
    <div class="np-modal-stage"></div>
    <a class="np-modal-badge" href="${APP_URL}" target="_blank" rel="noopener" aria-label="Download Noodle Pop on the App Store">
      <img src="${base}img/app-store-badge.svg" alt="Download on the App Store" width="216" height="68">
    </a>
  `;
  document.body.appendChild(modal);

  const stage = modal.querySelector('.np-modal-stage');
  const closeBtn = modal.querySelector('.np-modal-close');

  function showSplash() {
    stage.innerHTML = `
      <div class="np-modal-splash">
        <img src="${base}img/noodle-pop-logo.webp" alt="Noodle Pop" width="310" height="184">
        <button class="np-modal-play" type="button">PLAY &#9654;</button>
        <a class="np-modal-mob-ios" href="${APP_URL}" target="_blank" rel="noopener">Get 290+ Levels Free on iPhone →</a>
      </div>
    `;
    stage.querySelector('.np-modal-play').onclick = () => {
      try { if (navigator.vibrate) navigator.vibrate(14); } catch (_) {}
      stage.innerHTML = `<iframe src="${GAME_URL}" title="Noodle Pop Level 1" allow="autoplay"></iframe>`;
    };
  }

  function openModal() {
    showSplash();
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('open');
    stage.innerHTML = '';
    document.body.style.overflow = '';
  }

  btns.forEach(b => b.addEventListener('click', e => { e.preventDefault(); openModal(); }));
  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
})();
