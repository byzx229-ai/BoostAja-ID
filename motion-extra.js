/* BoostAja.ID - Efek Motion tambahan: dialog "morph" dari tombol (shared element) + animasi keluar, layout animation (FLIP) dan
   stagger pada daftar katalog, angka berputar (odometer), pegas saat tombol ditekan, ikon menu yang berubah bentuk (morph).
   Bergantung pada motion-fx.js (pustaka Motion). Semua efek mati di Mode Lite dan saat perangkat meminta animasi dikurangi
   (dicek setiap kali dipakai, jadi pengaturan yang berubah saat halaman terbuka tetap dihormati). */
(function () {
  'use strict';
  var root = document.documentElement;
  var mq = null;
  try { mq = window.matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { /* abaikan */ }
  function reduced() { return !!(mq && mq.matches); }
  function lite() { return root.classList.contains('lite'); }
  function off() { return reduced() || lite(); }
  function syncReduced() { root.classList.toggle('fx-reduced', reduced()); }
  syncReduced();

  /* ---------- Ikon menu: tiga garis berubah jadi X (morph, hanya CSS) ---------- */
  function initBurger() {
    var b = document.getElementById('btn-public-menu');
    if (!b || b.querySelector('.fx-burger')) return;
    var old = b.querySelector('svg');
    if (!old) return;
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'icon fx-burger'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<line class="b1" x1="4" y1="7" x2="20" y2="7"/><line class="b2" x1="4" y1="12" x2="20" y2="12"/><line class="b3" x1="4" y1="17" x2="20" y2="17"/>';
    b.replaceChild(s, old);
  }

  var M = null;
  function ready() { return !!(M && typeof M.animate === 'function'); }
  function stopAll(list) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      try { if (c && typeof c.cancel === 'function') c.cancel(); else if (c && typeof c.stop === 'function') c.stop(); } catch (e) { /* abaikan */ }
    }
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rectOf(el) {
    if (!el || el === document.body || el === document.documentElement || !el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > window.innerHeight) return null;
    return r;
  }
  function wipe(el, props) { for (var i = 0; i < props.length; i++) el.style.removeProperty(props[i]); }
  var MOV = ['transform', 'opacity', 'will-change', 'translate', 'scale'];

  /* ---------- Dialog: morph dari tombol yang ditekan (shared element) + animasi keluar ---------- */
  function modalIn(m, origin) {
    if (off() || !ready() || !m) return false;
    var box = m.querySelector('.modal__box');
    if (!box) return false;
    stopAll(box.__fx); box.__fx = []; box.__tok = (box.__tok || 0) + 1;
    wipe(box, MOV);
    var from = rectOf(origin), to = box.getBoundingClientRect();
    var kf;
    if (from && to.width && to.height) {
      var s = clamp(Math.min(from.width / to.width, from.height / to.height), 0.35, 0.9);
      kf = { x: [(from.left + from.width / 2) - (to.left + to.width / 2), 0], y: [(from.top + from.height / 2) - (to.top + to.height / 2), 0], scale: [s, 1] };
    } else {
      kf = { y: [16, 0], scale: [0.94, 1] };
    }
    box.style.willChange = 'transform, opacity';
    box.style.opacity = '0';
    var tok = box.__tok;
    var a1 = M.animate(box, kf, { type: 'spring', stiffness: 280, damping: 26 });
    var a2 = M.animate(box, { opacity: [0, 1] }, { duration: 0.18 });
    box.__fx.push(a1, a2);
    function clean() { if (box.__tok === tok) wipe(box, MOV); }
    var f = a1 && (a1.finished || a1);
    if (f && typeof f.then === 'function') f.then(clean, clean);
    setTimeout(clean, 1600);
    return true;
  }

  function modalOut(m, origin, done) {
    if (off() || !ready() || !m) return false;
    var box = m.querySelector('.modal__box'), bd = m.querySelector('.modal__backdrop');
    if (!box) return false;
    stopAll(box.__fx); box.__fx = []; box.__tok = (box.__tok || 0) + 1;
    var tok = box.__tok, ended = false;
    var to = rectOf(origin), from = box.getBoundingClientRect();
    var kf;
    if (to && from.width && from.height) {
      var s = clamp(Math.min(to.width / from.width, to.height / from.height), 0.35, 0.9);
      kf = { x: [0, (to.left + to.width / 2) - (from.left + from.width / 2)], y: [0, (to.top + to.height / 2) - (from.top + from.height / 2)], scale: [1, s], opacity: [1, 0] };
    } else {
      kf = { y: [0, 10], scale: [1, 0.96], opacity: [1, 0] };
    }
    box.style.willChange = 'transform, opacity';
    function end() {
      if (ended) return; ended = true;
      try { done(); } catch (e) { /* abaikan */ }
      if (box.__tok === tok) { wipe(box, MOV); if (bd) wipe(bd, ['opacity']); }
    }
    var a = M.animate(box, kf, { duration: 0.22, ease: [0.4, 0, 0.8, 0.3] });
    box.__fx.push(a);
    if (bd) { try { box.__fx.push(M.animate(bd, { opacity: [1, 0] }, { duration: 0.2 })); } catch (e) { /* abaikan */ } }
    var f = a && (a.finished || a);
    if (f && typeof f.then === 'function') f.then(end, end);
    setTimeout(end, 600);                          // jaring pengaman: dialog pasti tertutup
    return true;
  }

  /* ---------- Daftar: layout animation (FLIP) + stagger ---------- */
  var LIST_CAP = 80, ENTER_CAP = 24;
  function snap(grid) {
    if (off() || !ready() || !grid || grid.offsetParent === null) return null;
    var map = {}, kids = grid.children, n = Math.min(kids.length, LIST_CAP);
    for (var i = 0; i < n; i++) {
      var k = kids[i].dataset && kids[i].dataset.fxKey;
      if (!k) continue;
      var r = kids[i].getBoundingClientRect();
      map[k] = { left: r.left, top: r.top, w: r.width, h: r.height };
    }
    return { map: map };
  }
  function play(grid, snapshot) {
    if (off() || !ready() || !grid || !snapshot) return;
    var kids = grid.children, n = Math.min(kids.length, LIST_CAP), vh = window.innerHeight * 1.2;
    var read = [], i, r, k, o;
    for (i = 0; i < n; i++) {                       // baca semua posisi dulu, baru menganimasikan (hindari layout berulang)
      r = kids[i].getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      k = kids[i].dataset && kids[i].dataset.fxKey;
      o = k ? snapshot.map[k] : null;
      read.push({ el: kids[i], r: r, o: o });
    }
    var enters = 0;
    for (i = 0; i < read.length; i++) {
      var it = read[i], el = it.el;
      function clean(e) { return function () { wipe(e, MOV); }; }
      try {
        if (it.o) {
          var dx = it.o.left - it.r.left, dy = it.o.top - it.r.top;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
          var a = M.animate(el, { x: [dx, 0], y: [dy, 0] }, { type: 'spring', stiffness: 300, damping: 32 });
          var f = a && (a.finished || a);
          if (f && typeof f.then === 'function') f.then(clean(el), clean(el));
          setTimeout(clean(el), 1500);
        } else if (enters < ENTER_CAP) {
          el.style.opacity = '0'; el.style.willChange = 'transform, opacity';
          var b = M.animate(el, { opacity: [0, 1], y: [18, 0], scale: [0.97, 1] }, { duration: 0.5, delay: enters * 0.035, ease: [0.22, 1, 0.36, 1] });
          var g = b && (b.finished || b);
          if (g && typeof g.then === 'function') g.then(clean(el), clean(el));
          setTimeout(clean(el), 500 + enters * 35 + 1200);
          enters++;
        }
      } catch (e) { wipe(el, MOV); }
    }
  }

  /* ---------- Angka berputar (odometer): saldo dan statistik ---------- */
  var ODO = '#au-balance, #stat-total, #stat-processing, #stat-completed, #stat-canceled, .balance-card__amount, #acct-ok, #acct-fail, #acct-dep';
  var lhOk = false;
  try { lhOk = !!(window.CSS && CSS.supports && CSS.supports('height', '1lh')); } catch (e) { /* abaikan */ }
  function digitsOf(t) { return t.match(/\d/g) || []; }
  function roll(el, from, to) {
    var tDigits = digitsOf(to), fDigits = digitsOf(from);
    if (!tDigits.length || tDigits.length > 14) return;
    el.textContent = '';
    el.classList.add('fx-odo-on');
    el.setAttribute('aria-label', to);
    var total = tDigits.length, seen = 0, cols = [];
    for (var i = 0; i < to.length; i++) {
      var ch = to.charAt(i);
      if (/\d/.test(ch)) {
        var fromRight = total - 1 - seen;                         // posisi digit dihitung dari kanan
        var start = fromRight < fDigits.length ? +fDigits[fDigits.length - 1 - fromRight] : 0;
        var wrap = document.createElement('span'); wrap.className = 'fx-od'; wrap.setAttribute('aria-hidden', 'true');
        var col = document.createElement('span'); col.className = 'fx-od__col';
        for (var d = 0; d < 10; d++) { var c = document.createElement('i'); c.textContent = String(d); col.appendChild(c); }
        wrap.appendChild(col); el.appendChild(wrap);
        cols.push({ col: col, start: start, target: +ch, rank: fromRight });
        seen++;
      } else {
        var sp = document.createElement('span'); sp.className = 'fx-od__s'; sp.setAttribute('aria-hidden', 'true'); sp.textContent = ch; el.appendChild(sp);
      }
    }
    var anims = 0, tok = (el.__odoTok = (el.__odoTok || 0) + 1);
    cols.forEach(function (c) {
      c.col.style.transform = 'translateY(' + (-c.start * 10) + '%)';
      if (c.start === c.target) return;
      anims++;
      try { M.animate(c.col, { y: [(-c.start * 10) + '%', (-c.target * 10) + '%'] }, { duration: 0.9 + c.rank * 0.05, delay: c.rank * 0.04, ease: [0.22, 1, 0.36, 1] }); }
      catch (e) { c.col.style.transform = 'translateY(' + (-c.target * 10) + '%)'; }
    });
    var settle = function () {
      if (el.__odoTok !== tok || !el.classList.contains('fx-odo-on')) return;
      el.classList.remove('fx-odo-on'); el.removeAttribute('aria-label');
      el.textContent = to;                                          // kembali ke teks biasa agar kode lain tetap bisa membacanya
      if (el.__odoObs) el.__odoObs.takeRecords();
    };
    setTimeout(settle, anims ? 900 + total * 90 + 400 : 50);
  }
  function watchNumber(el) {
    if (el.__odoObs || !('MutationObserver' in window)) return;
    el.__odoText = (el.textContent || '').trim();
    var obs = new MutationObserver(function () {
      // Catatan perubahan buatan sendiri sudah dibuang lewat takeRecords(), jadi yang sampai di sini selalu tulisan aplikasi.
      // Bila nilai baru masuk saat odometer masih berputar, tulisan aplikasi sudah menggantikan isinya.
      var now = (el.textContent || '').trim();
      if (el.classList.contains('fx-odo-on')) { el.classList.remove('fx-odo-on'); el.removeAttribute('aria-label'); }
      var before = el.__odoText || '';
      if (now === before) return;
      el.__odoText = now;
      if (off() || !lhOk || !ready() || !/\d/.test(now) || el.offsetParent === null) return;
      roll(el, before, now);
      obs.takeRecords();                                            // buang catatan perubahan buatan kita sendiri
    });
    obs.observe(el, { childList: true, characterData: true, subtree: true });
    el.__odoObs = obs;
  }
  function initNumbers() {
    var list = document.querySelectorAll(ODO);
    for (var i = 0; i < list.length; i++) watchNumber(list[i]);
  }

  /* ---------- Pegas saat tombol ditekan ---------- */
  var PRESS = '.btn:not(:disabled), .chip, .icon-btn';
  var pressed = null;
  function initPress() {
    document.addEventListener('pointerdown', function (e) {
      if (off() || !ready()) return;
      var b = e.target && e.target.closest ? e.target.closest(PRESS) : null;
      if (!b || b.closest('.modal__backdrop')) return;
      pressed = b; b.classList.add('fx-prs');
      try { M.animate(b, { '--fx-ps': 0.95 }, { type: 'spring', stiffness: 520, damping: 30 }); } catch (err) { /* abaikan */ }
    }, { passive: true });
    function release() {
      if (!pressed) return;
      var b = pressed; pressed = null;
      try { M.animate(b, { '--fx-ps': 1 }, { type: 'spring', stiffness: 420, damping: 15 }); } catch (err) { /* abaikan */ }
    }
    document.addEventListener('pointerup', release, { passive: true });
    document.addEventListener('pointercancel', release, { passive: true });
    window.addEventListener('blur', release);
  }

  /* ---------- Pasang setelah Motion siap ---------- */
  function setup() {
    M = window.Motion || null;
    if (!ready()) return;
    var FX = window.BoostAjaFX || (window.BoostAjaFX = {});
    FX.modalIn = modalIn; FX.modalOut = modalOut; FX.snap = snap; FX.play = play;
    root.classList.add('fx-motion2');
    try { initNumbers(); } catch (e) { /* abaikan */ }
    try { initPress(); } catch (e) { /* abaikan */ }
  }

  function onReducedChange() {
    syncReduced();
    // pengguna baru meminta animasi dikurangi: matikan smooth scroll Lenis yang sedang berjalan
    if (reduced() && window.BoostAjaLenis && typeof window.BoostAjaLenis.destroy === 'function') {
      try { window.BoostAjaLenis.destroy(); } catch (e) { /* abaikan */ }
      window.BoostAjaLenis = null; root.classList.remove('fx-lenis');
    }
  }
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', onReducedChange); else if (mq.addListener) mq.addListener(onReducedChange); }

  function init() {
    try { initBurger(); } catch (e) { /* abaikan */ }
    if (window.BoostAjaFX && window.Motion && root.classList.contains('fx-motion')) setup();
    else document.addEventListener('ba-motion-ready', setup, { once: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
