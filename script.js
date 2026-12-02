/* =========================================================
   BoostAja.ID - script.js
   Modul: Config, Helper, State, Api, Toast, Loading, Modal,
          Notifications, Validate, Menu, Router, Catalog,
          Order, Orders, Transactions, Deposit, Profile,
          Auth, Dashboard, Events, App
   ========================================================= */
(function () {
  'use strict';

  /* ===== 1. KONFIGURASI ===== */
  const CONFIG = {
    apiBaseUrl: '',        // isi URL backend nanti. Kosong = belum terhubung
    previewMode: false,     // true = dashboard bisa dilihat tanpa login (tampilan kosong). Ubah ke false saat produksi
    requestTimeout: 15000,
    pageSize: 10,
    toastDuration: 4500
  };

  const CATEGORY_LABELS = {
    instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook',
    telegram: 'Telegram', x: 'X (Twitter)', lainnya: 'Lainnya'
  };
  const STATUS_LABELS = {
    pending: 'Menunggu', processing: 'Diproses', completed: 'Selesai', canceled: 'Dibatalkan',
    failed: 'Gagal', refunded: 'Dikembalikan', success: 'Berhasil', paid: 'Dibayar', expired: 'Kedaluwarsa'
  };
  const TYPE_LABELS = { deposit: 'Deposit', order: 'Pemesanan', refund: 'Pengembalian' };

  // access: guest = hanya tamu, auth = wajib login, mixed = keduanya, any = bebas
  const ROUTES = {
    home: { title: 'Beranda', access: 'guest' },
    login: { title: 'Masuk', access: 'guest' },
    register: { title: 'Daftar', access: 'guest' },
    dashboard: { title: 'Dashboard', access: 'auth' },
    catalog: { title: 'Katalog Layanan', access: 'mixed' },
    order: { title: 'Buat Pesanan', access: 'auth' },
    deposit: { title: 'Deposit', access: 'auth' },
    orders: { title: 'Riwayat Pesanan', access: 'auth' },
    transactions: { title: 'Riwayat Transaksi', access: 'auth' },
    profile: { title: 'Profil', access: 'auth' },
    notfound: { title: 'Tidak Ditemukan', access: 'any' }
  };

  /* ===== 2. HELPER ===== */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const byId = (id) => document.getElementById(id);
  const val = (id) => { const el = byId(id); return el ? el.value : ''; };
  const show = (el, on) => { if (el) el.hidden = on === false; };
  const clear = (el) => { while (el && el.firstChild) el.removeChild(el.firstChild); };
  const first = (...m) => m.find(Boolean) || '';
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms || 250); }; };
  const setField = (root, name, text) => { const el = $('[data-field="' + name + '"]', root); if (el) el.textContent = text; };
  const setText = (id, text) => { const el = byId(id); if (el) el.textContent = text; };
  const catLabel = (c) => CATEGORY_LABELS[c] || (c ? c.charAt(0).toUpperCase() + c.slice(1) : 'Lainnya');
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
  const toList = (d) => (Array.isArray(d) ? d : d && Array.isArray(d.items) ? d.items : d && Array.isArray(d.data) ? d.data : []);

  const nf = new Intl.NumberFormat('id-ID');
  const Fmt = {
    rupiah: (n) => (Number.isFinite(n) ? 'Rp ' + nf.format(Math.round(n)) : 'Rp -'),
    number: (n) => (Number.isFinite(n) ? nf.format(n) : '-'),
    date: (v) => {
      const d = new Date(v);
      return isNaN(d) ? '' : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    },
    initial: (s) => (String(s || '').trim().charAt(0) || '?').toUpperCase()
  };

  /* ===== 3. STATE ===== */
  const slice = (extra) => Object.assign({ items: [], loading: false, attempted: false, error: null }, extra || {});
  const State = {
    session: null,
    previewApp: false,
    view: 'home',
    catalog: slice({ category: 'all', query: '', sort: 'default' }),
    orders: slice({ page: 1, status: 'all', query: '' }),
    transactions: slice({ type: 'all' }),
    deposits: slice(),
    notifications: []
  };

  /* ===== 4. API (adapter backend, belum terhubung) ===== */
  class ApiError extends Error {
    constructor(code, message, status) {
      super(message);
      this.name = 'ApiError';
      this.code = code;
      this.status = status || 0;
    }
  }

  const Api = {
    isConfigured: () => Boolean(CONFIG.apiBaseUrl),
    async request(path, opts) {
      const o = opts || {};
      if (!Api.isConfigured()) throw new ApiError('NOT_CONNECTED', 'Server belum terhubung.');
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), CONFIG.requestTimeout);
      try {
        const headers = { Accept: 'application/json' };
        if (o.body) headers['Content-Type'] = 'application/json';
        const res = await fetch(CONFIG.apiBaseUrl.replace(/\/$/, '') + path, {
          method: o.method || 'GET',
          credentials: 'include',
          signal: ctrl.signal,
          headers: headers,
          body: o.body ? JSON.stringify(o.body) : undefined
        });
        let data = null;
        try { data = await res.json(); } catch (_) { data = null; }
        if (!res.ok) throw new ApiError('HTTP_' + res.status, (data && data.message) || 'Permintaan gagal (' + res.status + ').', res.status);
        return data;
      } catch (err) {
        if (err instanceof ApiError) throw err;
        if (err && err.name === 'AbortError') throw new ApiError('TIMEOUT', 'Server tidak merespons. Coba lagi.');
        throw new ApiError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
      } finally {
        clearTimeout(timer);
      }
    },
    // Endpoint di bawah adalah placeholder, sesuaikan dengan backend nanti.
    me: () => Api.request('/me'),
    login: (p) => Api.request('/auth/login', { method: 'POST', body: p }),
    register: (p) => Api.request('/auth/register', { method: 'POST', body: p }),
    logout: () => Api.request('/auth/logout', { method: 'POST' }),
    services: () => Api.request('/services'),
    orders: () => Api.request('/orders'),
    createOrder: (p) => Api.request('/orders', { method: 'POST', body: p }),
    transactions: () => Api.request('/transactions'),
    deposits: () => Api.request('/deposits'),
    createDeposit: (p) => Api.request('/deposits', { method: 'POST', body: p }),
    updateProfile: (p) => Api.request('/me', { method: 'PUT', body: p }),
    changePassword: (p) => Api.request('/me/password', { method: 'POST', body: p }) 
  };

  // Hubungkan ke Supabase jika supabase.js termuat dan siap
  const Backend = window.BoostAjaBackend;
  if (Backend && Backend.ready) {
    Api.isConfigured = () => true;
    ['me', 'login', 'register', 'logout', 'resendVerification', 'services', 'orders',
      'createOrder', 'transactions', 'deposits', 'createDeposit', 'updateProfile', 'changePassword']
            .forEach((name) => {
        Api[name] = (payload) => new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new ApiError('TIMEOUT', 'Server tidak merespons. Periksa koneksi internet lalu coba lagi.')),
            CONFIG.requestTimeout
          );
          Backend[name](payload).then(
            (value) => { clearTimeout(timer); resolve(value); },
            (error) => { clearTimeout(timer); reject(error); }
          );
        });
      });
  }

  const norm = {
    service: (r) => {
      r = r || {};
      return {
        id: String(r.id == null ? '' : r.id),
        name: String(r.name || r.title || 'Layanan'),
        category: String(r.category || 'lainnya').toLowerCase(),
        description: String(r.description || ''),
        price: num(r.price != null ? r.price : r.rate),
        min: num(r.min),
        max: num(r.max)
      };
    },
    order: (r) => {
      r = r || {};
      return {
        id: String(r.id == null ? '' : r.id),
        name: String(r.service_name || r.serviceName || r.name || 'Pesanan'),
        target: String(r.target || r.link || ''),
        quantity: num(r.quantity),
        status: String(r.status || 'pending').toLowerCase(),
        amount: num(r.amount != null ? r.amount : r.total),
        date: r.created_at || r.createdAt || ''
      };
    },
    transaction: (r) => {
      r = r || {};
      return {
        id: String(r.id == null ? '' : r.id),
        type: String(r.type || '').toLowerCase(),
        description: String(r.description || ''),
        amount: num(r.amount),
        status: String(r.status || 'success').toLowerCase(),
        date: r.created_at || r.createdAt || ''
      };
    },
    deposit: (r) => {
      r = r || {};
      return {
        id: String(r.id == null ? '' : r.id),
        amount: num(r.amount),
        method: String(r.method || ''),
        status: String(r.status || 'pending').toLowerCase(),
        date: r.created_at || r.createdAt || ''
      };
    }
  };

  function describe(err) {
    if (err && err.code === 'NOT_CONNECTED') return 'Server belum terhubung. Data akan tampil setelah backend tersedia.';
    return (err && err.message) || 'Terjadi kesalahan. Coba lagi.';
  }

  async function fetchInto(s, fetcher, normalize, hooks, manual) {
    if (s.loading) return;
    s.loading = true;
    s.error = null;
    hooks.loading(true);
    try {
      s.items = toList(await fetcher()).map(normalize);
    } catch (err) {
      s.items = [];
      s.error = describe(err);
      const offline = err && err.code === 'NOT_CONNECTED';
      if (!offline) Toast.error('Gagal memuat data', s.error);
      else if (manual) Toast.warning('Server belum terhubung', 'Data belum dapat dimuat.');
    } finally {
      s.loading = false;
      s.attempted = true;
      hooks.loading(false);
      hooks.render();
    }
  }

  function submitError(err, what) {
    if (err && err.code === 'NOT_CONNECTED') {
      Toast.warning('Server belum terhubung', what + ' belum dapat diproses. Fitur ini aktif setelah backend tersedia.');
    } else {
      Toast.error('Gagal', (err && err.message) || 'Terjadi kesalahan. Coba lagi.');
    }
  }

  /* ===== 5. TOAST ===== */
  const Toast = {
    icons: {
      success: '<polyline points="20 6 9 17 4 12"/>',
      error: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
      warning: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
      info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'
    },
    show(type, title, message, ms) {
      const root = byId('toast-root');
      if (!root) return;
      while (root.children.length >= 3) root.removeChild(root.firstElementChild);
      const el = document.createElement('div');
      el.className = 'toast toast--' + type;
      el.setAttribute('role', type === 'error' ? 'alert' : 'status');

      const icon = document.createElement('span');
      icon.className = 'toast__icon';
      icon.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (Toast.icons[type] || Toast.icons.info) + '</svg>';

      const body = document.createElement('div');
      body.className = 'toast__body';
      const t = document.createElement('div');
      t.className = 'toast__title';
      t.textContent = title;
      body.appendChild(t);
      if (message) {
        const m = document.createElement('div');
        m.className = 'toast__msg';
        m.textContent = message;
        body.appendChild(m);
      }

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'toast__close';
      close.setAttribute('aria-label', 'Tutup notifikasi');
      close.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

      el.appendChild(icon);
      el.appendChild(body);
      el.appendChild(close);
      root.appendChild(el);

      const remove = () => {
        if (!el.parentNode) return;
        el.classList.add('is-leaving');
        setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
      };
      close.addEventListener('click', remove);
      const d = ms === undefined ? CONFIG.toastDuration : ms;
      if (d > 0) setTimeout(remove, d);
    },
    success: (t, m) => Toast.show('success', t, m),
    error: (t, m) => Toast.show('error', t, m),
    warning: (t, m) => Toast.show('warning', t, m),
    info: (t, m) => Toast.show('info', t, m)
  };

  /* ===== 6. LOADING, SKELETON, TOMBOL ===== */
  const Loading = {
    n: 0,
    show(text) {
      this.n++;
      setText('loading-text', text || 'Memuat...');
      show(byId('loading-overlay'), true);
    },
    hide() {
      this.n = Math.max(0, this.n - 1);
      if (!this.n) show(byId('loading-overlay'), false);
    }
  };

  const Skeleton = (key, on) => $$('[data-loading-for="' + key + '"]').forEach((el) => show(el, on));

  function setBusy(btn, busy, text) {
    if (!btn) return;
    const label = $('.btn__label', btn);
    const spin = $('.btn__spinner', btn);
    if (label && !label.dataset.text) label.dataset.text = label.textContent;
    btn.disabled = busy;
    btn.classList.toggle('is-loading', busy);
    btn.setAttribute('aria-busy', String(busy));
    if (spin) spin.hidden = !busy;
    if (label) label.textContent = busy && text ? text : label.dataset.text;
  }

  /* ===== 7. MODAL KONFIRMASI ===== */
  const Modal = {
    resolver: null,
    prevFocus: null,
    isOpen: () => { const m = byId('modal'); return Boolean(m && !m.hidden); },
    confirm(opts) {
      if (Modal.resolver) Modal.close(false);
      setText('modal-title', opts.title || 'Konfirmasi');
      const body = byId('modal-body');
      clear(body);
      if (opts.message) {
        const p = document.createElement('p');
        p.textContent = opts.message;
        body.appendChild(p);
      }
      if (opts.rows && opts.rows.length) {
        const dl = document.createElement('dl');
        opts.rows.forEach((r) => {
          const row = document.createElement('div');
          const dt = document.createElement('dt');
          const dd = document.createElement('dd');
          dt.textContent = r[0];
          dd.textContent = r[1];
          row.appendChild(dt);
          row.appendChild(dd);
          dl.appendChild(row);
        });
        body.appendChild(dl);
      }
      setText('modal-confirm', opts.confirmText || 'Lanjutkan');
      setText('modal-cancel', opts.cancelText || 'Batal');
      Modal.prevFocus = document.activeElement;
      show(byId('modal'), true);
      document.body.style.overflow = 'hidden';
      byId('modal-confirm').focus();
      return new Promise((resolve) => { Modal.resolver = resolve; });
    },
    close(result) {
      show(byId('modal'), false);
      document.body.style.overflow = '';
      const r = Modal.resolver;
      Modal.resolver = null;
      if (Modal.prevFocus && Modal.prevFocus.focus) { try { Modal.prevFocus.focus(); } catch (_) { /* abaikan */ } }
      if (r) r(result);
    }
  };

  /* ===== 8. NOTIFIKASI PANEL ===== */
  const Notifications = {
    add(type, title, message) {
      State.notifications.unshift({ type: type, title: title, message: message || '', time: new Date(), read: false });
      State.notifications = State.notifications.slice(0, 30);
      Notifications.render();
    },
    readAll() { State.notifications.forEach((n) => { n.read = true; }); Notifications.render(); },
    clear() { State.notifications = []; Notifications.render(); },
    toggle(force) {
      const p = byId('notif-panel');
      if (!p) return;
      show(p, force === undefined ? p.hidden : force);
    },
    render() {
      const list = byId('notif-list');
      const tpl = byId('tpl-notification');
      if (!list || !tpl) return;
      clear(list);
      const frag = document.createDocumentFragment();
      State.notifications.forEach((n) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        node.classList.toggle('is-unread', !n.read);
        setField(node, 'title', n.title);
        setField(node, 'message', n.message);
        setField(node, 'time', Fmt.date(n.time));
        frag.appendChild(node);
      });
      list.appendChild(frag);
      show(byId('notif-empty'), State.notifications.length === 0);
      const unread = State.notifications.filter((n) => !n.read).length;
      const badge = byId('notif-badge');
      if (badge) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.hidden = unread === 0;
      }
    }
  };

  /* ===== 9. VALIDASI ===== */
  const Check = {
    required: (v, label) => (String(v).trim() ? '' : label + ' wajib diisi.'),
    minLen: (v, n, label) => (String(v).trim().length >= n ? '' : label + ' minimal ' + n + ' karakter.'),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim()) ? '' : 'Format email tidak valid.'),
    phone: (v) => (/^(\+?62|0)8\d{7,12}$/.test(String(v).replace(/[\s-]/g, '')) ? '' : 'Nomor WhatsApp tidak valid (contoh: 08123456789).'),
    username: (v) => (/^[a-z0-9_]{4,20}$/.test(v) ? '' : 'Username 4-20 karakter: huruf kecil, angka, atau garis bawah.'),
    password: (v) => {
      if (v.length < 8) return 'Password minimal 8 karakter.';
      return /[A-Za-z]/.test(v) && /\d/.test(v) ? '' : 'Password harus mengandung huruf dan angka.';
    },
    target: (v) => {
      const t = String(v).trim();
      if (!t) return 'Link atau username target wajib diisi.';
      if (/^https?:\/\//i.test(t)) {
        try { new URL(t); return ''; } catch (_) { return 'Format link tidak valid.'; }
      }
      return /^@?[A-Za-z0-9._]{2,50}$/.test(t) ? '' : 'Gunakan link lengkap (https://...) atau username yang valid.';
    }
  };

  const Validate = {
    setError(id, msg) {
      const err = $('[data-error-for="' + id + '"]');
      if (err) err.textContent = msg || '';
      const input = byId(id);
      const field = (input && input.closest('.field')) || (err && err.closest('.field'));
      if (field) field.classList.toggle('has-error', Boolean(msg));
      if (input) {
        if (msg) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      }
    },
    clear(id) { Validate.setError(id, ''); },
    clearForm(form) { $$('[data-error-for]', form).forEach((e) => Validate.setError(e.dataset.errorFor, '')); },
    run(rules) {
      let firstId = null;
      rules.forEach((r) => {
        Validate.setError(r[0], r[1]);
        if (r[1] && !firstId) firstId = r[0];
      });
      if (firstId) {
        const el = byId(firstId);
        if (el && el.focus) el.focus();
      }
      return !firstId;
    }
  };

  /* ===== 10. MENU MOBILE ===== */
  const Menu = {
    togglePublic(force) {
      const nav = byId('public-nav');
      const btn = byId('btn-public-menu');
      if (!nav || !btn) return;
      const open = force === undefined ? !nav.classList.contains('is-open') : force;
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    },
    openSidebar() {
      const s = byId('sidebar');
      if (s) s.classList.add('is-open');
      document.body.classList.add('sidebar-open');
      show(byId('sidebar-backdrop'), true);
    },
    closeSidebar() {
      const s = byId('sidebar');
      if (s) s.classList.remove('is-open');
      document.body.classList.remove('sidebar-open');
      show(byId('sidebar-backdrop'), false);
    },
    closeAll() {
      Menu.togglePublic(false);
      Menu.closeSidebar();
      Notifications.toggle(false);
    }
  };

    /* ===== 11. ROUTER ===== */
  const Router = {
    start() {
      window.addEventListener('hashchange', () => Router.handle());
      Router.handle();
    },
    current() { return (location.hash || '').replace(/^#/, '').split(/[?/]/)[0] || 'home'; },
    go(name) {
      if (location.hash === '#' + name) Router.handle();
      else location.hash = name;
    },
    replace(name) {
      try { history.replaceState(null, '', '#' + name); } catch (_) { location.hash = name; return; }
      Router.handle();
    },
    handle() {
      let name = Router.current();
      const route = ROUTES[name];
      if (!route) {
        name = 'notfound';
      } else if (route.access === 'guest' && State.session) {
        Router.replace('dashboard');
        return;
      } else if (route.access === 'auth' && !State.session && !CONFIG.previewMode) {
        Toast.warning('Silakan masuk', 'Masuk terlebih dahulu untuk membuka halaman ini.');
        Router.replace('login');
        return;
      }
      Router.render(name);
    },
    render(name) {
      const route = ROUTES[name];
      if (route.access === 'auth') { if (!State.session) State.previewApp = true; }
      else if (route.access === 'guest') State.previewApp = false;
      const app = route.access === 'auth' || (route.access !== 'guest' && Boolean(State.session || State.previewApp));
      document.body.dataset.layout = app ? 'app' : 'public';
      State.view = name;

      $$('.view').forEach((v) => { v.hidden = v.dataset.view !== name; });
      document.title = route.title + ' - BoostAja.ID';
      setText('page-title', route.title);

      $$('.nav-link, .bottom-nav__link, .public-nav__link').forEach((a) => {
        const on = a.dataset.nav === name;
        a.classList.toggle('is-active', on);
        if (on) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });

      Menu.closeAll();
      window.scrollTo(0, 0);
      const hook = Hooks[name];
      if (hook) hook();
    }
  };

  /* ===== 12. EMPTY STATE & DAFTAR ===== */
  const Empty = {
    capture() {
      $$('.empty-state').forEach((el) => {
        const h = $('h4', el);
        const p = $('p', el);
        if (h) el.dataset.title = h.textContent;
        if (p) el.dataset.text = p.textContent;
      });
    },
    set(el, title, text) {
      const h = $('h4', el);
      const p = $('p', el);
      if (h && title !== undefined) h.textContent = title;
      if (p && text !== undefined) p.textContent = text;
    },
    reset(el) { Empty.set(el, el.dataset.title, el.dataset.text); }
  };

  function fillList(listEl, rows) {
    const tpl = byId('tpl-list-item');
    if (!listEl || !tpl) return;
    clear(listEl);
    const frag = document.createDocumentFragment();
    rows.forEach((r) => {
      const node = tpl.content.firstElementChild.cloneNode(true);
      setField(node, 'title', r.title);
      setField(node, 'subtitle', r.subtitle || '');
      setField(node, 'meta', r.meta || '');
      setField(node, 'amount', r.amount || '');
      const st = $('[data-field="status"]', node);
      if (st) {
        st.textContent = r.statusText || '';
        st.className = 'status status--' + (r.status || 'pending');
        st.hidden = !r.statusText;
      }
      frag.appendChild(node);
    });
    listEl.appendChild(frag);
  }

  function paint(s, listEl, emptyEl, rows, filtersActive, noMatch) {
    fillList(listEl, rows);
    const empty = rows.length === 0;
    show(emptyEl, empty && !s.loading);
    if (!empty || !emptyEl) return;
    if (s.error) Empty.set(emptyEl, 'Data belum tersedia', s.error);
    else if (filtersActive && s.items.length) Empty.set(emptyEl, noMatch.title, noMatch.text);
    else Empty.reset(emptyEl);
  }

  const loadHooks = (key, emptyId, render, extraKey) => ({
    loading: (on) => {
      Skeleton(key, on);
      if (extraKey) Skeleton(extraKey, on);
      if (on) show(byId(emptyId), false);
    },
    render: render
  });

  const orderRow = (o) => ({
    title: (o.id ? '#' + o.id + ' - ' : '') + o.name,
    subtitle: o.target,
    meta: [Number.isFinite(o.quantity) ? 'Jumlah ' + Fmt.number(o.quantity) : '', Fmt.date(o.date)].filter(Boolean).join(' • '),
    status: o.status,
    statusText: STATUS_LABELS[o.status] || o.status,
    amount: Number.isFinite(o.amount) ? Fmt.rupiah(o.amount) : ''
  });

  /* ===== 13. KATALOG ===== */
  const Catalog = {
    enter() {
      Catalog.syncControls();
      if (!State.catalog.attempted) Catalog.load();
      else Catalog.render();
    },
    load(manual) {
      fetchInto(State.catalog, Api.services, norm.service, {
        loading: (on) => {
          show(byId('catalog-loading'), on);
          if (on) show(byId('catalog-empty'), false);
        },
        render: () => { Catalog.render(); Order.refreshOptions(); }
      }, manual);
    },
    filterBy(cat) {
      State.catalog.category = cat || 'all';
      if (State.view === 'catalog') { Catalog.syncControls(); Catalog.render(); }
      else Router.go('catalog');
    },
    syncControls() {
      const s = State.catalog;
      $$('#catalog-categories .chip').forEach((c) => {
        const on = c.dataset.category === s.category;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', String(on));
      });
      const search = byId('catalog-search');
      const sort = byId('catalog-sort');
      if (search) search.value = s.query;
      if (sort) sort.value = s.sort;
    },
    filtered() {
      const s = State.catalog;
      const q = s.query.trim().toLowerCase();
      const rows = s.items.filter((i) =>
        (s.category === 'all' || i.category === s.category) &&
        (!q || (i.name + ' ' + i.id + ' ' + i.description).toLowerCase().indexOf(q) !== -1)
      );
      const sorters = {
        'price-asc': (a, b) => (a.price || 0) - (b.price || 0),
        'price-desc': (a, b) => (b.price || 0) - (a.price || 0),
        'name-asc': (a, b) => a.name.localeCompare(b.name, 'id')
      };
      if (sorters[s.sort]) rows.sort(sorters[s.sort]);
      return rows;
    },
    render() {
      const s = State.catalog;
      const grid = byId('service-list');
      const tpl = byId('tpl-service-card');
      const emptyEl = byId('catalog-empty');
      if (!grid || !tpl) return;
      const rows = Catalog.filtered();
      clear(grid);
      const frag = document.createDocumentFragment();
      rows.forEach((item) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        setField(node, 'category', catLabel(item.category));
        setField(node, 'id', item.id ? '#' + item.id : '');
        setField(node, 'name', item.name);
        setField(node, 'description', item.description);
        setField(node, 'price', Number.isFinite(item.price) ? Fmt.rupiah(item.price) + ' / 1.000' : '-');
        setField(node, 'min', Fmt.number(item.min));
        setField(node, 'max', Fmt.number(item.max));
        const btn = $('[data-action="order-service"]', node);
        if (btn) btn.dataset.serviceId = item.id;
        frag.appendChild(node);
      });
      grid.appendChild(frag);

      const empty = rows.length === 0 && !s.loading;
      show(emptyEl, empty);
      if (!empty) return;
      if (s.error) Empty.set(emptyEl, 'Katalog belum tersedia', s.error);
      else if (s.items.length) Empty.set(emptyEl, 'Layanan tidak ditemukan', 'Coba ubah kata kunci atau kategori.');
      else Empty.set(emptyEl, 'Belum ada layanan', 'Layanan belum tersedia saat ini.');
    }
  };
  
  /* ===== 14. FORM PEMESANAN ===== */
  const Order = {
    pending: null,
    enter() {
      if (!State.catalog.attempted) Catalog.load();
      Order.refreshOptions();
      if (Order.pending) { Order.apply(Order.pending); Order.pending = null; }
    },
    selected() {
      const id = val('order-service');
      return State.catalog.items.find((i) => i.id === id) || null;
    },
    refreshOptions() {
      const sel = byId('order-category');
      if (!sel) return;
      const keep = sel.value;
      const cats = Array.from(new Set(State.catalog.items.map((i) => i.category)));
      clear(sel);
      sel.add(new Option(cats.length ? 'Pilih kategori' : 'Katalog belum dimuat', ''));
      cats.forEach((c) => sel.add(new Option(catLabel(c), c)));
      sel.value = cats.indexOf(keep) !== -1 ? keep : '';
      Order.fillServices();
    },
    fillServices() {
      const svc = byId('order-service');
      if (!svc) return;
      const keep = svc.value;
      const cat = val('order-category');
      const items = State.catalog.items.filter((i) => i.category === cat);
      clear(svc);
      svc.add(new Option(!cat ? 'Pilih kategori terlebih dahulu' : items.length ? 'Pilih layanan' : 'Tidak ada layanan', ''));
      items.forEach((i) => {
        const price = Number.isFinite(i.price) ? ' - ' + Fmt.rupiah(i.price) + ' / 1.000' : '';
        svc.add(new Option(i.name + price, i.id));
      });
      svc.disabled = items.length === 0;
      svc.value = items.some((i) => i.id === keep) ? keep : '';
      Order.showInfo();
    },
    showInfo() {
      const s = Order.selected();
      const qty = byId('order-quantity');
      show(byId('order-service-info'), Boolean(s));
      if (s) {
        setText('order-service-desc', s.description);
        setText('order-info-price', Number.isFinite(s.price) ? Fmt.rupiah(s.price) + ' / 1.000' : '-');
        setText('order-info-min', Fmt.number(s.min));
        setText('order-info-max', Fmt.number(s.max));
      }
      if (qty) {
        qty.min = s && Number.isFinite(s.min) ? s.min : 1;
        if (s && Number.isFinite(s.max)) qty.max = s.max;
        else qty.removeAttribute('max');
      }
      Order.updateTotal();
    },
    updateTotal() {
      const s = Order.selected();
      const q = Number(val('order-quantity'));
      const ok = s && Number.isFinite(s.price) && Number.isInteger(q) && q > 0;
      setText('order-total', ok ? Fmt.rupiah(Math.ceil((s.price * q) / 1000)) : 'Rp -');
    },
    pick(id) {
      if (!State.session && !CONFIG.previewMode) {
        Toast.info('Masuk dulu', 'Silakan masuk untuk memesan layanan.');
        Router.go('login');
        return;
      }
      Order.pending = id;
      Router.go('order');
    },
    apply(id) {
      const item = State.catalog.items.find((i) => i.id === id);
      if (!item) return;
      byId('order-category').value = item.category;
      Order.fillServices();
      byId('order-service').value = item.id;
      Order.showInfo();
      const t = byId('order-target');
      if (t) t.focus({ preventScroll: true });
    },
    reset() {
      const f = byId('form-order');
      if (!f) return;
      f.reset();
      Validate.clearForm(f);
      Order.refreshOptions();
    },
    async submit(form) {
      const s = Order.selected();
      const target = val('order-target').trim();
      const qtyRaw = val('order-quantity').trim();
      const qty = Number(qtyRaw);
      let qErr = !qtyRaw ? 'Jumlah wajib diisi.' : (!Number.isInteger(qty) || qty <= 0) ? 'Jumlah harus angka bulat lebih dari 0.' : '';
      if (!qErr && s) {
        if (Number.isFinite(s.min) && qty < s.min) qErr = 'Jumlah minimal ' + Fmt.number(s.min) + '.';
        else if (Number.isFinite(s.max) && qty > s.max) qErr = 'Jumlah maksimal ' + Fmt.number(s.max) + '.';
      }
      const ok = Validate.run([
        ['order-category', val('order-category') ? '' : 'Pilih kategori.'],
        ['order-service', s ? '' : 'Pilih layanan.'],
        ['order-target', Check.target(target)],
        ['order-quantity', qErr]
      ]);
      if (!ok) return;

      const yes = await Modal.confirm({
        title: 'Kirim pesanan?',
        message: 'Total akhir dan pemeriksaan saldo dilakukan oleh server.',
        rows: [['Layanan', s.name], ['Target', target], ['Jumlah', Fmt.number(qty)], ['Total perkiraan', byId('order-total').textContent]],
        confirmText: 'Kirim'
      });
      if (!yes) return;

      const btn = byId('btn-order-submit');
      setBusy(btn, true, 'Mengirim...');
      try {
        await Api.createOrder({ service_id: s.id, target: target, quantity: qty, note: val('order-note').trim() });
        Toast.success('Pesanan dikirim', 'Pantau statusnya di riwayat pesanan.');
        Notifications.add('success', 'Pesanan dikirim', s.name);
        Order.reset();
        State.orders.attempted = false;
        Router.go('orders');
      } catch (err) {
        submitError(err, 'Pesanan');
      } finally {
        setBusy(btn, false);
      }
    }
  };
  
  /* ===== 15. RIWAYAT PESANAN ===== */
  const Orders = {
    enter() {
      if (!State.orders.attempted) Orders.load();
      else Orders.render();
    },
    load(manual) {
      fetchInto(State.orders, Api.orders, norm.order, {
        loading: (on) => {
          Skeleton('orders', on);
          Skeleton('dashboard', on);
          if (on) { show(byId('orders-empty'), false); show(byId('dashboard-empty'), false); }
        },
        render: () => Orders.render()
      }, manual);
    },
    filtered() {
      const s = State.orders;
      const q = s.query.trim().toLowerCase();
      return s.items.filter((o) =>
        (s.status === 'all' || o.status === s.status) &&
        (!q || (o.id + ' ' + o.target + ' ' + o.name).toLowerCase().indexOf(q) !== -1)
      );
    },
    render() {
      const s = State.orders;
      const all = Orders.filtered();
      const pages = Math.max(1, Math.ceil(all.length / CONFIG.pageSize));
      s.page = Math.min(Math.max(1, s.page), pages);
      const rows = all.slice((s.page - 1) * CONFIG.pageSize, s.page * CONFIG.pageSize).map(orderRow);
      paint(s, byId('orders-list'), byId('orders-empty'), rows, Boolean(s.query.trim()) || s.status !== 'all',
        { title: 'Pesanan tidak ditemukan', text: 'Coba ubah kata kunci atau filter status.' });
      show(byId('orders-pagination'), all.length > CONFIG.pageSize);
      setText('orders-page-info', 'Halaman ' + s.page + ' dari ' + pages);
      const prev = $('[data-action="orders-prev"]');
      const next = $('[data-action="orders-next"]');
      if (prev) prev.disabled = s.page <= 1;
      if (next) next.disabled = s.page >= pages;
      Dashboard.renderStats();
    },
    page(delta) {
      State.orders.page += delta;
      Orders.render();
      window.scrollTo(0, 0);
    }
  };

  /* ===== 16. RIWAYAT TRANSAKSI ===== */
  const Transactions = {
    enter() {
      if (!State.transactions.attempted) Transactions.load();
      else Transactions.render();
    },
    load(manual) {
      fetchInto(State.transactions, Api.transactions, norm.transaction,
        loadHooks('transactions', 'transactions-empty', () => Transactions.render()), manual);
    },
    row(t) {
      const sign = t.type === 'order' ? '-' : '+';
      return {
        title: t.description || TYPE_LABELS[t.type] || 'Transaksi',
        subtitle: TYPE_LABELS[t.type] || t.type,
        meta: [t.id ? '#' + t.id : '', Fmt.date(t.date)].filter(Boolean).join(' • '),
        status: t.status,
        statusText: STATUS_LABELS[t.status] || t.status,
        amount: Number.isFinite(t.amount) ? sign + ' ' + Fmt.rupiah(Math.abs(t.amount)) : ''
      };
    },
    render() {
      const s = State.transactions;
      const rows = s.items.filter((t) => s.type === 'all' || t.type === s.type).map(Transactions.row);
      paint(s, byId('transactions-list'), byId('transactions-empty'), rows, s.type !== 'all',
        { title: 'Transaksi tidak ditemukan', text: 'Tidak ada transaksi untuk jenis yang dipilih.' });
    }
  };
  
  /* ===== 17. DEPOSIT ===== */
  const Deposit = {
    enter() {
      if (!State.deposits.attempted) Deposit.load();
      else Deposit.render();
    },
    load(manual) {
      fetchInto(State.deposits, Api.deposits, norm.deposit,
        loadHooks('deposits', 'deposit-empty', () => Deposit.render()), manual);
    },
    render() {
      const s = State.deposits;
      const rows = s.items.map((d) => ({
        title: 'Deposit ' + d.method,
        subtitle: d.id ? '#' + d.id : '',
        meta: Fmt.date(d.date),
        status: d.status,
        statusText: STATUS_LABELS[d.status] || d.status,
        amount: Number.isFinite(d.amount) ? Fmt.rupiah(d.amount) : ''
      }));
      paint(s, byId('deposit-list'), byId('deposit-empty'), rows, false, {});
    },
    quick(btn) {
      const input = byId('deposit-amount');
      if (!input) return;
      input.value = btn.dataset.amount;
      Validate.clear('deposit-amount');
      input.focus();
    },
    async submit(form) {
      const raw = val('deposit-amount').trim();
      const amount = Number(raw);
      const checked = $('input[name="method"]:checked', form);
      const method = checked ? checked.value : '';
      const ok = Validate.run([
        ['deposit-amount', !raw ? 'Nominal wajib diisi.' : (!Number.isInteger(amount) || amount <= 0) ? 'Nominal harus angka bulat lebih dari 0.' : ''],
        ['deposit-method', method ? '' : 'Pilih metode pembayaran.']
      ]);
      if (!ok) return;

      const yes = await Modal.confirm({
        title: 'Ajukan deposit?',
        message: 'Deposit baru dianggap berhasil setelah pembayaran diverifikasi oleh sistem.',
        rows: [['Nominal', Fmt.rupiah(amount)], ['Metode', method]],
        confirmText: 'Ajukan'
      });
      if (!yes) return;

      const btn = byId('btn-deposit-submit');
      const instr = byId('deposit-instructions');
      show(instr, false);
      setBusy(btn, true, 'Memproses...');
      try {
        const res = await Api.createDeposit({ amount: amount, method: method });
        const text = res && (res.instructions || res.message);
        if (text && instr) { instr.textContent = String(text); show(instr, true); }
        Toast.info('Deposit diajukan', 'Selesaikan pembayaran sesuai instruksi. Saldo bertambah setelah diverifikasi.');
        Notifications.add('info', 'Deposit diajukan', Fmt.rupiah(amount) + ' via ' + method);
        form.reset();
        State.deposits.attempted = false;
        Deposit.load();
      } catch (err) {
        submitError(err, 'Deposit');
      } finally {
        setBusy(btn, false);
      }
    }
  };
  
  /* ===== 18. PROFIL ===== */
  const Profile = {
    user: () => (State.session && State.session.user) || {},
    render() {
      const u = Profile.user();
      const name = u.name || '';
      const uname = u.username || '';
      const ini = Fmt.initial(name || uname);
      setText('profile-display-name', name || 'Pelanggan');
      setText('profile-display-username', uname ? '@' + uname : '@-');
      setText('profile-initial', ini);
      setText('avatar-initial', ini);
      const set = (id, v) => { const el = byId(id); if (el) el.value = v; };
      set('profile-name', name);
      set('profile-username', uname);
      set('profile-email', u.email || '');
      set('profile-whatsapp', u.whatsapp || '');
    },
    async save() {
      const name = val('profile-name').trim();
      const email = val('profile-email').trim();
      const wa = val('profile-whatsapp').trim();
      const ok = Validate.run([
        ['profile-name', first(Check.required(name, 'Nama'), Check.minLen(name, 3, 'Nama'))],
        ['profile-email', first(Check.required(email, 'Email'), Check.email(email))],
        ['profile-whatsapp', first(Check.required(wa, 'Nomor WhatsApp'), Check.phone(wa))]
      ]);
      if (!ok) return;
      const btn = byId('btn-profile-submit');
      setBusy(btn, true, 'Menyimpan...');
      try {
        const payload = { name: name, email: email, whatsapp: wa.replace(/[\s-]/g, '') };
        const res = await Api.updateProfile(payload);
        Session.set(Object.assign({}, Profile.user(), res && res.user ? res.user : payload));
        Toast.success('Profil diperbarui', 'Perubahan data profil tersimpan.');
      } catch (err) {
        submitError(err, 'Pembaruan profil');
      } finally {
        setBusy(btn, false);
      }
    },
    async changePassword(form) {
      const cur = val('pw-current');
      const nw = val('pw-new');
      const cf = val('pw-confirm');
      const ok = Validate.run([
        ['pw-current', Check.required(cur, 'Password saat ini')],
        ['pw-new', first(Check.required(nw, 'Password baru'), Check.password(nw), nw && nw === cur ? 'Password baru harus berbeda dari password lama.' : '')],
        ['pw-confirm', nw === cf ? Check.required(cf, 'Konfirmasi password') : 'Konfirmasi password tidak sama.']
      ]);
      if (!ok) return;
      const btn = byId('btn-password-submit');
      setBusy(btn, true, 'Memproses...');
      try {
        await Api.changePassword({ current_password: cur, new_password: nw });
        form.reset();
        Toast.success('Password diubah', 'Gunakan password baru saat masuk berikutnya.');
      } catch (err) {
        submitError(err, 'Perubahan password');
      } finally {
        setBusy(btn, false);
      }
    }
  };
  
  /* ===== 19. SESI & AUTENTIKASI ===== */
  const Session = {
    set(user) {
      State.session = { user: user };
      Profile.render();
      Dashboard.renderSession();
    },
    clear() {
      State.session = null;
      State.previewApp = false;
      State.orders = slice({ page: 1, status: 'all', query: '' });
      State.transactions = slice({ type: 'all' });
      State.deposits = slice();
      State.notifications = [];
      Notifications.render();
      Profile.render();
      Dashboard.renderSession();
    }
  };

  const Auth = {
    setAlert(id, type, msg, link) {
      const el = byId(id);
      if (!el) return;
      clear(el);
      el.className = 'alert alert--' + type;
      const span = document.createElement('span');
      span.textContent = msg + (link ? ' ' : '');
      if (link) {
        const a = document.createElement('a');
        a.href = link.href;
        a.textContent = link.text;
        span.appendChild(a);
      }
      el.appendChild(span);
      el.hidden = false;
    },
    fail(alertId, err, what, link) {
      if (err && err.code === 'NOT_CONNECTED') {
        Auth.setAlert(alertId, 'warn', 'Server belum terhubung, ' + what + ' belum dapat diproses.', link);
      } else {
        Auth.setAlert(alertId, 'error', (err && err.message) || 'Terjadi kesalahan. Coba lagi.');
      }
    },
    async login(form) {
      show(byId('login-alert'), false);
      const u = val('login-username').trim();
      const p = val('login-password');
      const ok = Validate.run([
       ['login-username', first(Check.required(u, 'Email'), Check.email(u))],
        ['login-password', Check.required(p, 'Password')]
      ]);
      if (!ok) return;
      const btn = byId('btn-login-submit');
      setBusy(btn, true, 'Memproses...');
      try {
        const res = await Api.login({ username: u, password: p });
        if (!res || !res.user) throw new ApiError('BAD_RESPONSE', 'Respons server tidak valid.');
        form.reset();
        Session.set(res.user);
         Api.me().then((fresh) => {
          const who = fresh && fresh.user ? fresh.user : res.user;
          Session.set(who);
          Toast.welcome(who.name || who.email);
        }).catch(() => { Toast.welcome(res.user.name || res.user.email); });
        Router.go('dashboard');
      } catch (err) {
        Auth.fail('login-alert', err, 'login', CONFIG.previewMode ? { href: '#dashboard', text: 'Lihat pratinjau dashboard' } : null);
      } finally {
        setBusy(btn, false);
      }
    },
    async register(form) {
      show(byId('register-alert'), false);
      const v = (id) => val(id).trim();
      const pw = val('reg-password');
      const pw2 = val('reg-password2');
      const ok = Validate.run([
        ['reg-name', first(Check.required(v('reg-name'), 'Nama lengkap'), Check.minLen(v('reg-name'), 3, 'Nama'))],
        ['reg-username', first(Check.required(v('reg-username'), 'Username'), Check.username(v('reg-username')))],
        ['reg-email', first(Check.required(v('reg-email'), 'Email'), Check.email(v('reg-email')))],
        ['reg-whatsapp', first(Check.required(v('reg-whatsapp'), 'Nomor WhatsApp'), Check.phone(v('reg-whatsapp')))],
        ['reg-password', first(Check.required(pw, 'Password'), Check.password(pw))],
        ['reg-password2', pw === pw2 ? Check.required(pw2, 'Konfirmasi password') : 'Konfirmasi password tidak sama.'],
        ['reg-terms', byId('reg-terms').checked ? '' : 'Anda harus menyetujui syarat dan ketentuan.']
      ]);
      if (!ok) return;
      const btn = byId('btn-register-submit');
      setBusy(btn, true, 'Memproses...');
      try {
        await Api.register({
          name: v('reg-name'), username: v('reg-username'), email: v('reg-email'),
          whatsapp: v('reg-whatsapp').replace(/[\s-]/g, ''), password: pw
        });
        form.reset();
        Auth.setAlert('login-alert', 'success', 'Akun berhasil dibuat. Silakan masuk.');
        Toast.success('Akun dibuat', 'Silakan masuk dengan akun baru Anda.');
        Router.go('login');
      } catch (err) {
        Auth.fail('register-alert', err, 'pendaftaran', null);
      } finally {
        setBusy(btn, false);
      }
    },
    async logout() {
      const yes = await Modal.confirm({
        title: 'Keluar?',
        message: State.session ? 'Anda akan keluar dari akun ini.' : 'Keluar dari mode pratinjau dashboard?',
        confirmText: 'Keluar'
      });
      if (!yes) return;
      if (State.session) {
        Loading.show('Keluar...');
        try { await Api.logout(); } catch (_) { /* tetap keluar di sisi tampilan */ } finally { Loading.hide(); }
      }
      Session.clear();
      Toast.info('Anda telah keluar', 'Sampai jumpa kembali.');
      Router.go('home');
    }
  };

    /* ===== 19b. INTEGRASI SUPABASE (tambahan) ===== */

  // Tampilan: login memakai email, kolom username disembunyikan, tombol kirim ulang verifikasi
  (function () {
    const lu = byId('login-username');
    if (lu) {
      lu.type = 'email';
      lu.placeholder = 'nama@email.com';
      lu.autocomplete = 'email';
      const lb = $('label[for="login-username"]');
      if (lb) lb.textContent = 'Email';
    }
    const ru = byId('reg-username');
    if (ru && ru.closest('.field')) ru.closest('.field').hidden = true;

    const form = byId('form-login');
    if (form && !$('[data-action="resend-verification"]')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn--ghost btn--block';
      b.dataset.action = 'resend-verification';
      b.innerHTML = '<span class="btn__label">Kirim Ulang Email Verifikasi</span>';
      form.appendChild(b);
    }
  })();

  // Profil: email dari akun (tidak diubah di sini), tanpa username
  const renderProfileBase = Profile.render;
  Profile.render = function () {
    renderProfileBase();
    const u = Profile.user();
    setText('profile-display-username', u.email || '-');
    const un = byId('profile-username');
    if (un && un.closest('.field')) un.closest('.field').hidden = true;
    const em = byId('profile-email');
    if (em) em.readOnly = true;
  };

  // Registrasi: email + password, lalu verifikasi email
  Auth.registerLegacy = Auth.register;
  Auth.register = async function (form) {
    show(byId('register-alert'), false);
    const v = (id) => val(id).trim();
    const pw = val('reg-password');
    const pw2 = val('reg-password2');
    const ok = Validate.run([
      ['reg-name', first(Check.required(v('reg-name'), 'Nama lengkap'), Check.minLen(v('reg-name'), 3, 'Nama'))],
      ['reg-email', first(Check.required(v('reg-email'), 'Email'), Check.email(v('reg-email')))],
      ['reg-whatsapp', first(Check.required(v('reg-whatsapp'), 'Nomor WhatsApp'), Check.phone(v('reg-whatsapp')))],
      ['reg-password', first(Check.required(pw, 'Password'), Check.password(pw))],
      ['reg-password2', pw === pw2 ? Check.required(pw2, 'Konfirmasi password') : 'Konfirmasi password tidak sama.'],
      ['reg-terms', byId('reg-terms').checked ? '' : 'Anda harus menyetujui syarat dan ketentuan.']
    ]);
    if (!ok) return;
    const btn = byId('btn-register-submit');
    setBusy(btn, true, 'Memproses...');
    try {
      const res = await Api.register({
        name: v('reg-name'), email: v('reg-email'),
        whatsapp: v('reg-whatsapp').replace(/[\s-]/g, ''), password: pw
      });
      form.reset();
      if (res && res.needsVerification === false) {
        const me = await Api.me();
        if (me && me.user) {
          Session.set(me.user);
          Toast.success('Akun dibuat', 'Selamat datang di BoostAja.ID.');
          Router.go('dashboard');
          return;
        }
      }
      Auth.setAlert('login-alert', 'success', 'Akun dibuat. Kami mengirim email verifikasi, klik tautan di email tersebut sebelum masuk.');
      Toast.success('Cek email Anda', 'Klik tautan verifikasi yang kami kirim.');
      Router.go('login');
    } catch (err) {
      Auth.fail('register-alert', err, 'pendaftaran', null);
    } finally {
      setBusy(btn, false);
    }
  };

  // Kirim ulang email verifikasi (memakai email yang diketik di kolom login)
  Auth.resend = async function () {
    const email = val('login-username').trim();
    const problem = first(Check.required(email, 'Email'), Check.email(email));
    if (problem) { Validate.run([['login-username', problem]]); return; }
    const btn = $('[data-action="resend-verification"]');
    setBusy(btn, true, 'Mengirim...');
    try {
      await Api.resendVerification(email);
      Toast.success('Email dikirim', 'Cek kotak masuk dan folder spam Anda.');
    } catch (err) {
      submitError(err, 'Pengiriman email verifikasi');
    } finally {
      setBusy(btn, false);
    }
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="resend-verification"]')) Auth.resend();
  });
    /* ===== 19c. NOTIFIKASI GAYA CHAT (tambahan) ===== */
  (function () {
    const ICON_ZAP = '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>';
    const ICON_X = '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>';
    const svg = (inner) => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';

    function fill(textEl, title, message) {
      clear(textEl);
      if (title) {
        const t = document.createElement('strong');
        t.textContent = title;
        textEl.appendChild(t);
      }
      if (message) {
        const m = document.createElement('span');
        m.textContent = message;
        textEl.appendChild(m);
      }
    }

    function present(type, title, message, duration, typingMs) {
      const rootEl = byId('toast-root');
      if (!rootEl) return;
      rootEl.classList.add('bubble-root');
      while (rootEl.children.length >= 3) rootEl.removeChild(rootEl.firstElementChild);

      const el = document.createElement('div');
      el.className = 'bubble bubble--' + type;
      el.setAttribute('role', type === 'error' ? 'alert' : 'status');

      const avatar = document.createElement('span');
      avatar.className = 'bubble__avatar';
      avatar.innerHTML = svg(ICON_ZAP);

      const box = document.createElement('div');
      box.className = 'bubble__box';
      const name = document.createElement('div');
      name.className = 'bubble__name';
      name.textContent = 'BoostAja.ID';
      const text = document.createElement('div');
      text.className = 'bubble__text';
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'bubble__close';
      close.setAttribute('aria-label', 'Tutup pesan');
      close.innerHTML = svg(ICON_X);

      box.appendChild(name);
      box.appendChild(text);
      box.appendChild(close);
      el.appendChild(avatar);
      el.appendChild(box);
      rootEl.appendChild(el);

      const remove = () => {
        if (!el.parentNode) return;
        el.classList.add('is-leaving');
        setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
      };
      close.addEventListener('click', remove);

      const reveal = () => {
        if (!el.parentNode) return;
        fill(text, title, message);
        if (duration > 0) setTimeout(remove, duration);
      };

      if (typingMs > 0) {
        text.innerHTML = '<span class="bubble__dots" aria-label="Sedang mengetik"><i></i><i></i><i></i></span>';
        setTimeout(reveal, typingMs);
      } else {
        reveal();
      }
    }

    // Semua notifikasi lama (success, error, warning, info) ikut tampil sebagai bubble chat
    Toast.show = (type, title, message, ms) =>
      present(type, title, message, ms === undefined ? CONFIG.toastDuration : ms, 0);

    // Sambutan setelah login
    Toast.welcome = (rawName) => {
      const short = String(rawName || '').trim().split(/\s+/)[0].split('@')[0] || 'Pelanggan';
      present('info', 'Selamat datang di akun Bos ' + short, 'Ada yang bisa kami bantu hari ini?', 7000, 900);
    };
  })();
  
  /* ===== 20. DASHBOARD ===== */
  const Dashboard = {
    enter() {
      Dashboard.renderSession();
      if (!State.orders.attempted) Orders.load();
      else Orders.render();
    },
    async refresh() {
      if (Api.isConfigured() && State.session) {
        try {
          const res = await Api.me();
          if (res && res.user) Session.set(res.user);
        } catch (_) { /* abaikan, data lama tetap tampil */ }
      }
      Orders.load(true);
    },
    renderSession() {
      const u = Profile.user();
      setText('user-name', u.name || u.username || (u.email ? u.email.split('@')[0] : 'Pelanggan'));
      const bal = u.balance === undefined || u.balance === null ? NaN : Number(u.balance);
      setText('balance-amount', Fmt.rupiah(bal));
      setText('balance-status', Number.isFinite(bal) ? 'Saldo dari server' : State.session ? 'Saldo belum tersedia' : 'Belum terhubung ke server');
      show(byId('connection-banner'), !State.session);
    },
    renderStats() {
      const s = State.orders;
      const ready = s.attempted && !s.error;
      const count = (list) => (ready ? String(s.items.filter((o) => list.indexOf(o.status) !== -1).length) : '-');
      setText('stat-total', ready ? String(s.items.length) : '-');
      setText('stat-processing', count(['pending', 'processing']));
      setText('stat-completed', count(['completed']));
      setText('stat-canceled', count(['canceled']));
      paint(s, byId('dashboard-recent-orders'), byId('dashboard-empty'), s.items.slice(0, 5).map(orderRow), false, {});
    }
  };

  /* ===== 21. HOOK HALAMAN ===== */
  const Hooks = {
    dashboard: () => Dashboard.enter(),
    catalog: () => Catalog.enter(),
    order: () => Order.enter(),
    deposit: () => Deposit.enter(),
    orders: () => Orders.enter(),
    transactions: () => Transactions.enter(),
    profile: () => Profile.render()
  };
  
  /* ===== 22. EVENT ===== */
  function togglePassword(btn) {
    const input = byId(btn.dataset.target);
    if (!input) return;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    btn.classList.toggle('is-active', reveal);
    btn.setAttribute('aria-label', reveal ? 'Sembunyikan password' : 'Tampilkan password');
  }

  const Actions = {
    'toggle-public-menu': () => Menu.togglePublic(),
    'open-sidebar': () => Menu.openSidebar(),
    'close-sidebar': () => Menu.closeSidebar(),
    'toggle-notif': () => Notifications.toggle(),
    'notif-read-all': () => Notifications.readAll(),
    'notif-clear': () => Notifications.clear(),
    'modal-cancel': () => Modal.close(false),
    'modal-confirm': () => Modal.close(true),
    'logout': () => Auth.logout(),
    'toggle-password': (el) => togglePassword(el),
    'filter-category': (el) => Catalog.filterBy(el.dataset.category),
    'refresh-dashboard': () => Dashboard.refresh(),
    'quick-amount': (el) => Deposit.quick(el),
    'refresh-deposits': () => Deposit.load(true),
    'reload-catalog': () => Catalog.load(true),
    'order-service': (el) => Order.pick(el.dataset.serviceId),
    'reset-order': () => Order.reset(),
    'refresh-orders': () => Orders.load(true),
    'orders-prev': () => Orders.page(-1),
    'orders-next': () => Orders.page(1),
    'refresh-transactions': () => Transactions.load(true)
  };

  const Submits = {
    'form-login': (f) => Auth.login(f),
    'form-register': (f) => Auth.register(f),
    'form-deposit': (f) => Deposit.submit(f),
    'form-order': (f) => Order.submit(f),
    'form-profile': () => Profile.save(),
    'form-password': (f) => Profile.changePassword(f)
  };

  const onCatalogSearch = debounce((v) => { State.catalog.query = v; Catalog.render(); }, 200);
  const onOrdersSearch = debounce((v) => { State.orders.query = v; State.orders.page = 1; Orders.render(); }, 200);

  function onClick(e) {
    const panel = byId('notif-panel');
    if (panel && !panel.hidden && !e.target.closest('#notif-panel') && !e.target.closest('[data-action="toggle-notif"]')) {
      Notifications.toggle(false);
    }
    if (e.target.closest('[data-nav]')) {
      Menu.closeSidebar();
      Menu.togglePublic(false);
    }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const fn = Actions[el.dataset.action];
    if (fn) fn(el);
  }

  function onSubmit(e) {
    const handler = Submits[e.target.id];
    if (!handler) return;
    e.preventDefault();
    Promise.resolve(handler(e.target)).catch((err) => {
      console.error('[BoostAja]', err);
      Toast.error('Terjadi kesalahan', 'Silakan coba lagi.');
    });
  }

  function onInput(e) {
    const t = e.target;
    if (t.id) Validate.clear(t.id);
    if (t.id === 'catalog-search') onCatalogSearch(t.value);
    else if (t.id === 'orders-search') onOrdersSearch(t.value);
    else if (t.id === 'order-quantity') Order.updateTotal();
  }

  function onChange(e) {
    const t = e.target;
    if (t.id) Validate.clear(t.id);
    if (t.name === 'method') Validate.clear('deposit-method');
    switch (t.id) {
      case 'catalog-sort': State.catalog.sort = t.value; Catalog.render(); break;
      case 'orders-status': State.orders.status = t.value; State.orders.page = 1; Orders.render(); break;
      case 'transactions-type': State.transactions.type = t.value; Transactions.render(); break;
      case 'order-category': Order.fillServices(); break;
      case 'order-service': Order.showInfo(); break;
      default: break;
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (Modal.isOpen()) Modal.close(false);
      else Menu.closeAll();
      return;
    }
    if (e.key === 'Tab' && Modal.isOpen()) {
      const f = [byId('modal-cancel'), byId('modal-confirm')];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[1].focus(); }
      else if (!e.shiftKey && i === 1) { e.preventDefault(); f[0].focus(); }
      else if (i === -1) { e.preventDefault(); f[1].focus(); }
    }
  }
  
  /* ===== 23. INISIALISASI ===== */
  async function init() {
    Empty.capture();
    setText('footer-year', String(new Date().getFullYear()));

    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
    window.addEventListener('error', (e) => console.error('[BoostAja]', e.error || e.message));
    window.addEventListener('unhandledrejection', (e) => console.error('[BoostAja]', e.reason));

    Notifications.render();
    Profile.render();
    Dashboard.renderSession();

    if (Api.isConfigured()) {
      Loading.show('Memeriksa sesi...');
      try {
        const res = await Api.me();
        if (res && res.user) Session.set(res.user);
      } catch (_) { /* tidak ada sesi aktif */ } finally {
        Loading.hide();
      }
    }
    Router.start();

        Router.start();
    const notice = Backend && Backend.takeNotice ? Backend.takeNotice() : null;
    if (notice) Toast[notice.type](notice.title, notice.message);
    
    window.__boostajaReady = true;
  }
init().catch((err) => {
  console.error('[BoostAja] Gagal inisialisasi', err);
  throw new Error('init gagal: ' + (err && err.stack ? err.stack : err));
});
})();