/* BoostAja.ID - Achievements (Pencapaian Pelanggan)
   Browser hanya MENAMPILKAN. Perhitungan progress, pemberian achievement dan poin dilakukan di server
   (RPC my_achievements + trigger database). Pelanggan tidak punya hak tulis ke tabel achievement;
   admin_* hanya bisa dipakai Owner. Semua teks dari server dipasang dengan textContent. */
(function () {
  'use strict';

  var UI = function () { return window.BoostAjaUI || {}; };
  var B = function () { return window.BoostAjaBackend || {}; };

  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function num(n) { return new Intl.NumberFormat('id-ID').format(Number(n) || 0); }
  function rp(n) { return 'Rp ' + num(Math.round(Number(n) || 0)); }
  function when(v) {
    var d = new Date(v);
    if (!v || isNaN(d)) return '-';
    return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric' }).format(d);
  }
  function toast(kind, t, m) { var u = UI(); if (u.Toast && u.Toast[kind]) u.Toast[kind](t, m); }
  function btn(label, cls) { var b = h('button', 'btn ' + (cls || 'btn--ghost') + ' btn--sm', label); b.type = 'button'; return b; }
  function reduced() {
    try { return document.documentElement.classList.contains('lite') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  var TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
  var TIER_NAME = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond' };
  var DIFF = { easy: 'Mudah', medium: 'Menengah', hard: 'Sulit', epic: 'Epik' };
  var METRIC = {
    orders_completed: 'Pesanan selesai', deposit_count: 'Deposit berhasil', deposit_total: 'Total deposit berhasil',
    spent_total: 'Total transaksi pesanan', active_days: 'Hari aktif bertransaksi'
  };
  function fmtMetric(metric, v) {
    if (metric === 'deposit_total' || metric === 'spent_total') return rp(v);
    if (metric === 'active_days') return num(v) + ' hari';
    if (metric === 'deposit_count') return num(v) + ' deposit';
    return num(v) + ' pesanan';
  }

  /* ---------- Ikon (path statis) ---------- */
  var ICONS = {
    zap: ['M13 2L3 14h9l-1 8 10-12h-9z'],
    wallet: ['M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M3 7l2-3h12v3', 'M16 13.5h.01'],
    heart: ['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z'],
    flame: ['M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z'],
    trophy: ['M8 21h8', 'M12 17v4', 'M7 4h10v5a5 5 0 0 1-10 0z', 'M17 5h3v2a3 3 0 0 1-3 3', 'M7 5H4v2a3 3 0 0 0 3 3'],
    gem: ['M6 3h12l4 6-10 12L2 9z', 'M2 9h20', 'M9 3l3 6 3-6', 'M12 21L9 9', 'M12 21l3-12'],
    crown: ['M3 18h18', 'M3 7l5 5 4-7 4 7 5-5-2 11H5z'],
    star: ['M12 2l3.1 6.6 6.9.7-5.2 4.7 1.4 7-6.2-3.5-6.2 3.5 1.4-7L2 9.3l6.9-.7z'],
    cart: ['M6 6h15l-2 9H8z', 'M6 6L5 3H2', 'M9 20h.01', 'M18 20h.01'],
    shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'],
    rocket: ['M5 15c-1 1-2 4-2 6 2 0 5-1 6-2', 'M12 15l-3-3a22 22 0 0 1 2-4 12 12 0 0 1 11-6c0 3-1 8-6 11a22 22 0 0 1-4 2z', 'M15 9h.01'],
    target: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
    check: ['M20 6L9 17l-5-5']
  };
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(name, attrs) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function iconSvg(name, cls) {
    var s = svgEl('svg', { viewBox: '0 0 24 24', 'class': 'ach-ic ' + (cls || ''), fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    (ICONS[name] || ICONS.trophy).forEach(function (d) { s.appendChild(svgEl('path', { d: d })); });
    return s;
  }

  var GRAD = {
    bronze: ['#E8A06A', '#8A4B22'], silver: ['#EEF2FA', '#7B8699'], gold: ['#FFE08A', '#C9871A'],
    platinum: ['#A1FDD2', '#3F7BD8'], diamond: ['#9CC2FF', '#7B4DFF']
  };
  function ensureDefs() {
    if (document.getElementById('ach-defs')) return;
    var s = svgEl('svg', { id: 'ach-defs', width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute' });
    var defs = svgEl('defs', {});
    TIERS.forEach(function (t) {
      var g = svgEl('linearGradient', { id: 'ach-g-' + t, x1: '0', y1: '0', x2: '1', y2: '1' });
      g.appendChild(svgEl('stop', { offset: '0', 'stop-color': GRAD[t][0] }));
      g.appendChild(svgEl('stop', { offset: '1', 'stop-color': GRAD[t][1] }));
      defs.appendChild(g);
    });
    s.appendChild(defs);
    document.body.appendChild(s);
  }

  /* lencana heksagon eksklusif */
  function badge(icon, tier, locked, big) {
    ensureDefs();
    tier = TIERS.indexOf(tier) >= 0 ? tier : 'bronze';
    var wrap = h('span', 'ach-badge ach-badge--' + tier + (locked ? ' is-locked' : '') + (big ? ' ach-badge--big' : ''));
    var s = svgEl('svg', { viewBox: '0 0 64 72', 'class': 'ach-badge__hex', 'aria-hidden': 'true' });
    s.appendChild(svgEl('path', { d: 'M32 2l27 15.5v37L32 70 5 54.5v-37z', fill: 'url(#ach-g-' + tier + ')', 'class': 'ach-badge__outer' }));
    s.appendChild(svgEl('path', { d: 'M32 9l21 12v30L32 63 11 51V21z', fill: '#0D2017', 'class': 'ach-badge__inner' }));
    s.appendChild(svgEl('path', { d: 'M32 2l27 15.5', stroke: 'rgba(255,255,255,.55)', 'stroke-width': '1.5', fill: 'none' }));
    wrap.appendChild(s);
    var ic = h('span', 'ach-badge__icon');
    ic.appendChild(iconSvg(locked ? 'shield' : icon));
    wrap.appendChild(ic);
    return wrap;
  }

  function progressBar(cur, target) {
    var pct = target > 0 ? Math.max(0, Math.min(100, (cur / target) * 100)) : 0;
    var bar = h('div', 'ach-bar'); bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(Math.round(pct)));
    var fill = h('span', 'ach-bar__fill'); fill.style.width = pct.toFixed(1) + '%';
    add(bar, fill);
    return bar;
  }

  /* ---------- Overlay buka achievement ---------- */
  function celebrate(list, done) {
    if (!list.length) { if (done) done(); return; }
    ensureDefs();
    var ov = h('div', 'ach-pop'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Achievement terbuka');
    var card = h('div', 'ach-pop__card');
    var idx = 0;
    function close() {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      document.removeEventListener('keydown', onKey);
      if (done) done();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    function show() {
      clr(card);
      var a = list[idx];
      add(card, h('div', 'ach-pop__eyebrow', 'Achievement Terbuka!'));
      var stage = h('div', 'ach-pop__stage');
      if (!reduced()) for (var i = 0; i < 10; i++) { var sp = h('i', 'ach-spark'); sp.style.setProperty('--a', (i * 36) + 'deg'); sp.style.animationDelay = (i * 40) + 'ms'; stage.appendChild(sp); }
      add(stage, badge(a.icon, a.earned_tier || a.tier, false, true));
      add(card, stage, h('h3', 'ach-pop__name', a.name), h('p', 'ach-pop__desc', a.description || ''));
      add(card, h('div', 'ach-pop__pts', '+' + num(a.earned_points != null ? a.earned_points : a.points) + ' poin • ' + (TIER_NAME[a.earned_tier || a.tier] || '')));
      var b = btn(idx + 1 < list.length ? 'Berikutnya (' + (idx + 1) + '/' + list.length + ')' : 'Keren!', 'btn--primary');
      b.addEventListener('click', function () { if (idx + 1 < list.length) { idx++; show(); } else close(); });
      add(card, b);
      b.focus();
    }
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', onKey);
    add(ov, card); document.body.appendChild(ov);
    show();
  }

  /* ---------- Halaman pelanggan ---------- */
  function renderPage(v) {
    clr(v.body);
    v.sub.textContent = 'Kumpulkan lencana dari aktivitas nyatamu di BoostAja.ID.';
    var holder = h('div'); add(v.body, holder, null);
    add(holder, h('p', 'muted', 'Memuat...'));
    B().siteRpc('my_achievements').then(function (d) {
      clr(holder);
      var items = (d.items || []).slice();
      var unlocked = items.filter(function (a) { return a.unlocked; });
      var locked = items.filter(function (a) { return !a.unlocked; });

      /* ringkasan */
      var hero = h('div', 'card ach-hero');
      var stats = h('div', 'ach-stats');
      function stat(label, val, cls) { var s = h('div', 'ach-stat ' + (cls || '')); add(s, h('strong', null, val), h('span', null, label)); return s; }
      add(stats, stat('Achievement terbuka', num(d.unlocked) + ' / ' + num(d.total)), stat('Total poin', num(d.points), 'ach-stat--pts'),
        stat('Lencana', num(unlocked.length)));
      add(hero, stats, progressBar(Number(d.unlocked) || 0, Number(d.total) || 1));
      add(holder, hero);

      /* koleksi lencana per tingkat */
      var col = h('div', 'card ach-col');
      add(col, h('h3', 'ach-h', 'Koleksi Lencana'));
      var row = h('div', 'ach-col__row');
      TIERS.forEach(function (t) {
        var c = (d.tiers && Number(d.tiers[t])) || 0;
        var cell = h('div', 'ach-col__cell' + (c ? '' : ' is-empty'));
        add(cell, badge('trophy', t, !c), h('strong', null, TIER_NAME[t]), h('span', 'muted', c ? c + ' dimiliki' : 'Belum ada'));
        add(row, cell);
      });
      add(col, row); add(holder, col);

      /* berikutnya */
      if (locked.length) {
        var nxt = locked.slice().sort(function (a, b) { return (b.current / b.target) - (a.current / a.target); })[0];
        var nc = h('div', 'card ach-next');
        add(nc, h('h3', 'ach-h', 'Achievement Berikutnya'));
        var nr = h('div', 'ach-next__row');
        var nb = h('div', 'ach-next__main');
        add(nb, h('strong', null, nxt.name), h('span', 'muted', nxt.description || ''), progressBar(Number(nxt.current), Number(nxt.target)),
          h('span', 'ach-next__txt', fmtMetric(nxt.metric, nxt.current) + ' / ' + fmtMetric(nxt.metric, nxt.target) + ' • +' + num(nxt.points) + ' poin'));
        add(nr, badge(nxt.icon, nxt.tier, true), nb);
        add(nc, nr); add(holder, nc);
      }

      /* daftar */
      var filt = 'all';
      var tabs = h('div', 'rc-chips ach-tabs');
      var grid = h('div', 'ach-grid');
      function card(a) {
        var c = h('article', 'ach-card ach-card--' + a.tier + (a.unlocked ? ' is-unlocked' : ' is-locked'));
        var top = h('div', 'ach-card__top');
        var info = h('div', 'ach-card__info');
        add(info, h('strong', 'ach-card__name', a.name), h('span', 'ach-card__desc', a.description || ''));
        add(top, badge(a.icon, a.unlocked ? (a.earned_tier || a.tier) : a.tier, !a.unlocked), info);
        add(c, top);
        var meta = h('div', 'ach-card__meta');
        add(meta, h('span', 'ach-chip ach-chip--' + a.tier, TIER_NAME[a.tier] || a.tier), h('span', 'ach-chip', DIFF[a.difficulty] || a.difficulty),
          h('span', 'ach-chip ach-chip--pts', '+' + num(a.unlocked && a.earned_points != null ? a.earned_points : a.points) + ' poin'));
        add(c, meta);
        if (a.unlocked) add(c, h('div', 'ach-card__done', 'Diperoleh ' + when(a.unlocked_at)));
        else add(c, progressBar(Number(a.current), Number(a.target)), h('div', 'ach-card__prog', fmtMetric(a.metric, a.current) + ' / ' + fmtMetric(a.metric, a.target)));
        return c;
      }
      function paint() {
        clr(grid);
        var list = items.filter(function (a) { return filt === 'all' || (filt === 'done' ? a.unlocked : !a.unlocked); });
        if (!list.length) add(grid, h('p', 'muted', filt === 'done' ? 'Belum ada achievement yang terbuka. Mulai dengan pesanan pertamamu!' : 'Semua achievement sudah terbuka.'));
        list.forEach(function (a) { add(grid, card(a)); });
      }
      [['all', 'Semua'], ['done', 'Terbuka'], ['todo', 'Terkunci']].forEach(function (p) {
        var b = h('button', 'rc-chip' + (p[0] === filt ? ' is-on' : ''), p[1]); b.type = 'button';
        b.addEventListener('click', function () {
          filt = p[0];
          Array.prototype.forEach.call(tabs.children, function (x) { x.classList.remove('is-on'); });
          b.classList.add('is-on'); paint();
        });
        add(tabs, b);
      });
      add(holder, h('h3', 'ach-h ach-h--list', 'Semua Pencapaian'), tabs, grid);
      paint();

      /* riwayat */
      var hist = h('div', 'card ach-hist');
      add(hist, h('h3', 'ach-h', 'Riwayat Pencapaian'));
      if (!unlocked.length) add(hist, h('p', 'muted', 'Belum ada riwayat. Pencapaian muncul otomatis setelah pesanan selesai atau deposit terverifikasi.'));
      unlocked.slice().sort(function (a, b) { return new Date(b.unlocked_at) - new Date(a.unlocked_at); }).forEach(function (a) {
        var r = h('div', 'ach-hist__row');
        add(r, h('span', 'ach-hist__dot ach-hist__dot--' + (a.earned_tier || a.tier)), h('strong', null, a.name),
          h('span', 'muted', when(a.unlocked_at)), h('span', 'ach-hist__pts', '+' + num(a.earned_points != null ? a.earned_points : a.points)));
        add(hist, r);
      });
      add(holder, hist);

      var fresh = items.filter(function (a) { return a.unlocked && !a.seen; });
      if (fresh.length) celebrate(fresh, function () { B().siteRpc('achievements_mark_seen').catch(function () {}); });
    }).catch(function (e) {
      clr(holder); add(holder, h('p', 'muted', (e && e.message) || 'Achievement belum bisa dimuat.'));
    });
  }

  /* ---------- Cek ringan setelah masuk: toast bila ada achievement baru ---------- */
  var peeked = false;
  function peek() {
    if (peeked) return;
    var u = UI();
    if (!u.loggedIn || !u.loggedIn()) return;
    peeked = true;
    B().siteRpc('my_achievements').then(function (d) {
      var fresh = ((d && d.items) || []).filter(function (a) { return a.unlocked && !a.seen; });
      if (fresh.length && (location.hash || '').indexOf('#achievements') !== 0) {
        toast('success', 'Achievement baru!', fresh[0].name + (fresh.length > 1 ? ' dan ' + (fresh.length - 1) + ' lainnya' : '') + ' - buka menu Achievements.');
      }
    }).catch(function () {});
  }
  window.addEventListener('hashchange', function () { setTimeout(peek, 1500); });
  setTimeout(peek, 4000);

  /* ---------- Panel Owner ---------- */
  function renderAdmin(v) {
    clr(v.body);
    v.sub.textContent = 'Atur pencapaian pelanggan dan lihat statistiknya (Owner).';
    var holder = h('div'); add(v.body, holder);
    var data = null;

    function load() {
      clr(holder); add(holder, h('p', 'muted', 'Memuat...'));
      B().siteRpc('admin_achievements').then(function (d) { data = d; paint(); }).catch(function (e) {
        clr(holder); add(holder, h('p', 'muted', (e && e.message) || 'Tidak dapat dimuat.'));
      });
    }

    function field(label, el) { var l = h('label', 'field'); add(l, h('span', 'field__label', label), el); return l; }
    function input(type, val, ph) { var i = h('input', 'input'); i.type = type; if (val != null) i.value = val; if (ph) i.placeholder = ph; return i; }
    function select(opts, val) {
      var s = h('select', 'input');
      opts.forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; s.appendChild(op); });
      s.value = val; return s;
    }

    function editor(a) {
      var isNew = !a;
      a = a || { code: '', name: '', description: '', icon: 'trophy', difficulty: 'easy', tier: 'bronze', points: 10, metric: 'orders_completed', target: 1, is_active: true, sort: 100 };
      var box = h('div', 'card ach-edit');
      add(box, h('h3', 'ach-h', isNew ? 'Achievement Baru' : 'Edit: ' + a.name));
      var code = input('text', a.code, 'contoh: super_buyer'); code.maxLength = 40; if (!isNew) code.disabled = true;
      var name = input('text', a.name); name.maxLength = 60;
      var desc = input('text', a.description); desc.maxLength = 240;
      var icon = select(Object.keys(ICONS).map(function (k) { return [k, k]; }), a.icon);
      var diff = select(Object.keys(DIFF).map(function (k) { return [k, DIFF[k]]; }), a.difficulty);
      var tier = select(TIERS.map(function (k) { return [k, TIER_NAME[k]]; }), a.tier);
      var metric = select(Object.keys(METRIC).map(function (k) { return [k, METRIC[k]]; }), a.metric);
      var target = input('number', a.target); target.min = '1'; target.step = '1';
      var pts = input('number', a.points); pts.min = '0'; pts.step = '1';
      var sort = input('number', a.sort); sort.step = '1';
      var act = select([['1', 'Aktif'], ['0', 'Nonaktif']], a.is_active ? '1' : '0');
      var prev = h('div', 'ach-edit__prev');
      function paintPrev() { clr(prev); add(prev, badge(icon.value, tier.value, false)); }
      icon.addEventListener('change', paintPrev); tier.addEventListener('change', paintPrev); paintPrev();
      var grid = h('div', 'ach-edit__grid');
      add(grid, field('Kode (huruf kecil, angka, _)', code), field('Nama', name), field('Deskripsi', desc), field('Ikon', icon), field('Tingkat badge', tier),
        field('Tingkat kesulitan', diff), field('Syarat (metrik)', metric), field('Target', target), field('Poin', pts), field('Urutan', sort), field('Status', act));
      var msg = h('p', 'muted ach-edit__msg');
      var save = btn('Simpan', 'btn--primary'), cancel = btn('Batal');
      save.addEventListener('click', function () {
        save.disabled = true; msg.textContent = 'Menyimpan...';
        B().siteRpc('admin_achievement_save', {
          p_code: code.value.trim(), p_name: name.value, p_description: desc.value, p_icon: icon.value, p_difficulty: diff.value, p_tier: tier.value,
          p_points: Math.round(Number(pts.value)), p_metric: metric.value, p_target: Number(target.value), p_is_active: act.value === '1', p_sort: Math.round(Number(sort.value) || 100)
        }).then(function () { toast('success', 'Tersimpan', 'Achievement diperbarui.'); load(); })
          .catch(function (e) { save.disabled = false; msg.textContent = (e && e.message) || 'Gagal menyimpan.'; });
      });
      cancel.addEventListener('click', paint);
      add(box, prev, grid, msg, add(h('div', 'ach-edit__btns'), save, cancel));
      return box;
    }

    function holders(a, into) {
      clr(into); add(into, h('p', 'muted', 'Memuat...'));
      B().siteRpc('admin_achievement_holders', { p_code: a.code, p_limit: 50, p_offset: 0 }).then(function (r) {
        clr(into);
        add(into, h('strong', null, 'Pemilik "' + a.name + '": ' + num(r.total)));
        if (!(r.rows || []).length) add(into, h('p', 'muted', 'Belum ada pelanggan yang memperolehnya.'));
        (r.rows || []).forEach(function (x) {
          add(into, add(h('div', 'ach-hist__row'), h('strong', null, x.name || '-'), h('span', 'muted', x.username ? '@' + x.username : ''),
            h('span', 'muted', when(x.unlocked_at)), h('span', 'ach-hist__pts', '+' + num(x.points))));
        });
      }).catch(function (e) { clr(into); add(into, h('p', 'muted', (e && e.message) || 'Gagal memuat.')); });
    }

    function paint() {
      clr(holder);
      var s = data.stats || {};
      var stats = h('div', 'card ach-hero'), st = h('div', 'ach-stats');
      function stat(l, val) { var x = h('div', 'ach-stat'); add(x, h('strong', null, val), h('span', null, l)); return x; }
      add(st, stat('Total perolehan', num(s.unlocks)), stat('Pelanggan berprestasi', num(s.users) + ' / ' + num(s.customers + 0)), stat('Poin dibagikan', num(s.points)));
      add(stats, st);
      var tr = h('div', 'ach-tierstat');
      TIERS.forEach(function (t) { add(tr, h('span', 'ach-chip ach-chip--' + t, TIER_NAME[t] + ': ' + num((s.by_tier || {})[t] || 0))); });
      add(stats, tr); add(holder, stats);

      if ((s.top || []).length) {
        var top = h('div', 'card ach-hist'); add(top, h('h3', 'ach-h', 'Pelanggan Teratas'));
        s.top.forEach(function (t, i) {
          add(top, add(h('div', 'ach-hist__row'), h('strong', null, (i + 1) + '. ' + (t.name || '-')), h('span', 'muted', t.username ? '@' + t.username : ''),
            h('span', 'muted', num(t.unlocked) + ' achievement'), h('span', 'ach-hist__pts', num(t.points) + ' poin')));
        });
        add(holder, top);
      }

      var bar = h('div', 'ach-admin__bar');
      var nw = btn('+ Achievement Baru', 'btn--primary');
      var slot = h('div');
      nw.addEventListener('click', function () { clr(slot); add(slot, editor(null)); slot.scrollIntoView && slot.scrollIntoView({ block: 'nearest' }); });
      add(bar, nw); add(holder, bar, slot);

      var list = h('div', 'ach-admin__list');
      (data.items || []).forEach(function (a) {
        var row = h('div', 'card ach-arow' + (a.is_active ? '' : ' is-off'));
        var head = h('div', 'ach-arow__head');
        var info = h('div', 'ach-arow__info');
        add(info, h('strong', null, a.name + (a.is_active ? '' : ' (nonaktif)')), h('span', 'muted', a.description || ''),
          h('span', 'ach-arow__req', METRIC[a.metric] + ' ≥ ' + fmtMetric(a.metric, a.target) + ' • ' + num(a.points) + ' poin • ' + (DIFF[a.difficulty] || '') + ' • ' + num(a.holders) + ' pemilik'));
        add(head, badge(a.icon, a.tier, !a.is_active), info);
        var acts = h('div', 'ach-arow__acts');
        var ed = btn('Edit'), ho = btn('Pemilik'), tg = btn(a.is_active ? 'Nonaktifkan' : 'Aktifkan');
        var detail = h('div', 'ach-arow__detail');
        ed.addEventListener('click', function () { clr(slot); add(slot, editor(a)); slot.scrollIntoView && slot.scrollIntoView({ block: 'nearest' }); });
        ho.addEventListener('click', function () { holders(a, detail); });
        tg.addEventListener('click', function () {
          tg.disabled = true;
          B().siteRpc('admin_achievement_save', { p_code: a.code, p_name: a.name, p_description: a.description || '', p_icon: a.icon, p_difficulty: a.difficulty, p_tier: a.tier,
            p_points: a.points, p_metric: a.metric, p_target: Number(a.target), p_is_active: !a.is_active, p_sort: a.sort })
            .then(function () { toast('success', 'Tersimpan', a.is_active ? 'Achievement dinonaktifkan.' : 'Achievement diaktifkan.'); load(); })
            .catch(function (e) { tg.disabled = false; toast('error', 'Gagal', (e && e.message) || 'Tidak dapat menyimpan.'); });
        });
        add(acts, ed, ho, tg);
        add(row, head, acts, detail); add(list, row);
      });
      add(holder, list);
    }
    load();
  }

  window.BoostAjaAchievements = { page: renderPage, admin: renderAdmin, _celebrate: celebrate, _peek: peek };
})();
