/* BoostAja.ID - Sistem Notifikasi (Dynamic Island untuk Mode Pro, toast sederhana untuk Mode Lite)
   SATU pintu notifikasi: Toast.show / Toast.notify di script.js meneruskan ke sini (tidak ada sistem ganda).
   Tampilan mengikuti mode yang sedang aktif (class "lite" pada <html>) dan berubah langsung saat mode diganti.
   Sumber kejadian nyata:
   - aksi pelanggan di halaman (pesanan dibuat, deposit, profil, dll.) dari kode yang sudah ada;
   - feed server my_notification_feed (status pesanan, saldo/deposit masuk, pengumuman & promo admin).
   Feed hanya MEMBACA data milik pengguna yang login. Semua teks dipasang dengan textContent. */
(function () {
  'use strict';

  var UI = function () { return window.BoostAjaUI || {}; };
  var B = function () { return window.BoostAjaBackend || {}; };
  var root = document.documentElement;

  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function isLite() { return root.classList.contains('lite'); }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* ---------- Jenis notifikasi: ikon + warna ---------- */
  var I = {
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
    warn: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    spin: '<path d="M21 12a9 9 0 1 1-6.2-8.55"/><polyline points="21 3 21 9 15 9"/>',
    wallet: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
    up: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    mega: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
  };
  var KINDS = {
    success: { icon: 'check', tone: 'green', label: 'Berhasil' }, error: { icon: 'x', tone: 'red', label: 'Gagal' },
    warning: { icon: 'warn', tone: 'orange', label: 'Perhatian' }, info: { icon: 'info', tone: 'blue', label: 'Info' },
    order_created: { icon: 'cart', tone: 'blue', label: 'Pesanan dibuat' }, order_processing: { icon: 'spin', tone: 'blue', label: 'Pesanan diproses' },
    order_completed: { icon: 'check', tone: 'green', label: 'Pesanan selesai' }, order_partial: { icon: 'warn', tone: 'orange', label: 'Pesanan sebagian' },
    order_failed: { icon: 'x', tone: 'red', label: 'Pesanan gagal' }, deposit_success: { icon: 'wallet', tone: 'green', label: 'Deposit berhasil' },
    balance_up: { icon: 'up', tone: 'green', label: 'Saldo bertambah' }, promo: { icon: 'tag', tone: 'orange', label: 'Promo' },
    announcement: { icon: 'mega', tone: 'blue', label: 'Pengumuman' }, admin_message: { icon: 'mega', tone: 'orange', label: 'Pesan dari admin' }, account: { icon: 'user', tone: 'blue', label: 'Akun' }
  };
  function meta(kind) { return KINDS[kind] || KINDS.info; }
  function icon(kind) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'nt-ic'); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.innerHTML = I[meta(kind).icon] || I.info; // konstanta internal, bukan input pengguna
    return s;
  }

  /* ---------- Pengaturan dari server (jenis yang dimatikan Owner) ---------- */
  var disabled = [];
  function allowed(kind) { return disabled.indexOf(kind) < 0; }

  function normalize(o) {
    o = o || {};
    var kind = KINDS[o.kind] ? o.kind : (KINDS[o.type] ? o.type : 'info');
    var type = o.type || (kind === 'error' || kind === 'order_failed' ? 'error' : kind === 'warning' || kind === 'order_partial' ? 'warning' : 'info');
    var ms = o.ms === undefined ? null : Number(o.ms);
    return {
      kind: kind, type: type, title: clip(o.title, 90), message: clip(o.message, 620), href: /^#[a-z0-9\-\/:_]+$/i.test(o.href || '') ? o.href : '',
      hrefLabel: clip(o.hrefLabel || 'Lihat', 24), endsAt: o.endsAt || null, ms: ms, bell: !!o.bell, at: Date.now()
    };
  }
  function bell(n) { var u = UI(); if (u.addNotification) try { u.addNotification(n.type === 'error' ? 'error' : n.type === 'warning' ? 'warning' : n.kind === 'info' ? 'info' : 'success', n.title, n.message); } catch (e) { /* abaikan */ } }

  /* =========================================================
     MODE LITE: toast sederhana
     ========================================================= */
  var toastBox = null;
  function ensureToastBox() {
    if (toastBox && toastBox.parentNode) return toastBox;
    toastBox = h('div', 'nt-toasts'); toastBox.setAttribute('aria-live', 'polite'); document.body.appendChild(toastBox); return toastBox;
  }
  function liteShow(n) {
    var box = ensureToastBox(), m = meta(n.kind);
    while (box.children.length >= 3) box.removeChild(box.firstElementChild);
    var el = h('div', 'nt-toast nt-toast--' + m.tone); el.setAttribute('role', n.type === 'error' ? 'alert' : 'status');
    var ic = h('span', 'nt-toast__ic'); add(ic, icon(n.kind));
    var body = h('div', 'nt-toast__body'); add(body, h('strong', null, n.title));
    if (n.message) add(body, h('span', null, n.message));
    var x = h('button', 'nt-toast__x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Tutup notifikasi');
    add(el, ic, body); if (n.href) { var a = h('a', 'nt-toast__go', n.hrefLabel); a.href = n.href; add(el, a); } add(el, x); box.appendChild(el);
    var done = function () {
      if (!el.parentNode || el.classList.contains('is-out')) return;
      var calm = false; try { calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* abaikan */ }
      if (calm) { el.parentNode.removeChild(el); return; }
      el.classList.add('is-out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 230);   // keluar mengecil, lalu ruang dirapikan
    };
    x.addEventListener('click', done);
    var ms = n.ms == null ? (n.type === 'error' ? 6000 : 4000) : n.ms;
    if (ms > 0) setTimeout(done, ms);
  }

  /* =========================================================
     MODE PRO: Dynamic Island
     ========================================================= */
  var isl = null, queue = [], cur = null, timer = null, tickTimer = null, state = 'hidden';
  var MAXQ = 12;
  function build() {
    if (isl) return isl;
    var wrap = h('div', 'isl-root'); wrap.setAttribute('aria-live', 'polite');
    var el = h('div', 'isl'); el.setAttribute('data-state', 'hidden'); el.hidden = false;
    var main = h('button', 'isl__main'); main.type = 'button'; main.setAttribute('aria-label', 'Notifikasi. Ketuk untuk detail');
    var ic = h('span', 'isl__ic'), txt = h('span', 'isl__txt'), count = h('span', 'isl__count');
    add(txt, h('strong', 'isl__title'), h('span', 'isl__desc'));
    add(main, ic, txt, count);
    var det = h('div', 'isl__detail'), inner = h('div', 'isl__detail-in');
    add(inner, h('p', 'isl__body'), h('p', 'isl__timer'));
    var act = h('div', 'isl__actions'), go = h('a', 'isl__go'), close = h('button', 'isl__close', 'Tutup'); close.type = 'button';
    add(act, go, close); add(inner, act); add(det, inner);
    add(el, main, det); add(wrap, el); document.body.appendChild(wrap);
    main.addEventListener('click', function () { if (state === 'expanded') collapse(); else if (cur) expand(); });
    close.addEventListener('click', function () { collapse(true); });
    go.addEventListener('click', function () { setTimeout(function () { collapse(true); }, 0); });
    isl = el; return el;
  }
  function q(sel) { return isl.querySelector(sel); }
  function setState(s) { state = s; isl.setAttribute('data-state', s); }
  function fill(n) {
    var m = meta(n.kind);
    isl.className = 'isl isl--' + m.tone;
    var ic = q('.isl__ic'); clr(ic); add(ic, icon(n.kind));
    q('.isl__title').textContent = n.title; q('.isl__desc').textContent = n.message;
    q('.isl__body').textContent = n.message || m.label;
    var go = q('.isl__go'); if (n.href) { go.hidden = false; go.href = n.href; go.textContent = n.hrefLabel; } else { go.hidden = true; go.removeAttribute('href'); }
    isl.setAttribute('role', n.type === 'error' ? 'alert' : 'status');
    updateTimer(); updateCount();
  }
  function updateCount() { var c = q('.isl__count'); c.textContent = queue.length ? '+' + queue.length : ''; c.hidden = !queue.length; }
  function fmtLeft(ms) {
    if (ms <= 0) return 'Promo berakhir';
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
    return 'Berakhir dalam ' + (d ? d + ' hari ' : '') + (d || hh ? hh + ' jam ' : '') + mm + ' mnt' + (d ? '' : ' ' + ss + ' dtk');
  }
  function updateTimer() {
    var t = q('.isl__timer'); if (!cur || !cur.endsAt) { t.hidden = true; t.textContent = ''; return; }
    var end = new Date(cur.endsAt).getTime(); if (isNaN(end)) { t.hidden = true; return; }
    t.hidden = false; t.textContent = fmtLeft(end - Date.now());
  }
  function clearTimers() { clearTimeout(timer); timer = null; }
  function next() {
    clearTimers();
    if (!queue.length) { cur = null; setState('hidden'); return; }
    cur = queue.shift(); fill(cur);
    if (state === 'hidden') { setState('mini'); timer = setTimeout(function () { setState('compact'); schedule(); }, 60); }
    else { setState('compact'); schedule(); }
  }
  function schedule() {
    clearTimers();
    var ms = cur && cur.ms != null ? cur.ms : (cur && cur.type === 'error' ? 6500 : 4500);
    if (ms > 0) timer = setTimeout(function () { collapse(); }, ms);
  }
  function expand() { clearTimers(); setState('expanded'); updateTimer(); clearInterval(tickTimer); tickTimer = setInterval(updateTimer, 1000); }
  function collapse(force) {
    clearInterval(tickTimer); clearTimers();
    if (!isl) return;
    setState('mini');
    timer = setTimeout(next, force && !queue.length ? 380 : 420);
  }
  function proShow(n) {
    build();
    if (n.endsAt && !n.ms) n.ms = 7000;
    if (queue.length >= MAXQ) { var i = queue.findIndex(function (x) { return x.type !== 'error'; }); queue.splice(i < 0 ? 0 : i, 1); }
    if (n.type === 'error' && state !== 'hidden' && state !== 'expanded' && cur && cur.type !== 'error') { queue.unshift(cur); queue.unshift(n); next(); return; }
    if (n.type === 'error' && queue.length) queue.unshift(n); else queue.push(n);
    if (state === 'hidden') next(); else updateCount();
  }
  function hideIsland() {
    clearTimers(); clearInterval(tickTimer);
    var rest = queue.slice(); queue = [];
    if (cur && state !== 'hidden') rest.unshift(cur);
    cur = null; if (isl) setState('hidden');
    return rest;
  }

  /* ---------- Pintu utama ---------- */
  function show(o) {
    var n = normalize(o);
    if (!n.title) return;
    if (!allowed(n.kind) && n.kind !== 'error') return;
    if (n.bell) bell(n);
    if (isLite()) liteShow(n); else proShow(n);
  }

  // Mode diganti: tampilan ikut berubah langsung tanpa memuat ulang halaman.
  function onMode() {
    if (isLite()) { hideIsland().slice(0, 3).forEach(liteShow); }
    else if (toastBox) { clr(toastBox); }
  }
  try { new MutationObserver(function (ml) { for (var i = 0; i < ml.length; i++) if (ml[i].attributeName === 'class') { var l = isLite(); if (l !== onMode._l) { onMode._l = l; onMode(); } } }).observe(root, { attributes: true }); onMode._l = isLite(); } catch (e) { /* tanpa observer: tetap benar pada notifikasi berikutnya */ }

  /* =========================================================
     FEED NYATA DARI SERVER
     ========================================================= */
  var POLL = 45000, pollT = null, busy = false, fails = 0;
  function uid() { var u = UI(); return (u.userKey && u.userKey()) || ''; }
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
  var memSince = {}, memSeen = {};
  function getSince(u) { return lsGet('ba_ntf_since:' + u) || memSince[u] || null; }
  function setSince(u, v) { memSince[u] = v; lsSet('ba_ntf_since:' + u, v); }
  function getSeen(u) { try { return JSON.parse(lsGet('ba_ntf_seen:' + u) || 'null') || memSeen[u] || []; } catch (e) { return memSeen[u] || []; } }
  function setSeen(u, a) { memSeen[u] = a; lsSet('ba_ntf_seen:' + u, JSON.stringify(a.slice(-80))); }

  function poll() {
    var u = UI(), user = uid();
    if (!user || !u.loggedIn || !u.loggedIn() || busy || !B().siteRpc) return;
    if (document.hidden) return;
    busy = true;
    loadInbox();
    var since = getSince(user);
    B().siteRpc('my_notification_feed', { p_since: since }).then(function (d) {
      fails = 0; d = d || {};
      disabled = Array.isArray(d.disabled) ? d.disabled : disabled;
      var seen = getSeen(user), ev = Array.isArray(d.events) ? d.events : [];
      ev.forEach(function (e) {
        if (!e || !e.id || seen.indexOf(e.id) >= 0) return;
        seen.push(e.id);
        if (e.kind === 'announcement' || e.kind === 'promo') annT = 0;
        show({ kind: e.kind, title: e.title, message: e.body, href: e.href, endsAt: e.ends_at, bell: !(e.kind === 'announcement' || e.kind === 'promo'), hrefLabel: e.cta_label ? e.cta_label : e.href === '#orders' ? 'Lihat pesanan' : e.href === '#transactions' ? 'Lihat riwayat' : 'Lihat' });
      });
      setSeen(user, seen);
      if (!annT) loadInbox(true);
      if (d.now) { var t = new Date(d.now).getTime(); if (!isNaN(t)) setSince(user, new Date(t - 5000).toISOString()); }
    }).catch(function () { fails++; }).then(function () { busy = false; });
  }
  var annT = 0;
  function loadInbox(force) {
    var u = UI(), user = uid();
    if (!user || !u.loggedIn || !u.loggedIn() || !B().siteRpc || !u.setServerNotifications) return;
    if (!force && Date.now() - annT < 120000) return;
    annT = Date.now();
    B().siteRpc('my_active_announcements').then(function (list) { u.setServerNotifications(Array.isArray(list) ? list : []); }).catch(function () { annT = 0; });
  }
  function start() {
    if (pollT) return;
    pollT = setInterval(function () { if (fails < 5 || Math.random() < 0.2) poll(); }, POLL);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
    setTimeout(poll, 2500);
  }
  // Mulai begitu pengguna login (cek ringan tiap beberapa detik sampai sesi ada)
  var boot = setInterval(function () { var u = UI(); if (u.loggedIn && u.loggedIn() && uid()) { poll(); start(); clearInterval(boot); } }, 2000);
  window.addEventListener('hashchange', function () { var u = UI(); if (u.loggedIn && u.loggedIn() && uid()) start(); });

  /* =========================================================
     PANEL OWNER: pengaturan notifikasi + kirim pengumuman
     ========================================================= */
  var TYPE_LABEL = {
    order_created: 'Pesanan berhasil dibuat', order_processing: 'Pesanan sedang diproses', order_completed: 'Pesanan selesai', order_partial: 'Pesanan selesai sebagian',
    order_failed: 'Pesanan gagal / dibatalkan', deposit_success: 'Deposit berhasil', balance_up: 'Saldo bertambah', promo: 'Promo dari admin',
    announcement: 'Pengumuman dari admin', account: 'Aktivitas akun'
  };
  var TARGET = { all: 'Semua pengguna', customer: 'Pelanggan saja', staff: 'Staf dan Owner' };
  function fdate(v) { var d = new Date(v); return isNaN(d) ? '-' : new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(/\./g, ':'); }
  function toastU(k, t, m) { var T = UI().Toast; if (T && T[k]) T[k](t, m); }
  function btn(label, cls) { var b = h('button', 'btn ' + (cls || 'btn--ghost') + ' btn--sm', label); b.type = 'button'; return b; }
  function field(label, el) { var l = h('label', 'nt-field'); add(l, h('span', 'nt-field__l', label), el); return l; }

  function admin(v) {
    clr(v.body);
    v.sub.textContent = 'Atur jenis notifikasi dan kirim pengumuman ke pengguna (Owner).';
    var holder = h('div', 'nt-admin'); add(v.body, holder);
    function load() {
      clr(holder); add(holder, h('p', 'muted', 'Memuat...'));
      B().siteRpc('admin_notify_overview').then(paint).catch(function (e) { clr(holder); add(holder, h('p', 'muted', (e && e.message) || 'Tidak dapat dimuat.')); });
    }
    function paint(d) {
      clr(holder);
      /* 1. jenis notifikasi */
      var c1 = h('section', 'card nt-card'); add(c1, h('h3', 'nt-h', 'Jenis Notifikasi'), h('p', 'muted nt-hint', 'Matikan jenis yang tidak ingin dikirim ke pelanggan. Pesan error sistem tetap selalu tampil.'));
      var sw = {};
      (d.kinds || []).forEach(function (k) {
        var row = h('label', 'nt-sw'), cb = h('input'); cb.type = 'checkbox'; cb.checked = (d.disabled || []).indexOf(k) < 0; cb.setAttribute('data-kind', k); sw[k] = cb;
        add(row, add(h('span', 'nt-sw__t'), icon(k), h('span', null, TYPE_LABEL[k] || k)), cb); add(c1, row);
      });
      var save = btn('Simpan Pengaturan', 'btn--primary');
      save.addEventListener('click', function () {
        var off = Object.keys(sw).filter(function (k) { return !sw[k].checked; });
        save.disabled = true;
        B().siteRpc('admin_notify_save_types', { p_disabled: off }).then(function () { toastU('success', 'Tersimpan', 'Pengaturan notifikasi diperbarui.'); save.disabled = false; })
          .catch(function (e) { save.disabled = false; toastU('error', 'Gagal', (e && e.message) || 'Tidak dapat menyimpan.'); });
      });
      add(c1, add(h('div', 'nt-actions'), save)); add(holder, c1);

      /* 2. kirim pengumuman */
      var c2 = h('section', 'card nt-card'); add(c2, h('h3', 'nt-h', 'Kirim Pengumuman'));
      var kind = h('select', 'input'); [['announcement', 'Pengumuman'], ['promo', 'Promo']].forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; kind.appendChild(op); });
      var target = h('select', 'input'); Object.keys(TARGET).forEach(function (k) { var op = h('option', null, TARGET[k]); op.value = k; target.appendChild(op); });
      var title = h('input', 'input'); title.type = 'text'; title.maxLength = 80; title.placeholder = 'Judul singkat';
      var body = h('textarea', 'input'); body.rows = 4; body.maxLength = 600; body.placeholder = 'Isi pengumuman (maks. 600 karakter)';
      var ctaDest = h('select', 'input'); [['', 'Tanpa tombol'], ['#order', 'Buat Pesanan'], ['#deposit', 'Deposit'], ['#orders', 'Riwayat Pesanan'], ['#referral', 'Referal'], ['#voucher', 'Tukar Voucher'], ['#faq', 'Pertanyaan Umum']].forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; ctaDest.appendChild(op); });
      var ctaLab = h('input', 'input'); ctaLab.type = 'text'; ctaLab.maxLength = 24; ctaLab.placeholder = 'Teks tombol, mis. Pesan Sekarang';
      var ends = h('input', 'input'); ends.type = 'datetime-local';
      var err = h('p', 'nt-err'); err.setAttribute('role', 'alert');
      var grid = h('div', 'nt-grid'); add(grid, field('Jenis', kind), field('Penerima', target), field('Judul', title), field('Berakhir (opsional, untuk hitung mundur promo)', ends), field('Tombol ke halaman', ctaDest), field('Teks tombol', ctaLab));
      var send = btn('Kirim Sekarang', 'btn--primary'), prev = btn('Pratinjau');
      prev.addEventListener('click', function () { if (title.value.trim().length >= 3) show({ kind: kind.value, title: title.value.trim(), message: body.value.trim(), href: ctaDest.value, hrefLabel: ctaLab.value.trim() || 'Lihat', endsAt: ends.value ? new Date(ends.value).toISOString() : null, ms: 6000 }); else err.textContent = 'Isi judul minimal 3 karakter.'; });
      send.addEventListener('click', function () {
        err.textContent = '';
        var t = title.value.trim();
        if (t.length < 3 || t.length > 80) { err.textContent = 'Judul 3-80 karakter.'; return; }
        var e = ends.value ? new Date(ends.value) : null;
        if (ctaDest.value && !ctaLab.value.trim()) { err.textContent = 'Isi teks tombol (maks. 24 karakter).'; return; }
        if (e && (isNaN(e) || e.getTime() <= Date.now())) { err.textContent = 'Waktu berakhir harus di masa depan.'; return; }
        send.disabled = true;
        B().siteRpc('admin_announcement_send', { p_kind: kind.value, p_title: t, p_body: body.value.trim(), p_target: target.value, p_ends_at: e ? e.toISOString() : null, p_cta_label: ctaDest.value ? ctaLab.value.trim() : null, p_cta_href: ctaDest.value || null })
          .then(function () { toastU('success', 'Terkirim', 'Pengumuman akan muncul di perangkat pengguna dalam waktu singkat.'); load(); })
          .catch(function (er) { send.disabled = false; err.textContent = (er && er.message) || 'Gagal mengirim.'; });
      });
      add(c2, grid, field('Isi', body), err, add(h('div', 'nt-actions'), send, prev)); add(holder, c2);

      /* 3. riwayat */
      var c3 = h('section', 'card nt-card'); add(c3, h('h3', 'nt-h', 'Riwayat Pengumuman'));
      if (!(d.announcements || []).length) add(c3, h('p', 'muted', 'Belum ada pengumuman terkirim.'));
      (d.announcements || []).forEach(function (a) {
        var r = h('div', 'nt-row' + (a.is_active ? '' : ' is-off'));
        var info = h('div', 'nt-row__i');
        add(info, h('strong', null, (a.kind === 'promo' ? '[Promo] ' : '') + a.title), h('span', 'muted', a.body || ''),
          h('span', 'nt-row__m', fdate(a.created_at) + ' • ' + TARGET[a.target] + ' (' + a.audience + ' pengguna)' + (a.ends_at ? ' • berakhir ' + fdate(a.ends_at) : '')));
        var tg = btn(a.is_active ? 'Nonaktifkan' : 'Aktifkan');
        tg.addEventListener('click', function () { tg.disabled = true; B().siteRpc('admin_announcement_toggle', { p_id: a.id, p_active: !a.is_active }).then(load).catch(function (e) { tg.disabled = false; toastU('error', 'Gagal', (e && e.message) || ''); }); });
        add(r, info, tg); add(c3, r);
      });
      add(holder, c3);
    }
    load();
  }


  /* =========================================================
     PANEL ADMIN: pesan template ke pelanggan (pesanan error / dibatalkan)
     Pesan masuk ke menu notifikasi pelanggan lewat feed server.
     ========================================================= */
  var ST_LABEL = { failed: 'Gagal / error', cancelled: 'Dibatalkan', partial: 'Partial' };
  function adminMsg(v) {
    clr(v.body);
    v.sub.textContent = 'Kabari pelanggan lewat notifikasi memakai template teks, misalnya saat pesanan error atau dibatalkan.';
    var holder = h('div', 'nt-admin'); add(v.body, holder);
    var st = { orders: [], tpls: [], order: null, raw: '', rawTitle: '' };
    var selStatus = h('select', 'input'); [['', 'Semua (gagal, batal, partial)'], ['failed', 'Gagal / error'], ['cancelled', 'Dibatalkan'], ['partial', 'Partial']].forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; selStatus.appendChild(op); });
    var qIn = h('input', 'input'); qIn.type = 'search'; qIn.placeholder = 'Cari ID pesanan atau nama pelanggan'; qIn.autocomplete = 'off';
    var list = h('div', 'nt-list');
    var tplSel = h('select', 'input'), tTitle = h('input', 'input'), tBody = h('textarea', 'input'), count = h('span', 'muted nt-hint');
    tTitle.type = 'text'; tTitle.maxLength = 80; tTitle.placeholder = 'Judul pesan'; tBody.rows = 5; tBody.maxLength = 300; tBody.placeholder = 'Isi pesan (maks. 300 karakter)';
    var who = h('p', 'nt-hint muted', 'Pilih pesanan dulu.'), err = h('p', 'nt-err'); err.setAttribute('role', 'alert');
    var hist = h('div', 'nt-list');

    function resolve(t) {
      var o = st.order || {};
      return String(t || '').replace(/\{nama\}/g, o.nama || 'Pelanggan').replace(/\{id_pesanan\}/g, o.short ? '#' + o.short : '').replace(/\{layanan\}/g, o.layanan || 'layanan');
    }
    function applyTpl() {
      var t = st.tpls.filter(function (x) { return x.id === tplSel.value; })[0];
      if (t) { st.raw = t.body; st.rawTitle = t.title; } else { st.raw = ''; st.rawTitle = ''; }
      if (t) { tTitle.value = resolve(st.rawTitle); tBody.value = resolve(st.raw); }
      upd();
    }
    function upd() { count.textContent = tBody.value.length + '/300 karakter'; }
    tBody.addEventListener('input', upd);
    tplSel.addEventListener('change', applyTpl);

    function drawOrders() {
      clr(list);
      if (!st.orders.length) { add(list, h('p', 'muted', 'Tidak ada pesanan bermasalah yang cocok.')); return; }
      st.orders.forEach(function (o) {
        var r = h('button', 'nt-row nt-pick' + (st.order && st.order.id === o.id ? ' is-on' : '')); r.type = 'button';
        var info = h('div', 'nt-row__i');
        add(info, h('strong', null, '#' + o.short + ' • ' + (ST_LABEL[o.status] || o.status)), h('span', 'muted', o.layanan + ' • ' + o.qty),
          h('span', 'nt-row__m', o.nama + (o.username ? ' (@' + o.username + ')' : '') + ' • ' + fdate(o.at)));
        add(r, info);
        r.addEventListener('click', function () {
          st.order = o; who.textContent = 'Penerima: ' + o.nama + ' • Pesanan #' + o.short; drawOrders();
          if (tplSel.value) applyTpl(); else if (!tTitle.value && !tBody.value) { upd(); }
          else if (st.raw) { tTitle.value = resolve(st.rawTitle); tBody.value = resolve(st.raw); upd(); }
        });
        add(list, r);
      });
    }
    function loadOrders() {
      clr(list); add(list, h('p', 'muted', 'Memuat...'));
      B().siteRpc('admin_msg_orders', { p_status: selStatus.value || null, p_q: qIn.value.trim() || null })
        .then(function (d) { st.orders = d || []; drawOrders(); })
        .catch(function (e) { clr(list); add(list, h('p', 'muted', (e && e.message) || 'Tidak dapat dimuat.')); });
    }
    function loadTpls(keep) {
      B().siteRpc('admin_msg_templates').then(function (d) {
        st.tpls = d || []; var cur = keep || tplSel.value; clr(tplSel);
        var op0 = h('option', null, 'Tulis sendiri (tanpa template)'); op0.value = ''; tplSel.appendChild(op0);
        st.tpls.forEach(function (t) { var op = h('option', null, t.name); op.value = t.id; tplSel.appendChild(op); });
        if (cur && st.tpls.some(function (t) { return t.id === cur; })) tplSel.value = cur;
      }).catch(function () {});
    }
    function loadHist() {
      B().siteRpc('admin_message_history').then(function (d) {
        clr(hist); if (!(d || []).length) { add(hist, h('p', 'muted', 'Belum ada pesan terkirim.')); return; }
        d.forEach(function (m) {
          var r = h('div', 'nt-row'), info = h('div', 'nt-row__i');
          add(info, h('strong', null, m.title), h('span', 'muted', m.body), h('span', 'nt-row__m', fdate(m.at) + ' • untuk ' + m.untuk + (m.order ? ' • #' + m.order : '')));
          add(r, info); add(hist, r);
        });
      }).catch(function () { clr(hist); });
    }

    /* kartu 1: pilih pesanan */
    var c1 = h('section', 'card nt-card'); add(c1, h('h3', 'nt-h', '1. Pilih Pesanan'));
    var g1 = h('div', 'nt-grid'); add(g1, field('Status', selStatus), field('Cari', qIn));
    var go = btn('Cari', 'btn--primary'); go.addEventListener('click', loadOrders);
    qIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); loadOrders(); } });
    selStatus.addEventListener('change', loadOrders);
    add(c1, g1, add(h('div', 'nt-actions'), go), list); add(holder, c1);

    /* kartu 2: template + kirim */
    var c2 = h('section', 'card nt-card'); add(c2, h('h3', 'nt-h', '2. Pilih Template & Kirim'));
    add(c2, h('p', 'muted nt-hint', 'Kode {nama}, {id_pesanan}, {layanan} otomatis diganti sesuai pesanan yang dipilih. Teks boleh diubah sebelum dikirim.'), who);
    add(c2, field('Template', tplSel), field('Judul', tTitle), field('Isi pesan', tBody), count, err);
    var send = btn('Kirim ke Pelanggan', 'btn--primary'), saveNew = btn('Simpan sebagai template baru'), upTpl = btn('Perbarui template ini'), delTpl = btn('Hapus template');
    send.addEventListener('click', function () {
      err.textContent = '';
      if (!st.order) { err.textContent = 'Pilih pesanan dulu.'; return; }
      var t = tTitle.value.trim(), b = tBody.value.trim();
      if (t.length < 3 || t.length > 80) { err.textContent = 'Judul 3-80 karakter.'; return; }
      if (b.length < 3 || b.length > 300) { err.textContent = 'Isi pesan 3-300 karakter.'; return; }
      send.disabled = true;
      B().siteRpc('admin_message_send', { p_user_id: st.order.user_id, p_order_id: st.order.id, p_title: t, p_body: b })
        .then(function () { send.disabled = false; toastU('success', 'Terkirim', 'Pesan masuk ke notifikasi ' + st.order.nama + '.'); loadHist(); })
        .catch(function (e) { send.disabled = false; err.textContent = (e && e.message) || 'Gagal mengirim.'; });
    });
    function saveTpl(id) {
      err.textContent = '';
      var name = id ? (st.tpls.filter(function (x) { return x.id === id; })[0] || {}).name : window.prompt('Nama template (3-60 karakter):');
      if (!name) return;
      // simpan teks mentah dengan kode {nama} dll. Jika teks sudah berisi nama asli, owner mengedit manual.
      B().siteRpc('admin_msg_template_save', { p_id: id || null, p_name: name, p_title: tTitle.value.trim(), p_body: tBody.value.trim() })
        .then(function (nid) { toastU('success', 'Tersimpan', 'Template diperbarui.'); loadTpls(nid); })
        .catch(function (e) { err.textContent = (e && e.message) || 'Gagal menyimpan (hanya Owner).'; });
    }
    saveNew.addEventListener('click', function () { saveTpl(null); });
    upTpl.addEventListener('click', function () { if (!tplSel.value) { err.textContent = 'Pilih template dulu.'; return; } saveTpl(tplSel.value); });
    delTpl.addEventListener('click', function () {
      if (!tplSel.value) { err.textContent = 'Pilih template dulu.'; return; }
      if (!window.confirm('Hapus template ini?')) return;
      B().siteRpc('admin_msg_template_delete', { p_id: tplSel.value }).then(function () { tplSel.value = ''; loadTpls(''); }).catch(function (e) { err.textContent = (e && e.message) || 'Gagal menghapus (hanya Owner).'; });
    });
    add(c2, add(h('div', 'nt-actions'), send), h('p', 'muted nt-hint', 'Kelola template (khusus Owner):'), add(h('div', 'nt-actions'), saveNew, upTpl, delTpl)); add(holder, c2);

    var c3 = h('section', 'card nt-card'); add(c3, h('h3', 'nt-h', 'Riwayat Pesan Terkirim'), hist); add(holder, c3);
    loadTpls(''); loadOrders(); loadHist(); upd();
  }

  window.BoostAjaNotify = { show: show, admin: admin, adminMsg: adminMsg, poll: poll, _kinds: KINDS, _state: function () { return { state: state, queue: queue.length, lite: isLite() }; } };
})();
