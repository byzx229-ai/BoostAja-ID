/* BoostAja.ID - Service Explorer
   Menjelajah seluruh layanan langsung dari database (RPC explorer_services): nama, harga, status, deskripsi, populer, baru,
   estimasi (rata-rata dari pesanan selesai nyata). Tombol Pesan memakai alur pemesanan yang sudah ada (BoostAjaUI.orderService).
   Semua teks dipasang dengan textContent. Interaksi pelanggan (buka halaman, detail, klik pesan) dicatat anonim-per-akun untuk statistik admin. */
(function () {
  'use strict';
  var B = function () { return window.BoostAjaBackend || {}; };
  var UI = function () { return window.BoostAjaUI || {}; };
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function rp(n) { return UI().Fmt && UI().Fmt.rupiah ? UI().Fmt.rupiah(n) : 'Rp ' + Math.round(n).toLocaleString('id-ID'); }
  function nf(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function title(s) { s = String(s || 'lainnya').replace(/[-_]+/g, ' '); return s.replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  var NAMES = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', twitter: 'X (Twitter)', telegram: 'Telegram', spotify: 'Spotify', soundcloud: 'SoundCloud', whatsapp: 'WhatsApp', threads: 'Threads', google: 'Google' };
  function plat(p) { var k = String(p || 'lainnya').toLowerCase(); return NAMES[k] || title(k); }
  function est(m) { if (m == null) return null; if (m < 60) return '± ' + Math.max(m, 1) + ' menit'; if (m < 1440) return '± ' + Math.round(m / 60) + ' jam'; return '± ' + Math.round(m / 1440) + ' hari'; }

  var data = [], loadedAt = 0, PAGE = 24;
  var S = { q: '', platform: 'all', avail: 'all', min: '', max: '', sort: 'relevan', shown: PAGE };

  function track(kind, id) {
    var u = UI();
    if (!(u.loggedIn && u.loggedIn()) || !B().siteRpc) return;
    B().siteRpc('explorer_track', { p_kind: kind, p_service: id == null ? null : Number(id) }).catch(function () { /* statistik hanya tambahan */ });
  }

  function filtered() {
    var q = S.q.trim().toLowerCase(), mn = S.min === '' ? null : Number(S.min), mx = S.max === '' ? null : Number(S.max);
    var rows = data.filter(function (s) {
      if (S.platform !== 'all' && s.platform !== S.platform) return false;
      if (S.avail === 'on' && !s.active) return false;
      if (S.avail === 'off' && s.active) return false;
      if (mn != null && !(s.price >= mn)) return false;
      if (mx != null && !(s.price <= mx)) return false;
      if (q && (s.name + ' ' + s.description + ' ' + s.id + ' ' + plat(s.platform)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      murah: function (a, b) { return a.price - b.price || a.name.localeCompare(b.name); },
      mahal: function (a, b) { return b.price - a.price || a.name.localeCompare(b.name); },
      populer: function (a, b) { return (b.orders30 - a.orders30) || a.name.localeCompare(b.name); },
      baru: function (a, b) { return (b.is_new - a.is_new) || a.name.localeCompare(b.name); },
      nama: function (a, b) { return a.name.localeCompare(b.name); },
      relevan: function (a, b) { return (b.popular - a.popular) || (b.active - a.active) || a.name.localeCompare(b.name); }
    };
    return rows.sort(by[S.sort] || by.relevan);
  }

  /* ---------- Statistik pesanan per layanan (dipakai di detail & halaman pesan) ---------- */
  var statSeq = 0;
  /* Teks estimasi penyedia, mis. "Jumlah pesan rata-rata 341. Waktu proses rata-rata 14 jam 28 menit 9 detik." -> {qty, time} */
  function parseEst(t) {
    var out = { qty: null, time: null }; if (!t) return out; t = String(t);
    var q = /jumlah\s+pesan\s+rata-?rata\s*([\d.,]+)/i.exec(t); if (q) { var n = Number(q[1].replace(/\./g, '').replace(',', '.')); if (isFinite(n) && n > 0) out.qty = Math.round(n); }
    var w = /waktu\s+proses\s+rata-?rata\s*(.+)$/i.exec(t);
    if (w) {
      function g(re) { var m = re.exec(w[1]); return m ? Number(m[1]) : 0; }
      var d = g(/(\d+)\s*hari/i), hr = g(/(\d+)\s*jam/i), mn = g(/(\d+)\s*menit/i), sc = g(/(\d+)\s*detik/i);
      if (d) out.time = d + ' hari' + (hr ? ' ' + hr + ' jam' : '');
      else if (hr) out.time = hr + ' jam' + (mn ? ' ' + mn + ' menit' : '');
      else if (mn) out.time = mn + ' menit'; else if (sc) out.time = sc + ' detik';
      if (out.time) out.time = '± ' + out.time;
    }
    return out;
  }
  function statsInto(st, id) {
    var my = ++statSeq; clr(st); add(st, h('h4', 'ex-stats__t', 'Statistik Pesanan'), h('p', 'muted ex-note', 'Memuat statistik...'));
    B().siteRpc('service_stats', { p_id: Number(id) }).then(function (r) {
      if (my !== statSeq) return; clr(st);
      r = r || {};
      var total = Number(r.total) || 0, done = Number(r.completed) || 0, pct = total ? (done / total * 100) : 0;
      var pe = parseEst(r.est_text);
      function ago(iso) {
        if (!iso) return 'Belum ada data';
        var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
        if (m < 1) return 'Baru saja'; if (m < 60) return m + ' menit yang lalu';
        var hh = Math.round(m / 60); if (hh < 48) return hh + ' jam yang lalu'; return Math.round(hh / 24) + ' hari yang lalu';
      }
      if (r.note) { add(st, h('h4', 'ex-stats__t', 'Deskripsi'), h('p', 'ex-desc', String(r.note))); }
      var sup = [];
      if (r.refill === true) sup.push('Refill'); if (r.cancel === true) sup.push('Bisa dibatalkan');
      if (sup.length) { var sw = h('div', 'ex-badges'); sup.forEach(function (x) { add(sw, h('span', 'ex-badge ex-badge--new', x)); }); add(st, sw); }
      add(st, h('h4', 'ex-stats__t', 'Statistik Pesanan'));
      var g = h('div', 'ex-facts');
      function tile(l, v, sub) { add(g, add(h('div', 'ex-fact'), h('span', null, l), h('strong', null, v + (sub ? ' ' + sub : '')))); }
      var finAll = done + (Number(r.failed) || 0) + (Number(r.partial) || 0);
      /* statistik pesanan tampil hanya jika ada pesanan selesai dan sukses rate minimal 50% */
      var ownOk = total > 0 && finAll > 0 && (done / finAll) >= 0.5;
      if (ownOk) {
        tile('Total Order', nf(total)); var fin = done + (Number(r.failed) || 0) + (Number(r.partial) || 0); if (fin > 0) tile('Sukses Rate', (done / fin * 100).toFixed(1) + '%', '(' + nf(done) + ')'); else tile('Sukses Rate', 'Belum ada data');
        tile('Proses', nf(Number(r.active) || 0)); tile('Gagal / Batal', nf(Number(r.failed) || 0));
        if (Number(r.partial) > 0) tile('Sebagian', nf(Number(r.partial)));
      }
      if (r.orders_total != null) tile('Total Terjual', nf(Number(r.orders_total)));
      if (!ownOk) add(g, add(h('div', 'ex-fact ex-fact--wide'), h('span', null, 'Pesanan'), h('strong', null, 'Belum ada data pesanan')));
      var qty = pe.qty != null ? pe.qty : (r.avg_qty == null ? null : Number(r.avg_qty));
      var tm = pe.time || (r.avg_minutes == null ? null : est(Number(r.avg_minutes)));
      tile('Jumlah Rata-Rata', qty == null ? 'Belum ada data' : nf(qty));
      tile('Waktu Rata-Rata', tm || 'Belum ada data');
      if (r.refill != null) tile('Refill', r.refill ? 'Ada' : 'Tidak ada');
      if (ownOk) tile('Pesanan Terakhir', ago(r.last_order_at));
      add(st, g);
      add(st, h('p', 'muted ex-note', ownOk ? 'Order, sukses rate, proses, dan gagal dihitung dari pesanan di BoostAja.ID. Jumlah dan waktu rata-rata mengikuti data layanan, dan dapat berubah.' : 'Jumlah rata-rata, waktu rata-rata, dan refill mengikuti data layanan dan dapat berubah. Statistik order tampil setelah layanan ini punya data pesanan yang cukup.'));
    }).catch(function () { clr(st); });
  }
  window.BoostAjaServiceStats = statsInto;

  /* ---------- Detail ---------- */
  var sheet = null;
  function closeDetail() { if (sheet) { sheet.remove(); sheet = null; document.removeEventListener('keydown', onKey); } }
  function onKey(e) { if (e.key === 'Escape') closeDetail(); }
  function order(s) {
    track('order', s.id); closeDetail();
    if (UI().orderService) UI().orderService(String(s.id));
  }
  function detail(s) {
    closeDetail(); track('detail', s.id);
    sheet = h('div', 'ex-sheet'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'Detail layanan');
    var bd = h('div', 'ex-sheet__bd'); bd.addEventListener('click', closeDetail);
    var box = h('div', 'ex-sheet__box');
    var head = h('div', 'ex-sheet__head'), x = h('button', 'ex-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Tutup'); x.addEventListener('click', closeDetail);
    add(head, add(h('div'), badges(s), h('h3', 'ex-sheet__title', s.name)), x);
    var grid = h('div', 'ex-facts');
    function fact(l, v) { add(grid, add(h('div', 'ex-fact'), h('span', null, l), h('strong', null, v))); }
    fact('Harga / 1.000', rp(s.price)); fact('Harga / 100', rp(s.price / 10));
    fact('Minimum', nf(s.min)); fact('Maksimum', nf(s.max));
    fact('Estimasi', est(s.est_minutes) || 'Belum ada data'); fact('Status', s.active ? 'Tersedia' : 'Tidak tersedia');
    fact('ID Layanan', '#' + s.id); fact('Pesanan 30 hari', nf(s.orders30));
    var st = h('div', 'ex-stats'); statsInto(st, s.id);
    var desc = h('p', 'ex-sheet__desc', s.description || 'Belum ada deskripsi untuk layanan ini.');
    var note = h('p', 'muted ex-note', 'Estimasi dihitung dari rata-rata waktu pesanan selesai sebelumnya (minimal 3 pesanan). Kecepatan dapat berubah mengikuti kebijakan platform.');
    var act = h('div', 'ex-sheet__act'), go = h('button', 'btn btn--primary', s.active ? 'Pesan Layanan Ini' : 'Tidak Tersedia'); go.type = 'button'; go.disabled = !s.active;
    go.addEventListener('click', function () { order(s); });
    var cl = h('button', 'btn btn--ghost', 'Tutup'); cl.type = 'button'; cl.addEventListener('click', closeDetail);
    add(act, go, cl); add(box, head, grid, st, desc, note, act); add(sheet, bd, box); document.body.appendChild(sheet);
    document.addEventListener('keydown', onKey); go.focus();
  }
  function badges(s) {
    var d = h('div', 'ex-badges');
    add(d, h('span', 'ex-badge ex-badge--plat', plat(s.platform)));
    if (s.popular) add(d, h('span', 'ex-badge ex-badge--hot', 'Populer'));
    if (s.is_new) add(d, h('span', 'ex-badge ex-badge--new', 'Baru'));
    return d;
  }

  /* ---------- Halaman ---------- */
  function page(v) {
    clr(v.body);
    v.sub.textContent = 'Jelajahi seluruh layanan BoostAja.ID. Harga dan status selalu mengikuti data terbaru.';
    var root = h('div', 'ex'); add(v.body, root);
    var bar = h('div', 'ex-bar');
    var search = h('input', 'input ex-search'); search.type = 'search'; search.placeholder = 'Cari nama layanan...'; search.setAttribute('aria-label', 'Cari layanan'); search.value = S.q; search.autocomplete = 'off';
    var sort = h('select', 'input'); sort.setAttribute('aria-label', 'Urutkan');
    [['relevan', 'Paling relevan'], ['murah', 'Harga termurah'], ['mahal', 'Harga termahal'], ['populer', 'Paling populer'], ['baru', 'Terbaru'], ['nama', 'Nama A-Z']].forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; sort.appendChild(op); }); sort.value = S.sort;
    var filt = h('button', 'btn btn--ghost btn--sm ex-filt', 'Filter'); filt.type = 'button';
    add(bar, search, sort, filt);
    var panel = h('div', 'ex-panel');
    var avail = h('select', 'input'); avail.setAttribute('aria-label', 'Ketersediaan');
    [['all', 'Semua status'], ['on', 'Tersedia'], ['off', 'Tidak tersedia']].forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; avail.appendChild(op); }); avail.value = S.avail;
    var mn = h('input', 'input'); mn.type = 'number'; mn.min = '0'; mn.placeholder = 'Harga min / 1.000'; mn.setAttribute('aria-label', 'Harga minimum'); mn.value = S.min;
    var mx = h('input', 'input'); mx.type = 'number'; mx.min = '0'; mx.placeholder = 'Harga maks / 1.000'; mx.setAttribute('aria-label', 'Harga maksimum'); mx.value = S.max;
    var reset = h('button', 'btn btn--ghost btn--sm', 'Atur Ulang'); reset.type = 'button';
    add(panel, avail, mn, mx, reset);
    var chips = h('div', 'ex-chips'); chips.setAttribute('role', 'tablist');
    var info = h('p', 'muted ex-info'), grid = h('div', 'ex-grid'), more = h('button', 'btn btn--ghost ex-more', 'Tampilkan lebih banyak'); more.type = 'button';
    var empty = h('div', 'card ex-empty'); empty.hidden = true;
    add(empty, h('strong', null, 'Layanan tidak ditemukan'), h('p', 'muted', 'Coba kata kunci lain, ubah filter harga, atau pilih platform yang berbeda.'));
    var er = h('button', 'btn btn--primary btn--sm', 'Hapus Semua Filter'); er.type = 'button'; add(empty, er);
    add(root, bar, panel, chips, info, grid, empty, more);

    function drawChips() {
      clr(chips); var counts = {}; data.forEach(function (s) { counts[s.platform] = (counts[s.platform] || 0) + 1; });
      var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
      [['all', 'Semua', data.length]].concat(keys.map(function (k) { return [k, plat(k), counts[k]]; })).forEach(function (c) {
        var b = h('button', 'chip' + (S.platform === c[0] ? ' is-active' : ''), c[1] + ' (' + nf(c[2]) + ')'); b.type = 'button'; b.setAttribute('data-plat', c[0]);
        b.addEventListener('click', function () { S.platform = c[0]; S.shown = PAGE; drawChips(); draw(); }); chips.appendChild(b);
      });
    }
    function card(s) {
      var c = h('article', 'card ex-card' + (s.active ? '' : ' is-off'));
      var nm = h('h4', 'ex-card__name', s.name);
      var meta = h('div', 'ex-card__meta');
      add(meta, add(h('div'), h('span', 'ex-l', 'Harga / 1.000'), h('strong', 'ex-price', rp(s.price))),
        add(h('div'), h('span', 'ex-l', 'Estimasi'), h('strong', null, est(s.est_minutes) || 'Belum ada data')),
        add(h('div'), h('span', 'ex-l', 'Status'), h('strong', s.active ? 'ex-ok' : 'ex-off', s.active ? 'Tersedia' : 'Tidak tersedia')));
      var act = h('div', 'ex-card__act'), d = h('button', 'btn btn--ghost btn--sm', 'Detail'), o = h('button', 'btn btn--primary btn--sm', 'Pesan'); d.type = 'button'; o.type = 'button'; o.disabled = !s.active;
      d.addEventListener('click', function () { detail(s); }); o.addEventListener('click', function () { order(s); });
      add(act, d, o); add(c, badges(s), nm, meta, act); return c;
    }
    function draw() {
      var rows = filtered(); clr(grid);
      rows.slice(0, S.shown).forEach(function (s) { grid.appendChild(card(s)); });
      info.textContent = rows.length ? 'Menampilkan ' + nf(Math.min(S.shown, rows.length)) + ' dari ' + nf(rows.length) + ' layanan' : '';
      empty.hidden = rows.length > 0 || !data.length; more.hidden = rows.length <= S.shown;
    }
    var t = null;
    search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { S.q = search.value; S.shown = PAGE; draw(); }, 180); });
    sort.addEventListener('change', function () { S.sort = sort.value; S.shown = PAGE; draw(); });
    avail.addEventListener('change', function () { S.avail = avail.value; S.shown = PAGE; draw(); });
    mn.addEventListener('input', function () { S.min = mn.value; S.shown = PAGE; draw(); });
    mx.addEventListener('input', function () { S.max = mx.value; S.shown = PAGE; draw(); });
    filt.addEventListener('click', function () { panel.classList.toggle('is-open'); });
    function clearAll() { S.q = ''; S.platform = 'all'; S.avail = 'all'; S.min = ''; S.max = ''; S.sort = 'relevan'; S.shown = PAGE; search.value = ''; sort.value = 'relevan'; avail.value = 'all'; mn.value = ''; mx.value = ''; drawChips(); draw(); }
    reset.addEventListener('click', clearAll); er.addEventListener('click', clearAll);
    more.addEventListener('click', function () { S.shown += PAGE; draw(); });

    function load(force) {
      if (!force && data.length && Date.now() - loadedAt < 30000) { drawChips(); draw(); return; }
      info.textContent = 'Memuat layanan...';
      B().siteRpc('explorer_services').then(function (rows) {
        data = (Array.isArray(rows) ? rows : []).map(function (r) {
          return { id: r.id, name: String(r.name || 'Layanan'), platform: String(r.platform || 'lainnya').toLowerCase(), description: String(r.description || ''), price: Number(r.price) || 0, min: Number(r.min) || 0, max: Number(r.max) || 0,
            active: !!r.active, orders30: Number(r.orders30) || 0, popular: !!r.popular, is_new: !!r.is_new, est_minutes: r.est_minutes == null ? null : Number(r.est_minutes) };
        });
        loadedAt = Date.now(); drawChips(); draw();
        if (!data.length) { info.textContent = ''; empty.hidden = false; clr(empty); add(empty, h('strong', null, 'Belum ada layanan'), h('p', 'muted', 'Layanan belum tersedia saat ini.')); }
      }).catch(function (e) { info.textContent = (e && e.message) || 'Tidak dapat memuat layanan. Coba muat ulang.'; });
    }
    load(false);
    track('view');
  }

  window.BoostAjaExplorer = { page: page, _filtered: function () { return filtered(); }, _state: S };
})();
