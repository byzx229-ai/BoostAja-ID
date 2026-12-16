/* BoostAja.ID - tema Gelap/Terang (dimuat di <head>, sebelum CSS dipakai, agar tidak ada kedip warna).
   Preferensi disimpan di localStorage ("ba_theme": dark | light). Default: gelap. */
(function () {
  'use strict';
  var KEY = 'ba_theme', root = document.documentElement;
  var COLORS = { dark: '#003135', light: '#F2FAFA' };
  function read() { try { var v = window.localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'dark'; } catch (e) { return 'dark'; } }
  function apply(t) {
    root.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', COLORS[t]);
    var els = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < els.length; i++) {
      els[i].setAttribute('aria-label', t === 'dark' ? 'Beralih ke tema terang' : 'Beralih ke tema gelap');
      els[i].setAttribute('aria-pressed', t === 'light' ? 'true' : 'false');
      els[i].setAttribute('aria-checked', t === 'dark' ? 'true' : 'false');
    }
  }
  function set(t) { t = t === 'light' ? 'light' : 'dark'; root.classList.add('theme-switching'); clearTimeout(set._t); set._t = setTimeout(function () { root.classList.remove('theme-switching'); }, 120); try { window.localStorage.setItem(KEY, t); } catch (e) { /* abaikan */ } apply(t); return t; }
  apply(read());
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (b) set(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  });
  document.addEventListener('DOMContentLoaded', function () { apply(root.getAttribute('data-theme') || 'dark'); });
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(read()); });
  window.BoostAjaTheme = { get: function () { return root.getAttribute('data-theme') || 'dark'; }, set: set, toggle: function () { return set(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); } };
})();
