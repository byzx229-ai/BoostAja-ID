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
  var busy = false;
  function isEn() { return !!(window.BoostAjaLang && window.BoostAjaLang.get && window.BoostAjaLang.get() === 'en'); }
  function toast(m) {
    var T = window.BoostAjaUI && window.BoostAjaUI.Toast, en = isEn();
    if (T && T.success) T.success(m === 'lite' ? (en ? 'Lite mode on' : 'Mode Lite aktif') : (en ? 'Pro mode on' : 'Mode Pro aktif'),
      m === 'lite' ? (en ? 'Lighter display for low-end devices.' : 'Tampilan lebih ringan untuk perangkat spesifikasi rendah.') : (en ? 'Full display.' : 'Tampilan lengkap.'));
  }
  // Transisi: tirai halus menutup layar, mode diganti saat tertutup, lalu tirai dibuka.
  // Memakai Web Animations API supaya tetap berjalan walau Mode Lite mematikan animasi CSS.
  function veil(m, done) {
    var en = isEn(), color = m === 'lite' ? '#E58A6C' : '#13AB64';
    var el = document.createElement('div');
    el.className = 'mode-veil'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:fixed;inset:0;z-index:300;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(8, 18, 13,.94);color:#F5F7FF;font:600 16px/1.3 system-ui,sans-serif;opacity:0;pointer-events:all;touch-action:none';
    var mark = document.createElement('div');
    mark.style.cssText = 'width:56px;height:56px;border-radius:16px;display:grid;place-items:center;background:' + color + ';color:#08120D;font:800 26px/1 system-ui,sans-serif';
    mark.textContent = m === 'lite' ? 'L' : 'P';
    var txt = document.createElement('div');
    txt.textContent = m === 'lite' ? (en ? 'Switching to Lite mode' : 'Beralih ke Mode Lite') : (en ? 'Switching to Pro mode' : 'Beralih ke Mode Pro');
    var sub = document.createElement('div');
    sub.style.cssText = 'font-weight:400;font-size:13px;color:#8CAC9D';
    sub.textContent = m === 'lite' ? (en ? 'Lighter and faster' : 'Lebih ringan dan cepat') : (en ? 'Full display and effects' : 'Tampilan dan efek lengkap');
    var track = document.createElement('div'); track.style.cssText = 'width:140px;height:4px;border-radius:4px;background:#252F42;overflow:hidden';
    var bar = document.createElement('div'); bar.style.cssText = 'height:100%;width:100%;border-radius:4px;transform-origin:left;transform:scaleX(0);background:' + color;
    track.appendChild(bar); el.appendChild(mark); el.appendChild(txt); el.appendChild(sub); el.appendChild(track);
    document.body.appendChild(el);
    var ease = 'cubic-bezier(.22,1,.36,1)';
    var inA = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out', fill: 'forwards' });
    mark.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: ease, fill: 'both' });
    bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 640, easing: 'ease-in-out', fill: 'forwards' });
    inA.onfinish = function () {
      done();
      setTimeout(function () {
        var outA = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-in', fill: 'forwards' });
        outA.onfinish = function () { if (el.parentNode) el.parentNode.removeChild(el); busy = false; };
      }, 460);
    };
    return el;
  }
  function set(m, silent) {
    if (m !== 'lite' && m !== 'pro') return;
    if (busy || m === mode) { if (m === mode && !silent) apply(); return; }
    var reduce = false;
    try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var commit = function () { mode = m; try { localStorage.setItem(KEY, m); } catch (e) {} apply(); };
    if (silent || reduce || !document.body || !document.body.animate) { commit(); if (!silent) toast(m); return; }
    busy = true;
    veil(m, function () { commit(); setTimeout(function () { toast(m); }, 520); });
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
