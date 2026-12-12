/* BoostAja.ID - Mode Pro / Lite.
   Pro = tampilan lengkap seperti biasa. Lite = tampilan ringan untuk HP spesifikasi rendah / koneksi lambat
   (tanpa animasi, blur, bayangan, dan gradasi berat). Pilihan disimpan di perangkat (localStorage ba_mode).
   File ini dimuat di <head> agar class "lite" terpasang sebelum halaman tampil. */
(function () {
  'use strict';
  var KEY = 'ba_mode', root = document.documentElement;
  function stored() { try { var v = localStorage.getItem(KEY); return v === 'lite' || v === 'pro' ? v : null; } catch (e) { return null; } }
  function weak() {
    try {
      var c = navigator.connection || {};
      return (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
        (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
        c.saveData === true || /(^|-)2g$/.test(c.effectiveType || '');
    } catch (e) { return false; }
  }
  var auto = false, mode = stored();
  if (!mode) { mode = weak() ? 'lite' : 'pro'; auto = mode === 'lite'; }
  function label() {
    var en = (window.BoostAjaLang && window.BoostAjaLang.get && window.BoostAjaLang.get() === 'en');
    [].forEach.call(document.querySelectorAll('[data-mode-toggle]'), function (b) {
      var next = mode === 'lite' ? 'Pro' : 'Lite';
      var s = b.querySelector('[data-mode-label]'); if (s) s.textContent = next;
      var f = b.querySelector('[data-mode-full]'); if (f) f.textContent = en ? 'Switch to ' + next + ' mode' : 'Ganti ke Mode ' + next;
      b.setAttribute('aria-pressed', mode === 'lite' ? 'true' : 'false');
      b.setAttribute('aria-label', en ? 'Switch to ' + next + ' mode' : 'Ganti ke mode ' + next);
      b.title = mode === 'lite' ? (en ? 'Lite mode is on (lighter display). Tap for Pro.' : 'Mode Lite aktif (tampilan ringan). Ketuk untuk Pro.')
        : (en ? 'Pro mode is on (full display). Tap for Lite.' : 'Mode Pro aktif (tampilan lengkap). Ketuk untuk Lite.');
    });
  }
  function apply() { root.classList.toggle('lite', mode === 'lite'); root.setAttribute('data-mode', mode); label(); }
  function set(m, silent) {
    if (m !== 'lite' && m !== 'pro') return;
    mode = m; try { localStorage.setItem(KEY, m); } catch (e) {}
    apply();
    if (!silent) {
      var T = window.BoostAjaUI && window.BoostAjaUI.Toast;
      var en = window.BoostAjaLang && window.BoostAjaLang.get && window.BoostAjaLang.get() === 'en';
      if (T && T.success) T.success(m === 'lite' ? (en ? 'Lite mode on' : 'Mode Lite aktif') : (en ? 'Pro mode on' : 'Mode Pro aktif'),
        m === 'lite' ? (en ? 'Lighter display for low-end devices.' : 'Tampilan lebih ringan untuk perangkat spesifikasi rendah.') : (en ? 'Full display.' : 'Tampilan lengkap.'));
    }
  }
  apply();
  window.BoostAjaMode = { get: function () { return mode; }, set: set, auto: auto };
  document.addEventListener('DOMContentLoaded', function () {
    label();
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-mode-toggle]');
      if (b) { e.preventDefault(); set(mode === 'lite' ? 'pro' : 'lite'); }
    });
    if (auto) setTimeout(function () {
      var T = window.BoostAjaUI && window.BoostAjaUI.Toast;
      var en = window.BoostAjaLang && window.BoostAjaLang.get && window.BoostAjaLang.get() === 'en';
      if (T && T.info) T.info(en ? 'Lite mode on automatically' : 'Mode Lite aktif otomatis', en ? 'Your device looks low-spec. Tap "Pro" at the top to switch.' : 'Perangkatmu terdeteksi berspesifikasi rendah. Ketuk "Pro" di atas untuk mengganti.');
    }, 1500);
    window.addEventListener('ba:lang', label);
  });
})();
