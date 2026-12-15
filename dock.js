/* dock.js — AURORA FLUID DOCK: indikator cair, pantulan cahaya, gelembung pesanan, sembunyi saat keyboard.
   Routing tetap ditangani script.js (kelas is-active / aria-current); file ini hanya mengikuti. */
(function () {
  'use strict';
  var nav, liquid, timer, last = null;
  function $(s, r) { return (r || document).querySelector(s); }

  function activeLink() {
    return nav.querySelector('.bottom-nav__link.is-active, .bottom-nav__link[aria-current="page"]');
  }
  function place(animate) {
    var a = activeLink();
    if (!a || a.classList.contains('bottom-nav__link--main')) { nav.style.setProperty('--bn-o', '0'); last = null; return; }
    var w = Math.max(56, a.offsetWidth - 10);
    nav.style.setProperty('--bn-w', w + 'px');
    nav.style.setProperty('--bn-x', (a.offsetLeft + (a.offsetWidth - w) / 2) + 'px');
    nav.style.setProperty('--bn-o', '1');
    if (animate && last && last !== a) {
      nav.classList.remove('is-moving'); void nav.offsetWidth; nav.classList.add('is-moving');
      clearTimeout(timer); timer = setTimeout(function () { nav.classList.remove('is-moving'); }, 800);
    }
    last = a;
  }

  function bubble() {
    var src = document.getElementById('stat-processing'), b = document.getElementById('dock-bubble');
    if (!b) return;
    var n = parseInt(((src && src.textContent) || '').replace(/\D/g, ''), 10);
    if (!n || n < 1) { b.hidden = true; return; }
    var t = n > 9 ? '9+' : String(n);
    if (b.hidden || b.textContent !== t) { b.textContent = t; b.hidden = false; }
    b.setAttribute('aria-label', n + ' pesanan sedang diproses');
  }

  var raf = 0;
  function light(e) {
    if (raf) return; var p0 = e.touches ? e.touches[0] : e; raf = requestAnimationFrame(function () { raf = 0; lightAt(p0); });
  }
  function lightAt(p) {
    var r = nav.getBoundingClientRect();
    var x = Math.max(0, Math.min(100, ((p.clientX - r.left) / r.width) * 100));
    nav.style.setProperty('--lx', x.toFixed(1) + '%');
  }

  function keyboard() {
    var root = document.documentElement;
    var typing = function (el) { return el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|button|submit|range|file)$/i.test(el.type || ''); };
    document.addEventListener('focusin', function (e) { if (typing(e.target)) root.classList.add('dock-hide'); });
    document.addEventListener('focusout', function () { setTimeout(function () { if (!typing(document.activeElement)) root.classList.remove('dock-hide'); }, 80); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () {
      var small = window.visualViewport.height < window.innerHeight * 0.75;
      if (small) root.classList.add('dock-hide'); else if (!typing(document.activeElement)) root.classList.remove('dock-hide');
    });
  }

  function init() {
    nav = $('#bottom-nav'); if (!nav) return;
    liquid = $('.dock__liquid', nav);
    place(false);
    new MutationObserver(function () { place(true); }).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'aria-current'] });
    window.addEventListener('resize', function () { place(false); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { place(false); }, 250); });
    window.addEventListener('hashchange', function () { setTimeout(function () { place(true); }, 60); });
    nav.addEventListener('pointermove', light, { passive: true });
    nav.addEventListener('touchmove', light, { passive: true });
    nav.addEventListener('pointerdown', function (e) { light(e); if (navigator.vibrate) { try { navigator.vibrate(8); } catch (x) {} } }, { passive: true });
    var src = document.getElementById('stat-processing');
    if (src && window.MutationObserver) new MutationObserver(bubble).observe(src, { childList: true, characterData: true, subtree: true });
    bubble(); setInterval(bubble, 5000);
    // tata letak baru setelah font/gambar siap
    window.addEventListener('load', function () { place(false); });
    setTimeout(function () { place(false); }, 700);
    keyboard();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
