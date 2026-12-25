/* BoostAja.ID - pill-nav.js: pil navigasi menyusut (label hilang) saat gulir turun, kembali saat gulir naik. Tanpa dependensi. */
(function () {
  'use strict';
  var nav = null, last = 0, ticking = false, down = 0;
  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function y() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
  function tick() {
    ticking = false;
    var c = y(), d = c - last; last = c;
    if (c < 40) { nav.classList.remove('is-min'); down = 0; return; }
    if (Math.abs(d) < 3) return;
    if (d > 0) { down += d; if (down > 36) nav.classList.add('is-min'); }
    else { down = 0; nav.classList.remove('is-min'); }
  }
  function init() {
    nav = document.getElementById('bottom-nav'); if (!nav || reduced()) return;
    last = y();
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }, { passive: true });
    window.addEventListener('hashchange', function () { nav.classList.remove('is-min'); down = 0; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
