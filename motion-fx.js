/* BoostAja.ID - Animasi masuk kartu dan efek hover memakai pustaka Motion (motion.dev).
   Motion dimuat belakangan (setelah halaman siap), hanya di Mode Pro dan bila perangkat tidak meminta animasi dikurangi.
   Jika Motion gagal dimuat atau ada galat, efek CSS lama di effects.js / effects.css tetap bekerja seperti biasa. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }
  if (reduce) return;

  // Versi dikunci agar isi file tidak berubah diam-diam
  var SRC = 'https://cdn.jsdelivr.net/npm/motion@15.0.3/dist/motion.js';
  var M = null;
  function lite() { return root.classList.contains('lite'); }
  function ready() { return !!(M && typeof M.animate === 'function'); }

  /* ---------- Animasi masuk kartu (dipanggil oleh scroll reveal di effects.js) ---------- */
  var PROPS = ['opacity', 'transform', 'translate', 'scale', 'will-change'];
  function enter(el) {
    if (!ready() || lite()) return false;
    var delay = (parseFloat(el.style.getPropertyValue('--fx-d')) || 0) / 1000;
    var finished = false;
    function clean() {
      if (finished) return; finished = true;
      el.classList.remove('fx-rv', 'fx-in');
      for (var i = 0; i < PROPS.length; i++) el.style.removeProperty(PROPS[i]);
      el.style.removeProperty('--fx-d');
    }
    try {
      // sembunyikan lewat gaya langsung SEBELUM class CSS dilepas, agar tidak ada kedipan
      el.style.opacity = '0';
      el.style.transform = 'translateY(28px) scale(0.96)';
      el.style.willChange = 'opacity, transform';
      el.classList.remove('fx-rv');
      var a = M.animate(el, { opacity: [0, 1], y: [28, 0], scale: [0.96, 1] }, { duration: 0.7, delay: delay, ease: [0.22, 1, 0.36, 1] });
      var f = a && (a.finished || a);
      if (f && typeof f.then === 'function') f.then(clean, clean);
      setTimeout(clean, (delay + 0.7) * 1000 + 1500);   // jaring pengaman
      return true;
    } catch (e) {
      finished = true;
      for (var i = 0; i < PROPS.length; i++) el.style.removeProperty(PROPS[i]);
      el.classList.add('fx-rv');       // kembalikan ke jalur CSS lama
      return false;
    }
  }

  /* ---------- Efek hover kartu: terangkat sedikit dengan pegas ---------- */
  var HOVER = '.lp-card, .category-card, .feature, .service-card, .stats-grid > .stat, .panel-card';
  var cur = null;
  function lift(el, on) {
    if (!ready() || lite() || !el) return;
    try {
      el.classList.add('fx-hov');
      M.animate(el, { '--fx-lift': on ? '-6px' : '0px', '--fx-sc': on ? 1.015 : 1 },
        { type: 'spring', stiffness: on ? 320 : 240, damping: on ? 22 : 26 });
    } catch (e) { /* abaikan */ }
  }
  function initHover() {
    var fine = false;
    try { fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { /* abaikan */ }
    if (!fine) return;
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var t = e.target && e.target.closest ? e.target.closest(HOVER) : null;
      if (!t || t === cur || t.closest('.modal, [role="dialog"]')) return;
      if (cur) lift(cur, false);
      cur = t; lift(t, true);
    }, { passive: true });
    document.addEventListener('pointerout', function (e) {
      if (!cur) return;
      var to = e.relatedTarget;
      if (to && cur.contains(to)) return;
      lift(cur, false); cur = null;
    }, { passive: true });
    window.addEventListener('blur', function () { if (cur) { lift(cur, false); cur = null; } });
  }

  /* ---------- Muat Motion belakangan ---------- */
  function load() {
    if (lite() || ready()) return;
    var s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous'; s.src = SRC;
    s.onload = function () {
      M = window.Motion || null;
      if (!ready()) return;
      root.classList.add('fx-motion');
      window.BoostAjaFX = { enter: enter };
      try { initHover(); } catch (e) { /* abaikan */ }
      try { document.dispatchEvent(new Event('ba-motion-ready')); } catch (e) { /* abaikan */ }
    };
    s.onerror = function () { /* efek CSS lama tetap jalan */ };
    document.head.appendChild(s);
  }
  function start() {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(load, { timeout: 2500 });
    else setTimeout(load, 800);
  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
