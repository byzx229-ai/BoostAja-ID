/* BoostAja.ID - Sidebar kaca: tombol ciut/lebar, cari menu, saklar mode malam, tooltip saat menciut.
   Menambah elemen ke sidebar yang sudah ada. Tidak mengubah tautan, izin akses, atau data-nav. */
(function () {
  'use strict';
  var KEY = 'ba_side';
  var side, nav, input, emptyEl, tip, tipTimer = 0;
  var SVG = function (path, extra) { return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + path + '</svg>'; };
  var I_CHEV = SVG('<path d="m15 6-6 6 6 6"/>');
  var I_SEARCH = SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');
  var I_MOON = SVG('<path d="M21 13.5A9 9 0 1 1 10.5 3a7 7 0 0 0 10.5 10.5z"/>');

  function desktop() { try { return window.matchMedia('(min-width: 960px)').matches; } catch (e) { return false; } }
  function rail() { return document.body.classList.contains('side-rail'); }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* abaikan */ } }
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }

  /* ---------- Ciut / lebar ---------- */
  function setRail(on, save) {
    document.body.classList.toggle('side-rail', !!on);
    var b = side.querySelector('.sg-collapse');
    if (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', on ? 'Lebarkan menu' : 'Ciutkan menu'); }
    if (save) store(on ? 'rail' : 'full');
    hideTip();
  }

  /* ---------- Cari menu ---------- */
  function filter() {
    var q = (input.value || '').trim().toLowerCase(), links = nav.querySelectorAll('.nav-link'), i, any = false;
    for (i = 0; i < links.length; i++) {
      var a = links[i], t = (a.textContent || '').toLowerCase();
      a.classList.toggle('sg-hide', !!q && t.indexOf(q) < 0);
    }
    var groups = nav.querySelectorAll('.nav-group, .sidebar__section');
    for (i = 0; i < groups.length; i++) {
      var g = groups[i], ls = g.querySelectorAll('.nav-link'), vis = false, j;
      for (j = 0; j < ls.length; j++) if (!ls[j].hidden && !ls[j].classList.contains('sg-hide')) { vis = true; break; }
      g.classList.toggle('sg-hide', !!q && !vis);
      if (vis && !g.hidden) any = true;
    }
    emptyEl.hidden = !q || any;
  }

  /* ---------- Tooltip (hanya saat menciut di desktop) ---------- */
  function hideTip() { clearTimeout(tipTimer); if (tip) tip.classList.remove('is-on'); }
  function showTip(el) {
    if (!tip || !rail() || !desktop()) return;
    var txt = (el.getAttribute('data-tip') || el.textContent || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    if (!txt) return;
    tip.textContent = txt;
    var r = el.getBoundingClientRect();
    tip.style.left = (r.right + 14) + 'px';
    tip.style.top = (r.top + r.height / 2 - 17) + 'px';
    tip.classList.add('is-on');
  }

  function build() {
    side = document.getElementById('sidebar');
    nav = side && side.querySelector('.sidebar__nav');
    if (!side || !nav || side.querySelector('.sg-collapse')) return false;

    // tombol ciut di kepala sidebar
    var head = side.querySelector('.sidebar__head');
    var cb = document.createElement('button');
    cb.type = 'button'; cb.className = 'sg-collapse'; cb.setAttribute('aria-label', 'Ciutkan menu'); cb.setAttribute('aria-pressed', 'false');
    cb.innerHTML = I_CHEV;
    if (head) head.appendChild(cb);

    // kotak cari
    var s = document.createElement('div');
    s.className = 'sg-search';
    s.innerHTML = '<button type="button" class="sg-search__ic" aria-label="Cari menu">' + I_SEARCH + '</button>' +
      '<input type="search" placeholder="Cari menu" aria-label="Cari menu" autocomplete="off" enterkeyhint="search">';
    nav.parentNode.insertBefore(s, nav);
    input = s.querySelector('input');
    emptyEl = document.createElement('p');
    emptyEl.className = 'sg-empty'; emptyEl.textContent = 'Menu tidak ditemukan.'; emptyEl.hidden = true;
    nav.appendChild(emptyEl);

    // saklar mode malam (memakai penggerak tema yang sudah ada: atribut data-theme-toggle)
    var foot = side.querySelector('.sidebar__foot');
    if (foot) {
      var n = document.createElement('button');
      n.type = 'button'; n.className = 'sg-night'; n.setAttribute('data-theme-toggle', ''); n.setAttribute('role', 'switch');
      n.setAttribute('aria-checked', document.documentElement.getAttribute('data-theme') === 'light' ? 'false' : 'true');
      n.innerHTML = I_MOON + '<span class="sg-night__label">Mode malam</span><span class="sg-night__sw" aria-hidden="true"></span>';
      foot.insertBefore(n, foot.firstChild);
    }

    tip = document.createElement('div'); tip.className = 'sg-tip'; tip.setAttribute('role', 'tooltip'); tip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tip);

    // aksi
    cb.addEventListener('click', function () { setRail(!rail(), true); });
    s.querySelector('.sg-search__ic').addEventListener('click', function () {
      if (rail() && desktop()) setRail(false, true);
      setTimeout(function () { input.focus(); }, 60);
    });
    input.addEventListener('input', filter);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { input.value = ''; filter(); }
      if (e.key === 'Enter') { var f = nav.querySelector('.nav-link:not(.sg-hide):not([hidden])'); if (f && input.value.trim()) f.click(); }
    });
    // pilih menu: kosongkan pencarian
    nav.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.nav-link') && input.value) { input.value = ''; filter(); } });

    side.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var el = e.target.closest && e.target.closest('.nav-link, .sg-collapse, .sg-night, .sg-search__ic, .au-user, .sidebar__foot .btn');
      if (!el) return;
      clearTimeout(tipTimer); tipTimer = setTimeout(function () { showTip(el); }, 120);
    });
    side.addEventListener('pointerout', hideTip);
    side.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('.nav-link, .sg-collapse, .sg-night, .au-user, .sidebar__foot .btn'); if (el && el.matches(':focus-visible')) showTip(el); });
    side.addEventListener('focusout', hideTip);
    side.addEventListener('scroll', hideTip, { passive: true });
    window.addEventListener('resize', hideTip);
    return true;
  }

  function init() {
    try {
      if (!build()) return;
      if (read() !== 'full' && desktop()) setRail(true, false);
    } catch (e) { /* sidebar lama tetap berfungsi */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
