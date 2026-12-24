/* BoostAja.ID - Judul muncul per kata saat digulir (GSAP + ScrollTrigger) dan smooth scroll (Lenis).
   Semua pustaka dimuat belakangan setelah halaman siap, hanya di Mode Pro dan bila perangkat tidak meminta
   animasi dikurangi. Jika pustaka gagal dimuat, judul tampil biasa dan halaman digulir seperti biasa.
   Lenis hanya untuk mouse / trackpad; layar sentuh memakai gulir bawaan peramban (lebih ringan dan halus). */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }
  if (reduce) return;
  function lite() { return root.classList.contains('lite'); }

  // Versi dikunci agar isi file tidak berubah diam-diam
  var CDN = 'https://cdn.jsdelivr.net/npm/';
  var SRC_GSAP = CDN + 'gsap@3.15.1/dist/gsap.min.js';
  var SRC_ST = CDN + 'gsap@3.15.1/dist/ScrollTrigger.min.js';
  var SRC_LENIS = CDN + 'lenis@1.3.32/dist/lenis.min.js';

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous'; s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('gagal memuat ' + src)); };
      document.head.appendChild(s);
    });
  }

  /* ---------- Judul muncul per kata ---------- */
  // Hanya judul bagian halaman awal yang ada di bawah layar. Judul utama (hero) tidak disentuh agar tidak berkedip.
  var HEADINGS = '.lp-offer__title, .lp-head h2, #home-feat-title, #home-step-title, #home-cat-title, #lp-about-title, #lp-res-title, #lp-final-title, #home-contact-title';

  function splitWords(h) {
    var words = [];
    (function walk(node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      for (var k = 0; k < kids.length; k++) {
        var n = kids[k];
        if (n.nodeType === 3) {
          var parts = n.nodeValue.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            if (!p) continue;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); continue; }
            var w = document.createElement('span'); w.className = 'fx-w'; w.setAttribute('aria-hidden', 'true');
            var inner = document.createElement('span'); inner.className = 'fx-wi'; inner.textContent = p;
            w.appendChild(inner); frag.appendChild(w); words.push(inner);
          }
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') {
          walk(n);
        }
      }
    })(h);
    return words;
  }

  // Teks berwarna gradasi (background-clip: text) harus menggambar gradasinya sendiri di tiap kata, karena kata yang bergerak
  // keluar dari "topeng" teks milik pembungkusnya.
  function keepGradient(h, words) {
    for (var i = 0; i < words.length; i++) {
      for (var a = words[i].parentNode; a && a !== h.parentNode; a = a.parentNode) {
        if (a === h || a.nodeType !== 1) continue;
        var cs = window.getComputedStyle(a);
        var clip = cs.backgroundClip || cs.webkitBackgroundClip || '';
        if (clip === 'text' && cs.backgroundImage && cs.backgroundImage !== 'none') {
          var st = words[i].style;
          st.backgroundImage = cs.backgroundImage;
          st.webkitBackgroundClip = 'text'; st.backgroundClip = 'text';
          st.color = 'transparent'; st.webkitTextFillColor = 'transparent';
          break;
        }
      }
    }
  }

  function prepHeading(h) {
    if (h.dataset.fxw) return;
    var rect = h.getBoundingClientRect();
    // tersembunyi, sudah terlihat di layar saat ini, atau terlalu kosong: biarkan apa adanya
    if (!rect.width || !rect.height || rect.top < window.innerHeight * 0.92) return;
    if (h.closest('.lp-hero, .modal, [role="dialog"]')) return;
    var gsap = window.gsap, ST = window.ScrollTrigger;
    var orig = h.innerHTML, label = h.textContent.replace(/\s+/g, ' ').trim();
    h.dataset.fxw = '1';
    var words = splitWords(h);
    if (!words.length) { h.innerHTML = orig; delete h.dataset.fxw; return; }
    h.setAttribute('aria-label', label);
    keepGradient(h, words);
    gsap.set(words, { yPercent: 115, opacity: 0 });
    function finish() {
      // bila isi judul sudah diganti pihak lain (mis. ganti bahasa), jangan dikembalikan ke versi lama
      if (words[0] && h.contains(words[0])) h.innerHTML = orig;
      h.removeAttribute('aria-label');
      delete h.dataset.fxw;
    }
    ST.create({
      trigger: h, start: 'top 88%', once: true,
      onEnter: function () {
        gsap.to(words, { yPercent: 0, opacity: 1, duration: 0.85, ease: 'power3.out', stagger: 0.07, onComplete: finish });
      }
    });
  }

  function scanHeadings() {
    if (!window.gsap || !window.ScrollTrigger || lite()) return;
    var list = document.querySelectorAll(HEADINGS);
    for (var i = 0; i < list.length; i++) { try { prepHeading(list[i]); } catch (e) { /* abaikan satu judul */ } }
    try { window.ScrollTrigger.refresh(); } catch (e) { /* abaikan */ }
  }

  /* ---------- Smooth scroll (Lenis) ---------- */
  function prevent(node) {
    try {
      if (node.closest && node.closest('.modal, [role="dialog"]')) return true;
      for (var el = node; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
        var oy = window.getComputedStyle(el).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return true;   // daftar / panel yang punya gulir sendiri
      }
    } catch (e) { /* abaikan */ }
    return false;
  }
  function startLenis() {
    var fine = false;
    try { fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { /* abaikan */ }
    if (!fine || typeof window.Lenis !== 'function') return;
    var lenis = new window.Lenis({
      duration: 1.1,
      easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
      smoothWheel: true,
      anchors: false,              // tautan "#..." dipakai router halaman; jangan dibajak
      allowNestedScroll: true,
      prevent: prevent
    });
    root.classList.add('fx-lenis');
    if (window.ScrollTrigger) lenis.on('scroll', window.ScrollTrigger.update);
    if (window.gsap) {
      window.gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      (function loop(t) { lenis.raf(t); requestAnimationFrame(loop); })(performance.now());
    }
    window.BoostAjaLenis = lenis;
  }

  /* ---------- Muat belakangan ---------- */
  function run() {
    if (lite()) return;
    var gsapReady = loadScript(SRC_GSAP).then(function () { return loadScript(SRC_ST); }).then(function () {
      if (!window.gsap || !window.ScrollTrigger) throw new Error('GSAP tidak lengkap');
      window.gsap.registerPlugin(window.ScrollTrigger);
    });
    var lenisReady = loadScript(SRC_LENIS).catch(function () { /* gulir bawaan tetap dipakai */ });
    Promise.all([gsapReady.catch(function () { /* judul tampil biasa */ }), lenisReady]).then(function () {
      try { startLenis(); } catch (e) { /* abaikan */ }
      try { scanHeadings(); } catch (e) { /* abaikan */ }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { try { if (window.ScrollTrigger) window.ScrollTrigger.refresh(); } catch (e) { /* abaikan */ } });
    });
  }
  function start() {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 3000 });
    else setTimeout(run, 1000);
  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
