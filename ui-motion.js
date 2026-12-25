/* BoostAja.ID - ui-motion.js
   Kumpulan gerak antarmuka tanpa dependensi: dekode teks, angkat-saat-seret, tumpukan avatar, geser-untuk-aksi,
   lipat-saat-hapus, dan tumpukan toast. Sapuan tema ada di theme.js; odometer di motion-extra.js; centang digambar lewat CSS.
   Semua gerak mati saat prefers-reduced-motion (aksi tetap berfungsi tanpa animasi). Tidak mengubah data atau logika bisnis. */
(function () {
  'use strict';
  var root = document.documentElement;
  var EASE = 'cubic-bezier(.2, .8, .2, 1)', SPRING = 'cubic-bezier(.3, 1.4, .5, 1)';
  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function lite() { return root.classList.contains('lite'); }
  function can(el) { return !!(el && el.animate) && !reduced(); }

  /* ---------- Lipat saat hapus: tinggi mengecil, lalu ruang dirapikan ---------- */
  function collapse(el, done) {
    var fin = false;
    function end() { if (fin) return; fin = true; try { done && done(); } catch (e) { /* abaikan */ } }
    if (!can(el)) { setTimeout(end, 0); return; }   // ditunda: klik yang memicu hapus selesai dulu
    var cs = getComputedStyle(el), h = el.getBoundingClientRect().height;
    el.style.overflow = 'hidden'; el.style.pointerEvents = 'none';
    var from = { height: h + 'px', opacity: 1, transform: 'scale(1)', marginTop: cs.marginTop, marginBottom: cs.marginBottom, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom };
    var to = { height: '0px', opacity: 0, transform: 'scale(.96)', marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px' };
    try {
      var a = el.animate([from, to], { duration: 320, easing: EASE, fill: 'forwards' });
      a.onfinish = end; a.oncancel = end; setTimeout(end, 500);
    } catch (e) { end(); }
  }

  /* ---------- Dekode teks ---------- */
  var POOL = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+<>/';
  function textNodes(el) {
    var out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()) if (w.currentNode.nodeValue.trim()) out.push(w.currentNode);
    return out;
  }
  function decode(el, ms) {
    if (!el || el._decoding || reduced() || lite()) return;
    var nodes = textNodes(el); if (!nodes.length) return;
    var finals = nodes.map(function (n) { return n.nodeValue; });
    var total = finals.reduce(function (a, s) { return a + s.length; }, 0);
    var dur = ms || Math.min(1100, 520 + total * 22), t0 = performance.now(), last = 0;
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    el._decoding = true; el.setAttribute('data-decoding', ''); el.style.minHeight = el.getBoundingClientRect().height + 'px';
    var hadLabel = el.hasAttribute('aria-label'); if (!hadLabel) el.setAttribute('aria-label', label);   // pembaca layar membaca teks akhir, bukan huruf acak
    function end() {
      nodes.forEach(function (n, i) { if (n.parentNode) n.nodeValue = finals[i]; });
      el.removeAttribute('data-decoding'); el.style.minHeight = ''; if (!hadLabel) el.removeAttribute('aria-label'); el._decoding = false;
    }
    function frame(now) {
      if (now - last < 42) { requestAnimationFrame(frame); return; }
      last = now;
      var p = Math.min(1, (now - t0) / dur), shown = Math.floor(p * total), k = 0;
      nodes.forEach(function (n, i) {
        if (!n.parentNode) return;                      // teks diganti pihak lain (mis. nama pengguna dimuat): biarkan
        var f = finals[i], s = '';
        for (var j = 0; j < f.length; j++, k++) {
          var c = f.charAt(j);
          s += (k < shown || /[\s.,!?:;'"()\-]/.test(c)) ? c : POOL.charAt(Math.floor(Math.random() * POOL.length));
        }
        n.nodeValue = s;
      });
      if (p < 1) requestAnimationFrame(frame); else end();
    }
    requestAnimationFrame(frame);
  }
  function watchDecode() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting || e.target._decoded) return;
        e.target._decoded = true; io.unobserve(e.target);
        setTimeout(function () { decode(e.target); }, 450);   // beri waktu nama pengguna terisi
      });
    }, { threshold: .6 });
    var els = document.querySelectorAll('.ap-hero__title, [data-decode]');
    for (var i = 0; i < els.length; i++) io.observe(els[i]);
  }

  /* ---------- Angkat saat diseret (tombol Asisten) ---------- */
  function dragLift(el) {
    if (!el || el._dl) return; el._dl = true;
    var sx = 0, sy = 0, x = 0, y = 0, tx = 0, ty = 0, moved = false, on = false, raf = 0, id = -1;
    function loop() { x += (tx - x) * .3; y += (ty - y) * .3; el.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px'; raf = on ? requestAnimationFrame(loop) : 0; }
    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || reduced()) return;
      sx = e.clientX; sy = e.clientY; moved = false; on = true; id = e.pointerId; el.classList.remove('is-lift-back');
    });
    el.addEventListener('pointermove', function (e) {
      if (!on || e.pointerId !== id) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 7) return;
      if (!moved) { moved = true; try { el.setPointerCapture(id); } catch (x1) { /* abaikan */ } el.classList.add('is-lift'); if (!raf) raf = requestAnimationFrame(loop); }
      tx = dx; ty = dy;
    });
    function up() {
      if (!on) return; on = false;
      if (moved) {
        el.classList.remove('is-lift'); el.classList.add('is-lift-back'); el.style.translate = '0px 0px'; x = y = tx = ty = 0;
        setTimeout(function () { el.classList.remove('is-lift-back'); el.style.translate = ''; }, 460);
        var stop = function (ev) { ev.stopPropagation(); ev.preventDefault(); };   // seretan tidak dihitung klik
        el.addEventListener('click', stop, true); setTimeout(function () { el.removeEventListener('click', stop, true); }, 60);
      }
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  /* ---------- Tumpukan avatar ---------- */
  var TONES = ['#7FDDAB', '#E3A63C', '#9AD0F5', '#F0A69E', '#C9B6F2', '#B7E36E'];
  function avatars(names) {
    var list = (names || []).filter(Boolean).slice(0, 6), more = (names || []).length - list.length;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'avs'; b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-label', (names || []).length + ' teman. Tekan untuk membuka daftar nama.');
    list.forEach(function (n, i) {
      var it = document.createElement('span'); it.className = 'avs__i';
      var a = document.createElement('span'); a.className = 'avs__a'; a.textContent = String(n).trim().charAt(0).toUpperCase() || '?'; a.style.background = TONES[i % TONES.length]; a.style.zIndex = String(10 - i);
      var t = document.createElement('span'); t.className = 'avs__n'; t.textContent = n;
      it.appendChild(a); it.appendChild(t); b.appendChild(it);
    });
    if (more > 0) { var m = document.createElement('span'); m.className = 'avs__more'; m.textContent = '+' + more; b.appendChild(m); }
    b.addEventListener('click', function () { var on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on ? 'true' : 'false'); });
    b.addEventListener('keydown', function (e) { if (e.key === 'Escape') b.setAttribute('aria-expanded', 'false'); });
    return b;
  }

  /* ---------- Geser untuk aksi: kiri = hapus, kanan = tandai dibaca ---------- */
  function swipe(el, opts) {
    if (!el || el._sw) return; el._sw = true; opts = opts || {};
    var wrap = document.createElement('div'); wrap.className = 'swp';
    var bgR = document.createElement('span'); bgR.className = 'swp__bg swp__bg--read'; bgR.setAttribute('aria-hidden', 'true'); bgR.textContent = opts.rightLabel || 'Tandai dibaca';
    var bgL = document.createElement('span'); bgL.className = 'swp__bg swp__bg--del'; bgL.setAttribute('aria-hidden', 'true'); bgL.textContent = opts.leftLabel || 'Hapus';
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(bgR); wrap.appendChild(bgL); wrap.appendChild(el);
    var sx = 0, sy = 0, dx = 0, drag = false, lock = '', id = -1, w = 300, canRight = true;
    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || e.target.closest('button, a, input')) return;
      sx = e.clientX; sy = e.clientY; dx = 0; lock = ''; drag = true; id = e.pointerId; w = el.getBoundingClientRect().width || 300;
      canRight = !opts.canRight || opts.canRight();
      el.classList.remove('is-snap');
    });
    el.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== id) return;
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!lock) { if (Math.hypot(mx, my) < 8) return; lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (lock === 'y') { drag = false; return; } try { el.setPointerCapture(id); } catch (x1) { /* abaikan */ } el.classList.add('is-drag'); }
      dx = mx; if (dx > 0 && !canRight) dx = dx * .25;
      var lim = w * .9, shown = Math.abs(dx) > lim ? Math.sign(dx) * (lim + (Math.abs(dx) - lim) * .2) : dx;
      el.style.translate = shown + 'px 0'; wrap.setAttribute('data-dir', dx > 18 && canRight ? 'read' : dx < -18 ? 'del' : '');
    });
    function finish(cancel) {
      if (!drag && !lock) return; var was = lock === 'x'; drag = false;
      if (!was) return;
      el.classList.remove('is-drag'); var thr = Math.min(110, w * .32), act = '';
      if (!cancel) { if (dx <= -thr) act = 'delete'; else if (dx >= thr && canRight) act = 'read'; }
      if (act === 'delete' && can(el)) {
        el.classList.add('is-snap'); el.style.translate = (-w) + 'px 0';
        setTimeout(function () { el.dispatchEvent(new CustomEvent('swipeaction', { bubbles: true, detail: { action: 'delete' } })); }, 160);
      } else {
        el.classList.add('is-snap'); el.style.translate = '0px 0'; wrap.removeAttribute('data-dir');
        setTimeout(function () { el.classList.remove('is-snap'); el.style.translate = ''; }, 420);
        if (act) el.dispatchEvent(new CustomEvent('swipeaction', { bubbles: true, detail: { action: act } }));
      }
      lock = '';
    }
    el.addEventListener('pointerup', function () { finish(false); }); el.addEventListener('pointercancel', function () { finish(true); });
    el.addEventListener('click', function (e) { if (Math.abs(dx) > 8) { e.stopPropagation(); e.preventDefault(); dx = 0; } }, true);
  }

  /* ---------- Tumpukan toast: posisi lain bergeser mulus saat ada yang masuk/keluar ---------- */
  function flipBox(box) {
    var seen = new WeakMap();
    function snap() { for (var i = 0; i < box.children.length; i++) seen.set(box.children[i], box.children[i].getBoundingClientRect().top); }
    snap();
    new MutationObserver(function () {
      for (var i = 0; i < box.children.length; i++) {
        var c = box.children[i], old = seen.get(c);
        if (old == null || c.classList.contains('is-out') || !can(c)) continue;
        var d = old - c.getBoundingClientRect().top;
        if (Math.abs(d) > 1) { try { c.animate([{ translate: '0 ' + d + 'px' }, { translate: '0 0' }], { duration: 300, easing: EASE }); } catch (e) { /* abaikan */ } }
      }
      snap();
    }).observe(box, { childList: true });
  }
  function watchToasts() {
    var hooked = null;
    function look() { var b = document.querySelector('.nt-toasts'); if (b && b !== hooked) { hooked = b; flipBox(b); } }
    look(); new MutationObserver(look).observe(document.body, { childList: true });
  }

  window.BoostAjaMotion = { collapse: collapse, decode: decode, avatars: avatars, swipe: swipe, dragLift: dragLift };

  function init() {
    try { watchDecode(); } catch (e) { /* abaikan */ }
    try { watchToasts(); } catch (e) { /* abaikan */ }
    try {
      var fab = document.querySelector('.help__fab'); if (fab) dragLift(fab);
      else { var t = 0, iv = setInterval(function () { var f = document.querySelector('.help__fab'); if (f) { dragLift(f); clearInterval(iv); } else if (++t > 20) clearInterval(iv); }, 500); }
    } catch (e) { /* abaikan */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
