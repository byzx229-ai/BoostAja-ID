/* BoostAja.ID - Kapsul menu aktif yang meluncur (lihat sidebar-pill.css).
   Satu elemen kapsul mengikuti menu yang aktif. Saat pindah, tepi depan bergerak lebih cepat dan tepi belakang menyusul,
   sehingga kapsul terlihat memanjang lalu menyusut. Tidak mengubah tautan atau logika menu. */
(function () {
  'use strict';
  var side, nav, pill, last = null, raf = 0;
  var EASE = 'cubic-bezier(.3, .8, .25, 1)';

  function still() {
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }
    return reduce || document.documentElement.classList.contains('lite');
  }

  function active() {
    var list = nav.querySelectorAll('.nav-link.is-active, .nav-link[aria-current="page"]');
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (!a.hidden && a.offsetParent !== null && !a.classList.contains('sg-hide')) return a;
    }
    return null;
  }

  function place(animate) {
    raf = 0;
    var a = active();
    if (!a || nav.offsetParent === null) { pill.classList.remove('is-on'); last = null; return; }
    var nr = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
    var top = r.top - nr.top, left = r.left - nr.left;
    var bottom = nr.height - (top + r.height), right = nr.width - (left + r.width);
    if (last && last.top === top && last.h === r.height && last.w === r.width && last.left === left) return;   // tidak ada perubahan posisi
    var move = animate && last && !still() && Math.abs(top - last.top) > 1;
    if (move) {
      var down = top > last.top, lead = '.34s', trail = '.56s';
      // arah turun: tepi bawah memimpin; arah naik: tepi atas memimpin
      pill.style.transition = 'top ' + (down ? trail : lead) + ' ' + EASE + ', bottom ' + (down ? lead : trail) + ' ' + EASE +
        ', left .3s ' + EASE + ', right .3s ' + EASE + ', opacity .2s ease';
    } else {
      pill.style.transition = 'none';
    }
    pill.style.top = top + 'px'; pill.style.bottom = bottom + 'px';
    pill.style.left = left + 'px'; pill.style.right = right + 'px';
    pill.classList.add('is-on');
    last = { top: top, h: r.height, w: r.width, left: left };
  }
  function queue(animate) { if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { place(animate); }); }

  function init() {
    try {
      side = document.getElementById('sidebar');
      nav = side && side.querySelector('.sidebar__nav');
      if (!side || !nav || nav.querySelector('.sg-pill')) return;
      pill = document.createElement('div');
      pill.className = 'sg-pill'; pill.setAttribute('aria-hidden', 'true');
      nav.insertBefore(pill, nav.firstChild);
      side.classList.add('sg-pill-on');

      // menu aktif berganti -> kapsul meluncur
      new MutationObserver(function (recs) {
        for (var i = 0; i < recs.length; i++) if (recs[i].target !== pill) { queue(true); return; }   // abaikan perubahan milik kapsul sendiri
      })
        .observe(nav, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-current', 'hidden'] });
      // ukuran berubah (menciut/melebar, layar diputar) -> kapsul mengikuti tanpa animasi tambahan
      if ('ResizeObserver' in window) new ResizeObserver(function () { queue(false); }).observe(nav);
      window.addEventListener('resize', function () { queue(false); });
      side.addEventListener('transitionend', function (e) { if (e.target === side) queue(false); });
      queue(false);
      setTimeout(function () { queue(false); }, 600);   // setelah teks/menu admin selesai tampil
    } catch (e) { /* menu aktif gaya lama tetap tampil */ if (side) side.classList.remove('sg-pill-on'); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
