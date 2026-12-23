/* BoostAja.ID - Panel gelombang halaman Masuk / Daftar (lihat auth-stage.css).
   Membaca halaman mana yang tampil (#view-login / #view-register), memasang panel dekoratif,
   dan menganimasikan bentuk gelombangnya saat pindah. Tidak menyentuh form atau logika login. */
(function () {
  'use strict';
  var root = document.documentElement;
  var NS = 'http://www.w3.org/2000/svg';

  // Pita dengan dua tepi bergelombang (L = tepi kiri, R = tepi kanan, dalam satuan 0-100 lebar layar).
  // Tepi yang di luar layar tidak terlihat; saat berpindah, seluruh pita meluncur utuh sehingga tidak pernah menyusut.
  function band(L, R) {
    return 'M' + L + ' 0 H' + R + ' C' + (R + 10) + ' 12 ' + (R - 10) + ' 28 ' + (R + 2) + ' 46 S' + (R + 10) + ' 84 ' + (R - 4) + ' 100' +
      ' H' + L + ' C' + (L + 10) + ' 84 ' + (L - 10) + ' 62 ' + (L + 2) + ' 46 S' + (L + 10) + ' 12 ' + L + ' 0 Z';
  }
  // Semua bentuk dalam satu set harus punya struktur perintah yang sama agar bisa berubah mulus.
  var SHAPES = {
    desk: {
      login:    band(-80, 56),
      mid:      band(-20, 120),
      register: band(44, 180)
    },
    mob: {
      login:    'M0 0 H100 V74 C82 94 62 58 42 76 S14 94 0 78 Z',
      mid:      'M0 0 H100 V82 C78 70 58 96 40 82 S12 66 0 84 Z',
      register: 'M0 0 H100 V78 C86 62 60 94 38 78 S12 60 0 72 Z'
    }
  };
  // Teks panel
  var COPY = {
    login: { t: 'Selamat datang kembali', p: 'Masuk dan lanjutkan pesananmu. Pantau status, saldo, dan riwayat di satu tempat.' },
    register: { t: 'Gabung BoostAja.ID', p: 'Buat akun, isi saldo, lalu pesan layanan sosial media dari satu dashboard.' }
  };

  var art, path, inner, titleEl, textEl, state = null, mq = null, swapTimer = 0;
  var canMorph = false;
  try { canMorph = !!(window.CSS && CSS.supports && CSS.supports('d', 'path("M0 0 H1 Z")')); } catch (e) { /* abaikan */ }

  function still() {
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }
    return reduce || root.classList.contains('lite');
  }
  function set() { return mq && mq.matches ? SHAPES.desk : SHAPES.mob; }
  function setD(d) {
    path.setAttribute('d', d);
    if (canMorph) path.style.d = 'path("' + d + '")';
  }

  function build() {
    var main = document.getElementById('main');
    if (!main || document.getElementById('auth-art')) return false;
    art = document.createElement('div');
    art.className = 'auth-art'; art.id = 'auth-art'; art.setAttribute('aria-hidden', 'true');
    art.innerHTML =
      '<svg class="auth-art__shape" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false"><path d=""/></svg>' +
      '<div class="auth-art__inner">' +
        '<img class="auth-art__logo" src="/assets/logo-mark-96.webp" alt="" width="48" height="48" decoding="async">' +
        '<h2 class="auth-art__title"></h2><p class="auth-art__text"></p>' +
        // Ilustrasi sendiri (roket dan grafik naik), bukan milik pihak lain
        '<svg class="auth-art__pic" viewBox="0 0 300 190" fill="none" focusable="false">' +
          '<circle cx="150" cy="96" r="84" fill="currentColor" opacity=".12"/>' +
          '<rect x="78" y="118" width="26" height="40" rx="6" fill="currentColor" opacity=".35"/>' +
          '<rect x="112" y="100" width="26" height="58" rx="6" fill="currentColor" opacity=".5"/>' +
          '<rect x="146" y="78" width="26" height="80" rx="6" fill="currentColor" opacity=".7"/>' +
          '<rect x="180" y="54" width="26" height="104" rx="6" fill="currentColor"/>' +
          '<path d="M196 18c18 10 28 30 22 52l-14 8-14-8c-6-22 0-42 6-52z" fill="#fff" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>' +
          '<circle cx="198" cy="44" r="7" fill="currentColor"/>' +
          '<path d="M190 70l-14 14 4-18zM214 70l14 14-4-18z" fill="currentColor"/>' +
          '<path d="M198 80c-5 8-5 16 0 24 5-8 5-16 0-24z" fill="#F5A524"/>' +
          '<circle cx="86" cy="52" r="3" fill="currentColor"/><circle cx="238" cy="112" r="3" fill="currentColor"/><circle cx="116" cy="34" r="2" fill="currentColor"/>' +
        '</svg>' +
      '</div>';
    main.insertBefore(art, main.firstChild);
    path = art.querySelector('path'); inner = art.querySelector('.auth-art__inner');
    titleEl = art.querySelector('.auth-art__title'); textEl = art.querySelector('.auth-art__text');
    return true;
  }

  function writeCopy(s) { titleEl.textContent = COPY[s].t; textEl.textContent = COPY[s].p; }

  function apply(next, prev) {
    document.body.classList.toggle('auth-on', !!next);
    if (!next) { state = null; return; }
    var sh = set();
    if (prev && prev !== next && !still() && canMorph && path.animate) {
      document.body.classList.add('auth-anim');
      try {
        path.animate(
          [{ d: 'path("' + sh[prev] + '")' }, { d: 'path("' + sh.mid + '")', offset: 0.5 }, { d: 'path("' + sh[next] + '")' }],
          { duration: 900, easing: 'cubic-bezier(.65, 0, .25, 1)', fill: 'none' }
        );
      } catch (e) { /* tanpa morph, bentuk langsung berganti */ }
      setD(sh[next]);
      inner.classList.add('is-swap');
      clearTimeout(swapTimer);
      // teks pindah sisi saat gelombang sudah hampir menutup sisi barunya
      swapTimer = setTimeout(function () { document.body.setAttribute('data-auth', next); writeCopy(next); inner.classList.remove('is-swap'); }, 520);
    } else {
      document.body.setAttribute('data-auth', next);
      document.body.classList.toggle('auth-anim', !!prev && !still());
      setD(sh[next]); writeCopy(next);
    }
    state = next;
  }

  function current() {
    var l = document.getElementById('view-login'), r = document.getElementById('view-register');
    if (l && !l.hidden) return 'login';
    if (r && !r.hidden) return 'register';
    return null;
  }
  function sync() {
    var n = current();
    if (n === state) return;
    apply(n, state);
  }

  function init() {
    try {
      if (!build()) return;
      mq = window.matchMedia('(min-width: 900px)');
      var rs = function () { if (state) setD(set()[state]); };
      if (mq.addEventListener) mq.addEventListener('change', rs); else if (mq.addListener) mq.addListener(rs);
      var ob = new MutationObserver(sync);
      ['view-login', 'view-register'].forEach(function (id) {
        var v = document.getElementById(id); if (v) ob.observe(v, { attributes: true, attributeFilter: ['hidden'] });
      });
      window.addEventListener('hashchange', sync);
      window.addEventListener('popstate', sync);
      sync();
    } catch (e) { /* halaman tetap normal bila ada galat */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
