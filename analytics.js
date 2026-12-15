/* BoostAja.ID - Analitik Saya (Customer Activity Insights)
   Bagian dari layout dashboard pelanggan. Semua angka datang dari RPC server (my_analytics, my_activity)
   yang membaca data milik pengguna yang login (auth.uid()) - bukan dari browser dan bukan data contoh.
   Fitur ini hanya MEMBACA: tidak mengubah saldo, deposit, pesanan, maupun API penyedia.
   Semua teks dipasang dengan textContent. */
(function () {
  'use strict';

  var B = function () { return window.BoostAjaBackend || {}; };

  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function nf(n) { return new Intl.NumberFormat('id-ID').format(Number(n) || 0); }
  function rp(n) { return 'Rp ' + nf(Math.round(Number(n) || 0)); }
  function short(n) {
    n = Number(n) || 0;
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.0', '') + 'M';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'jt';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.0', '') + 'rb';
    return String(Math.round(n));
  }
  var NS = 'http://www.w3.org/2000/svg';
  function sv(name, attrs) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function parts(d) { var p = String(d).split('-'); return { y: Number(p[0]), m: Number(p[1]) - 1, d: Number(p[2]) }; }
  function label(d, step) {
    var p = parts(d);
    if (step === 'month') return MON[p.m] + " '" + String(p.y).slice(2);
    return p.d + ' ' + MON[p.m];
  }
  function when(v) {
    var d = new Date(v);
    if (!v || isNaN(d)) return '-';
    return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(/\./g, ':');
  }

  var RANGES = [['7d', '7 Hari'], ['30d', '30 Hari'], ['3m', '3 Bulan'], ['6m', '6 Bulan'], ['1y', '1 Tahun']];
  var STATUS = {
    completed: ['Selesai', 'ok'], partial: ['Partial', 'warn'], pending: ['Menunggu', 'info'], processing: ['Diproses', 'info'],
    in_progress: ['In Progress', 'info'], failed: ['Gagal', 'bad'], cancelled: ['Dibatalkan', 'bad'], canceled: ['Dibatalkan', 'bad']
  };
  var FILTERS = [['', 'Semua'], ['completed', 'Selesai'], ['processing', 'Diproses'], ['partial', 'Partial'], ['failed', 'Gagal/Batal']];

  function statCard(label, value, cap, cls) {
    var a = h('article', 'card an-stat' + (cls ? ' ' + cls : ''));
    add(a, h('p', 'an-stat__label', label), h('p', 'an-stat__value', value));
    if (cap) add(a, h('p', 'an-stat__cap', cap));
    return a;
  }

  var uidN = 0;
  function render(v) {
    clr(v.body);
    v.sub.textContent = 'Ringkasan aktivitas akunmu: pesanan, pengeluaran, dan deposit.';
    build(v.body);
  }

  // Dipakai langsung di dalam Dashboard Pelanggan (tanpa pindah halaman)
  function mount(el) {
    if (!el) return;
    clr(el);
    build(el);
  }

  function build(host) {
    var root = h('div', 'an-root'); add(host, root); var gid = 'an-g' + (++uidN);
    var statsBox = h('div', 'an-stats'), chartCard = h('section', 'card an-card'), topCard = h('section', 'card an-card'), actCard = h('section', 'card an-card');
    add(root, statsBox, chartCard, topCard, actCard);
    add(statsBox, h('p', 'muted', 'Memuat statistik...'));

    var range = '30d', series = true, bars = true, line = true, token = 0;

    /* ---------- statistik + grafik + favorit (satu RPC) ---------- */
    function load() {
      var my = ++token;
      B().siteRpc('my_analytics', { p_range: range }).then(function (d) {
        if (my !== token) return;
        paintStats(d.stats || {}); paintChart(d); paintTop(d.top || []);
      }).catch(function (e) {
        if (my !== token) return;
        clr(statsBox); add(statsBox, h('p', 'muted', (e && e.message) || 'Statistik belum bisa dimuat.'));
      });
    }

    function paintStats(s) {
      clr(statsBox);
      var failed = Number(s.failed || 0) + Number(s.cancelled || 0);
      add(statsBox,
        statCard('Total Pesanan', nf(s.total)),
        statCard('Total Pengeluaran', rp(s.spent), Number(s.refunded) > 0 ? 'Sudah dikurangi refund ' + rp(s.refunded) : 'Setelah dikurangi refund'),
        statCard('Pesanan Selesai', nf(s.completed), Number(s.partial) > 0 ? '+ ' + nf(s.partial) + ' partial' : '', 'an-stat--ok'),
        statCard('Dalam Proses', nf(s.processing)),
        statCard('Pesanan Gagal', nf(failed), Number(s.cancelled) > 0 ? nf(s.failed) + ' gagal • ' + nf(s.cancelled) + ' dibatalkan' : '', failed ? 'an-stat--bad' : ''),
        statCard('Total Deposit Berhasil', rp(s.deposit_total), nf(s.deposit_count) + ' kali deposit terverifikasi', 'an-stat--dep'));
    }

    /* ---------- grafik interaktif ---------- */
    function paintChart(d) {
      clr(chartCard);
      var sr = d.series || { items: [] }, items = sr.items || [], step = sr.step;
      var head = h('div', 'an-card__head');
      add(head, h('h3', 'an-h', 'Grafik Aktivitas'));
      var chips = h('div', 'an-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Rentang waktu');
      RANGES.forEach(function (r) {
        var b = h('button', 'an-chip' + (r[0] === range ? ' is-on' : ''), r[1]); b.type = 'button'; b.setAttribute('data-range', r[0]); b.setAttribute('aria-pressed', r[0] === range ? 'true' : 'false');
        b.addEventListener('click', function () { if (range !== r[0]) { range = r[0]; load(); } });
        add(chips, b);
      });
      add(head, chips); add(chartCard, head);

      var sum = h('div', 'an-sum');
      add(sum, h('span', null, 'Transaksi: ' + nf(sr.orders)), h('span', null, 'Pengeluaran: ' + rp(sr.spent)));
      add(chartCard, sum);

      var lg = h('div', 'an-legend');
      var lb = h('button', 'an-leg an-leg--bar' + (bars ? ' is-on' : ''), 'Pengeluaran'); lb.type = 'button';
      var ll = h('button', 'an-leg an-leg--line' + (line ? ' is-on' : ''), 'Jumlah transaksi'); ll.type = 'button';
      lb.addEventListener('click', function () { if (bars && !line) return; bars = !bars; paintChart(d); });
      ll.addEventListener('click', function () { if (line && !bars) return; line = !line; paintChart(d); });
      add(lg, lb, ll); add(chartCard, lg);

      var any = items.some(function (x) { return Number(x.orders) > 0; });
      if (!any) { add(chartCard, h('p', 'muted an-empty', 'Belum ada transaksi pada rentang ini.')); return; }

      var wrap = h('div', 'an-chart'), W = 640, H = 240, PL = 46, PR = 34, PT = 14, PB = 30, n = items.length;
      var maxS = 0, maxN = 0; items.forEach(function (x) { maxS = Math.max(maxS, Number(x.spent)); maxN = Math.max(maxN, Number(x.orders)); });
      maxS = maxS || 1; maxN = Math.max(maxN, 1);
      var cw = (W - PL - PR) / n, bw = Math.max(3, Math.min(34, cw * 0.62));
      function cx(i) { return PL + cw * i + cw / 2; }
      function ys(val) { return PT + (H - PT - PB) * (1 - val / maxS); }
      function yn(val) { return PT + (H - PT - PB) * (1 - val / maxN); }
      var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'an-svg', role: 'img', 'aria-label': 'Grafik jumlah transaksi dan pengeluaran' });
      [0, .25, .5, .75, 1].forEach(function (g) {
        var y = PT + (H - PT - PB) * (1 - g);
        svg.appendChild(sv('line', { x1: PL, x2: W - PR, y1: y, y2: y, style: 'stroke:var(--border)', 'stroke-width': 1 }));
        var t = sv('text', { x: PL - 6, y: y + 3, 'text-anchor': 'end', style: 'fill:var(--muted)', 'font-size': 9 }); t.textContent = short(maxS * g); svg.appendChild(t);
        if (line) { var t2 = sv('text', { x: W - PR + 6, y: y + 3, fill: '#E58A6C', 'font-size': 9 }); t2.textContent = String(Math.round(maxN * g)); svg.appendChild(t2); }
      });
      var gBars = sv('g', { 'class': 'an-bars' });
      if (bars) items.forEach(function (x, i) {
        var top = ys(Number(x.spent)), hh = Math.max(Number(x.spent) > 0 ? 2 : 0, H - PB - top);
        gBars.appendChild(sv('rect', { x: cx(i) - bw / 2, y: H - PB - hh, width: bw, height: hh, rx: 3, fill: 'url(#' + gid + ')', 'data-i': i, 'class': 'an-bar' }));
      });
      var defs = sv('defs', {}), lgd = sv('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
      lgd.appendChild(sv('stop', { offset: 0, style: 'stop-color:var(--blue-bright)' })); lgd.appendChild(sv('stop', { offset: 1, style: 'stop-color:var(--primary)' }));
      defs.appendChild(lgd); svg.appendChild(defs); svg.appendChild(gBars);
      if (line) {
        svg.appendChild(sv('polyline', { points: items.map(function (x, i) { return cx(i).toFixed(1) + ',' + yn(Number(x.orders)).toFixed(1); }).join(' '), fill: 'none', stroke: '#E58A6C', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'class': 'an-line' }));
        items.forEach(function (x, i) { if (n <= 31 || Number(x.orders) > 0) svg.appendChild(sv('circle', { cx: cx(i), cy: yn(Number(x.orders)), r: 3, style: 'fill:var(--card)', stroke: '#E58A6C', 'stroke-width': 2, 'data-pt': i })); });
      }
      var every = Math.ceil(n / 7);
      items.forEach(function (x, i) {
        if (i % every !== 0 && i !== n - 1) return;
        var t = sv('text', { x: cx(i), y: H - 10, 'text-anchor': 'middle', style: 'fill:var(--muted)', 'font-size': 9 }); t.textContent = label(x.d, step); svg.appendChild(t);
      });
      var tip = h('div', 'an-tip'); tip.hidden = true; tip.setAttribute('role', 'status');
      var hl = sv('line', { x1: 0, x2: 0, y1: PT, y2: H - PB, style: 'stroke:var(--blue-bright)', 'stroke-width': 1, 'stroke-dasharray': '3 3', visibility: 'hidden' }); svg.appendChild(hl);
      function showTip(i) {
        var x = items[i], leftPct = cx(i) / W * 100;
        hl.setAttribute('x1', cx(i)); hl.setAttribute('x2', cx(i)); hl.setAttribute('visibility', 'visible');
        clr(tip); add(tip, h('strong', null, (step === 'week' ? 'Minggu ' : '') + label(x.d, step)), h('span', null, nf(x.orders) + ' transaksi'), h('span', null, rp(x.spent)));
        tip.style.left = Math.max(14, Math.min(86, leftPct)) + '%'; tip.hidden = false;
      }
      items.forEach(function (x, i) {
        var hit = sv('rect', { x: PL + cw * i, y: PT, width: cw, height: H - PT - PB, fill: 'transparent', 'class': 'an-hit', 'data-i': i, tabindex: 0, 'aria-label': label(x.d, step) + ': ' + x.orders + ' transaksi, ' + rp(x.spent) });
        hit.addEventListener('mouseenter', function () { showTip(i); }); hit.addEventListener('focus', function () { showTip(i); });
        hit.addEventListener('click', function () { showTip(i); }); hit.addEventListener('touchstart', function () { showTip(i); }, { passive: true });
        svg.appendChild(hit);
      });
      svg.addEventListener('mouseleave', function () { tip.hidden = true; hl.setAttribute('visibility', 'hidden'); });
      add(wrap, svg, tip); add(chartCard, wrap);
      add(chartCard, h('p', 'an-foot', step === 'day' ? 'Setiap batang = 1 hari.' : step === 'week' ? 'Setiap batang = 1 minggu (mulai Senin).' : 'Setiap batang = 1 bulan.'));
    }

    /* ---------- layanan favorit ---------- */
    function paintTop(list) {
      clr(topCard); add(topCard, h('h3', 'an-h', 'Layanan Favoritmu'));
      if (!list.length) { add(topCard, h('p', 'muted an-empty', 'Belum ada riwayat pesanan. Layanan yang sering kamu pakai akan muncul di sini.')); return; }
      var max = Number(list[0].orders) || 1;
      list.forEach(function (s, i) {
        var r = h('div', 'an-fav');
        var main = h('div', 'an-fav__main');
        add(main, h('strong', 'an-fav__name', (i + 1) + '. ' + s.name),
          h('span', 'muted', nf(s.orders) + ' pesanan • ' + nf(s.quantity) + ' unit • ' + rp(s.spent)));
        var bar = h('div', 'an-bar-track'), f = h('span', 'an-bar-fill'); f.style.width = (Number(s.orders) / max * 100).toFixed(0) + '%'; add(bar, f);
        add(r, main, bar); add(topCard, r);
      });
    }

    /* ---------- riwayat aktivitas ---------- */
    (function activity() {
      var st = { q: '', status: '', offset: 0, total: 0, busy: false, tok: 0 }, PAGE = 10;
      add(actCard, h('h3', 'an-h', 'Riwayat Aktivitas'));
      var search = h('input', 'input an-search'); search.type = 'search'; search.placeholder = 'Cari ID pesanan atau nama layanan'; search.maxLength = 60; search.autocomplete = 'off';
      search.setAttribute('aria-label', 'Cari aktivitas');
      var chips = h('div', 'an-chips an-chips--wrap');
      FILTERS.forEach(function (f) {
        var b = h('button', 'an-chip' + (f[0] === st.status ? ' is-on' : ''), f[1]); b.type = 'button'; b.setAttribute('data-status', f[0]);
        b.addEventListener('click', function () { st.status = f[0]; Array.prototype.forEach.call(chips.children, function (c) { c.classList.toggle('is-on', c === b); }); fetch(true); });
        add(chips, b);
      });
      var list = h('div', 'an-list'), empty = h('p', 'muted an-empty', ''), more = h('button', 'btn btn--ghost btn--sm an-more', 'Muat lebih banyak'); more.type = 'button'; more.hidden = true;
      var cnt = h('p', 'an-foot an-count');
      add(actCard, search, chips, cnt, list, empty, more);
      var timer = null;
      search.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { st.q = search.value.trim(); fetch(true); }, 300); });
      more.addEventListener('click', function () { fetch(false); });

      function row(r) {
        var s = STATUS[r.status] || [String(r.status), 'info'];
        var el = h('div', 'an-row');
        var l = h('div', 'an-row__l');
        add(l, h('strong', 'an-row__svc', r.service), h('span', 'muted', when(r.created_at) + ' • #' + r.code + ' • ' + nf(r.quantity) + ' unit'));
        var rr = h('div', 'an-row__r');
        add(rr, h('strong', null, rp(r.amount)));
        if (Number(r.refunded) > 0) add(rr, h('span', 'an-refund', 'Refund ' + rp(r.refunded)));
        add(rr, h('span', 'an-badge an-badge--' + s[1], s[0]));
        if (r.status !== 'failed' && r.status !== 'cancelled') { var a = h('a', 'receipt-link', 'Lihat Receipt'); a.href = '#receipt/' + r.ref; add(rr, a); }
        add(el, l, rr); return el;
      }
      function fetch(reset) {
        if (st.busy && !reset) return;
        if (reset) { st.offset = 0; clr(list); st.tok++; }
        var my = st.tok; st.busy = true; empty.textContent = ''; more.hidden = true;
        B().siteRpc('my_activity', { p_q: st.q || null, p_status: st.status || null, p_limit: PAGE, p_offset: st.offset }).then(function (d) {
          if (my !== st.tok) return;
          st.total = Number(d.total) || 0;
          (d.rows || []).forEach(function (r) { add(list, row(r)); });
          st.offset += (d.rows || []).length;
          cnt.textContent = st.total ? 'Menampilkan ' + st.offset + ' dari ' + nf(st.total) + ' aktivitas' : '';
          empty.textContent = st.total ? '' : (st.q || st.status ? 'Tidak ada aktivitas yang cocok dengan filter.' : 'Belum ada aktivitas pesanan.');
          more.hidden = st.offset >= st.total;
        }).catch(function (e) { if (my === st.tok) empty.textContent = (e && e.message) || 'Riwayat belum bisa dimuat.'; })
          .then(function () { if (my === st.tok) st.busy = false; });
      }
      fetch(true);
    })();

    load();
  }

  window.BoostAjaAnalytics = { page: render, mount: mount };
})();
