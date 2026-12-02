'use strict';

(() => {
  const portal = document.getElementById('entry-portal');
  if (!portal) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  const cameFromPortfolio = () => {
    if (!document.referrer) return false;
    try {
      const from = new URL(document.referrer);
      return from.origin === location.origin && from.pathname.endsWith('/cases.html');
    } catch { return false; }
  };
  if (location.hash || reduced.matches || navigator.connection?.saveData ||
      navigation?.type === 'back_forward' || cameFromPortfolio() || window.scrollY > 0) return;

  // A reload mid-visit can restore the gallery without a fragment.
  if (navigation?.type === 'reload') {
    try {
      const saved = JSON.parse(sessionStorage.getItem('sc-visit-position'));
      if (saved?.href === location.href && saved.time > 0.05) return;
    } catch { /* The intro also works with private storage disabled. */ }
  }

  const minimum = 620;
  const maximum = 2050;
  const started = performance.now();
  const inputs = ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide'];
  let releaseTimer, hardTimer, exitTimer, leaving = false;

  function clearPortal() {
    portal.hidden = true;
    clearTimeout(releaseTimer);
    clearTimeout(hardTimer);
    clearTimeout(exitTimer);
    document.removeEventListener('portfolio:entrance-ready', release);
    window.removeEventListener('portfolio:entrance-ready', release);
    for (const event of inputs) window.removeEventListener(event, clearPortal, true);
    reduced.removeEventListener?.('change', clearPortal);
  }
  function fade() {
    if (leaving || portal.hidden) return;
    leaving = true;
    portal.dataset.exiting = '';
    exitTimer = setTimeout(clearPortal, 332);
  }
  function release() {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(fade, Math.max(0, minimum - (performance.now() - started)));
  }

  portal.hidden = false;
  for (const event of inputs) window.addEventListener(event, clearPortal, {capture:true, passive:true});
  reduced.addEventListener?.('change', clearPortal);
  document.addEventListener('portfolio:entrance-ready', release, {once:true});
  window.addEventListener('portfolio:entrance-ready', release, {once:true});
  hardTimer = setTimeout(fade, maximum - 332);
  if (document.documentElement.dataset.entranceReady === 'true') release();
})();
