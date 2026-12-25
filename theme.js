/* BoostAja.ID - tema Gelap/Terang (dimuat di <head>, sebelum CSS dipakai, agar tidak ada kedip warna).
   Preferensi disimpan di localStorage ("ba_theme": dark | light). Default: gelap. */
(function () {
  'use strict';
  var KEY = 'ba_theme', root = document.documentElement, origin = null;
  var COLORS = { dark: '#061A13', light: '#F2F8F3' };
  function read() { try { var v = window.localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'dark'; } catch (e) { return 'dark'; } }
  function apply(t) {
    root.setAttribute('data-theme', t); root.setAttribute('data-sw', t);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', COLORS[t]);
    var els = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < els.length; i++) {
      els[i].setAttribute('aria-label', t === 'dark' ? 'Beralih ke tema terang' : 'Beralih ke tema gelap');
      els[i].setAttribute('aria-pressed', t === 'light' ? 'true' : 'false');
      els[i].setAttribute('aria-checked', t === 'dark' ? 'true' : 'false');
    }
  }
  function set(t) {
    t = t === 'light' ? 'light' : 'dark';
    try { window.localStorage.setItem(KEY, t); } catch (e) { /* abaikan */ }
    /* 1) saklar bergerak dulu (ringan), 2) lalu seluruh halaman berganti tema */
    root.setAttribute('data-sw', t);
    clearTimeout(set._t);
    set._t = setTimeout(function () {
      var done = function () { apply(t); setTimeout(function () { root.classList.remove('theme-switching'); var v = document.querySelector('.vt-sw'); if (v) v.classList.remove('vt-sw'); }, 760); };
      root.classList.add('theme-switching');
      var sw = document.querySelectorAll('.theme-switch'), one = null; for (var i = 0; i < sw.length; i++) if (sw[i].offsetParent) { one = sw[i]; break; }
      if (one) one.classList.add('vt-sw');
      var small = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (document.startViewTransition && !small && !root.classList.contains('lite')) {
        try {
          var tr = document.startViewTransition(done), o = origin || { x: window.innerWidth - 40, y: 36 };
          origin = null;
          var rad = Math.hypot(Math.max(o.x, window.innerWidth - o.x), Math.max(o.y, window.innerHeight - o.y));
          /* sapuan lingkaran: tema baru menyebar dari tombol yang ditekan */
          tr.ready.then(function () {
            try { root.animate({ clipPath: ['circle(0px at ' + o.x + 'px ' + o.y + 'px)', 'circle(' + Math.ceil(rad) + 'px at ' + o.x + 'px ' + o.y + 'px)'] },
              { duration: 680, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' }); } catch (e2) { /* tanpa sapuan */ }
          }, function () { /* transisi dibatalkan */ });
        } catch (e) { done(); }
      } else done();
    }, 110);
    return t;
  }
  apply(read());
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (b) {
      var r = b.getBoundingClientRect(); origin = { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };   // juga benar untuk papan ketik (clientX = 0)
      set(root.getAttribute('data-sw') === 'light' ? 'dark' : 'light');
    }
  });
  document.addEventListener('DOMContentLoaded', function () { apply(root.getAttribute('data-theme') || 'dark'); });
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(read()); });
  window.BoostAjaTheme = { get: function () { return root.getAttribute('data-sw') || root.getAttribute('data-theme') || 'dark'; }, set: set, toggle: function () { return set(root.getAttribute('data-sw') === 'light' ? 'dark' : 'light'); } };
})();
