/* BoostAja.ID - Sidebar kaca: tombol ciut/lebar mengambang, perilaku laci di HP (Escape, fokus, inert), indeks animasi menu.
   Memakai tombol .sg-collapse milik sidebar-glass.js sebagai penggerak, jadi status tersimpan di tempat yang sama. */
(function () {
  'use strict';
  var side, fab, collapse, opener = null, raf = 0;
  var reduce = false; try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }
  function desktop() { try { return window.matchMedia('(min-width: 960px)').matches; } catch (e) { return false; } }
  function isRail() { return document.body.classList.contains('side-rail'); }
  function isOpen() { return side.classList.contains('is-open'); }

  /* ----- tombol mengambang ----- */
  function place() {
    raf = 0;
    if (!fab || !side) return;
    var r = side.getBoundingClientRect();
    if (!desktop() || !r.width) return;
    fab.style.left = Math.round(r.right - (isRail() ? 4 : 8)) + 'px';
    fab.style.top = Math.round(r.top + (isRail() ? 8 : 26)) + 'px';
  }
  function settle() {   // ikuti sidebar selama transisi lebar / posisi
    var t0 = performance.now();
    (function loop() { place(); if (performance.now() - t0 < 600) requestAnimationFrame(loop); })();
  }
  function sync() {
    if (!fab) return;
    var rail = isRail();
    fab.setAttribute('aria-expanded', rail ? 'false' : 'true');
    fab.setAttribute('aria-label', rail ? 'Lebarkan menu' : 'Ciutkan menu');
    fab.title = (rail ? 'Lebarkan menu' : 'Ciutkan menu') + ' (Ctrl+B)';
    settle();
  }
  function buildFab() {
    collapse = side.querySelector('.sg-collapse');
    if (!collapse || document.querySelector('.sa-fab')) return;
    fab = document.createElement('button');
    fab.type = 'button'; fab.className = 'sa-fab'; fab.setAttribute('aria-controls', 'sidebar');
    fab.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>';
    fab.addEventListener('click', function () { collapse.click(); });
    document.body.appendChild(fab);
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', function () { if (!raf) raf = requestAnimationFrame(place); });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'b' || e.key === 'B') && desktop() && document.body.dataset.layout === 'app') {
        var t = e.target, tag = t && t.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || (t && t.isContentEditable)) return;
        e.preventDefault(); collapse.click();
      }
    });
    sync();
  }

  /* ----- indeks untuk animasi bertahap menu ----- */
  function indexLinks() {
    var links = side.querySelectorAll('.nav-link'), n = 0;
    for (var i = 0; i < links.length; i++) { if (links[i].offsetParent !== null) links[i].style.setProperty('--sa-i', String(Math.min(n++, 14))); }
  }

  /* ----- laci HP: inert saat tertutup, fokus, Escape, jebakan Tab ----- */
  function drawerState() {
    var mobile = !desktop(), open = isOpen();
    if (mobile && !open) { side.setAttribute('inert', ''); side.setAttribute('aria-hidden', 'true'); }
    else { side.removeAttribute('inert'); side.removeAttribute('aria-hidden'); }
  }
  function onClassChange() {
    var was = side.__saOpen === true, now = isOpen();
    if (now === was) return;
    side.__saOpen = now; drawerState();
    if (desktop()) return;
    if (now) {
      opener = document.activeElement;
      indexLinks();
      setTimeout(function () { var f = side.querySelector('.nav-link.is-active:not([hidden])') || side.querySelector('.nav-link:not([hidden])'); if (f) f.focus({ preventScroll: true }); }, reduce ? 0 : 120);
    } else if (opener && document.contains(opener)) { try { opener.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } opener = null; }
  }
  function onKey(e) {
    if (desktop() || !isOpen()) return;
    if (e.key === 'Escape') { var c = side.querySelector('.sidebar__close'); if (c) { e.preventDefault(); c.click(); } return; }
    if (e.key !== 'Tab') return;
    var f = [].filter.call(side.querySelectorAll('a[href], button, input, [tabindex]:not([tabindex="-1"])'), function (el) { return !el.disabled && !el.hidden && el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function init() {
    side = document.getElementById('sidebar');
    if (!side) return;
    try {
      // sidebar-glass.js menambah .sg-collapse setelah DOM siap; tunggu sebentar bila belum ada
      var tries = 0;
      (function wait() { if (side.querySelector('.sg-collapse') || tries++ > 20) { buildFab(); } else setTimeout(wait, 100); })();
      side.__saOpen = isOpen(); drawerState();
      new MutationObserver(onClassChange).observe(side, { attributes: true, attributeFilter: ['class'] });
      var mq = window.matchMedia('(min-width: 960px)');
      (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(function () { drawerState(); settle(); });
      document.addEventListener('keydown', onKey);
      indexLinks();
      new MutationObserver(function () { indexLinks(); }).observe(side.querySelector('.sidebar__nav') || side, { attributes: true, attributeFilter: ['hidden'], subtree: true });
    } catch (e) { /* sidebar tetap berfungsi tanpa lapisan ini */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
