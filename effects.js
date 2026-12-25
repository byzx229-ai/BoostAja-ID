/* BoostAja.ID - Efek interaksi (scroll reveal, spotlight, tilt, magnetic, sticky header).
   Aman: tidak mengubah isi halaman, hanya menambah class/variabel CSS. Mati di Mode Lite dan saat
   perangkat meminta animasi dikurangi. Jika ada galat, halaman tetap tampil normal. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }
  function lite() { return root.classList.contains('lite'); }
  function off() { return reduce || lite(); }
  // HP / layar sentuh: tanpa spotlight, tilt, magnetic, dan tanpa pemindaian ulang halaman (lebih ringan)
  var touchy = false;
  try { touchy = window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(max-width: 959px)').matches; } catch (e) { /* abaikan */ }

  /* ---------- Sticky header: tandai saat halaman sudah digulir ---------- */
  var headers = [], ticking = false;
  function stuck() {
    ticking = false;
    var on = (window.pageYOffset || root.scrollTop || 0) > 8;
    for (var i = 0; i < headers.length; i++) headers[i].classList.toggle('is-stuck', on);
  }
  function initHeader() {
    ['public-header', 'topbar'].forEach(function (id) { var h = document.getElementById(id); if (h) headers.push(h); });
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(stuck); } }, { passive: true });
    stuck();
  }

  /* ---------- Scroll reveal ---------- */
  var REVEAL = '.lp-card, .lp-offer__item, .lp-steps > *, .lp-head, .category-card, .feature, .stats-grid > .stat, .panel-card, .section > h2';
  var io = null;
  function initReveal() {
    if (!('IntersectionObserver' in window)) return;
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target; io.unobserve(el);
        // Bila pustaka Motion sudah termuat (motion-fx.js), animasi masuk diserahkan kepadanya
        try { if (window.BoostAjaFX && window.BoostAjaFX.enter && window.BoostAjaFX.enter(el)) return; } catch (e) { /* lanjut ke efek CSS */ }
        el.classList.add('fx-in');
        // bersihkan class setelah animasi selesai supaya tidak mengganggu gaya lain
        var done = function () { el.classList.remove('fx-rv', 'fx-in'); el.style.removeProperty('--fx-d'); el.removeEventListener('transitionend', done); };
        el.addEventListener('transitionend', done);
        setTimeout(done, 1500);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    root.classList.add('fx-on');
    tagReveal(document.body);
  }
  function tagReveal(scope) {
    if (!io || !scope.querySelectorAll) return;
    var list = scope.querySelectorAll(REVEAL);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.dataset.fx === '1' || el.closest('.lp-hero, .modal, [role="dialog"]')) continue;
      el.dataset.fx = '1';
      var idx = 0, s = el; while ((s = s.previousElementSibling)) idx++;
      el.style.setProperty('--fx-d', Math.min(idx, 5) * 60 + 'ms');
      el.classList.add('fx-rv');
      io.observe(el);
    }
  }
  var mt = 0;
  function watchNew() {
    if (!io || !('MutationObserver' in window)) return;
    new MutationObserver(function () {
      clearTimeout(mt);
      mt = setTimeout(function () { tagReveal(document.body); tagCards(document.body); }, 200);
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Spotlight + Tilt (kartu) ---------- */
  var CARD = '.card:not(.stat):not(.balance-card):not(.auth-card), .panel-card, .lp-card, .category-card, .feature, .service-card, .au-quick__item';
  var TILT = '.stats-grid > .stat, .lp-card, .category-card, .feature';
  function tagCards(scope) {
    var a = scope.querySelectorAll(CARD), i;
    for (i = 0; i < a.length; i++) {
      var c = a[i];
      if (c.dataset.fxs === '1' || c.closest('.modal, [role="dialog"]')) continue;
      c.dataset.fxs = '1'; c.classList.add('fx-spot');
    }
    var b = scope.querySelectorAll(TILT);
    for (i = 0; i < b.length; i++) { if (!b[i].closest('.modal, [role="dialog"]')) b[i].classList.add('fx-tilt'); }
  }
  var raf = 0, active = null;
  function setSpot(el, e) {
    var r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    el.classList.add('fx-lit');
  }
  function setTilt(el, e, max) {
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', (px * max * 2).toFixed(2) + 'deg');
    el.style.setProperty('--rx', (-py * max * 2).toFixed(2) + 'deg');
    el.classList.add('fx-tilting');
  }
  function clearCard(el) {
    if (!el) return;
    el.classList.remove('fx-lit', 'fx-tilting');
    el.style.removeProperty('--rx'); el.style.removeProperty('--ry');
  }
  function onCard(e) {
    if (off()) return;
    var t = e.target && e.target.closest ? e.target.closest('.fx-spot, .fx-tilt') : null;
    if (active && active !== t) clearCard(active);
    active = t;
    if (!t) return;
    var touch = e.pointerType === 'touch';
    // Sentuh: efek hanya muncul saat jari menekan kartu. Mouse: mengikuti kursor.
    if (touch && e.type === 'pointermove') return;
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      if (t.classList.contains('fx-spot')) setSpot(t, e);
      if (t.classList.contains('fx-tilt')) setTilt(t, e, touch ? 4 : 6);
    });
  }
  function endCard() { if (active) { clearCard(active); active = null; } }
  function initCards() {
    tagCards(document.body);
    document.addEventListener('pointerdown', onCard, { passive: true });
    document.addEventListener('pointermove', onCard, { passive: true });
    document.addEventListener('pointerup', endCard, { passive: true });
    document.addEventListener('pointercancel', endCard, { passive: true });
    document.addEventListener('pointerleave', endCard, { passive: true });
    window.addEventListener('scroll', endCard, { passive: true });
  }

  /* ---------- Magnetic button (khusus mouse / pena; layar sentuh tidak punya "hover") ---------- */
  var MAG = '.btn--lg:not(.btn--block), .lp-hero .btn, .lp-cta .btn, .public-header .btn, .ap-hero .btn, [data-magnetic]';
  var magOn = null, magRaf = 0, lastMouse = null;
  function magFrame() {
    magRaf = 0;
    if (!lastMouse || off()) return;
    var list = document.querySelectorAll(MAG), best = null, i;
    for (i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.disabled || b.offsetParent === null) continue;
      var r = b.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = lastMouse.x - cx, dy = lastMouse.y - cy;
      var near = Math.abs(dx) < r.width / 2 + 40 && Math.abs(dy) < r.height / 2 + 40;
      if (near) { best = { el: b, dx: dx, dy: dy }; break; }
    }
    if (magOn && (!best || best.el !== magOn)) { magOn.classList.remove('fx-pulling'); magOn.style.removeProperty('--tx'); magOn.style.removeProperty('--ty'); magOn = null; }
    if (best) {
      magOn = best.el; magOn.classList.add('fx-mag', 'fx-pulling');
      var k = 0.28, cap = 10;
      magOn.style.setProperty('--tx', Math.max(-cap, Math.min(cap, best.dx * k)).toFixed(1) + 'px');
      magOn.style.setProperty('--ty', Math.max(-cap, Math.min(cap, best.dy * k)).toFixed(1) + 'px');
    }
  }
  function initMagnetic() {
    var fine = false;
    try { fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { /* abaikan */ }
    if (!fine) return;
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      lastMouse = { x: e.clientX, y: e.clientY };
      if (!magRaf) magRaf = requestAnimationFrame(magFrame);
    }, { passive: true });
    document.addEventListener('pointerleave', function () { lastMouse = null; magFrame(); }, { passive: true });
  }

  /* ---------- Smooth scrolling untuk tautan ke bagian di halaman yang sama ----------
     Tautan "#halaman" dipakai router (route.js), jadi hanya id yang BUKAN halaman yang ditangani di sini.
     Memakai Lenis bila aktif; kalau tidak, scrollIntoView. Offset ditangani scroll-padding-top (tinggi header). */
  function onAnchor(e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = decodeURIComponent((a.getAttribute('href') || '').slice(1));
    if (!id || id.indexOf('/') > -1) return;
    var t = document.getElementById(id);
    if (!t || t.closest('.view, [data-view]') === t || t.classList.contains('view') || t.hasAttribute('data-view')) return;
    e.preventDefault();
    var smooth = !reduce && !lite();
    if (window.BoostAjaLenis && smooth && typeof window.BoostAjaLenis.scrollTo === 'function') {
      var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      window.BoostAjaLenis.scrollTo(t, { offset: -pad });
    } else { t.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' }); }
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    try { t.focus({ preventScroll: true }); } catch (err) { /* abaikan */ }
    try { history.replaceState(null, '', '#' + id); } catch (err) { /* abaikan */ }
  }

  function init() {
    document.addEventListener('click', onAnchor);
    try { initHeader(); } catch (e) { /* abaikan */ }
    if (!touchy) {
      try { initCards(); } catch (e) { /* abaikan */ }
      try { initMagnetic(); } catch (e) { /* abaikan */ }
    }
    try { initReveal(); if (!touchy) watchNew(); } catch (e) { /* abaikan */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
