/* BoostAja.ID - Interactive Onboarding
   Panduan langkah demi langkah dengan overlay penyorot. Isi langkah, urutan, dan status aktif diatur Owner (tabel onboarding_steps).
   Progres tiap pelanggan disimpan di server (onboarding_progress, hanya milik sendiri lewat RPC). Yang sudah selesai/dilewati tidak muncul otomatis lagi.
   Target sorotan memakai daftar kunci tetap (bukan selector bebas dari database). Semua teks dipasang dengan textContent. */
(function () {
  'use strict';
  var B = function () { return window.BoostAjaBackend || {}; };
  var UI = function () { return window.BoostAjaUI || {}; };
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function q(s) { return document.querySelector(s); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function toast(k, t, m) { var T = UI().Toast; if (T && T.notify) T.notify(k, t, m); else if (T && T.info) T.info(t, m); }
  function seen(e) { if (!e) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight + 4000; }

  var TOPICS = [['dashboard', 'Dashboard'], ['deposit', 'Deposit dan saldo'], ['order', 'Cara memesan'], ['status', 'Status pesanan'], ['history', 'Riwayat transaksi'], ['notif', 'Notifikasi'], ['support', 'Bantuan']];
  var cfg = null, cfgUser = '', loading = null, run = null;

  /* ---------- Target sorotan ---------- */
  function field(sel) { var e = q(sel); return e ? (e.closest('.field') || e) : null; }
  function side(name) { return q('#sidebar .nav-link[data-nav="' + name + '"]'); }
  var TARGETS = {
    dashboard: function () { return q('#view-dashboard .page__head') || q('#view-dashboard'); },
    balance: function () { return q('#topbar'); },
    deposit_nav: function () { var b = q('.bottom-nav__link[data-nav="deposit"]'); return seen(b) ? b : side('deposit'); },
    order_form: function () { return q('#form-order'); },
    order_service: function () { return field('#order-service'); },
    order_target: function () { return field('#order-target'); },
    orders_nav: function () { return side('orders'); },
    history_nav: function () { return side('transactions'); },
    bell: function () { return q('[data-action="toggle-notif"]'); },
    support_nav: function () { return side('tickets'); }
  };
  var SIDEBAR = { orders_nav: 1, history_nav: 1, support_nav: 1, deposit_nav: 1 };

  /* ---------- Data & progres ---------- */
  function userKey() { return UI().userKey ? UI().userKey() : ''; }
  function loadCfg(force) {
    var u = userKey(); if (!u || !B().siteRpc) return Promise.resolve(null);
    if (!force && cfg && cfgUser === u) return Promise.resolve(cfg);
    if (loading) return loading;
    loading = B().siteRpc('my_onboarding').then(function (d) { cfg = d || null; cfgUser = u; loading = null; return cfg; }).catch(function () { loading = null; return null; });
    return loading;
  }
  function save(status, step, topic) {
    if (!B().siteRpc) return;
    B().siteRpc('onboarding_save', { p_status: status, p_step: step || null, p_topic: topic || null }).catch(function () { /* progres hanya tambahan */ });
  }

  /* ---------- Overlay ---------- */
  var root = null, spot, card, ttl, body, bar, barLbl, bPrev, bNext, bSkip, rafId = 0;
  function build() {
    if (root) return;
    root = h('div', 'ob-root'); root.hidden = true;
    spot = h('div', 'ob-spot');
    card = h('div', 'ob-card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite'); card.setAttribute('aria-label', 'Panduan interaktif');
    var top = h('div', 'ob-card__top');
    barLbl = h('span', 'ob-lbl'); bSkip = h('button', 'ob-skip', 'Lewati'); bSkip.type = 'button';
    add(top, barLbl, bSkip);
    var track = h('div', 'ob-track'); bar = h('div', 'ob-bar'); add(track, bar);
    ttl = h('h3', 'ob-title'); body = h('p', 'ob-body');
    var act = h('div', 'ob-act'); bPrev = h('button', 'btn btn--ghost btn--sm', 'Sebelumnya'); bPrev.type = 'button'; bNext = h('button', 'btn btn--primary btn--sm', 'Berikutnya'); bNext.type = 'button';
    add(act, bPrev, bNext); add(card, top, track, ttl, body, act); add(root, spot, card); document.body.appendChild(root);
    bPrev.addEventListener('click', function () { go(run.i - 1); });
    bNext.addEventListener('click', function () { if (run.i >= run.steps.length - 1) finish(); else go(run.i + 1); });
    bSkip.addEventListener('click', skip);
    document.addEventListener('keydown', function (e) { if (run && e.key === 'Escape') skip(); });
    window.addEventListener('resize', schedule); window.addEventListener('scroll', schedule, true);
  }
  function schedule() { if (!run || rafId) return; rafId = requestAnimationFrame(function () { rafId = 0; place(); }); }
  function place() {
    if (!run || !root || root.hidden) return;
    var el = run.el, pad = 8, cw = card.offsetWidth, ch = card.offsetHeight, vw = innerWidth, vh = innerHeight;
    if (el && seen(el)) {
      var r = el.getBoundingClientRect();
      spot.style.cssText = 'top:' + (r.top - pad) + 'px;left:' + (r.left - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px;border-radius:16px';
      if (vw <= 600) { card.style.left = '12px'; card.style.right = '12px'; card.style.width = 'auto'; var mid = r.top + r.height / 2; if (mid > vh * 0.55) { card.style.top = 'calc(12px + env(safe-area-inset-top))'; card.style.bottom = 'auto'; } else { card.style.bottom = 'calc(12px + env(safe-area-inset-bottom))'; card.style.top = 'auto'; } }
      else {
        card.style.right = 'auto'; card.style.width = '';
        var left = Math.min(Math.max(12, r.left), vw - cw - 12), top = r.bottom + 14 + ch < vh ? r.bottom + 14 : (r.top - 14 - ch > 0 ? r.top - 14 - ch : Math.max(12, (vh - ch) / 2));
        card.style.left = left + 'px'; card.style.top = top + 'px'; card.style.bottom = 'auto';
      }
    } else {
      spot.style.cssText = 'top:50%;left:50%;width:0;height:0;border-radius:50%';
      card.style.right = 'auto'; card.style.bottom = 'auto'; card.style.width = ''; card.style.left = Math.max(12, (vw - Math.min(cw, vw - 24)) / 2) + 'px'; card.style.top = Math.max(12, (vh - ch) / 2) + 'px';
      if (vw <= 600) { card.style.left = '12px'; card.style.right = '12px'; card.style.width = 'auto'; }
    }
  }
  function hash() { return String(location.hash || '').replace(/^#/, '').split('/')[0].split('?')[0]; }
  async function resolve(step) {
    if (step.route && hash() !== step.route) { location.hash = step.route; await wait(520); }
    var fn = TARGETS[step.target]; if (!fn) return null;
    var el = null;
    for (var i = 0; i < 18; i++) {
      el = fn();
      if (SIDEBAR[step.target] && el && !seen(el) && !run.sideOpen && UI().openMenu) { UI().openMenu(); run.sideOpen = true; await wait(380); el = fn(); }
      if (el && seen(el)) break; el = null; await wait(120);
    }
    if (el) { try { el.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (e) { /* abaikan */ } await wait(80); }
    return el;
  }
  async function go(i) {
    if (!run) return; var token = ++run.token;
    i = Math.max(0, Math.min(i, run.steps.length - 1));
    if (run.sideOpen && UI().closeMenu && !SIDEBAR[run.steps[i].target]) { UI().closeMenu(); run.sideOpen = false; await wait(250); }
    run.i = i; var s = run.steps[i];
    card.classList.add('is-swap');
    var el = await resolve(s); if (!run || token !== run.token) return;
    run.el = el;
    var n = run.steps.length, pct = Math.round((i + 1) / n * 100);
    ttl.textContent = s.title; body.textContent = s.body;
    barLbl.textContent = 'Langkah ' + (i + 1) + ' dari ' + n + ' • ' + pct + '%'; bar.style.width = pct + '%';
    bar.setAttribute('aria-valuenow', String(pct));
    bPrev.disabled = i === 0; bNext.textContent = i >= n - 1 ? 'Selesai' : 'Berikutnya';
    place(); card.classList.remove('is-swap'); place();
    if (run.main) save('in_progress', s.key);
    bNext.focus({ preventScroll: true });
  }
  function close() {
    if (!run) return; var r = run; run = null;
    if (r.sideOpen && UI().closeMenu) UI().closeMenu();
    if (root) { root.hidden = true; root.classList.remove('is-on'); }
  }
  function finish() {
    var r = run; if (!r) return; close();
    if (r.main) save('completed', r.steps[r.steps.length - 1].key); else save('completed', null, r.topic);
    if (cfg && r.main) cfg.progress = { status: 'completed' };
    toast('account', 'Panduan selesai', r.main ? 'Anda bisa mengulangnya kapan saja dari menu Profil.' : 'Panduan ini bisa diulang dari menu Profil.');
  }
  function skip() {
    var r = run; if (!r) return; var s = r.steps[r.i]; close();
    if (r.main) { save('skipped', s.key); if (cfg) cfg.progress = { status: 'skipped' }; toast('info', 'Panduan dilewati', 'Mulai lagi kapan saja dari menu Profil.'); }
  }

  /* ---------- Mulai ---------- */
  async function start(topic, from) {
    var c = await loadCfg(false);
    if (!c) { toast('error', 'Panduan belum tersedia', 'Silakan masuk atau coba lagi nanti.'); return false; }
    if (!c.enabled) { toast('info', 'Panduan dinonaktifkan', 'Admin sedang menonaktifkan panduan interaktif.'); return false; }
    var main = !topic || topic === 'main';
    var steps = (c.steps || []).filter(function (s) { return main || s.topic === topic; });
    if (!steps.length) { toast('info', 'Panduan tidak tersedia', 'Langkah untuk panduan ini sedang dinonaktifkan.'); return false; }
    build(); if (run) close();
    run = { steps: steps, i: 0, main: main, topic: main ? 'main' : topic, token: 0, el: null, sideOpen: false };
    root.hidden = false; requestAnimationFrame(function () { root.classList.add('is-on'); });
    var idx = 0; if (from) { var f = steps.findIndex(function (s) { return s.key === from; }); if (f > 0) idx = f; }
    await go(idx); return true;
  }
  function restart() { save('in_progress', 'welcome'); if (cfg) cfg.progress = { status: 'in_progress', last_step: 'welcome' }; return start('main'); }

  var autoDone = {};
  async function maybeAuto() {
    var u = userKey(); if (!u || autoDone[u] || run) return;
    autoDone[u] = true;
    var c = await loadCfg(true); if (!c || !c.enabled || !c.auto_start || !c.is_customer || !(c.steps || []).length) return;
    var p = c.progress; if (p && (p.status === 'completed' || p.status === 'skipped')) return;
    await wait(2600); if (!userKey() || run) return;
    start('main', p && p.last_step);
  }

  /* ---------- Kartu di halaman Profil ---------- */
  function mountProfile() {
    var host = q('#view-profile .page'); if (!host || q('#ob-profile')) return;
    var c = h('section', 'card panel-card ob-profile'); c.id = 'ob-profile';
    add(c, h('h3', null, 'Panduan Interaktif'), h('p', 'muted', 'Pelajari fitur BoostAja.ID langkah demi langkah. Pilih panduan lengkap atau satu topik saja.'));
    var main = h('button', 'btn btn--primary btn--sm', 'Mulai Panduan Ulang'); main.type = 'button'; main.setAttribute('data-ob-restart', '1');
    var row = h('div', 'ob-topics');
    TOPICS.forEach(function (t) { var b = h('button', 'chip', t[1]); b.type = 'button'; b.setAttribute('data-ob-topic', t[0]); row.appendChild(b); });
    add(c, main, row); host.appendChild(c);
    main.addEventListener('click', function () { restart(); });
    row.addEventListener('click', function (e) { var b = e.target.closest('[data-ob-topic]'); if (b) start(b.getAttribute('data-ob-topic')); });
  }

  /* ---------- Panel Owner ---------- */
  var TNAME = { welcome: 'Sambutan', dashboard: 'Dashboard', deposit: 'Deposit', order: 'Pemesanan', status: 'Status', history: 'Riwayat', notif: 'Notifikasi', support: 'Bantuan' };
  function admin(v) {
    clr(v.body); v.sub.textContent = 'Atur panduan pelanggan dan lihat statistik penggunaan (Owner).';
    var holder = h('div', 'ob-admin'); add(v.body, holder);
    function er(e) { return (e && e.message) || 'Terjadi kesalahan.'; }
    function load() {
      clr(holder); add(holder, h('p', 'muted', 'Memuat...'));
      Promise.all([B().siteRpc('admin_onboarding_overview'), B().siteRpc('admin_explorer_stats')]).then(function (r) { paint(r[0], r[1]); })
        .catch(function (e) { clr(holder); add(holder, h('p', 'muted', er(e))); });
    }
    function stat(l, val) { return add(h('div', 'ob-stat'), h('span', null, l), h('strong', null, String(val))); }
    function paint(o, ex) {
      clr(holder);
      var st = o.stats || {}, pct = st.customers ? Math.round(st.completed / st.customers * 100) : 0;
      var c0 = h('section', 'card ob-card2'); add(c0, h('h3', null, 'Statistik Onboarding'));
      var g0 = h('div', 'ob-stats'); add(g0, stat('Pelanggan', st.customers), stat('Selesai', st.completed), stat('Dilewati', st.skipped), stat('Sedang berjalan', st.in_progress), stat('Belum mulai', st.not_started), stat('Tingkat selesai', pct + '%')); add(c0, g0); add(holder, c0);

      var en = h('input'); en.type = 'checkbox'; en.checked = !!o.enabled; var au = h('input'); au.type = 'checkbox'; au.checked = !!o.auto_start;
      var c1 = h('section', 'card ob-card2'); add(c1, h('h3', null, 'Pengaturan Panduan'));
      add(c1, add(h('label', 'ob-sw'), h('span', null, 'Aktifkan onboarding'), en), add(h('label', 'ob-sw'), h('span', null, 'Tampil otomatis untuk pelanggan baru'), au));
      add(holder, c1);

      var rows = (o.steps || []).slice().sort(function (a, b) { return a.sort - b.sort; });
      var c2 = h('section', 'card ob-card2'); add(c2, h('h3', null, 'Langkah Panduan'), h('p', 'muted', 'Ubah teks, urutan, dan aktif/nonaktif tiap langkah. Gunakan tombol panah untuk mengatur urutan.'));
      var list = h('div', 'ob-steps'); add(c2, list);
      function drawRows() {
        clr(list);
        rows.forEach(function (s, i) {
          var r = h('div', 'ob-step' + (s.is_active ? '' : ' is-off'));
          var head = h('div', 'ob-step__h');
          var up = h('button', 'btn btn--ghost btn--sm', '↑'), dn = h('button', 'btn btn--ghost btn--sm', '↓'); up.type = dn.type = 'button'; up.disabled = i === 0; dn.disabled = i === rows.length - 1;
          up.setAttribute('aria-label', 'Naikkan'); dn.setAttribute('aria-label', 'Turunkan');
          up.addEventListener('click', function () { rows.splice(i - 1, 0, rows.splice(i, 1)[0]); drawRows(); });
          dn.addEventListener('click', function () { rows.splice(i + 1, 0, rows.splice(i, 1)[0]); drawRows(); });
          var on = h('input'); on.type = 'checkbox'; on.checked = !!s.is_active; on.setAttribute('aria-label', 'Aktif'); on.addEventListener('change', function () { s.is_active = on.checked; r.classList.toggle('is-off', !on.checked); });
          add(head, h('span', 'ob-step__n', String(i + 1)), h('span', 'ob-step__t', TNAME[s.topic] || s.topic), add(h('label', 'ob-step__on'), on, h('span', null, 'Aktif')), up, dn);
          var ti = h('input', 'input'); ti.type = 'text'; ti.maxLength = 80; ti.value = s.title; ti.setAttribute('aria-label', 'Judul langkah'); ti.addEventListener('input', function () { s.title = ti.value; });
          var bo = h('textarea', 'input'); bo.rows = 3; bo.maxLength = 400; bo.value = s.body; bo.setAttribute('aria-label', 'Isi langkah'); bo.addEventListener('input', function () { s.body = bo.value; });
          add(r, head, ti, bo); list.appendChild(r);
        });
      }
      drawRows();
      var msg = h('p', 'ob-msg'); msg.setAttribute('role', 'alert');
      var sv = h('button', 'btn btn--primary', 'Simpan Perubahan'); sv.type = 'button';
      sv.addEventListener('click', function () {
        msg.textContent = '';
        for (var i = 0; i < rows.length; i++) { var t = rows[i].title.trim(), b = rows[i].body.trim(); if (t.length < 2 || t.length > 80) { msg.textContent = 'Judul langkah ' + (i + 1) + ' harus 2-80 karakter.'; return; } if (b.length < 2 || b.length > 400) { msg.textContent = 'Isi langkah ' + (i + 1) + ' harus 2-400 karakter.'; return; } }
        sv.disabled = true;
        var payload = rows.map(function (s, i) { return { key: s.key, title: s.title.trim(), body: s.body.trim(), sort: (i + 1) * 10, is_active: !!s.is_active }; });
        B().siteRpc('admin_onboarding_save', { p_enabled: en.checked, p_auto: au.checked, p_steps: payload }).then(function () { cfg = null; toast('success', 'Tersimpan', 'Pengaturan onboarding diperbarui.'); sv.disabled = false; load(); })
          .catch(function (e) { sv.disabled = false; msg.textContent = er(e); });
      });
      add(c2, msg, sv); add(holder, c2);

      var c3 = h('section', 'card ob-card2'); add(c3, h('h3', null, 'Statistik Service Explorer'));
      var g3 = h('div', 'ob-stats'); add(g3, stat('Dibuka (7 hari)', ex.views7), stat('Dibuka (30 hari)', ex.views30), stat('Detail dibuka (30 hari)', ex.details30), stat('Klik Pesan (30 hari)', ex.orders30), stat('Pengguna aktif (30 hari)', ex.users30)); add(c3, g3);
      if ((ex.top || []).length) {
        add(c3, h('h4', 'ob-sub', 'Layanan paling diminati (30 hari)'));
        ex.top.forEach(function (t) { add(c3, add(h('div', 'ob-top'), h('span', null, t.name), h('em', null, t.details + ' detail • ' + t.orders + ' klik pesan'))); });
      } else add(c3, h('p', 'muted', 'Belum ada aktivitas Service Explorer tercatat.'));
      add(holder, c3);
    }
    load();
  }

  /* ---------- Mulai otomatis setelah login ---------- */
  var boot = setInterval(function () { var u = UI(); if (u.loggedIn && u.loggedIn() && userKey()) { maybeAuto(); mountProfile(); } else { cfg = null; cfgUser = ''; } }, 1500);
  window.addEventListener('hashchange', function () { if (hash() === 'profile') setTimeout(mountProfile, 50); });

  window.BoostAjaOnboarding = { start: start, restart: restart, admin: admin, mountProfile: mountProfile, _state: function () { return { running: !!run, i: run && run.i }; } };
})();
