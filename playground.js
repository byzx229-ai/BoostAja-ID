/* BoostAja.ID - Digital Service Playground
   Alat digital gratis tanpa login. SEMUA simulasi berjalan di browser dan bersifat informatif:
   tidak membuat pesanan, tidak menyentuh saldo/transaksi, tidak memanggil API penyedia.
   Satu-satunya akses data adalah BACA katalog layanan aktif (sama seperti halaman Katalog publik).
   Data Content Planner / Checklist / Budget hanya disimpan di perangkat (localStorage).
   Semua teks dipasang dengan textContent; semua input divalidasi. */
(function () {
  'use strict';

  var B = function () { return window.BoostAjaBackend || {}; };
  var UI = function () { return window.BoostAjaUI || {}; };

  /* ---------- Pembantu DOM ---------- */
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function nf(n, d) { return new Intl.NumberFormat('id-ID', { maximumFractionDigits: d == null ? 0 : d }).format(Number(n) || 0); }
  function nf2(n) { return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0); }
  function rp(n) { return 'Rp ' + nf(Math.round(Number(n) || 0)); }
  var NS = 'http://www.w3.org/2000/svg';
  function sv(name, attrs) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function sub() { return (location.hash || '').replace(/^#/, '').split('?')[0].split('/').slice(1).join('/'); }
  function btn(label, cls) { var b = h('button', 'btn ' + (cls || 'btn--ghost') + ' btn--sm', label); b.type = 'button'; return b; }

  /* ---------- Penyimpanan lokal (aman bila diblokir) ---------- */
  var mem = {};
  var store = {
    get: function (k, def) {
      try { var v = window.localStorage.getItem(k); if (v != null) return JSON.parse(v); } catch (e) { /* abaikan */ }
      return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : def;
    },
    set: function (k, v) {
      mem[k] = v;
      try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* tetap di memori */ }
    }
  };

  /* ---------- Validasi angka ---------- */
  // Menerima "10.000", "10 000", "10000". Menolak huruf, simbol, desimal, dan nilai di luar batas.
  function parseInt0(str, min, max) {
    var s = String(str == null ? '' : str).replace(/[.\s]/g, '');
    if (s === '') return { ok: false, empty: true };
    if (!/^\d{1,15}$/.test(s)) return { ok: false, msg: 'Isi dengan angka bulat saja.' };
    var n = Number(s);
    if (n < min) return { ok: false, msg: 'Minimal ' + nf(min) + '.' };
    if (n > max) return { ok: false, msg: 'Maksimal ' + nf(max) + '.' };
    return { ok: true, v: n };
  }
  function numInput(ph, maxLen) {
    var i = h('input', 'input pg-input'); i.type = 'text'; i.inputMode = 'numeric'; i.autocomplete = 'off';
    i.placeholder = ph || ''; i.maxLength = maxLen || 16;
    i.addEventListener('input', function () {
      var d = i.value.replace(/\D/g, '');
      if (d.length > 15) d = d.slice(0, 15);
      i.value = d ? nf(Number(d)) : '';
    });
    return i;
  }
  function field(label, el, hint) {
    var l = h('label', 'pg-field'); add(l, h('span', 'pg-field__label', label), el);
    var err = h('span', 'pg-field__err'); err.setAttribute('role', 'alert'); add(l, err);
    if (hint) add(l, h('span', 'pg-field__hint', hint));
    l._err = err; l._el = el; return l;
  }
  function showErr(f, msg) { f._err.textContent = msg || ''; f._el.classList.toggle('is-bad', !!msg); }

  /* ---------- Ikon tiap alat ---------- */
  var ICONS = {
    growth: ['M3 17l6-6 4 4 8-8', 'M14 7h7v7'],
    price: ['M12 2v20', 'M17 6.5C16 5 14.3 4 12 4 9 4 7 5.5 7 7.8c0 5 10 2.5 10 7.4 0 2.4-2.1 3.8-5 3.8-2.3 0-4.2-.9-5.2-2.6'],
    engage: ['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z'],
    planner: ['M4 5h16v15H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4', 'M8 14h.01', 'M12 14h.01', 'M16 14h.01'],
    checklist: ['M9 11l3 3 8-8', 'M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9'],
    budget: ['M21 12A9 9 0 1 1 12 3v9z', 'M15 3.5A9 9 0 0 1 20.5 9H15z'],
    back: ['M19 12H5', 'M12 19l-7-7 7-7'],
    trash: ['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 14h10l1-14'],
    left: ['M15 18l-6-6 6-6'], right: ['M9 18l6-6-6-6']
  };
  function ic(name, cls) {
    var s = sv('svg', { viewBox: '0 0 24 24', 'class': 'pg-ic ' + (cls || ''), fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    (ICONS[name] || []).forEach(function (d) { s.appendChild(sv('path', { d: d })); });
    return s;
  }

  var TOOLS = [
    { id: 'growth', name: 'Growth Simulator', icon: 'growth', color: 'blue', desc: 'Hitung selisih followers menuju targetmu dan lihat grafik perhitungannya.' },
    { id: 'price', name: 'Price Calculator', icon: 'price', color: 'orange', desc: 'Pilih layanan, isi jumlah, dan lihat estimasi biaya dari harga terbaru.' },
    { id: 'engagement', name: 'Engagement Calculator', icon: 'engage', color: 'pink', desc: 'Hitung engagement rate dari followers, likes, dan komentar.' },
    { id: 'planner', name: 'Content Planner', icon: 'planner', color: 'cyan', desc: 'Kalender konten, jadwal posting, dan catatan ide. Tersimpan di perangkatmu.' },
    { id: 'checklist', name: 'Profile Checklist', icon: 'checklist', color: 'green', desc: 'Periksa kelengkapan foto profil, bio, username, dan kontak.' },
    { id: 'budget', name: 'Budget Simulator', icon: 'budget', color: 'violet', desc: 'Atur alokasi anggaran promosi dan lihat diagram pembagiannya.' }
  ];
  function toolById(id) { for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].id === id) return TOOLS[i]; return null; }

  var NOTE = 'Hasil di alat ini adalah simulasi matematis untuk membantu perencanaan, bukan prediksi atau jaminan hasil.';

  /* ---------- Hub ---------- */
  function renderHub(root, v) {
    v.sub.textContent = 'Alat digital gratis untuk kreator dan pelaku bisnis. Tanpa login, tanpa pemesanan.';
    var hero = h('section', 'pg-hero');
    add(hero, h('span', 'pg-hero__tag', 'Gratis • Tanpa akun'), h('h2', 'pg-hero__title', 'Digital Service Playground'),
      h('p', 'pg-hero__lead', 'Enam alat interaktif untuk merencanakan pertumbuhan akun, menghitung biaya, dan mengatur konten. Semua dihitung langsung di perangkatmu.'));
    add(root, hero);
    var grid = h('div', 'pg-grid');
    TOOLS.forEach(function (t, i) {
      var a = h('a', 'pg-card pg-card--' + t.color); a.href = '#playground/' + t.id; a.setAttribute('data-tool', t.id);
      a.style.animationDelay = (i * 55) + 'ms';
      add(a, add(h('span', 'pg-card__ic'), ic(t.icon)), h('strong', 'pg-card__name', t.name), h('span', 'pg-card__desc', t.desc), h('span', 'pg-card__go', 'Buka alat'));
      add(grid, a);
    });
    add(root, grid, h('p', 'pg-note', NOTE));
  }

  function shell(root, t) {
    var wrap = h('section', 'pg-tool pg-tool--' + t.color);
    var top = h('div', 'pg-tool__top');
    var back = h('a', 'pg-back'); back.href = '#playground'; add(back, ic('back'), h('span', null, 'Semua alat'));
    add(top, back);
    var head = h('div', 'pg-tool__head');
    add(head, add(h('span', 'pg-tool__ic'), ic(t.icon)), add(h('div'), h('h2', 'pg-tool__title', t.name), h('p', 'muted', t.desc)));
    add(wrap, top, head);
    var body = h('div', 'pg-tool__body');
    add(wrap, body, h('p', 'pg-note', NOTE));
    add(root, wrap);
    return body;
  }

  /* =========================================================
     1. Growth Simulator
     ========================================================= */
  function toolGrowth(body) {
    var cur = numInput('contoh: 1.200'), tgt = numInput('contoh: 5.000'), days = numInput('30', 4); days.value = '30';
    var fc = field('Followers saat ini', cur), ft = field('Target followers', tgt), fd = field('Jangka waktu (hari)', days, 'Untuk menghitung kecepatan yang dibutuhkan.');
    var form = h('div', 'pg-form'); add(form, fc, ft, fd);
    var go = btn('Hitung Simulasi', 'btn--primary'); var out = h('div', 'pg-out');
    add(body, add(h('div', 'card pg-panel'), form, add(h('div', 'pg-actions'), go)), out);

    function calc() {
      var c = parseInt0(cur.value, 0, 1e12), t = parseInt0(tgt.value, 1, 1e12), d = parseInt0(days.value, 1, 3650);
      showErr(fc, c.ok ? '' : (c.empty ? 'Isi followers saat ini.' : c.msg));
      showErr(ft, t.ok ? '' : (t.empty ? 'Isi target followers.' : t.msg));
      showErr(fd, d.ok ? '' : (d.empty ? 'Isi jangka waktu.' : d.msg));
      clr(out);
      if (!(c.ok && t.ok && d.ok)) return;
      if (t.v <= c.v) {
        showErr(ft, 'Target harus lebih besar dari followers saat ini.');
        add(out, h('div', 'card pg-result pg-result--ok', c.v === t.v ? 'Followers saat ini sudah sama dengan target.' : 'Target sudah terlampaui sebesar ' + nf(c.v - t.v) + ' followers.'));
        return;
      }
      var gap = t.v - c.v, pct = gap / Math.max(c.v, 1) * 100, perDay = gap / d.v;
      var comp = c.v > 0 ? (Math.pow(t.v / c.v, 1 / d.v) - 1) * 100 : null;
      var done = c.v / t.v * 100;
      var stats = h('div', 'pg-stats');
      function st(l, val, cls) { return add(h('div', 'pg-stat ' + (cls || '')), h('strong', null, val), h('span', null, l)); }
      add(stats, st('Selisih menuju target', nf(gap), 'is-main'), st('Kenaikan dibutuhkan', c.v > 0 ? nf(pct, 1) + '%' : '-'), st('Rata-rata per hari', nf(perDay, 1)), st('Rata-rata per minggu', nf(perDay * 7, 1)));
      var card = h('div', 'card pg-result'); add(card, stats);
      add(card, h('div', 'pg-bar-label', 'Progress saat ini: ' + nf(done, 1) + '% dari target'));
      var bar = h('div', 'pg-bar'); var fill = h('span', 'pg-bar__fill'); fill.style.width = Math.min(100, done).toFixed(1) + '%'; add(bar, fill); add(card, bar);

      /* grafik: garis linear vs pertumbuhan majemuk */
      var W = 320, H = 170, P = 26, pts1 = [], pts2 = [], N = Math.min(d.v, 60), i;
      function X(k) { return P + (W - P * 2) * k; }
      function Y(val) { return H - P - (H - P * 2) * ((val - c.v) / gap); }
      for (i = 0; i <= N; i++) {
        var k = i / N, lin = c.v + gap * k, cp = c.v > 0 ? c.v * Math.pow(t.v / c.v, k) : lin;
        pts1.push(X(k).toFixed(1) + ',' + Y(lin).toFixed(1)); pts2.push(X(k).toFixed(1) + ',' + Y(Math.min(Math.max(cp, c.v), t.v)).toFixed(1));
      }
      var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'pg-chart', role: 'img', 'aria-label': 'Grafik simulasi menuju target' });
      [0, .5, 1].forEach(function (g) { svg.appendChild(sv('line', { x1: P, x2: W - P, y1: Y(c.v + gap * g), y2: Y(c.v + gap * g), stroke: '#252F42', 'stroke-width': '1' })); });
      svg.appendChild(sv('polyline', { points: pts1.join(' '), fill: 'none', style: 'stroke:var(--blue-bright)', 'stroke-width': '2.5', 'stroke-linecap': 'round', 'class': 'pg-chart__line' }));
      if (c.v > 0) svg.appendChild(sv('polyline', { points: pts2.join(' '), fill: 'none', stroke: '#FF8A24', 'stroke-width': '2', 'stroke-dasharray': '5 4', 'stroke-linecap': 'round' }));
      var t1 = sv('text', { x: P, y: H - 6, style: 'fill:var(--muted)', 'font-size': '10' }); t1.textContent = 'Hari 0';
      var t2 = sv('text', { x: W - P, y: H - 6, style: 'fill:var(--muted)', 'font-size': '10', 'text-anchor': 'end' }); t2.textContent = 'Hari ' + nf(d.v);
      var t3 = sv('text', { x: P, y: 12, style: 'fill:var(--muted)', 'font-size': '10' }); t3.textContent = nf(t.v);
      svg.appendChild(t1); svg.appendChild(t2); svg.appendChild(t3);
      add(card, svg);
      var lg = h('div', 'pg-legend');
      add(lg, h('span', 'pg-legend__i pg-legend__i--blue', 'Garis lurus (penambahan tetap per hari)'));
      if (c.v > 0) add(lg, h('span', 'pg-legend__i pg-legend__i--orange', 'Majemuk (' + nf(comp, 2) + '% per hari)'));
      add(card, lg);
      add(card, h('p', 'pg-formula', 'Rumus: selisih = target - saat ini = ' + nf(t.v) + ' - ' + nf(c.v) + ' = ' + nf(gap) + '. Per hari = selisih / ' + nf(d.v) + ' hari.' +
        (c.v > 0 ? ' Majemuk per hari = (target / saat ini)^(1/hari) - 1.' : '')));
      add(out, card);
    }
    go.addEventListener('click', calc);
    [cur, tgt, days].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') calc(); }); });
  }

  /* =========================================================
     2. Price Calculator (baca katalog saja)
     ========================================================= */
  var catalogCache = null;
  function loadCatalog() {
    if (catalogCache) return Promise.resolve(catalogCache);
    var b = B();
    if (!b.services) return Promise.reject(new Error('Katalog belum tersedia.'));
    return b.services().then(function (l) { catalogCache = l || []; return catalogCache; });
  }
  function toolPrice(body) {
    var panel = h('div', 'card pg-panel'); var out = h('div', 'pg-out');
    add(body, panel, out); add(panel, h('p', 'muted', 'Memuat harga terbaru...'));
    loadCatalog().then(function (list) {
      clr(panel);
      if (!list.length) { add(panel, h('p', 'muted', 'Belum ada layanan aktif untuk dihitung.')); return; }
      var cats = {};
      list.forEach(function (s) { (cats[s.category] = cats[s.category] || []).push(s); });
      var names = Object.keys(cats).sort();
      var selCat = h('select', 'input pg-input'); names.forEach(function (c) { var o = h('option', null, c.charAt(0).toUpperCase() + c.slice(1) + ' (' + cats[c].length + ')'); o.value = c; selCat.appendChild(o); });
      var q = h('input', 'input pg-input'); q.type = 'search'; q.placeholder = 'Cari layanan, contoh: followers'; q.maxLength = 60;
      var selSvc = h('select', 'input pg-input');
      var qty = numInput('Jumlah unit'); var fq = field('Jumlah unit', qty);
      var form = h('div', 'pg-form'); add(form, field('Kategori', selCat), field('Cari layanan', q), field('Layanan', selSvc), fq);
      add(panel, form);
      var cur = [];
      function fillSvc() {
        clr(selSvc);
        var kw = q.value.trim().toLowerCase().slice(0, 60);
        cur = cats[selCat.value].filter(function (s) { return !kw || s.name.toLowerCase().indexOf(kw) >= 0; }).sort(function (a, b) { return Number(a.price) - Number(b.price); }).slice(0, 300);
        if (!cur.length) { var o = h('option', null, 'Tidak ada layanan cocok'); o.value = ''; selSvc.appendChild(o); }
        cur.forEach(function (s) { var o = h('option', null, s.name + ' - ' + rp(s.price) + '/1.000'); o.value = s.id; selSvc.appendChild(o); });
        calc();
      }
      function calc() {
        clr(out);
        var s = null; for (var i = 0; i < cur.length; i++) if (cur[i].id === selSvc.value) s = cur[i];
        if (!s) return;
        var info = h('div', 'card pg-result');
        add(info, h('strong', 'pg-svc', s.name), h('div', 'pg-meta', 'Harga ' + rp(s.price) + ' per 1.000 • Min ' + nf(s.min) + ' • Maks ' + nf(s.max)));
        if (s.description) add(info, h('p', 'muted pg-desc', String(s.description).slice(0, 280)));
        var n = parseInt0(qty.value, 1, 1e9);
        if (n.empty) { showErr(fq, ''); add(info, h('p', 'muted', 'Masukkan jumlah unit untuk melihat estimasi biaya.')); add(out, info); return; }
        if (!n.ok) { showErr(fq, n.msg); add(out, info); return; }
        var msg = '';
        if (n.v < Number(s.min)) msg = 'Jumlah di bawah minimum layanan (' + nf(s.min) + ').';
        else if (n.v > Number(s.max)) msg = 'Jumlah melebihi maksimum layanan (' + nf(s.max) + ').';
        showErr(fq, msg);
        var total = Math.ceil(Number(s.price) * n.v / 1000);
        var stats = h('div', 'pg-stats');
        add(stats, add(h('div', 'pg-stat is-main'), h('strong', null, rp(total)), h('span', null, 'Estimasi total biaya')),
          add(h('div', 'pg-stat'), h('strong', null, nf(n.v)), h('span', null, 'Jumlah unit')),
          add(h('div', 'pg-stat'), h('strong', null, rp(Number(s.price) / 1000 * 1)), h('span', null, 'Perkiraan per unit')));
        add(info, stats, h('p', 'pg-formula', 'Rumus: harga per 1.000 x jumlah / 1.000, dibulatkan ke atas = ' + rp(s.price) + ' x ' + nf(n.v) + ' / 1.000.'));
        if (!msg) {
          var go = h('a', 'btn btn--primary btn--sm pg-cta', 'Lihat di Katalog'); go.href = '#catalog';
          add(info, h('p', 'pg-note pg-note--in', 'Ini hanya kalkulator. Tidak ada pesanan yang dibuat dan saldo tidak berubah. Harga final tampil di halaman Buat Pesanan.'), go);
        }
        add(out, info);
      }
      selCat.addEventListener('change', function () { q.value = ''; fillSvc(); });
      q.addEventListener('input', fillSvc); selSvc.addEventListener('change', calc); qty.addEventListener('input', calc);
      fillSvc();
    }).catch(function () { clr(panel); add(panel, h('p', 'muted', 'Harga belum bisa dimuat. Coba muat ulang halaman.')); });
  }

  /* =========================================================
     3. Engagement Calculator
     ========================================================= */
  function toolEngagement(body) {
    var fol = numInput('contoh: 10.000'), lk = numInput('contoh: 450'), cm = numInput('contoh: 30');
    var ff = field('Jumlah followers', fol), fl = field('Jumlah likes', lk), fc = field('Jumlah komentar', cm);
    var form = h('div', 'pg-form'); add(form, ff, fl, fc);
    var go = btn('Hitung Engagement', 'btn--primary'); var out = h('div', 'pg-out');
    add(body, add(h('div', 'card pg-panel'), form, add(h('div', 'pg-actions'), go)), out);
    function level(r) {
      if (r < 1) return ['Rendah', 'bad'];
      if (r < 3) return ['Rata-rata', 'mid'];
      if (r < 6) return ['Baik', 'good'];
      return ['Sangat baik', 'top'];
    }
    function calc() {
      var f = parseInt0(fol.value, 1, 1e10), l = parseInt0(lk.value, 0, 1e10), c = parseInt0(cm.value, 0, 1e10);
      showErr(ff, f.ok ? '' : (f.empty ? 'Isi jumlah followers.' : f.msg));
      showErr(fl, l.ok ? '' : (l.empty ? 'Isi jumlah likes (boleh 0).' : l.msg));
      showErr(fc, c.ok ? '' : (c.empty ? 'Isi jumlah komentar (boleh 0).' : c.msg));
      clr(out);
      if (!(f.ok && l.ok && c.ok)) return;
      var inter = l.v + c.v, rate = inter / f.v * 100, lv = level(rate);
      var card = h('div', 'card pg-result');
      add(card, add(h('div', 'pg-bigrate pg-bigrate--' + lv[1]), h('strong', null, nf2(rate) + '%'), h('span', null, 'Engagement rate • ' + lv[0])));
      var bar = h('div', 'pg-bar'); var fill = h('span', 'pg-bar__fill'); fill.style.width = Math.min(100, rate / 10 * 100).toFixed(1) + '%'; add(bar, fill); add(card, bar);
      var stats = h('div', 'pg-stats');
      add(stats, add(h('div', 'pg-stat'), h('strong', null, nf(inter)), h('span', null, 'Total interaksi')),
        add(h('div', 'pg-stat'), h('strong', null, nf(l.v)), h('span', null, 'Likes')), add(h('div', 'pg-stat'), h('strong', null, nf(c.v)), h('span', null, 'Komentar')));
      add(card, stats);
      add(card, h('p', 'pg-formula', 'Rumus: engagement rate = (likes + komentar) / followers x 100% = (' + nf(l.v) + ' + ' + nf(c.v) + ') / ' + nf(f.v) + ' x 100% = ' + nf2(rate) + '%.'));
      add(card, h('p', 'muted pg-desc', 'Kategori (di bawah 1% rendah, 1-3% rata-rata, 3-6% baik, di atas 6% sangat baik) hanyalah panduan umum. Angka ideal berbeda untuk tiap platform dan jenis akun.'));
      add(out, card);
    }
    go.addEventListener('click', calc);
    [fol, lk, cm].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') calc(); }); });
  }

  /* =========================================================
     4. Content Planner
     ========================================================= */
  var PLATS = ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'X / Twitter', 'Telegram', 'Lainnya'];
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
  function cleanPlanner(raw) {
    var o = { posts: [], ideas: [] };
    if (raw && Array.isArray(raw.posts)) raw.posts.forEach(function (p) {
      if (p && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && typeof p.title === 'string') o.posts.push({ id: String(p.id || ''), date: p.date, time: /^\d{2}:\d{2}$/.test(p.time) ? p.time : '', platform: PLATS.indexOf(p.platform) >= 0 ? p.platform : 'Lainnya', title: p.title.slice(0, 80), note: String(p.note || '').slice(0, 300), done: !!p.done });
    });
    if (raw && Array.isArray(raw.ideas)) raw.ideas.forEach(function (i) { if (i && typeof i.text === 'string') o.ideas.push({ id: String(i.id || ''), text: i.text.slice(0, 300) }); });
    return o;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function toolPlanner(body) {
    var KEY = 'ba_pg_planner', data = cleanPlanner(store.get(KEY, null));
    var now = new Date(), vy = now.getFullYear(), vm = now.getMonth(), sel = ymd(now.getFullYear(), now.getMonth(), now.getDate());
    function save() { store.set(KEY, data); }
    var calCard = h('div', 'card pg-panel'), dayCard = h('div', 'card pg-panel'), upCard = h('div', 'card pg-panel'), ideaCard = h('div', 'card pg-panel');
    add(body, add(h('div', 'pg-planner'), calCard, dayCard), upCard, ideaCard);
    add(body, h('p', 'pg-note', 'Jadwal dan ide tersimpan hanya di perangkat ini (tidak dikirim ke server). Menghapus data browser akan menghapusnya.'));

    function renderCal() {
      clr(calCard);
      var nav = h('div', 'pg-cal__nav');
      var prev = h('button', 'icon-btn pg-cal__btn'); prev.type = 'button'; prev.setAttribute('aria-label', 'Bulan sebelumnya'); add(prev, ic('left'));
      var next = h('button', 'icon-btn pg-cal__btn'); next.type = 'button'; next.setAttribute('aria-label', 'Bulan berikutnya'); add(next, ic('right'));
      add(nav, prev, h('strong', 'pg-cal__title', MONTHS[vm] + ' ' + vy), next);
      prev.addEventListener('click', function () { vm--; if (vm < 0) { vm = 11; vy--; } renderCal(); });
      next.addEventListener('click', function () { vm++; if (vm > 11) { vm = 0; vy++; } renderCal(); });
      add(calCard, nav);
      var grid = h('div', 'pg-cal');
      ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].forEach(function (d) { add(grid, h('span', 'pg-cal__dow', d)); });
      var first = (new Date(vy, vm, 1).getDay() + 6) % 7, dim = new Date(vy, vm + 1, 0).getDate(), i;
      for (i = 0; i < first; i++) add(grid, h('span', 'pg-cal__pad'));
      var today = ymd(now.getFullYear(), now.getMonth(), now.getDate());
      for (i = 1; i <= dim; i++) {
        (function (d) {
          var key = ymd(vy, vm, d), n = data.posts.filter(function (p) { return p.date === key; }).length;
          var c = h('button', 'pg-cal__day' + (key === sel ? ' is-sel' : '') + (key === today ? ' is-today' : '') + (n ? ' has-post' : ''));
          c.type = 'button'; c.setAttribute('data-date', key); add(c, h('span', null, String(d)));
          if (n) add(c, h('i', 'pg-cal__dot', n > 9 ? '9+' : String(n)));
          c.addEventListener('click', function () { sel = key; renderCal(); renderDay(); });
          add(grid, c);
        })(i);
      }
      add(calCard, grid);
    }

    function renderDay() {
      clr(dayCard);
      var parts = sel.split('-');
      add(dayCard, h('h3', 'pg-h', 'Jadwal ' + Number(parts[2]) + ' ' + MONTHS[Number(parts[1]) - 1] + ' ' + parts[0]));
      var list = data.posts.filter(function (p) { return p.date === sel; }).sort(function (a, b) { return (a.time || '99').localeCompare(b.time || '99'); });
      if (!list.length) add(dayCard, h('p', 'muted', 'Belum ada jadwal di tanggal ini.'));
      list.forEach(function (p) { add(dayCard, postRow(p, false)); });
      var title = h('input', 'input pg-input'); title.type = 'text'; title.maxLength = 80; title.placeholder = 'Judul / topik konten';
      var time = h('input', 'input pg-input'); time.type = 'time';
      var plat = h('select', 'input pg-input'); PLATS.forEach(function (x) { var o = h('option', null, x); o.value = x; plat.appendChild(o); });
      var note = h('input', 'input pg-input'); note.type = 'text'; note.maxLength = 300; note.placeholder = 'Catatan (opsional)';
      var ft = field('Judul', title), form = h('div', 'pg-form pg-form--tight');
      add(form, ft, field('Jam', time), field('Platform', plat), field('Catatan', note));
      var addBtn = btn('Tambah Jadwal', 'btn--primary');
      addBtn.addEventListener('click', function () {
        var t = title.value.trim();
        if (!t) { showErr(ft, 'Isi judul konten.'); return; }
        if (data.posts.length >= 500) { showErr(ft, 'Batas 500 jadwal tercapai. Hapus yang lama dulu.'); return; }
        data.posts.push({ id: uid(), date: sel, time: /^\d{2}:\d{2}$/.test(time.value) ? time.value : '', platform: plat.value, title: t.slice(0, 80), note: note.value.trim().slice(0, 300), done: false });
        save(); renderCal(); renderDay(); renderUp();
      });
      add(dayCard, h('h4', 'pg-h2', 'Tambah jadwal'), form, add(h('div', 'pg-actions'), addBtn));
    }

    function postRow(p, showDate) {
      var r = h('div', 'pg-post' + (p.done ? ' is-done' : ''));
      var chk = h('input'); chk.type = 'checkbox'; chk.checked = p.done; chk.setAttribute('aria-label', 'Tandai selesai: ' + p.title);
      chk.addEventListener('change', function () { p.done = chk.checked; save(); renderDay(); renderUp(); });
      var main = h('div', 'pg-post__main');
      add(main, h('strong', null, p.title), h('span', 'muted', (showDate ? p.date.split('-').reverse().join('/') + ' • ' : '') + (p.time ? p.time + ' • ' : '') + p.platform + (p.note ? ' • ' + p.note : '')));
      var del = h('button', 'icon-btn pg-post__del'); del.type = 'button'; del.setAttribute('aria-label', 'Hapus jadwal'); add(del, ic('trash'));
      del.addEventListener('click', function () { data.posts = data.posts.filter(function (x) { return x !== p; }); save(); renderCal(); renderDay(); renderUp(); });
      add(r, chk, main, del); return r;
    }

    function renderUp() {
      clr(upCard);
      add(upCard, h('h3', 'pg-h', 'Jadwal Mendatang'));
      var today = ymd(now.getFullYear(), now.getMonth(), now.getDate());
      var l = data.posts.filter(function (p) { return !p.done && p.date >= today; }).sort(function (a, b) { return (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')); }).slice(0, 8);
      if (!l.length) add(upCard, h('p', 'muted', 'Tidak ada jadwal mendatang.'));
      l.forEach(function (p) { add(upCard, postRow(p, true)); });
      var tot = data.posts.length, dn = data.posts.filter(function (p) { return p.done; }).length;
      add(upCard, h('p', 'muted pg-sum', 'Total jadwal: ' + tot + ' • Selesai: ' + dn));
    }

    function renderIdeas() {
      clr(ideaCard);
      add(ideaCard, h('h3', 'pg-h', 'Catatan Ide Konten'));
      var ta = h('textarea', 'input pg-input pg-ta'); ta.rows = 2; ta.maxLength = 300; ta.placeholder = 'Tulis ide konten...';
      var fi = field('Ide baru', ta), addBtn = btn('Simpan Ide', 'btn--primary');
      addBtn.addEventListener('click', function () {
        var t = ta.value.trim();
        if (!t) { showErr(fi, 'Tulis ide dulu.'); return; }
        if (data.ideas.length >= 200) { showErr(fi, 'Batas 200 ide tercapai.'); return; }
        data.ideas.unshift({ id: uid(), text: t.slice(0, 300) }); save(); renderIdeas();
      });
      add(ideaCard, fi, add(h('div', 'pg-actions'), addBtn));
      if (!data.ideas.length) add(ideaCard, h('p', 'muted', 'Belum ada ide tersimpan.'));
      data.ideas.forEach(function (i) {
        var r = h('div', 'pg-post'); var del = h('button', 'icon-btn pg-post__del'); del.type = 'button'; del.setAttribute('aria-label', 'Hapus ide'); add(del, ic('trash'));
        del.addEventListener('click', function () { data.ideas = data.ideas.filter(function (x) { return x !== i; }); save(); renderIdeas(); });
        add(r, add(h('div', 'pg-post__main'), h('span', 'pg-idea', i.text)), del); add(ideaCard, r);
      });
    }
    renderCal(); renderDay(); renderUp(); renderIdeas();
  }

  /* =========================================================
     5. Profile Checklist
     ========================================================= */
  var CHECK = [
    { g: 'Foto profil', items: ['Foto jelas dan tidak buram', 'Wajah / logo terlihat di ukuran kecil', 'Resolusi cukup (minimal 400x400 px)', 'Gaya foto konsisten dengan identitas akun'] },
    { g: 'Bio', items: ['Menjelaskan siapa kamu atau apa yang ditawarkan', 'Memuat kata kunci yang relevan', 'Ada ajakan bertindak (contoh: klik link, DM untuk order)', 'Rapi, tanpa salah ketik'] },
    { g: 'Username', items: ['Mudah dibaca dan diingat', 'Tidak terlalu panjang atau penuh angka', 'Konsisten di semua platform', 'Sesuai nama brand atau personal brand'] },
    { g: 'Informasi kontak', items: ['Tautan (link) aktif dan benar', 'Tersedia kontak bisnis (email atau WhatsApp)', 'Lokasi atau jam layanan dicantumkan bila perlu', 'Akun dikonfigurasi sebagai akun bisnis/kreator bila tersedia'] },
    { g: 'Kelengkapan profil', items: ['Highlight / playlist / koleksi sudah dirapikan', 'Ada beberapa konten unggulan yang disematkan', 'Konten terbaru diunggah dalam 2 minggu terakhir', 'Tema visual feed konsisten'] }
  ];
  function toolChecklist(body) {
    var KEY = 'ba_pg_checklist', st = store.get(KEY, {});
    if (!st || typeof st !== 'object' || Array.isArray(st)) st = {};
    var total = 0; CHECK.forEach(function (c) { total += c.items.length; });
    var sumCard = h('div', 'card pg-panel pg-ring-wrap'), list = h('div', 'pg-checks');
    add(body, sumCard, list);
    function count() { var n = 0; CHECK.forEach(function (c, gi) { c.items.forEach(function (x, ii) { if (st[gi + '-' + ii] === true) n++; }); }); return n; }
    function ring() {
      clr(sumCard);
      var n = count(), pct = Math.round(n / total * 100), R = 42, C = 2 * Math.PI * R;
      var svg = sv('svg', { viewBox: '0 0 100 100', 'class': 'pg-ring', role: 'img', 'aria-label': 'Progress checklist ' + pct + ' persen' });
      svg.appendChild(sv('circle', { cx: 50, cy: 50, r: R, fill: 'none', stroke: '#252F42', 'stroke-width': 9 }));
      svg.appendChild(sv('circle', { cx: 50, cy: 50, r: R, fill: 'none', stroke: '#3ED598', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-dasharray': (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1), transform: 'rotate(-90 50 50)', 'class': 'pg-ring__arc' }));
      var t = sv('text', { x: 50, y: 56, 'text-anchor': 'middle', fill: '#F5F7FF', 'font-size': 20, 'font-weight': 800 }); t.textContent = pct + '%'; svg.appendChild(t);
      var info = h('div', 'pg-ring__info');
      var msg = pct === 100 ? 'Profilmu sudah lengkap. Pertahankan!' : pct >= 60 ? 'Sedikit lagi. Lengkapi sisa item untuk profil yang maksimal.' : 'Mulai dari item yang paling mudah. Profil lengkap membantu pengunjung percaya.';
      add(info, h('strong', null, n + ' dari ' + total + ' item selesai'), h('span', 'muted', msg));
      var reset = btn('Reset Checklist'); reset.addEventListener('click', function () { st = {}; store.set(KEY, st); paint(); });
      add(info, reset); add(sumCard, svg, info);
    }
    function paint() {
      ring(); clr(list);
      CHECK.forEach(function (c, gi) {
        var card = h('div', 'card pg-panel'); var done = 0;
        c.items.forEach(function (x, ii) { if (st[gi + '-' + ii] === true) done++; });
        add(card, add(h('div', 'pg-check__head'), h('h3', 'pg-h', c.g), h('span', 'pg-chip', done + '/' + c.items.length)));
        c.items.forEach(function (x, ii) {
          var id = gi + '-' + ii, lab = h('label', 'pg-check' + (st[id] ? ' is-on' : ''));
          var cb = h('input'); cb.type = 'checkbox'; cb.checked = st[id] === true; cb.setAttribute('data-check', id);
          cb.addEventListener('change', function () { st[id] = cb.checked; store.set(KEY, st); paint(); });
          add(lab, cb, h('span', null, x)); add(card, lab);
        });
        add(list, card);
      });
    }
    paint();
  }

  /* =========================================================
     6. Budget Simulator
     ========================================================= */
  var BUDGET_CATS = [
    { id: 'ads', name: 'Iklan berbayar', color: '#0FA4AF' },
    { id: 'growth', name: 'Layanan pertumbuhan akun', color: '#FF8A24' },
    { id: 'content', name: 'Produksi konten', color: '#3ED598' },
    { id: 'tools', name: 'Alat & aplikasi', color: '#A78BFA' },
    { id: 'reserve', name: 'Dana cadangan', color: '#4DD0E1' }
  ];
  var PRESETS = { balanced: [30, 25, 25, 10, 10], ads: [50, 15, 20, 5, 10], organic: [10, 20, 45, 10, 15] };
  function toolBudget(body) {
    var KEY = 'ba_pg_budget', saved = store.get(KEY, null);
    var pct = PRESETS.balanced.slice(), budgetStr = '';
    if (saved && Array.isArray(saved.pct) && saved.pct.length === BUDGET_CATS.length && saved.pct.every(function (x) { return typeof x === 'number' && x >= 0 && x <= 100; })) { pct = saved.pct.slice(); budgetStr = String(saved.budget || '').replace(/\D/g, '').slice(0, 15); }
    var bud = numInput('contoh: 5.000.000'); if (budgetStr) bud.value = nf(Number(budgetStr));
    var fb = field('Total anggaran promosi (Rp)', bud);
    var panel = h('div', 'card pg-panel'); add(panel, add(h('div', 'pg-form'), fb));
    var presets = h('div', 'pg-presets');
    [['balanced', 'Seimbang'], ['ads', 'Fokus iklan'], ['organic', 'Fokus konten']].forEach(function (p) {
      var b = btn(p[1]); b.setAttribute('data-preset', p[0]); b.addEventListener('click', function () { pct = PRESETS[p[0]].slice(); sync(true); }); add(presets, b);
    });
    var even = btn('Bagi rata'); even.addEventListener('click', function () { pct = BUDGET_CATS.map(function () { return 20; }); sync(true); }); add(presets, even);
    add(panel, h('p', 'pg-field__label', 'Preset alokasi'), presets);
    var rows = h('div', 'pg-alloc'), inputs = [];
    BUDGET_CATS.forEach(function (c, i) {
      var r = h('div', 'pg-alloc__row'); var dot = h('i', 'pg-alloc__dot'); dot.style.background = c.color;
      var rg = h('input'); rg.type = 'range'; rg.min = '0'; rg.max = '100'; rg.step = '1'; rg.setAttribute('aria-label', c.name); rg.setAttribute('data-cat', c.id);
      var val = h('input', 'input pg-pct'); val.type = 'text'; val.inputMode = 'numeric'; val.maxLength = 3; val.setAttribute('aria-label', 'Persen ' + c.name);
      var amt = h('span', 'pg-alloc__amt');
      function setP(v) { v = Math.max(0, Math.min(100, Math.round(Number(v) || 0))); pct[i] = v; sync(false); }
      rg.addEventListener('input', function () { setP(rg.value); });
      val.addEventListener('input', function () { var d = val.value.replace(/\D/g, '').slice(0, 3); val.value = d; setP(d); });
      add(r, add(h('div', 'pg-alloc__name'), dot, h('span', null, c.name)), rg, add(h('div', 'pg-alloc__val'), val, h('span', null, '%')), amt);
      inputs.push({ rg: rg, val: val, amt: amt }); add(rows, r);
    });
    var warn = h('p', 'pg-warn'); warn.setAttribute('role', 'status');
    add(panel, rows, warn);
    var out = h('div', 'card pg-result pg-budget-out');
    add(body, panel, out);

    function budgetVal() { var b = parseInt0(bud.value, 1, 1e13); return b; }
    function sync(fromPreset) {
      var b = budgetVal(); showErr(fb, b.ok || b.empty ? '' : b.msg);
      var sum = pct.reduce(function (a, x) { return a + x; }, 0);
      inputs.forEach(function (x, i) {
        if (fromPreset || document.activeElement !== x.val) x.val.value = String(pct[i]);
        x.rg.value = String(pct[i]);
        x.amt.textContent = b.ok ? rp(b.v * pct[i] / 100) : '-';
      });
      warn.className = 'pg-warn' + (sum === 100 ? ' is-ok' : ' is-bad');
      warn.textContent = sum === 100 ? 'Total alokasi 100%. Siap.' : sum < 100 ? 'Total ' + sum + '%. Sisa ' + (100 - sum) + '% belum dialokasikan.' : 'Total ' + sum + '%. Kelebihan ' + (sum - 100) + '%, kurangi alokasi.';
      store.set(KEY, { pct: pct, budget: b.ok ? String(b.v) : '' });
      renderOut(b, sum);
    }
    function renderOut(b, sum) {
      clr(out);
      add(out, h('h3', 'pg-h', 'Pembagian Anggaran'));
      var wrap = h('div', 'pg-donut-wrap');
      var R = 40, C = 2 * Math.PI * R, off = 0;
      var svg = sv('svg', { viewBox: '0 0 100 100', 'class': 'pg-donut', role: 'img', 'aria-label': 'Diagram donat pembagian anggaran' });
      svg.appendChild(sv('circle', { cx: 50, cy: 50, r: R, fill: 'none', stroke: '#252F42', 'stroke-width': 16 }));
      var scale = sum > 100 ? 100 / sum : 1;
      BUDGET_CATS.forEach(function (c, i) {
        var len = C * pct[i] * scale / 100; if (len <= 0) return;
        svg.appendChild(sv('circle', { cx: 50, cy: 50, r: R, fill: 'none', stroke: c.color, 'stroke-width': 16, 'stroke-dasharray': len.toFixed(2) + ' ' + (C - len).toFixed(2), 'stroke-dashoffset': (-off).toFixed(2), transform: 'rotate(-90 50 50)', 'data-seg': c.id }));
        off += len;
      });
      var tx = sv('text', { x: 50, y: 53, 'text-anchor': 'middle', fill: '#F5F7FF', 'font-size': 13, 'font-weight': 800 }); tx.textContent = Math.min(100, sum) + '%'; svg.appendChild(tx);
      var lg = h('div', 'pg-donut-legend');
      BUDGET_CATS.forEach(function (c, i) {
        var d = h('i', 'pg-alloc__dot'); d.style.background = c.color;
        add(lg, add(h('div', 'pg-donut-legend__row'), d, h('span', null, c.name), h('strong', null, pct[i] + '%'), h('span', 'pg-donut-legend__amt', b.ok ? rp(b.v * pct[i] / 100) : '-')));
      });
      if (sum < 100) add(lg, add(h('div', 'pg-donut-legend__row is-free'), h('i', 'pg-alloc__dot'), h('span', null, 'Belum dialokasikan'), h('strong', null, (100 - sum) + '%'), h('span', 'pg-donut-legend__amt', b.ok ? rp(b.v * (100 - sum) / 100) : '-')));
      add(wrap, svg, lg); add(out, wrap);
      if (b.ok) add(out, h('p', 'pg-formula', 'Rumus: biaya kategori = total anggaran x persen alokasi / 100. Total anggaran: ' + rp(b.v) + '.'));
      else add(out, h('p', 'muted', 'Isi total anggaran untuk melihat estimasi biaya tiap kategori.'));
    }
    bud.addEventListener('input', function () { sync(false); });
    sync(true);
  }

  var RENDER = { growth: toolGrowth, price: toolPrice, engagement: toolEngagement, planner: toolPlanner, checklist: toolChecklist, budget: toolBudget };

  function render(v) {
    clr(v.body);
    var root = h('div', 'pg-root');
    add(v.body, root);
    var id = sub().split('/')[0], t = toolById(id);
    if (t) {
      v.sub.textContent = t.name;
      RENDER[t.id](shell(root, t));
    } else renderHub(root, v);
    try { window.scrollTo(0, 0); } catch (e) { /* abaikan */ }
  }

  window.BoostAjaPlayground = { page: render, _parseInt: parseInt0 };
})();
