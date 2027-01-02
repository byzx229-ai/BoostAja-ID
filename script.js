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
    toastDuration: 4500,
    // URL alat cek Flag of Review. Kosongkan bila belum ada; tautan akan nonaktif (tidak ada URL karangan).
    flagToolUrl: ''
  };

  const CATEGORY_LABELS = {
    instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook',
    telegram: 'Telegram', x: 'X (Twitter)', lainnya: 'Lainnya'
  };
  const STATUS_LABELS = {
    pending: 'Menunggu', processing: 'Diproses', in_progress: 'In Progress', completed: 'Selesai', partial: 'Partial', canceled: 'Dibatalkan',
    failed: 'Gagal', refunded: 'Dikembalikan', success: 'Berhasil', paid: 'Dibayar', expired: 'Kedaluwarsa'
  };
  const TYPE_LABELS = { deposit: 'Deposit', order: 'Pemesanan', refund: 'Pengembalian' };

  // access: guest = hanya tamu, auth = wajib login, mixed = keduanya, any = bebas
  const ROUTES = {
    home: { title: 'Beranda', access: 'guest' },
    login: { title: 'Masuk', access: 'guest' },
    register: { title: 'Daftar', access: 'guest' },
    dashboard: { title: 'Dashboard', access: 'auth' },
    analytics: { title: 'Analitik Saya', access: 'auth' },
    catalog: { title: 'Katalog Layanan', access: 'mixed' },
    order: { title: 'Buat Pesanan', access: 'auth' },
    deposit: { title: 'Deposit', access: 'auth' },
    orders: { title: 'Riwayat Pesanan', access: 'auth' },
    transactions: { title: 'Riwayat Transaksi', access: 'auth' },
    profile: { title: 'Profil', access: 'auth' },
    // Halaman admin: menu hanya tampil untuk role admin, hak akses sebenarnya ditegakkan RLS
    admin: { title: 'Panel Admin', access: 'auth', admin: true },
    'admin-services': { title: 'Kelola Layanan', access: 'auth', admin: true, perms: ['services.list', 'services.create', 'services.edit', 'services.price', 'services.delete'] },
    'admin-orders': { title: 'Kelola Pesanan', access: 'auth', admin: true, perms: ['orders.manage', 'orders.status'] },
    'admin-deposits': { title: 'Kelola Deposit', access: 'auth', admin: true, perms: ['deposits.list', 'deposits.verify'] },
    'admin-customers': { title: 'Manajemen Pelanggan', access: 'auth', admin: true, perms: ['customers.list'] },
    'admin-guard': { title: 'Anti Double Order', access: 'auth', admin: true, perms: ['orders.locks'] },
    'admin-staff': { title: 'Manajemen Staff', access: 'auth', admin: true, owner: true },
    'admin-activity': { title: 'Aktivitas', access: 'auth', admin: true },
    contact: { title: 'Kontak Kami', access: 'mixed' },
    terms: { title: 'Ketentuan Layanan', access: 'mixed' },
    sistem: { title: 'Status Sistem', access: 'mixed' },
    privacy: { title: 'Kebijakan Privasi', access: 'mixed' },
    disclaimer: { title: 'Disclaimer Risiko', access: 'mixed' },
    faq: { title: 'Pertanyaan Umum', access: 'mixed' },
    docs: { title: 'Dokumentasi API', access: 'mixed' },
    status: { title: 'Status Pesanan', access: 'mixed' },
    blog: { title: 'Blog', access: 'mixed' },
    playground: { title: 'Digital Service Playground', access: 'mixed' },
    updates: { title: 'Pembaruan Layanan', access: 'auth' },
    monitoring: { title: 'Monitoring Layanan', access: 'auth' },
    tickets: { title: 'Tiket Bantuan', access: 'auth' },
    voucher: { title: 'Tukar Voucher', access: 'auth' },
    'deposit-wa': { title: 'Deposit via Admin', access: 'auth' },
    'admin-wa-deposits': { title: 'Deposit Voucher', access: 'auth', admin: true, owner: true },
    'deposit-qris': { title: 'Deposit QRIS', access: 'auth' },
    nokos: { title: 'Beli Nomor', access: 'auth' },
    'admin-nokos': { title: 'Beli Nomor (Admin)', access: 'auth', admin: true, owner: true },
    'admin-qris-deposits': { title: 'Deposit QRIS (Admin)', access: 'auth', admin: true, owner: true },
    referral: { title: 'Referal', access: 'auth' },
    level: { title: 'Level Saya', access: 'auth' },
    achievements: { title: 'Achievements', access: 'auth' },
    'admin-achievements': { title: 'Kelola Achievements', access: 'auth', admin: true, owner: true },
    'admin-notify': { title: 'Kelola Notifikasi', access: 'auth', admin: true, owner: true },
    'admin-message': { title: 'Pesan ke Pelanggan', access: 'auth', admin: true, perms: ['orders.manage', 'orders.status'] },
    explorer: { title: 'Service Explorer', access: 'mixed' },
    'admin-onboarding': { title: 'Kelola Onboarding', access: 'auth', admin: true, owner: true },
    receipts: { title: 'Receipt Saya', access: 'auth' },
    receipt: { title: 'Receipt', access: 'auth' },
    'admin-receipts': { title: 'Cari Receipt', access: 'auth', admin: true, perms: ['orders.manage', 'orders.status', 'deposits.list', 'deposits.verify', 'reports.transactions', 'balances.view'] },
    'admin-payouts': { title: 'Penarikan Komisi', access: 'auth', admin: true, owner: true },
    'admin-tickets': { title: 'Tiket Pelanggan', access: 'auth', admin: true, perms: ['support.manage'] },
    'admin-vouchers': { title: 'Kelola Voucher', access: 'auth', admin: true, owner: true },
    'admin-blog': { title: 'Kelola Blog', access: 'auth', admin: true, owner: true },
    'admin-ai': { title: 'Pengetahuan AI', access: 'auth', admin: true, owner: true },
    'admin-site': { title: 'Pengaturan Situs', access: 'auth', admin: true, owner: true },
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
  // Peran: owner, staff, customer. Pengecekan di sini hanya mengatur tampilan; database yang menolak akses.
  const userOf = () => (State.session && State.session.user) || null;
  const isOwner = () => { const u = userOf(); return Boolean(u && u.role === 'owner'); };
  const isStaff = () => { const u = userOf(); return Boolean(u && u.role === 'staff' && u.staffActive !== false); };
  const isAdmin = () => isOwner() || isStaff();   // boleh membuka panel (Owner atau Staff aktif)
  const can = (p) => { const u = userOf(); return isOwner() || Boolean(isStaff() && Array.isArray(u.perms) && u.perms.indexOf(p) !== -1); };
  const canAny = (list) => list.some(can);
  const routeAllowed = (r) => isAdmin() && (!r.owner || isOwner()) && (!r.perms || canAny(r.perms));
  function applyAccess(root) {
    $$('[data-admin-only]', root).forEach((el) => { el.hidden = !isAdmin(); });
    $$('[data-owner-only]', root).forEach((el) => { el.hidden = !isOwner(); });
    $$('[data-perm]', root).forEach((el) => { el.hidden = !canAny(String(el.dataset.perm).split(' ')); });
    // Grup menu admin yang semua tautannya tersembunyi (mis. staf tanpa izin) ikut disembunyikan beserta judulnya
    $$('[data-admin-group]', root).forEach((g) => { if (isAdmin()) g.hidden = !$$('.nav-link', g).some((a) => !a.hidden); });
    if (root) return;
    const badge = byId('admin-role-badge');
    if (badge) {
      badge.textContent = isOwner() ? 'Owner' : isStaff() ? 'Staff' : '';
      badge.className = 'role-badge role-badge--' + (isOwner() ? 'owner' : 'staff');
    }
    setText('sidebar-panel-label', isOwner() ? 'Panel Owner' : 'Panel Staff');
    setText('admin-overview-sub', isOwner() ? 'Ringkasan pelanggan, pesanan, dan transaksi.' : 'Ringkasan pekerjaan sesuai izin yang diberikan Owner.');
  }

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

  // Fungsi admin: hanya berhasil bila akun adalah admin dan RLS mengizinkan
  const ADMIN_API = ['adminStats', 'adminServices', 'adminSaveService', 'adminOrders',
    'adminSetOrderStatus', 'adminCustomers', 'adminTransactions',
    'adminDepositStats', 'adminDeposits', 'adminDepositSettings', 'adminSaveDepositSettings', 'adminAuditLog',
    'adminListCustomers', 'adminCustomerDetail', 'adminUpdateCustomer', 'adminListStaff', 'adminSetRole',
    'adminSetPermissions', 'adminSetStaffActive', 'adminResetPassword', 'adminSetAccountStatus', 'adminDeleteService',
    'providerBalance', 'providerMetaSync', 'providerListServices', 'providerImport', 'providerImportAll', 'ownerDeleteAllServices', 'adminSetRefill', 'adminGuardOverview', 'adminUpdateOrderGuard', 'adminSetServiceCooldown', 'adminOrderLocks', 'adminDuplicateLog', 'adminUnlockOrder'];
  const GUARD_API = ['checkOrderTarget', 'orderGuardSettings', 'providerForward', 'providerSync', 'providerRefill'];
  // Fungsi deposit QRIS (dibuat dan diverifikasi oleh Edge Function, bukan oleh browser)
  const DEPOSIT_API = ['checkDeposit', 'depositRow', 'depositSettings', 'depositConfig', 'expireMyDeposits', 'favList', 'favAdd', 'favRemove'];
  DEPOSIT_API.forEach((name) => {
    Api[name] = () => Promise.reject(new ApiError('NOT_CONNECTED', 'Server belum terhubung.'));
  });
  ADMIN_API.concat(GUARD_API).forEach((name) => {
    Api[name] = () => Promise.reject(new ApiError('NOT_CONNECTED', 'Server belum terhubung.'));
  });

  // Hubungkan ke Supabase jika supabase.js termuat dan siap
  const Backend = window.BoostAjaBackend;
  if (Backend && Backend.ready) {
    Api.isConfigured = () => true;
    ['me', 'login', 'register', 'logout', 'resendVerification', 'verifyOtp', 'sendLoginCode', 'verifyLoginCode', 'loginWithToken', 'services', 'orders',
      'createOrder', 'transactions', 'deposits', 'createDeposit', 'updateProfile', 'changePassword'].concat(ADMIN_API, DEPOSIT_API, GUARD_API)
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
        refunded: num(r.refunded),
        refill: String(r.refill_status || ''),
        uuid: String(r.uuid || ''),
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
        receipt: String(r.receipt || ''),
        date: r.created_at || r.createdAt || ''
      };
    },
    deposit: (r) => {
      r = r || {};
      const id = String(r.id == null ? '' : r.id);
      const exp = Date.parse(r.expires_at || '');
      return {
        id: id,
        short: String(r.short || id.slice(0, 8)).toUpperCase(),
        amount: num(r.amount),
        fee: num(r.fee_amount),
        gateway: num(r.gateway_fee),
        payable: num(r.payable_amount),
        method: String(r.method || r.payment_method || 'QRIS'),
        status: String(r.status || 'pending').toLowerCase(),
        qr: r.qr_string ? String(r.qr_string) : '',
        qrUrl: r.qr_url ? String(r.qr_url) : '',
        expires: Number.isFinite(exp) ? exp : NaN,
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
    seq: 0,
    inputValue: null,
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
      if (opts.input) {
        const wrap = document.createElement('div');
        wrap.className = 'field';
        const lab = document.createElement('label');
        lab.htmlFor = 'modal-input';
        lab.textContent = opts.input.label || '';
        const inp = document.createElement('input');
        inp.id = 'modal-input';
        inp.type = opts.input.type || 'text';
        if (opts.input.min != null) inp.min = opts.input.min;
        if (opts.input.max != null) inp.max = opts.input.max;
        if (opts.input.type === 'number') { inp.step = '1'; inp.inputMode = 'numeric'; }
        if (opts.input.maxLength) inp.maxLength = opts.input.maxLength;
        inp.value = opts.input.value == null ? '' : opts.input.value;
        wrap.appendChild(lab);
        wrap.appendChild(inp);
        body.appendChild(wrap);
      }
      Modal.inputValue = null;
      setText('modal-confirm', opts.confirmText || 'Lanjutkan');
      setText('modal-cancel', opts.cancelText || 'Batal');
      Modal.prevFocus = document.activeElement;
      Modal.seq += 1;
      show(byId('modal'), true);
      document.body.style.overflow = 'hidden';
      try { const fx = window.BoostAjaFX; if (fx && fx.modalIn) fx.modalIn(byId('modal'), Modal.prevFocus); } catch (_) { /* animasi opsional */ }
      byId('modal-confirm').focus();
      return new Promise((resolve) => { Modal.resolver = resolve; });
    },
    close(result) {
      const mi = byId('modal-input');
      Modal.inputValue = mi ? mi.value : null;
      const mEl = byId('modal');
      const seq = (Modal.seq += 1);
      const hide = () => { if (seq === Modal.seq) show(mEl, false); };   // abaikan bila dialog baru sudah dibuka
      let leaving = false;
      try { const fx = window.BoostAjaFX; leaving = Boolean(fx && fx.modalOut && mEl && !mEl.hidden && fx.modalOut(mEl, Modal.prevFocus, hide)); } catch (_) { leaving = false; }
      if (!leaving) hide();
      document.body.style.overflow = '';
      const r = Modal.resolver;
      Modal.resolver = null;
      if (Modal.prevFocus && Modal.prevFocus.focus) { try { Modal.prevFocus.focus(); } catch (_) { /* abaikan */ } }
      if (r) r(result);
    }
  };

  /* ===== 8. NOTIFIKASI PANEL ===== */
  const Notifications = {
    _ls(k, v) { try { if (v === undefined) return JSON.parse(window.localStorage.getItem(k) || '[]') || []; window.localStorage.setItem(k, JSON.stringify(v.slice(-100))); } catch (e) { return []; } return []; },
    _uk() { const u = (State.session && State.session.user) || {}; return String(u.id || u.email || ''); },
    add(type, title, message) {
      State.notifications.unshift({ type: type, title: title, message: message || '', time: new Date(), read: false });
      State.notifications = State.notifications.slice(0, 30);
      Notifications.render();
    },
    // Pengumuman dari server: tampil untuk semua pelanggan (lama/baru), status dibaca disimpan per akun
    setServer(items) {
      const uk = Notifications._uk(); if (!uk) return;
      const read = Notifications._ls('ba_ann_read:' + uk), gone = Notifications._ls('ba_ann_gone:' + uk);
      State.notifications = State.notifications.filter((n) => !n.sid);
      (items || []).forEach((a) => {
        if (!a || !a.id || gone.indexOf(a.id) >= 0) return;
        State.notifications.push({ sid: a.id, type: a.kind || 'info', title: a.title, message: a.body || '', time: a.ts ? new Date(a.ts) : new Date(), read: read.indexOf(a.id) >= 0 });
      });
      State.notifications.sort((x, y) => new Date(y.time) - new Date(x.time));
      Notifications.render();
    },
    readAll() {
      State.notifications.forEach((n) => { n.read = true; });
      const uk = Notifications._uk(); if (uk) Notifications._ls('ba_ann_read:' + uk, State.notifications.filter((n) => n.sid).map((n) => n.sid).concat(Notifications._ls('ba_ann_read:' + uk)));
      Notifications.render();
    },
    clear() {
      const uk = Notifications._uk();
      if (uk) Notifications._ls('ba_ann_gone:' + uk, State.notifications.filter((n) => n.sid).map((n) => n.sid).concat(Notifications._ls('ba_ann_gone:' + uk)));
      State.notifications = []; Notifications.render();
    },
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
        const msg = node.querySelector('[data-field="message"]');
        if (msg && n.message && n.message.length > 140) {
          msg.classList.add('is-clamp');
          const more = document.createElement('button');
          more.type = 'button'; more.className = 'notif-item__more'; more.textContent = 'Baca selengkapnya';
          more.addEventListener('click', () => { const on = msg.classList.toggle('is-clamp'); more.textContent = on ? 'Baca selengkapnya' : 'Tutup'; });
          msg.parentNode.insertBefore(more, msg.nextSibling);
        }
        // aksi per item: tombol (untuk papan ketik dan mouse), geser (sentuh), dan tombol Delete
        node.tabIndex = 0;
        const acts = document.createElement('div');
        acts.className = 'notif-item__acts';
        const mk = (cls, label, svg) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'notif-act ' + cls;
          b.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg>';
          const t = document.createElement('span'); t.textContent = label; b.appendChild(t);
          return b;
        };
        if (!n.read) {
          const rb = mk('notif-act--read', 'Tandai dibaca', '<polyline points="20 6 9 17 4 12"/>');
          rb.addEventListener('click', () => Notifications.readOne(n, node));
          acts.appendChild(rb);
        }
        const db = mk('notif-act--del', 'Hapus', '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>');
        db.addEventListener('click', () => Notifications.removeOne(n, node));
        acts.appendChild(db);
        (node.querySelector('.notif-item__body') || node).appendChild(acts);
        node.addEventListener('keydown', (e) => { if (e.target === node && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); Notifications.removeOne(n, node); } });
        node.addEventListener('swipeaction', (e) => {
          if (e.detail && e.detail.action === 'delete') Notifications.removeOne(n, node);
          else if (e.detail && e.detail.action === 'read') Notifications.readOne(n, node);
        });
        frag.appendChild(node);
      });
      list.appendChild(frag);
      const fx = window.BoostAjaMotion;
      if (fx) list.querySelectorAll('.notif-item').forEach((it) => fx.swipe(it, { canRight: () => it.classList.contains('is-unread') }));
      Notifications.badge();
    },
    badge() {
      show(byId('notif-empty'), State.notifications.length === 0);
      const unread = State.notifications.filter((n) => !n.read).length;
      const badge = byId('notif-badge');
      if (badge) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.hidden = unread === 0;
      }
    },
    readOne(n, node) {
      if (n.read) return;
      n.read = true;
      const uk = Notifications._uk();
      if (n.sid && uk) Notifications._ls('ba_ann_read:' + uk, [n.sid].concat(Notifications._ls('ba_ann_read:' + uk)));
      if (node) {
        node.classList.remove('is-unread');
        const dot = node.querySelector('.notif-item__dot');
        if (dot) { dot.classList.add('is-checked'); dot.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'; }   // centang digambar (CSS)
        const rb = node.querySelector('.notif-act--read'); if (rb) rb.hidden = true;   // disembunyikan, bukan dihapus: klik tidak dianggap di luar panel
      }
      Notifications.badge();
    },
    removeOne(n, node) {
      const i = State.notifications.indexOf(n);
      if (i < 0) return;
      const uk = Notifications._uk();
      if (n.sid && uk) Notifications._ls('ba_ann_gone:' + uk, [n.sid].concat(Notifications._ls('ba_ann_gone:' + uk)));
      State.notifications.splice(i, 1);
      const gone = (node && node.closest('.swp')) || node;
      const fin = () => { if (gone && gone.parentNode) gone.parentNode.removeChild(gone); Notifications.badge(); };
      const fx = window.BoostAjaMotion;
      if (gone && fx) fx.collapse(gone, fin); else setTimeout(fin, 0);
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
    current() { return (BA_HASH() || '').replace(/^#/, '').split(/[?/]/)[0] || 'home'; },
    go(name) {
      if (BA_HASH() === '#' + name) Router.handle();
      else BA_GO(name);
    },
    replace(name) {
      try { history.replaceState(null, '', '/' + name); } catch (_) { location.hash = name; return; }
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
      } else if (route.admin && !routeAllowed(route)) {
        Toast.warning('Akses ditolak', 'Anda tidak memiliki izin untuk halaman ini.');
        Router.replace('dashboard');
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
      document.title = name === 'home' ? 'BoostAja.ID – Suntik Sosmed Murah: Followers, Likes & Views' : route.title + ' - BoostAja.ID';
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
      if (r.receipt) {
        const side = $('.list-item__side', node);
        const a = document.createElement('a');
        a.className = 'receipt-link';
        a.href = '#receipt/' + r.receipt;
        a.textContent = 'Lihat Receipt';
        a.setAttribute('data-receipt-link', r.receipt);
        if (side) side.appendChild(a);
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
    meta: [Number.isFinite(o.quantity) ? 'Jumlah ' + Fmt.number(o.quantity) : '', Fmt.date(o.date),
      o.refunded > 0 ? 'Refund ' + Fmt.rupiah(o.refunded) : '',
      o.refill === 'processing' ? 'Refill diproses' : o.refill === 'completed' ? 'Refill selesai' : ''].filter(Boolean).join(' • '),
    status: o.status,
    statusText: STATUS_LABELS[o.status] || o.status,
    amount: Number.isFinite(o.amount) ? Fmt.rupiah(o.amount) : '',
    // Receipt ada untuk pesanan yang pembayarannya berhasil (bukan gagal/dibatalkan)
    receipt: o.uuid && ['pending', 'processing', 'in_progress', 'completed', 'partial'].indexOf(o.status) !== -1 ? 'order:' + o.uuid : ''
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
      let fxSnap = null;
      try { const fx = window.BoostAjaFX; if (fx && fx.snap) fxSnap = fx.snap(grid); } catch (_) { fxSnap = null; }
      clear(grid);
      const frag = document.createDocumentFragment();
      rows.forEach((item) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        node.dataset.fxKey = String(item.id || '');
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
      try { const fx = window.BoostAjaFX; if (fx && fx.play && fxSnap) fx.play(grid, fxSnap); } catch (_) { /* animasi opsional */ }

      const empty = rows.length === 0 && !s.loading;
      show(emptyEl, empty);
      if (!empty) return;
      if (s.error) Empty.set(emptyEl, 'Katalog belum tersedia', s.error);
      else if (s.items.length) Empty.set(emptyEl, 'Layanan tidak ditemukan', 'Coba ubah kata kunci atau kategori.');
      else Empty.set(emptyEl, 'Belum ada layanan', 'Layanan belum tersedia saat ini.');
    }
  };
  
  /* ===== 14. FORM PEMESANAN ===== */

  /* ===== Pilih Sosial Media (ikon asli buatan sendiri, bukan logo resmi) ===== */
  const PLATFORMS = [
    { key: 'all', label: 'Semua', color: '#6C7BFF', match: [], d: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>' },
    { key: 'instagram', label: 'Instagram', color: '#F0457E', match: ['instagram', 'ig '], d: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>' },
    { key: 'facebook', label: 'Facebook', color: '#4388FF', match: ['facebook', 'fb '], d: '<path d="M7 11v9H4v-9zM7 11l4-7c1.6 0 2.6 1 2.2 2.5L12.8 10H19a2 2 0 0 1 2 2.3l-1 6A2 2 0 0 1 18 20H7"/>' },
    { key: 'youtube', label: 'YouTube', color: '#F04452', match: ['youtube', 'yt '], d: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>' },
    { key: 'twitter', label: 'X (Twitter)', color: '#F5F7FF', match: ['twitter', 'x (', 'x-', 'x '], exact: ['x', 'twitter'], d: '<path d="M5 5l14 14M19 5L5 19"/>' },
    { key: 'tiktok', label: 'TikTok', color: '#41DC94', match: ['tiktok', 'tik tok'], d: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>' },
    { key: 'telegram', label: 'Telegram', color: '#3AA7E8', match: ['telegram'], d: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 8l9 6 9-6"/>' },
    { key: 'spotify', label: 'Spotify', color: '#16C784', match: ['spotify'], d: '<circle cx="12" cy="12" r="9"/><path d="M7.5 9.5c3-1 6.5-.7 9 .8M8 12.5c2.5-.7 5.3-.5 7.5.8M8.6 15.4c2-.5 4-.3 5.7.6"/>' },
    { key: 'google', label: 'Google', color: '#5B9BFF', match: ['google', 'maps', 'review'], d: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>' },
    { key: 'soundcloud', label: 'SoundCloud', color: '#FF7A1F', match: ['soundcloud'], d: '<path d="M4 15v-3M7 16V9M10 17V7M13 17V10M16 17v-5M19 17v-3"/>' },
    { key: 'whatsapp', label: 'WhatsApp', color: '#25D366', match: ['whatsapp', 'wa '], d: '<path d="M4 20l1.4-4.2A8 8 0 1 1 8.3 18.7z"/><path d="M9.5 9c.5 2.5 2.5 4.5 5 5l1-1.5-2-1-1 .8c-.8-.4-1.5-1.1-1.9-1.9l.8-1-1-2z"/>' },
    { key: 'threads', label: 'Threads', color: '#C7CEE0', match: ['threads'], d: '<circle cx="12" cy="12" r="3"/><path d="M15 12v1.2a2.2 2.2 0 0 0 4.4 0V12a7.4 7.4 0 1 0-3 6"/>' },
    { key: 'website', label: 'Website', color: '#8B7BFF', match: ['website', 'web traffic', 'traffic', 'seo'], d: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>' },
    { key: 'shopee', label: 'Shopee', color: '#FF5A3C', match: ['shopee', 'tokopedia', 'lazada'], d: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>' },
    { key: 'lainnya', label: 'Lainnya', color: '#8CAC9D', match: [], d: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>' }
  ];

  /* ===== Jenis layanan, urutan harga, folder kategori, favorit ===== */
  const SVC_TYPES = [
    ['Subscribers', /subscriber/], ['Followers', /follower|pengikut/], ['Members', /member|anggota/],
    ['Comments', /comment|komen/], ['Shares', /share|repost|retweet|bagikan/], ['Saves', /\bsave|simpan/],
    ['Live Stream', /\blive\b|stream/], ['Views', /view|tayang|impression|watch|\bplays?\b|reach/], ['Likes', /like|suka|reaction|react/]
  ];
  const svcType = (name) => { const n = String(name || '').toLowerCase(); const h = SVC_TYPES.find((t) => t[1].test(n)); return h ? h[0] : 'Lainnya'; };
  const priceOf = (i) => (Number.isFinite(i.price) ? i.price : Infinity);
  const byPrice = (a, b) => (priceOf(a) - priceOf(b)) || a.name.localeCompare(b.name);
  const FOLDER_ICON = '<svg class="icon folder__ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const STAR_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>';

  const catOf = (key) => String(key || '').split('|')[0];
  const Fav = {
    ids: new Set(),
    async load() {
      if (!State.session) return;
      try {
        const r = await Api.favList();
        Fav.ids = new Set((Array.isArray(r) ? r : []).map(String));
      } catch (_) { /* favorit hanya tambahan; abaikan jika gagal */ }
      Order.syncStar();
      Fav.render();
    },
    async toggle(id) {
      if (!State.session) { Toast.info('Masuk dulu', 'Silakan masuk untuk memakai layanan favorit.'); return; }
      const on = Fav.ids.has(id);
      // UI optimistis: layar langsung berubah, server menyusul. Gagal -> dikembalikan ke keadaan semula.
      Fav.busy = Fav.busy || new Set();
      if (Fav.busy.has(id)) return;
      Fav.busy.add(id);
      if (on) Fav.ids.delete(id); else Fav.ids.add(id);
      Order.syncStar();
      Fav.render();
      Toast.success(on ? 'Dihapus dari favorit' : 'Ditambahkan ke favorit', '');
      try {
        if (on) await Api.favRemove({ id: id }); else await Api.favAdd({ id: id });
      } catch (err) {
        if (on) Fav.ids.add(id); else Fav.ids.delete(id);
        Order.syncStar();
        Fav.render();
        submitError(err, 'Favorit');
      } finally { Fav.busy.delete(id); }
    },
    render() {
      const box = byId('fav-box');
      if (!box) return;
      clear(box);
      const items = State.catalog.items.filter((i) => Fav.ids.has(i.id)).sort(byPrice);
      if (!items.length) {
        const p = document.createElement('p');
        p.className = 'folders__empty';
        p.textContent = 'Belum ada layanan favorit. Tekan bintang pada layanan di mode Tunggal/Massal untuk menambahkannya.';
        box.appendChild(p);
        return;
      }
      const ul = document.createElement('ul');
      ul.className = 'folder__list is-open';
      items.forEach((i) => ul.appendChild(Folder.item(i)));
      box.appendChild(ul);
    }
  };

  const Folder = {
    open: null,
    ready: false,
    groups() {
      const p = PLATFORMS.find((x) => x.key === Platform.active);
      const allowed = p && p.key !== 'all' ? new Set(Platform.cats(p)) : null;
      const map = new Map();
      State.catalog.items.forEach((i) => {
        if (allowed && !allowed.has(i.category)) return;
        const type = svcType(i.name);
        const k = i.category + '|' + type;
        if (!map.has(k)) map.set(k, { key: k, cat: i.category, type: type, items: [] });
        map.get(k).items.push(i);
      });
      const arr = Array.from(map.values());
      arr.forEach((g) => g.items.sort(byPrice));
      arr.sort((a, b) => catLabel(a.cat).localeCompare(catLabel(b.cat)) || a.type.localeCompare(b.type));
      return arr;
    },
    item(i) {
      const li = document.createElement('li');
      li.className = 'folder__item' + (i.id === val('order-service') ? ' is-on' : '');
      li.dataset.id = i.id;
      const main = document.createElement('button');
      main.type = 'button';
      main.className = 'folder__pick';
      main.dataset.id = i.id;
      const n = document.createElement('span'); n.className = 'folder__name'; n.textContent = i.name;
      const pr = document.createElement('span'); pr.className = 'folder__price';
      pr.textContent = Number.isFinite(i.price) ? Fmt.rupiah(i.price) + ' / 1.000' : '-';
      main.appendChild(n); main.appendChild(pr);
      const star = document.createElement('button');
      star.type = 'button';
      star.className = 'folder__star' + (Fav.ids.has(i.id) ? ' is-on' : '');
      star.dataset.fav = i.id;
      star.setAttribute('aria-label', Fav.ids.has(i.id) ? 'Hapus dari favorit' : 'Tambah ke favorit');
      star.setAttribute('aria-pressed', Fav.ids.has(i.id) ? 'true' : 'false');
      star.innerHTML = STAR_ICON;
      li.appendChild(main); li.appendChild(star);
      return li;
    },
    render() { /* kategori kini berupa dropdown pencarian (Order.refreshOptions) */ },
    init() {
      if (Folder.ready) return;
      const handle = (e) => {
        const star = e.target.closest('[data-fav]');
        if (star) { Fav.toggle(star.dataset.fav); return; }
        const pick = e.target.closest('.folder__pick');
        if (pick) { Order.apply(pick.dataset.id); return; }
        const head = e.target.closest('.folder__head');
        if (head) { Folder.open = Folder.open === head.dataset.folder ? null : head.dataset.folder; Folder.render(); }
      };
      const fv = byId('fav-box');
      if (!fv) return;
      Folder.ready = true;
      fv.addEventListener('click', handle);
      const fb = byId('order-fav-btn');
      if (fb) fb.addEventListener('click', () => { const id = val('order-service'); if (id) Fav.toggle(id); });
      $$('input[name="order-mode"]').forEach((r) => r.addEventListener('change', () => Order.setMode(r.value)));
      const m = byId('order-mass');
      if (m) m.addEventListener('input', () => Order.updateTotal());
    }
  };

  const Platform = {
    active: 'all',
    owns(p, cat) {
      const c = String(cat || '').toLowerCase();
      if (p.key === 'all') return true;
      if (p.exact && p.exact.indexOf(c) !== -1) return true;
      if (c === p.key) return true;
      return p.match.some((m) => (c + ' ').indexOf(m) !== -1);
    },
    cats(p) {
      const all = Array.from(new Set(State.catalog.items.map((i) => i.category)));
      if (p.key === 'lainnya') {
        const known = PLATFORMS.filter((x) => x.key !== 'all' && x.key !== 'lainnya');
        return all.filter((c) => !known.some((k) => Platform.owns(k, c)));
      }
      return all.filter((c) => Platform.owns(p, c));
    },
    render() {
      const g = byId('platform-grid');
      if (!g) return;
      clear(g);
      const ns = 'http://www.w3.org/2000/svg';
      PLATFORMS.forEach((p) => {
        const n = p.key === 'all' ? State.catalog.items.length : Platform.cats(p).length;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ptile' + (n ? '' : ' is-empty');
        b.dataset.platform = p.key;
        b.dataset.action = 'platform-pick';
        b.style.setProperty('--pc', p.color);
        b.setAttribute('aria-pressed', 'false');
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('class', 'ptile__icon');
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = p.d;
        const t = document.createElement('span');
        t.className = 'ptile__label';
        t.textContent = p.label;
        b.appendChild(svg);
        b.appendChild(t);
        g.appendChild(b);
      });
      Platform.mark();
    },
    mark() {
      $$('.ptile', byId('platform-grid')).forEach((b) => {
        const on = b.dataset.platform === Platform.active;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    },
    choose(key) {
      const p = PLATFORMS.find((x) => x.key === key);
      if (!p) return;
      if (key !== 'all' && !Platform.cats(p).length) { Toast.info(p.label, 'Belum ada layanan untuk ' + p.label + '.'); return; }
      Platform.active = key;
      Platform.mark();
      Order.refreshOptions();
    },
    sync() {
      const cat = catOf(val('order-category'));
      if (cat) {
        const hit = PLATFORMS.find((p) => p.key !== 'all' && p.key !== 'lainnya' && Platform.owns(p, cat));
        Platform.active = hit ? hit.key : 'lainnya';
      }
      Platform.mark();
    }
  };


  /* ===== Dropdown dengan pencarian (Kategori & Layanan) + kotak Cari Layanan ===== */
  const Pick = {
    list: [],
    init() {
      $$('select[data-pick]').forEach((sel) => {
        if (sel.dataset.pickReady) return;
        sel.dataset.pickReady = '1';
        const wrap = document.createElement('div');
        wrap.className = 'pick';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pick__btn';
        btn.setAttribute('aria-haspopup', 'listbox');
        btn.setAttribute('aria-expanded', 'false');
        const lab = document.createElement('span');
        lab.className = 'pick__label';
        btn.appendChild(lab);
        btn.insertAdjacentHTML('beforeend', '<svg class="icon pick__chev" aria-hidden="true"><use href="#i-chevron"/></svg>');
        const panel = document.createElement('div');
        panel.className = 'pick__panel';
        panel.hidden = true;
        const q = document.createElement('input');
        q.type = 'text';
        q.className = 'pick__search';
        q.autocomplete = 'off';
        q.placeholder = sel.dataset.pick || 'Cari...';
        const ul = document.createElement('ul');
        ul.className = 'pick__list';
        ul.setAttribute('role', 'listbox');
        panel.appendChild(q);
        panel.appendChild(ul);
        wrap.appendChild(btn);
        wrap.appendChild(panel);
        sel.insertAdjacentElement('afterend', wrap);
        const o = { sel, wrap, btn, lab, panel, q, ul };
        Pick.list.push(o);
        btn.addEventListener('click', () => (panel.hidden ? Pick.open(o) : Pick.close(o)));
        q.addEventListener('input', () => Pick.render(o));
        q.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') { Pick.close(o); btn.focus(); }
          if (e.key === 'Enter') { e.preventDefault(); const f = ul.querySelector('li[data-v]'); if (f) Pick.choose(o, f.dataset.v); }
        });
        ul.addEventListener('click', (e) => {
          const li = e.target.closest('li[data-v]');
          if (li) Pick.choose(o, li.dataset.v);
        });
        new MutationObserver(() => Pick.sync(o)).observe(sel, { childList: true, attributes: true, attributeFilter: ['disabled'] });
        Pick.sync(o);
      });
      if (!Pick.bound) {
        Pick.bound = true;
        document.addEventListener('click', (e) => {
          Pick.list.forEach((o) => { if (!o.panel.hidden && !o.wrap.contains(e.target)) Pick.close(o); });
          const c = byId('order-search-combo');
          const hit = e.target.closest && e.target.closest('#order-search-list li[data-id]');
          if (hit) { Combo.pick(hit.dataset.id); return; }
          if (c && !c.contains(e.target)) Combo.close();
          else if (e.target.id === 'order-search') Combo.render();
        });
      }
    },
    open(o) {
      Pick.list.forEach((x) => { if (x !== o) Pick.close(x); });
      if (o.sel.disabled) return;
      o.panel.hidden = false;
      o.btn.setAttribute('aria-expanded', 'true');
      o.q.value = '';
      Pick.render(o);
      o.q.focus({ preventScroll: true });
    },
    close(o) { o.panel.hidden = true; o.btn.setAttribute('aria-expanded', 'false'); },
    choose(o, v) {
      o.sel.value = v;
      o.sel.dispatchEvent(new Event('change', { bubbles: true }));
      Pick.close(o);
      Pick.sync(o);
    },
    render(o) {
      const words = o.q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      clear(o.ul);
      let n = 0;
      Array.from(o.sel.options).forEach((opt) => {
        if (!opt.value) return;
        const low = opt.text.toLowerCase();
        if (words.some((w) => low.indexOf(w) === -1)) return;
        if (n >= 200) return;
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.dataset.v = opt.value;
        li.textContent = opt.text;
        if (opt.value === o.sel.value) li.classList.add('is-on');
        o.ul.appendChild(li);
        n++;
      });
      if (!n) { const li = document.createElement('li'); li.className = 'pick__empty'; li.textContent = 'Tidak ada data ditemukan.'; o.ul.appendChild(li); }
    },
    sync(o) {
      const opt = o.sel.options[o.sel.selectedIndex];
      o.lab.textContent = opt ? opt.text : '';
      o.btn.classList.toggle('is-placeholder', !o.sel.value);
      o.btn.disabled = o.sel.disabled;
      if (!o.panel.hidden) Pick.render(o);
    },
    syncAll() { Pick.list.forEach(Pick.sync); }
  };
  const Combo = {
    open() { const l = byId('order-search-list'); if (l) { l.hidden = false; byId('order-search').setAttribute('aria-expanded', 'true'); } },
    close() { const l = byId('order-search-list'); if (l) { l.hidden = true; byId('order-search').setAttribute('aria-expanded', 'false'); } },
    render() {
      const l = byId('order-search-list');
      const term = val('order-search').trim().toLowerCase();
      if (!l) return;
      if (!term) { Combo.close(); return; }
      clear(l);
      const hits = State.catalog.items.filter((i) => i.id === term || i.name.toLowerCase().indexOf(term) !== -1 || (catLabel(i.category) + ' ' + svcType(i.name)).toLowerCase().indexOf(term) !== -1).sort(byPrice).slice(0, 30);
      if (!hits.length) {
        const li = document.createElement('li'); li.className = 'combo__empty'; li.textContent = 'Tidak ada data ditemukan.'; l.appendChild(li);
      }
      hits.forEach((i) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.dataset.id = i.id;
        const a = document.createElement('span'); a.className = 'combo__name'; a.textContent = i.id + ' - ' + i.name;
        const b = document.createElement('span'); b.className = 'combo__meta';
        b.textContent = (Number.isFinite(i.price) ? Fmt.rupiah(i.price) + ' / 1.000 · ' : '') + catLabel(i.category) + ' ' + svcType(i.name);
        li.appendChild(a); li.appendChild(b);
        l.appendChild(li);
      });
      Combo.open();
    },
    pick(id) {
      Combo.close();
      const s = byId('order-search'); if (s) s.value = '';
      Order.apply(id);
    }
  };

  const Order = {
    pending: null,
    enter() {
      if (!State.catalog.attempted) Catalog.load();
      Pick.init();
      Folder.init();
      Order.showBalance();
      Order.refreshOptions();
      Fav.load();
      Order.setupInfo();
      if (Order.pending) {
        const want = Order.pending; Order.pending = null;
        if (State.catalog.items.length) Order.apply(want);
        else { // katalog masih dimuat: tunggu sebentar lalu pilihkan layanannya
          let tries = 0;
          const iv = setInterval(() => {
            tries += 1;
            if (State.catalog.items.length) { clearInterval(iv); if (State.view === 'order') Order.apply(want); }
            else if (tries > 40) clearInterval(iv);
          }, 150);
        }
      }
      if (val('order-target').trim()) Order.checkTarget();
    },
    selected() {
      const id = val('order-service');
      return State.catalog.items.find((i) => i.id === id) || null;
    },
    refreshOptions() {
      const sel = byId('order-category');
      if (!sel) return;
      const keep = sel.value;
      const groups = Folder.groups();
      clear(sel);
      sel.add(new Option(State.catalog.items.length ? 'Pilih kategori' : 'Katalog belum dimuat', ''));
      groups.forEach((g) => sel.add(new Option(catLabel(g.cat) + ' ' + g.type, g.key)));
      sel.value = groups.some((g) => g.key === keep) ? keep : '';
      Platform.render();
      Order.fillServices();
    },
    fillServices() {
      const svc = byId('order-service');
      if (!svc) return;
      const keep = svc.value;
      const cat = val('order-category');
      const items = State.catalog.items.filter((i) => i.category + '|' + svcType(i.name) === cat).sort(byPrice);
      clear(svc);
      svc.add(new Option(!cat ? 'Pilih kategori terlebih dahulu' : items.length ? 'Pilih layanan' : 'Tidak ada layanan', ''));
      items.forEach((i) => {
        const price = Number.isFinite(i.price) ? ' - ' + Fmt.rupiah(i.price) + ' / 1.000' : '';
        svc.add(new Option(i.name + price, i.id));
      });
      svc.disabled = items.length === 0;
      svc.value = items.some((i) => i.id === keep) ? keep : '';
      Platform.sync();
      Order.showInfo();
    },
    syncStar() {
      const b = byId('order-fav-btn');
      if (!b) return;
      const id = val('order-service');
      const on = Boolean(id) && Fav.ids.has(id);
      b.disabled = !id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    },
    showBalance() {
      const u = Profile.user();
      const bal = u.balance === undefined || u.balance === null ? NaN : Number(u.balance);
      setText('order-saldo', Number.isFinite(bal) ? Fmt.rupiah(bal) : 'Rp -');
    },
    showInfo() {
      Pick.syncAll();
      Order.syncStar();
      const s = Order.selected();
      const qty = byId('order-quantity');
      show(byId('order-service-info'), Boolean(s));
      if (s) {
        setText('order-service-desc', s.description);
        setText('order-info-price', Number.isFinite(s.price) ? Fmt.rupiah(s.price) + ' / 1.000' : '-');
        setText('order-info-min', Fmt.number(s.min));
        setText('order-info-max', Fmt.number(s.max));
        const stEl = byId('order-service-stats');
        if (stEl && window.BoostAjaServiceStats && s.id != null) window.BoostAjaServiceStats(stEl, s.id);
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
      if (Order.mode === 'massal') {
        const rows = Order.parseMass().filter((r) => !r.err);
        const sum = rows.reduce((a, r) => a + Math.ceil((s && Number.isFinite(s.price) ? s.price : 0) * r.qty / 1000), 0);
        setText('order-total', s && rows.length ? Fmt.rupiah(sum) : 'Rp -');
        return;
      }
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
      const key = item.category + '|' + svcType(item.name);
      const csel = byId('order-category');
      if (!Array.from(csel.options).some((o) => o.value === key)) { Platform.active = 'all'; Order.refreshOptions(); }
      csel.value = key;
      Order.fillServices();
      byId('order-service').value = item.id;
      Order.showInfo();
      Fav.render();
      const t = byId('order-target');
      if (t) t.focus({ preventScroll: true });
    },
    reset() {
      const f = byId('form-order');
      if (!f) return;
      f.reset();
      Validate.clearForm(f);
      Order.clearLock();
      Platform.active = 'all';
      Order.setMode('tunggal');
      const mr = byId('order-mass-result'); if (mr) { mr.hidden = true; clear(mr); }
      Order.refreshOptions();
    },
    mode: 'tunggal',
    setMode(m) {
      Order.mode = m;
      $$('input[name="order-mode"]').forEach((r) => { r.checked = r.value === m; });
      show(byId('cat-fields'), m !== 'favorit');
      show(byId('fav-box'), m === 'favorit');
      show(byId('single-fields'), m !== 'massal');
      show(byId('mass-field'), m === 'massal');
      if (m === 'favorit') Fav.render();
      Order.updateTotal();
    },
    // Format tiap baris: target|jumlah
    parseMass() {
      const s = Order.selected();
      return String(val('order-mass')).split('\n').map((l) => l.trim()).filter(Boolean).map((line, idx) => {
        const cut = line.lastIndexOf('|');
        const target = (cut === -1 ? line : line.slice(0, cut)).trim();
        const qtyRaw = cut === -1 ? '' : line.slice(cut + 1).trim();
        const qty = Number(qtyRaw);
        let err = '';
        if (cut === -1) err = 'Pakai format target|jumlah.';
        else if (Check.target(target)) err = Check.target(target);
        else if (!qtyRaw || !Number.isInteger(qty) || qty <= 0) err = 'Jumlah harus angka bulat lebih dari 0.';
        else if (s && Number.isFinite(s.min) && qty < s.min) err = 'Jumlah minimal ' + Fmt.number(s.min) + '.';
        else if (s && Number.isFinite(s.max) && qty > s.max) err = 'Jumlah maksimal ' + Fmt.number(s.max) + '.';
        return { n: idx + 1, line: line, target: target, qty: qty, err: err };
      });
    },
    async submitMass() {
      const s = Order.selected();
      const rows = Order.parseMass();
      const bad = rows.find((r) => r.err);
      const massErr = !rows.length ? 'Isi minimal satu baris target|jumlah.' : rows.length > 25 ? 'Maksimal 25 baris per pesanan massal.' : bad ? 'Baris ' + bad.n + ': ' + bad.err : '';
      const ok = Validate.run([
        ['order-service', s ? '' : 'Pilih layanan.'],
        ['order-mass', massErr],
        ['order-agree', byId('order-agree') && byId('order-agree').checked ? '' : 'Centang persetujuan sebelum memesan.']
      ]);
      if (!ok) return;
      const total = rows.reduce((a, r) => a + Math.ceil((Number.isFinite(s.price) ? s.price : 0) * r.qty / 1000), 0);
      const yes = await Modal.confirm({
        title: 'Kirim ' + rows.length + ' pesanan?',
        message: 'Tiap baris dikirim sebagai pesanan terpisah. Pemeriksaan saldo dan anti double order dilakukan server per baris.',
        rows: [['Layanan', s.name], ['Jumlah baris', String(rows.length)], ['Total perkiraan', Fmt.rupiah(total)]],
        confirmText: 'Kirim Semua'
      });
      if (!yes) return;
      const btn = byId('btn-order-submit');
      setBusy(btn, true, 'Mengirim...');
      const failed = [];
      let done = 0, stop = false;
      try {
        for (const r of rows) {
          if (stop) { failed.push({ r: r, why: 'Dilewati karena saldo tidak cukup.' }); continue; }
          try {
            const res = await Api.createOrder({ service_id: s.id, target: r.target, quantity: r.qty });
            if (res && res.ok === false && res.code === 'ORDER_LOCKED') { failed.push({ r: r, why: 'Target ini masih punya pesanan yang berjalan.' }); continue; }
            done++;
            if (res && res.order_id) Api.providerForward({ id: res.order_id }).catch(() => {});
          } catch (err) {
            failed.push({ r: r, why: (err && err.message) || 'Gagal.' });
            if (err && err.code === 'INSUFFICIENT_BALANCE') stop = true;
          }
        }
      } finally {
        setBusy(btn, false);
      }
      Api.me().then((fresh) => { if (fresh && fresh.user) Session.set(fresh.user); }).catch(() => {});
      State.orders.attempted = false;
      const box = byId('order-mass-result');
      clear(box);
      if (done) Notifications.add('success', 'Pesanan massal', done + ' pesanan dikirim: ' + s.name);
      if (!failed.length) {
        Toast.notify('order_created', 'Semua pesanan dikirim', done + ' pesanan berhasil dibuat.', { href: '#orders', hrefLabel: 'Lihat pesanan' });
        Order.reset();
        Router.go('orders');
        return;
      }
      Toast.warning(done + ' berhasil, ' + failed.length + ' gagal', 'Baris yang gagal tetap ada di kotak untuk dicoba lagi.');
      byId('order-mass').value = failed.map((f) => f.r.line).join('\n');
      failed.forEach((f) => { const p = document.createElement('p'); p.textContent = 'Baris ' + f.r.n + ': ' + f.why; box.appendChild(p); });
      box.hidden = false;
      Order.updateTotal();
    },
    async submit(form) {
      if (Order.mode === 'massal') return Order.submitMass();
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
        ['order-quantity', qErr],
        ['order-agree', byId('order-agree') && byId('order-agree').checked ? '' : 'Centang persetujuan sebelum memesan.']
      ]);
      if (!ok) return;
      if (Order.lock.active) { Order.focusLock(); return; }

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
        const res = await Api.createOrder({ service_id: s.id, target: target, quantity: qty });
        if (res && res.ok === false && res.code === 'ORDER_LOCKED') {
          Order.showLock(res);
          Order.focusLock();
          Toast.warning('Pesanan belum dapat dilakukan', 'Anda masih memiliki pesanan sebelumnya pada link/target ini.');
          return;
        }
        Toast.notify('order_created', 'Pesanan dikirim', 'Pantau statusnya di riwayat pesanan.', { href: '#orders', hrefLabel: 'Lihat pesanan' });
        Notifications.add('success', 'Pesanan dikirim', s.name);
        if (res && res.order_id) Api.providerForward({ id: res.order_id }).catch(() => {});
        Api.me().then((fresh) => { if (fresh && fresh.user) Session.set(fresh.user); }).catch(() => {});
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
  

  /* ===== 14b. INFORMASI PEMESANAN + ANTI DOUBLE ORDER (tampilan) =====
     Penentu kunci HANYA database (create_order / check_order_target). Kode di sini cuma menampilkan hitung mundur
     (dari sisa detik server, diukur dengan jam monotonik browser, bukan jam perangkat) dan menonaktifkan tombol. */
  const fmtCountdown = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const p = (n) => String(n).padStart(2, '0');
    return (d ? d + ' hari ' : '') + (d || h ? p(h) + ':' : '') + p(m) + ':' + p(sec % 60);
  };
  const LOCK_OPEN_TEXT = {
    active: 'Menunggu pesanan sebelumnya diproses',
    refill: 'Menunggu refill selesai',
    awaiting_refund: 'Menunggu refund selesai'
  };
  const lockStatusText = (r) => r.reason === 'refill' ? 'Refill Processing'
    : (STATUS_LABELS[r.status === 'cancelled' ? 'canceled' : r.status] || r.status || '-');

  Object.assign(Order, {
    lock: { active: false, endAt: null, tick: null, poll: null, seq: 0 },
    setupInfo() {
      const link = byId('flag-tool-link');
      if (link && !link.dataset.ready) {
        link.dataset.ready = '1';
        const url = CONFIG.flagToolUrl;
        if (/^https:\/\//i.test(url)) { link.href = url; link.target = '_blank'; }
        else { link.classList.add('is-disabled'); link.setAttribute('aria-disabled', 'true'); }
      }
    },
    playTutorial() {
      const v = byId('tutorial-video');
      const frame = byId('tutorial-box') && byId('tutorial-box').querySelector('.tutorial__frame');
      if (!v) return;
      v.controls = true;
      if (frame) frame.classList.add('is-playing');
      const p = v.play();
      if (p && p.catch) p.catch(() => { if (frame) frame.classList.remove('is-playing'); v.controls = false; });
    },
    openRefillTerms() {
      const open = () => {
        const d = byId('acc-refill');
        if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      };
      if (BA_HASH() !== '#order') { Router.go('order'); setTimeout(open, 250); } else open();
    },
    onTarget: debounce(() => Order.checkTarget(), 600),
    focusLock() {
      const b = byId('order-lock');
      if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    clearLock() {
      const L = Order.lock;
      clearInterval(L.tick); clearInterval(L.poll);
      L.tick = L.poll = L.endAt = null;
      L.active = false;
      L.seq++;
      show(byId('order-lock'), false);
      const btn = byId('btn-order-submit');
      if (btn) { btn.disabled = false; btn.classList.remove('is-locked'); }
    },
    showLock(r) {
      const L = Order.lock;
      clearInterval(L.tick); clearInterval(L.poll);
      L.active = true;
      show(byId('order-lock'), true);
      setText('order-lock-status', lockStatusText(r));
      const btn = byId('btn-order-submit');
      if (btn) { btn.disabled = true; btn.classList.add('is-locked'); }
      const secs = r.remaining_seconds;
      if (secs == null) {
        L.endAt = null;
        setText('order-lock-time', LOCK_OPEN_TEXT[r.reason] || 'Menunggu pesanan sebelumnya selesai');
        L.poll = setInterval(() => Order.checkTarget(), 15000);
        return;
      }
      L.endAt = performance.now() + secs * 1000;
      const draw = () => {
        const left = Math.ceil((L.endAt - performance.now()) / 1000);
        setText('order-lock-time', fmtCountdown(left));
        if (left <= 0) { clearInterval(L.tick); Order.checkTarget(); }
      };
      draw();
      L.tick = setInterval(draw, 1000);
    },
    async checkTarget() {
      const target = val('order-target').trim();
      const L = Order.lock;
      if (target.length < 3 || /\s/.test(target) || !State.session) { Order.clearLock(); return; }
      const seq = ++L.seq;
      try {
        const r = await Api.checkOrderTarget({ target: target });
        if (seq !== L.seq) return;
        if (r && r.locked) Order.showLock(r);
        else Order.clearLock();
      } catch (_) {
        // Gagal cek tidak membuka kunci: server tetap menolak saat pesanan dikirim.
      }
    }
  });

  /* ===== 15. RIWAYAT PESANAN ===== */
  const Orders = {
    enter() {
      if (!State.orders.attempted) Orders.load();
      else Orders.render();
      // Ambil status terbaru dari penyedia; bila ada perubahan (mis. refund), muat ulang data.
      Api.providerSync({}).then((r) => {
        if (r && r.changed) {
          State.orders.attempted = false;
          Orders.load(true);
          Api.me().then((fresh) => { if (fresh && fresh.user) Session.set(fresh.user); }).catch(() => {});
        }
      }).catch(() => {});
    },
    async refill(id) {
      const o = State.orders.items.find((x) => x.uuid === id);
      const yes = await Modal.confirm({
        title: 'Ajukan refill?',
        message: 'Refill hanya dijamin satu kali dan hanya untuk layanan bergaransi. Selama refill diproses Anda tidak dapat memesan ulang ke link yang sama.',
        rows: o ? [['Pesanan', '#' + o.id], ['Target', o.target]] : [],
        confirmText: 'Ajukan Refill'
      });
      if (!yes) return;
      try {
        await Api.providerRefill({ id: id });
        Toast.success('Refill diajukan', 'Prosesnya 3-7 hari atau lebih.');
        State.orders.attempted = false;
        Orders.load(true);
      } catch (err) {
        submitError(err, 'Pengajuan refill');
      }
    },
    async cancel(id) {
      const o = State.orders.items.find((x) => x.uuid === id);
      const back = o && Number.isFinite(o.amount) ? Math.floor(o.amount * 0.99) : null;
      const yes = await Modal.confirm({
        title: 'Batalkan pesanan?',
        message: 'Pesanan akan dibatalkan dan saldo dikembalikan 99% dari harga pesanan (1% biaya pembatalan). Bagian yang sudah terkirim tidak dikembalikan. Tindakan ini tidak dapat dibatalkan.',
        rows: o ? [['Pesanan', '#' + o.id], ['Target', o.target]].concat(back != null ? [['Saldo kembali', Fmt.rupiah(back)]] : []) : [],
        confirmText: 'Ya, Batalkan'
      });
      if (!yes) return;
      try {
        const r = await Api.providerCancel({ id: id });
        if (r && r.requested && r.status !== 'cancelled' && r.status !== 'partial') Toast.success('Permintaan dikirim', 'Pembatalan sedang diproses penyedia. Status akan diperbarui otomatis.');
        else Toast.success('Pesanan dibatalkan', 'Saldo sudah dikembalikan (99%).');
        State.orders.attempted = false;
        Orders.load(true);
        Api.me().then((fresh) => { if (fresh && fresh.user) Session.set(fresh.user); }).catch(() => {});
      } catch (err) {
        submitError(err, 'Pembatalan pesanan');
      }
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
      const slice = all.slice((s.page - 1) * CONFIG.pageSize, s.page * CONFIG.pageSize);
      $$('#orders-list .list-item').forEach((el, i) => {
        const o = slice[i];
        const side = $('.list-item__side', el);
        if (o && o.uuid && side && ['pending', 'processing', 'in_progress'].indexOf(o.status) !== -1) {
          const cb = document.createElement('button');
          cb.type = 'button';
          cb.className = 'btn btn--ghost btn--sm';
          cb.dataset.action = 'order-cancel';
          cb.dataset.id = o.uuid;
          cb.textContent = 'Batalkan';
          side.appendChild(cb);
          return;
        }
        if (!o || !o.uuid || o.status !== 'completed' || o.refill || !side) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--ghost btn--sm';
        btn.dataset.action = 'order-refill';
        btn.dataset.id = o.uuid;
        btn.textContent = 'Refill';
        side.appendChild(btn);
      });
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
        amount: Number.isFinite(t.amount) ? sign + ' ' + Fmt.rupiah(Math.abs(t.amount)) : '',
        receipt: t.receipt
      };
    },
    render() {
      const s = State.transactions;
      const rows = s.items.filter((t) => s.type === 'all' || t.type === s.type).map(Transactions.row);
      paint(s, byId('transactions-list'), byId('transactions-empty'), rows, s.type !== 'all',
        { title: 'Transaksi tidak ditemukan', text: 'Tidak ada transaksi untuk jenis yang dipilih.' });
    }
  };
  
  /* ===== 17. DEPOSIT (Dynamic QRIS) =====
     Browser hanya MENAMPILKAN. Pembuatan QRIS dan penambahan saldo dikerjakan Edge Function
     dan database. Status "Berhasil" hanya muncul jika database sudah mencatat deposit berstatus paid. */
  const DEPOSIT_DEFAULTS = { min_amount: 1000, fee_percent: 0.7, ttl_minutes: 15 };
  const DEPOSIT_STATUS_TEXT = { pending: 'Menunggu pembayaran', paid: 'Berhasil', expired: 'Kedaluwarsa', failed: 'Gagal' };

  const Deposit = {
    settings: Object.assign({}, DEPOSIT_DEFAULTS),
    active: null,      // deposit yang QR-nya sedang tampil
    offset: 0,         // selisih jam server dikurangi jam perangkat (ms), untuk countdown yang akurat
    tickTimer: null,
    pollTimer: null,
    pollCount: 0,
    checking: false,
    creating: false,

    // Hitung biaya dengan bilangan bulat agar sama persis dengan pembulatan di database
    feeFor(amount) {
      const pct100 = Math.round(Deposit.settings.fee_percent * 100);
      return Math.floor((amount * pct100 + 5000) / 10000);
    },
    pctText() { return String(Deposit.settings.fee_percent).replace('.', ',') + '%'; },
    now() { return Date.now() + Deposit.offset; },
    effStatus(d) {
      if (d.status === 'pending' && Number.isFinite(d.expires) && Deposit.now() > d.expires) return 'expired';
      return d.status;
    },

    enter() {
      Deposit.applySettings();
      Deposit.preview();
      Api.depositSettings().then((cfg) => {
        if (cfg && Number.isFinite(cfg.min_amount) && Number.isFinite(cfg.fee_percent)) {
          Deposit.settings = Object.assign({}, DEPOSIT_DEFAULTS, cfg);
          Deposit.applySettings();
          Deposit.preview();
        }
      }).catch(() => { /* pakai nilai bawaan, server tetap memvalidasi */ });
      // QRIS hanya dibuka bila server melaporkan provider pembayaran sudah dikonfigurasi (tidak ada pembayaran palsu).
      Promise.resolve().then(() => Api.depositConfig ? Api.depositConfig() : null).then((c) => { if (c && c.enabled === true) Deposit.unfreeze(); }).catch(() => {});
      if (Deposit.active) Deposit.show(Deposit.active, false);
      Promise.resolve().then(() => Api.expireMyDeposits()).catch(() => {}).then(() => Deposit.load());
    },
    unfreeze() {
      document.body.classList.add('qris-on');
      // Cari kotak "QRIS" berdasarkan namanya (bisa sudah tidak beku karena QRIS Manual aktif)
      const card = document.querySelector('#deposit-method-card');
      if (!card) return;
      let d = null;
      card.querySelectorAll('details.pay').forEach((x) => { const n = x.querySelector('.pay__name'); if (n && /^\s*QRIS\s*$/.test(n.textContent || '')) d = x; });
      if (!d || d.dataset.live) return;
      d.dataset.live = '1';
      d.classList.remove('pay--frozen');
      const b = d.querySelector('.pay__badge'); if (b) { b.textContent = 'Aktif'; b.classList.remove('pay__badge--off'); }
      // Opsi "Dynamic QRIS" = tombol yang masih disabled di dalam kotak ini
      const o = d.querySelector('button.pay-opt');
      if (o) {
        o.disabled = false; o.removeAttribute('aria-disabled'); o.setAttribute('aria-checked', 'true'); o.classList.add('is-on');
        const sm = o.querySelector('small'); if (sm) sm.textContent = 'Scan dengan aplikasi bank atau e-wallet apa pun. Saldo masuk otomatis.';
        const ob = o.querySelector('.pay__badge'); if (ob) ob.remove();
        const man = d.querySelector('a[data-qris-manual]'); if (man) { man.setAttribute('aria-checked', 'false'); man.classList.remove('is-on'); }
        // Menekan opsi ini = lanjut ke kolom nominal (form QRIS otomatis ada tepat di bawah daftar metode)
        o.addEventListener('click', () => {
          if (window.BA_DEPPICK) window.BA_DEPPICK('dynamic', false);
          const f = document.getElementById('deposit-form-card');
          if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
          const i = document.getElementById('deposit-amount');
          if (i) setTimeout(() => { try { i.focus({ preventScroll: true }); } catch (e) { i.focus(); } }, 350);
        });
      }
      d.open = true;
    },
    async load(manual) {
      await fetchInto(State.deposits, Api.deposits, norm.deposit,
        loadHooks('deposits', 'deposit-empty', () => Deposit.render()), manual);
      Deposit.resume();
    },
    // Jika masih ada deposit menunggu pembayaran, tampilkan QR-nya lagi (mis. setelah halaman dimuat ulang)
    resume() {
      if (Deposit.active || !State.deposits.attempted || State.deposits.error) return;
      const open = State.deposits.items.find((d) => d.status === 'pending' && (d.qr || d.qrUrl) && Deposit.effStatus(d) === 'pending');
      if (open) Deposit.show(open, false);
    },
    render() {
      const s = State.deposits;
      const rows = s.items.map((d) => {
        const st = Deposit.effStatus(d);
        return {
          title: 'Deposit ' + d.method,
          subtitle: d.short ? '#' + d.short : '',
          meta: [Fmt.date(d.date), Number.isFinite(d.payable) && d.fee > 0 ? 'Bayar ' + Fmt.rupiah(d.payable) : ''].filter(Boolean).join(' • '),
          status: st,
          statusText: STATUS_LABELS[st] || st,
          amount: Number.isFinite(d.amount) ? Fmt.rupiah(d.amount) : ''
        };
      });
      paint(s, byId('deposit-list'), byId('deposit-empty'), rows, false, {});
    },

    /* ----- Formulir ----- */
    applySettings() {
      const input = byId('deposit-amount');
      const min = Deposit.settings.min_amount;
      if (input) { input.min = String(min); input.placeholder = 'Minimal ' + nf.format(min); }
      setText('dep-sum-fee-label', 'Biaya layanan ' + Deposit.pctText());
      setText('dep-min', Fmt.rupiah(min));
      setText('dep-fee-rate', Deposit.pctText());
      setText('deposit-hint', 'Minimal deposit ' + Fmt.rupiah(min) + '. Biaya layanan ' + Deposit.pctText() +
        ' ditambahkan ke total bayar, ditambah biaya payment gateway sekitar Rp150–200 (nominal pasti tampil di halaman QRIS). Saldo masuk 100% sesuai nominal deposit.');
    },
    preview() {
      const raw = val('deposit-amount').trim();
      const amount = Number(raw);
      const ok = raw !== '' && Number.isInteger(amount) && amount > 0;
      const fee = ok ? Deposit.feeFor(amount) : NaN;
      setText('dep-sum-amount', ok ? Fmt.rupiah(amount) : 'Rp -');
      setText('dep-sum-fee', ok ? Fmt.rupiah(fee) : 'Rp -');
      setText('dep-sum-total', ok ? Fmt.rupiah(amount + fee) : 'Rp -');
      setText('dep-sum-credit', ok ? Fmt.rupiah(amount) : 'Rp -');
      setText('dep-got', ok ? Fmt.rupiah(amount) : 'Rp -');
    },
    quick(btn) {
      const input = byId('deposit-amount');
      if (!input) return;
      input.value = btn.dataset.amount;
      Validate.clear('deposit-amount');
      Deposit.preview();
      input.focus();
    },
    async submit(form) {
      if (Deposit.creating) return;
      // QRIS Manual: setelah nominal diisi, lanjut ke halaman terpisah (nominal ikut terisi di sana)
      if ((window.BA_DEP_METHOD || (document.body.classList.contains('qris-on') ? 'dynamic' : 'manual')) === 'manual') {
        const rawM = val('deposit-amount').trim();
        const nM = Number(rawM);
        const okM = Validate.run([
          ['deposit-amount', !rawM ? 'Nominal wajib diisi.'
            : !Number.isInteger(nM) ? 'Nominal harus angka bulat.'
            : (nM < 1000 || nM > 5000000) ? 'Nominal QRIS Manual Rp1.000 sampai Rp5.000.000.' : '']
        ]);
        if (!okM) return;
        window.BA_DEP_AMT = nM;
        if (window.BA_GO) window.BA_GO('deposit-qris'); else location.hash = '#deposit-qris';
        return;
      }
      const raw = val('deposit-amount').trim();
      const amount = Number(raw);
      const min = Deposit.settings.min_amount;
      const ok = Validate.run([
        ['deposit-amount', !raw ? 'Nominal wajib diisi.'
          : !Number.isInteger(amount) ? 'Nominal harus angka bulat.'
          : amount < min ? 'Minimal deposit ' + Fmt.rupiah(min) + '.' : '']
      ]);
      if (!ok) return;

      const fee = Deposit.feeFor(amount);
      const yes = await Modal.confirm({
        title: 'Buat QRIS deposit?',
        message: 'Biaya layanan dan biaya payment gateway (sekitar Rp150–200) ditambahkan ke total bayar. Saldo yang masuk tetap 100% sesuai nominal deposit.',
        rows: [
          ['Nominal deposit', Fmt.rupiah(amount)],
          ['Biaya layanan ' + Deposit.pctText(), Fmt.rupiah(fee)],
          ['Total bayar (belum termasuk gateway)', Fmt.rupiah(amount + fee)],
          ['Saldo masuk', Fmt.rupiah(amount)]
        ],
        confirmText: 'Buat QRIS'
      });
      if (!yes) return;

      const btn = byId('btn-deposit-submit');
      Deposit.creating = true;
      show(byId('deposit-unavailable'), false);
      setBusy(btn, true, 'Membuat QRIS...');
      try {
        const res = await Api.createDeposit({ amount: amount });
        if (!res || !res.deposit) throw new ApiError('DEPOSIT_ERROR', 'Respons server tidak lengkap. Coba lagi.');
        Deposit.syncClock(res.server_time);
        Deposit.show(norm.deposit(res.deposit), true);
        Toast.info('QRIS dibuat', 'Selesaikan pembayaran sebelum waktu habis.');
        Notifications.add('info', 'Deposit dibuat', Fmt.rupiah(amount) + ' (bayar ' + Fmt.rupiah(amount + fee) + ')');
        form.reset();
        Deposit.preview();
        State.deposits.attempted = false;
        Deposit.load();
      } catch (err) {
        if (err && err.code === 'PROVIDER_NOT_CONFIGURED') {
          show(byId('deposit-unavailable'), true);
          Toast.warning('Deposit belum aktif', err.message);
        } else if (err && err.code === 'AMOUNT_TOO_LOW' && err.min_amount) {
          Deposit.settings.min_amount = err.min_amount;
          Deposit.applySettings();
          Validate.setError('deposit-amount', err.message);
        } else {
          submitError(err, 'Deposit');
        }
      } finally {
        Deposit.creating = false;
        setBusy(btn, false);
      }
    },

    /* ----- Panel QR ----- */
    syncClock(serverTime) {
      const t = Date.parse(serverTime || '');
      if (Number.isFinite(t)) Deposit.offset = t - Date.now();
    },
    show(d, scroll) {
      Deposit.stopTimers();
      Deposit.active = d;
      const card = byId('deposit-qr-card');
      show(card, true);
      setText('dep-qr-amount', Fmt.rupiah(d.payable));
      setText('dep-qr-id', '#' + d.short);
      setText('dep-qr-base', Fmt.rupiah(d.amount));
      setText('dep-qr-fee', Fmt.rupiah(d.fee + (d.gateway > 0 ? d.gateway : 0)));
      { const fl = byId('dep-qr-fee') && byId('dep-qr-fee').previousElementSibling; if (fl) fl.textContent = d.gateway > 0 ? 'Biaya layanan + payment gateway' : 'Biaya layanan'; }
      setText('dep-qr-credit', Fmt.rupiah(d.amount));
      Deposit.drawQr(d);
      Deposit.paintStatus();
      Deposit.startTimers();
      if (scroll && card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    qrSvg(q) {
      const n = q.getModuleCount();
      const m = 2; // zona hening (modul)
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + (n + 2 * m) + ' ' + (n + 2 * m));
      svg.setAttribute('shape-rendering', 'crispEdges');
      svg.setAttribute('aria-hidden', 'true');
      const bg = document.createElementNS(NS, 'rect');
      bg.setAttribute('width', String(n + 2 * m));
      bg.setAttribute('height', String(n + 2 * m));
      bg.setAttribute('fill', '#fff');
      svg.appendChild(bg);
      let path = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (q.isDark(r, c)) path += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
        }
      }
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', path);
      p.setAttribute('fill', '#000');
      svg.appendChild(p);
      return svg;
    },
    drawQr(d) {
      const frame = byId('dep-qr-frame');
      if (!frame) return;
      clear(frame);
      // QR dibuat dari data QRIS yang dikirim provider. Tidak ada QR statis atau buatan sendiri.
      if (d.qr && typeof window.qrcode === 'function') {
        try {
          const q = window.qrcode(0, 'M');
          q.addData(d.qr);
          q.make();
          frame.appendChild(Deposit.qrSvg(q));
          return;
        } catch (_) { /* coba gambar dari provider */ }
      }
      if (d.qrUrl && /^https:\/\//i.test(d.qrUrl)) {
        const img = new Image();
        img.src = d.qrUrl;
        img.alt = 'Kode QRIS pembayaran';
        frame.appendChild(img);
        return;
      }
      const msg = document.createElement('div');
      msg.className = 'deposit-qr__frame-msg';
      msg.textContent = 'QR tidak dapat ditampilkan. Muat ulang halaman atau hubungi admin.';
      frame.appendChild(msg);
    },
    paintStatus() {
      const d = Deposit.active;
      if (!d) return;
      const st = Deposit.effStatus(d);
      const badge = byId('dep-qr-status');
      if (badge) {
        badge.className = 'status status--' + st;
        badge.textContent = DEPOSIT_STATUS_TEXT[st] || st;
      }
      const card = byId('deposit-qr-card');
      if (card) {
        card.classList.toggle('is-paid', st === 'paid');
        card.classList.toggle('is-expired', st === 'expired' || st === 'failed');
      }
      const frame = byId('dep-qr-frame');
      if (frame) {
        const old = $('.deposit-qr__frame-msg', frame);
        if (old && st !== 'pending') old.remove();
        frame.classList.toggle('is-dim', st !== 'pending');
        if (st !== 'pending' && !$('.deposit-qr__frame-msg', frame)) {
          const msg = document.createElement('div');
          msg.className = 'deposit-qr__frame-msg';
          msg.textContent = st === 'paid' ? 'Pembayaran diterima' : st === 'expired' ? 'QR kedaluwarsa' : 'Deposit gagal';
          frame.appendChild(msg);
        }
      }
      setText('dep-qr-note', st === 'paid'
        ? 'Pembayaran terverifikasi. ' + Fmt.rupiah(d.amount) + ' sudah masuk ke saldo Anda.'
        : st === 'expired' ? 'Waktu pembayaran habis dan saldo tidak bertambah. Buat deposit baru bila masih ingin mengisi saldo.'
        : st === 'failed' ? 'Deposit gagal diproses. Saldo tidak bertambah. Coba buat deposit baru.'
        : 'Buka aplikasi bank atau e-wallet, pilih Scan QRIS, lalu bayar tepat sesuai nominal di atas. Halaman ini diperbarui otomatis.');
      setText('dep-qr-timer-label', st === 'pending' ? 'Sisa waktu' : 'Status');
      show(byId('btn-deposit-check'), st === 'pending');
      Deposit.updateTimer();
    },
    updateTimer() {
      const d = Deposit.active;
      if (!d) return;
      const st = Deposit.effStatus(d);
      const el = byId('dep-qr-timer');
      if (!el) return;
      if (st !== 'pending') { el.textContent = DEPOSIT_STATUS_TEXT[st] || st; return; }
      const rem = Number.isFinite(d.expires) ? Math.max(0, d.expires - Deposit.now()) : NaN;
      if (!Number.isFinite(rem)) { el.textContent = '--:--'; return; }
      const sec = Math.ceil(rem / 1000);
      el.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    },
    startTimers() {
      Deposit.pollCount = 0;
      Deposit.tickTimer = setInterval(() => {
        const d = Deposit.active;
        if (!d) return;
        const was = d.status === 'pending' && !d.expiredHandled && Deposit.effStatus(d) === 'expired';
        Deposit.updateTimer();
        if (was) {
          // Waktu habis: satu kali pemeriksaan terakhir ke server sebelum dinyatakan kedaluwarsa
          d.expiredHandled = true;
          Deposit.paintStatus();
          Deposit.check(false);
          Deposit.stopTimers();
        }
      }, 1000);
      Deposit.pollTimer = setInterval(() => {
        const d = Deposit.active;
        if (!d || State.view !== 'deposit' || document.hidden || Deposit.effStatus(d) !== 'pending') return;
        Deposit.pollCount += 1;
        // Tiap 4 detik membaca baris deposit milik sendiri (diubah webhook); tiap ~32 detik minta server memeriksa ke provider
        if (Deposit.pollCount % 8 === 0) Deposit.check(false);
        else Deposit.refreshRow();
      }, 4000);
    },
    stopTimers() {
      if (Deposit.tickTimer) clearInterval(Deposit.tickTimer);
      if (Deposit.pollTimer) clearInterval(Deposit.pollTimer);
      Deposit.tickTimer = null;
      Deposit.pollTimer = null;
    },
    applyUpdate(raw, serverTime) {
      const d = Deposit.active;
      if (!d || !raw || String(raw.id) !== d.id) return;
      Deposit.syncClock(serverTime);
      const next = norm.deposit(raw);
      const wasPaid = d.status === 'paid';
      d.status = next.status;
      if (Number.isFinite(next.expires)) d.expires = next.expires;
      Deposit.paintStatus();
      if (next.status === 'paid' && !wasPaid) Deposit.onPaid(d);
      else if (next.status !== 'pending') Deposit.stopTimers();
    },
    async refreshRow() {
      const d = Deposit.active;
      if (!d) return;
      try {
        const row = await Api.depositRow({ id: d.id });
        if (row) Deposit.applyUpdate(row);
      } catch (_) { /* coba lagi pada putaran berikutnya */ }
    },
    // Periksa ke server. Server yang bertanya ke provider; hasil dari browser tidak pernah dipercaya.
    async check(manual) {
      const d = Deposit.active;
      if (!d || Deposit.checking) return;
      Deposit.checking = true;
      const btn = byId('btn-deposit-check');
      if (manual) setBusy(btn, true, 'Memeriksa...');
      try {
        const res = await Api.checkDeposit({ id: d.id });
        if (res && res.deposit) Deposit.applyUpdate(res.deposit, res.server_time);
        if (manual && Deposit.active && Deposit.effStatus(Deposit.active) === 'pending') {
          Toast.info('Belum ada pembayaran', 'Pembayaran belum terdeteksi. Coba lagi setelah membayar.');
        }
      } catch (err) {
        if (manual) submitError(err, 'Pemeriksaan status');
      } finally {
        Deposit.checking = false;
        if (manual) setBusy(btn, false);
      }
    },
    onPaid(d) {
      Deposit.stopTimers();
      Toast.notify('deposit_success', 'Deposit berhasil', Fmt.rupiah(d.amount) + ' sudah masuk ke saldo Anda.');
      Notifications.add('success', 'Deposit berhasil', Fmt.rupiah(d.amount) + ' masuk ke saldo');
      // Ambil saldo terbaru dari server (dihitung dari catatan saldo di database)
      Api.me().then((res) => { if (res && res.user) Session.set(res.user); }).catch(() => {});
      State.deposits.attempted = false;
      State.transactions = slice({ type: State.transactions.type });
      Deposit.load();
    },
    close() {
      Deposit.stopTimers();
      Deposit.active = null;
      show(byId('deposit-qr-card'), false);
    },
    reset() {
      Deposit.close();
      Deposit.settings = Object.assign({}, DEPOSIT_DEFAULTS);
      Deposit.offset = 0;
      Deposit.checking = false;
      Deposit.creating = false;
      show(byId('deposit-unavailable'), false);
    }
  };

  /* ===== Avatar gender ===== */
  const radioVal = (name) => { const el = document.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ''; };
  const AVATAR_SRC = { male: '/assets/avatar-male.png', female: '/assets/avatar-female.png' };
  const paintAvatar = (spanId, gender) => {
    if (window.BoostAjaAvatar) { window.BoostAjaAvatar.paint(spanId, gender); return; }   // avatar-fan.js: pilihan pengguna + fan-out
    const sp = byId(spanId); if (!sp || !sp.parentElement) return;
    const box = sp.parentElement;
    let img = box.querySelector('img.avatar__img');
    if (AVATAR_SRC[gender]) {
      if (!img) { img = document.createElement('img'); img.className = 'avatar__img'; img.alt = ''; box.appendChild(img); }
      if (img.getAttribute('src') !== AVATAR_SRC[gender]) img.src = AVATAR_SRC[gender];
      box.classList.add('avatar--photo');
    } else {
      if (img) img.remove();
      box.classList.remove('avatar--photo');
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
      if (window.BoostAjaAvatar) window.BoostAjaAvatar.setUser(u.id || u.username || '');
      paintAvatar('avatar-initial', u.gender);
      paintAvatar('profile-initial', u.gender);
      const set = (id, v) => { const el = byId(id); if (el) el.value = v; };
      set('profile-gender', u.gender || '');
      set('profile-name', name);
      set('profile-username', uname);
      set('profile-email', u.email || '');
      set('profile-whatsapp', u.whatsapp || '');
      Profile.renderStats();
    },
    renderStats() {
      const o = State.orders;
      const okO = o.attempted && !o.error;
      const n = (list) => String(o.items.filter((x) => list.indexOf(x.status) !== -1).length) + 'x';
      setText('acct-ok', okO ? n(['completed']) : '-');
      setText('acct-fail', okO ? n(['canceled']) : '-');
      const d = State.deposits;
      setText('acct-dep', d.attempted && !d.error ? String(d.items.filter((x) => ['paid', 'success', 'approved', 'completed'].indexOf(x.status) !== -1).length) + 'x' : '-');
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
        const payload = { name: name, email: email, whatsapp: wa.replace(/[\s-]/g, ''), gender: val('profile-gender') };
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
      if (window.BoostAjaPages && window.BoostAjaPages.afterLogin) window.BoostAjaPages.afterLogin();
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
      Deposit.reset();
      Admin.reset();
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
        ['reg-gender-male', radioVal('gender') ? '' : 'Pilih jenis kelamin.'],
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
          whatsapp: v('reg-whatsapp').replace(/[\s-]/g, ''), gender: radioVal('gender'), password: pw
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
      ['reg-gender-male', radioVal('gender') ? '' : 'Pilih jenis kelamin.'],
      ['reg-email', first(Check.required(v('reg-email'), 'Email'), Check.email(v('reg-email')))],
      ['reg-whatsapp', first(Check.required(v('reg-whatsapp'), 'Nomor WhatsApp'), Check.phone(v('reg-whatsapp')))],
      ['reg-password', first(Check.required(pw, 'Password'), Check.password(pw))],
      ['reg-password2', pw === pw2 ? Check.required(pw2, 'Konfirmasi password') : 'Konfirmasi password tidak sama.'],
      ['reg-terms', byId('reg-terms').checked ? '' : 'Anda harus menyetujui syarat dan ketentuan.']
    ]);
    if (!ok) return;
    const btn = byId('btn-register-submit');
    setBusy(btn, true, 'Memproses...');
    const regEmail = v('reg-email');
    try {
      const res = await Api.register({
        name: v('reg-name'), email: v('reg-email'),
        whatsapp: v('reg-whatsapp').replace(/[\s-]/g, ''), gender: radioVal('gender'), password: pw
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
      Auth.showOtp(regEmail);
    } catch (err) {
      Auth.fail('register-alert', err, 'pendaftaran', null);
    } finally {
      setBusy(btn, false);
    }
  };

  // Langkah kode verifikasi (OTP) setelah daftar
  let otpEmail = '';
  let otpTimer = 0;
  Auth.showOtp = function (email) {
    otpEmail = email;
    setText('reg-otp-email', email);
    show(byId('form-register'), false);
    const g = byId('auth-google-register'); if (g) g.hidden = true;
    show(byId('reg-otp'), true);
    Toast.success('Cek email Anda', 'Kami mengirim kode verifikasi.');
    Auth.otpCooldown(60);
    setTimeout(() => { const i = byId('reg-otp-code'); if (i) i.focus(); }, 100);
  };
  Auth.otpCooldown = function (sec) {
    const a = byId('reg-otp-resend'); if (!a) return;
    clearInterval(otpTimer);
    let left = sec;
    const tick = () => { a.textContent = left > 0 ? 'Kirim ulang kode (' + left + ' dtk)' : 'Kirim ulang kode'; a.dataset.wait = left > 0 ? '1' : ''; left -= 1; if (left < -1) clearInterval(otpTimer); };
    tick(); otpTimer = setInterval(tick, 1000);
  };
  Auth.otpBack = function () {
    clearInterval(otpTimer);
    show(byId('reg-otp'), false);
    show(byId('form-register'), true);
    const g = byId('auth-google-register'); if (g && g.dataset.on) g.hidden = false;
  };
  Auth.otpResend = async function () {
    const a = byId('reg-otp-resend');
    if (!otpEmail || (a && a.dataset.wait)) return;
    try { await Api.resendVerification(otpEmail); Toast.success('Kode dikirim ulang', 'Cek kotak masuk dan folder spam.'); Auth.otpCooldown(60); }
    catch (err) { submitError(err, 'Pengiriman kode'); }
  };
  Auth.otpVerify = async function () {
    const code = val('reg-otp-code').replace(/\s+/g, '');
    if (!Validate.run([['reg-otp-code', /^\d{6,10}$/.test(code) ? '' : 'Masukkan kode angka dari email.']])) return;
    const btn = byId('btn-reg-otp');
    setBusy(btn, true, 'Memverifikasi...');
    try {
      await Api.verifyOtp({ email: otpEmail, token: code });
      const me = await Api.me();
      if (me && me.user) {
        Session.set(me.user);
        Toast.success('Akun terverifikasi', 'Selamat datang di BoostAja.ID.');
        Auth.otpBack(); byId('reg-otp-code').value = '';
        Router.go('dashboard');
      } else {
        Auth.otpBack();
        Auth.setAlert('login-alert', 'success', 'Akun terverifikasi. Silakan masuk.');
        Router.go('login');
      }
    } catch (err) {
      submitError(err, 'Verifikasi kode');
    } finally {
      setBusy(btn, false);
    }
  };

  // Selesaikan login sosial (Clerk): tukar token sekali pakai jadi sesi Supabase lalu buka dashboard
  Auth.finishSocial = async function (tokenHash) {
    await Api.loginWithToken(tokenHash);
    const me = await Api.me();
    if (!(me && me.user)) throw new Error('Profil tidak ditemukan.');
    Session.set(me.user);
    Toast.success('Berhasil masuk', 'Selamat datang di BoostAja.ID.');
    Router.go('dashboard');
    return true;
  };

  // Masuk dengan kode email (tanpa password)
  let lcEmail = '';
  let lcTimer = 0;
  const lcCooldown = (sec) => {
    const a = byId('lc-resend'); if (!a) return;
    clearInterval(lcTimer);
    let left = sec;
    const tick = () => { a.textContent = left > 0 ? 'Kirim ulang kode (' + left + ' dtk)' : 'Kirim ulang kode'; a.dataset.wait = left > 0 ? '1' : ''; left -= 1; if (left < -1) clearInterval(lcTimer); };
    tick(); lcTimer = setInterval(tick, 1000);
  };
  Auth.lcOpen = function () {
    show(byId('form-login'), false);
    show(byId('login-code-link'), false);
    const g = byId('auth-google-login'); if (g) g.hidden = true;
    show(byId('login-code'), true);
    show(byId('form-lc-send'), true);
    show(byId('form-lc-verify'), false);
    const typed = val('login-username').trim();
    if (typed && !val('lc-email')) byId('lc-email').value = typed;
  };
  Auth.lcBack = function () {
    clearInterval(lcTimer);
    show(byId('login-code'), false);
    show(byId('form-login'), true);
    show(byId('login-code-link'), true);
    const g = byId('auth-google-login'); if (g && g.dataset.on) g.hidden = false;
  };
  Auth.lcSend = async function (isResend) {
    const email = isResend ? lcEmail : val('lc-email').trim();
    const problem = first(Check.required(email, 'Email'), Check.email(email));
    if (problem) { Validate.run([['lc-email', problem]]); return; }
    const btn = byId('btn-lc-send');
    if (!isResend) setBusy(btn, true, 'Mengirim...');
    try {
      await Api.sendLoginCode(email);
      lcEmail = email;
      setText('lc-email-show', email);
      show(byId('form-lc-send'), false);
      show(byId('form-lc-verify'), true);
      lcCooldown(60);
      Toast.success('Cek email Anda', 'Jika email terdaftar, kode sudah dikirim.');
      setTimeout(() => { const i = byId('lc-code'); if (i) i.focus(); }, 100);
    } catch (err) {
      submitError(err, 'Pengiriman kode');
    } finally {
      if (!isResend) setBusy(btn, false);
    }
  };
  Auth.lcResend = function () {
    const a = byId('lc-resend');
    if (!lcEmail || (a && a.dataset.wait)) return;
    Auth.lcSend(true);
  };
  Auth.lcVerify = async function () {
    const code = val('lc-code').replace(/\s+/g, '');
    if (!Validate.run([['lc-code', /^\d{6,10}$/.test(code) ? '' : 'Masukkan kode angka dari email.']])) return;
    const btn = byId('btn-lc-verify');
    setBusy(btn, true, 'Memeriksa...');
    try {
      await Api.verifyLoginCode({ email: lcEmail, token: code });
      const me = await Api.me();
      if (me && me.user) {
        Session.set(me.user);
        byId('lc-code').value = '';
        Auth.lcBack();
        Toast.success('Berhasil masuk', 'Selamat datang kembali.');
        Router.go('dashboard');
      } else {
        throw new Error('Sesi tidak ditemukan');
      }
    } catch (err) {
      submitError(err, 'Masuk dengan kode');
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
    const LOGO_IMG = '<img src="/assets/logo-mark-96.webp?v=3" alt="" width="38" height="38">';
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
      // Maksimal 5 pemberitahuan di layar. Yang ke-6 tidak ditampilkan; muncul satu peringatan sebagai gantinya.
      const shown = Array.from(rootEl.children).filter((c) => !c.classList.contains('bubble--limit') && !c.classList.contains('is-leaving'));
      // Pesan error tidak boleh hilang: ia menggeser pemberitahuan tertua.
      if (shown.length >= 5 && type === 'error') shown[0].parentNode.removeChild(shown[0]);
      else if (shown.length >= 5) {
        if (!rootEl.querySelector('.bubble--limit')) {
          const lim = document.createElement('div');
          lim.className = 'bubble bubble--warning bubble--limit';
          lim.setAttribute('role', 'status');
          lim.innerHTML = '<span class="bubble__avatar">' + LOGO_IMG + '</span><div class="bubble__box"><div class="bubble__name">BoostAja.ID</div><div class="bubble__text"><strong>Terlalu banyak aksi di layar</strong><span>Tutup beberapa pemberitahuan atau tunggu sebentar sebelum melakukan aksi berikutnya.</span></div></div>';
          rootEl.appendChild(lim);
          setTimeout(() => { if (lim.parentNode) lim.parentNode.removeChild(lim); }, 4000);
        }
        return;
      }

      const el = document.createElement('div');
      el.className = 'bubble bubble--' + type;
      el.setAttribute('role', type === 'error' ? 'alert' : 'status');

      const avatar = document.createElement('span');
      avatar.className = 'bubble__avatar';
      avatar.innerHTML = LOGO_IMG;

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
    // Satu pintu notifikasi: BoostAjaNotify (Dynamic Island di Mode Pro, toast di Mode Lite). Bubble chat hanya cadangan.
    Toast.show = (type, title, message, ms) => {
      if (window.BoostAjaNotify) return window.BoostAjaNotify.show({ kind: type, type: type, title: title, message: message, ms: ms });
      return present(type, title, message, ms === undefined ? CONFIG.toastDuration : ms, 0);
    };
    // Notifikasi bertipe (pesanan, deposit, promo, dll.)
    Toast.notify = (kind, title, message, opts) => {
      if (window.BoostAjaNotify) return window.BoostAjaNotify.show(Object.assign({ kind: kind, title: title, message: message }, opts || {}));
      return present('info', title, message, CONFIG.toastDuration, 0);
    };

    // Sambutan setelah login
    Toast.welcome = (rawName) => {
      const short = String(rawName || '').trim().split(/\s+/)[0].split('@')[0] || 'Pelanggan';
      if (window.BoostAjaNotify) return window.BoostAjaNotify.show({ kind: 'account', title: 'Selamat datang, Bos ' + short, message: 'Ada yang bisa kami bantu hari ini?', ms: 5000 });
      present('info', 'Selamat datang di akun Bos ' + short, 'Ada yang bisa kami bantu hari ini?', 7000, 900);
    };
  })();
  
  /* ===== 20. DASHBOARD ===== */
  const Dashboard = {
    enter() {
      Dashboard.renderSession();
      if (!State.orders.attempted) Orders.load();
      else Orders.render();
      Dashboard.mountAnalytics();
    },
    mountAnalytics() {
      const box = byId('dashboard-analytics');
      const has = Boolean(State.session) && window.BoostAjaAnalytics && window.BoostAjaAnalytics.mount;
      show(box, Boolean(has));
      if (has) window.BoostAjaAnalytics.mount(byId('dashboard-analytics-body'));
    },
    async refresh() {
      if (Api.isConfigured() && State.session) {
        try {
          const res = await Api.me();
          if (res && res.user) Session.set(res.user);
        } catch (_) { /* abaikan, data lama tetap tampil */ }
      }
      Orders.load(true);
      Dashboard.mountAnalytics();
    },
    renderSession() {
      const u = Profile.user();
      setText('user-name', u.name || u.username || (u.email ? u.email.split('@')[0] : 'Pelanggan'));
      const bal = u.balance === undefined || u.balance === null ? NaN : Number(u.balance);
      setText('balance-amount', Fmt.rupiah(bal));
      if (byId('order-saldo')) Order.showBalance();
      setText('balance-status', Number.isFinite(bal) ? 'Saldo dari server' : State.session ? 'Saldo belum tersedia' : 'Belum terhubung ke server');
      show(byId('connection-banner'), !State.session);
      applyAccess();
    },
    renderStats() {
      const s = State.orders;
      const ready = s.attempted && !s.error;
      const count = (list) => (ready ? String(s.items.filter((o) => list.indexOf(o.status) !== -1).length) : '-');
      setText('stat-total', ready ? String(s.items.length) : '-');
      setText('stat-processing', count(['pending', 'processing']));
      setText('stat-completed', count(['completed']));
      setText('stat-canceled', count(['canceled']));
      const nOf = (list) => s.items.filter((o) => list.indexOf(o.status) !== -1).length;
      const total = s.items.length;
      const run = nOf(['pending', 'processing']);
      const done = nOf(['completed']);
      const cancel = nOf(['canceled']);
      setText('stat-total-note', ready ? (total ? 'Semua pesanan' : 'Belum ada pesanan') : '');
      setText('stat-processing-note', ready ? (run ? run + ' dalam antrean' : 'Tanpa antrean') : '');
      setText('stat-completed-note', ready ? (total ? Math.round((done / total) * 100) + '% berhasil' : '0% berhasil') : '');
      setText('stat-canceled-note', ready ? (cancel ? cancel + ' dibatalkan' : 'Tidak ada') : '');
      Profile.renderStats();
      paint(s, byId('dashboard-recent-orders'), byId('dashboard-empty'), s.items.slice(0, 5).map(orderRow), false, {});
    }
  };

  /* ===== 20b. PANEL ADMIN ===== */
  // Pengecekan role di sini hanya mengatur tampilan. Hak akses yang sebenarnya
  // ditegakkan oleh RLS di Supabase (lihat admin-setup.sql).
  const ADMIN_STATUS = ['pending', 'processing', 'in_progress', 'completed', 'partial', 'canceled', 'failed'];
  const REFILL_OPTS = [['', 'Tanpa refill'], ['processing', 'Refill diproses'], ['completed', 'Refill selesai']];
  const FINAL_STATUS = ['canceled', 'failed', 'partial'];

  Object.assign(norm, {
    adminService: (r) => {
      r = r || {};
      return {
        id: String(r.id == null ? '' : r.id),
        name: String(r.name || 'Layanan'),
        category: String(r.category || 'lainnya').toLowerCase(),
        description: String(r.description || ''),
        price: num(r.price),
        min: num(r.min),
        max: num(r.max),
        active: Boolean(r.active)
      };
    },
    adminOrder: (r) => {
      r = r || {};
      return {
        id: String(r.id == null ? '' : r.id),
        short: String(r.short || ''),
        name: String(r.service_name || 'Pesanan'),
        target: String(r.target || ''),
        quantity: num(r.quantity),
        status: String(r.status || 'pending').toLowerCase(),
        amount: num(r.amount),
        date: r.created_at || '',
        refill: String(r.refill_status || ''),
        refunded: num(r.refunded),
        customer: String(r.customer || '')
      };
    },
    adminCustomer: (r) => {
      r = r || {};
      const id = String(r.id == null ? '' : r.id);
      return {
        id: id,
        short: id.slice(0, 8),
        username: String(r.username || ''),
        name: String(r.full_name || ''),
        email: String(r.email || ''),
        phone: String(r.phone || ''),
        role: String(r.role || 'customer').toLowerCase(),
        status: String(r.status || 'active').toLowerCase(),
        balance: r.balance == null ? null : num(r.balance),
        date: r.created_at || ''
      };
    },
    adminStaff: (r) => {
      r = r || {};
      return {
        id: String(r.id || ''),
        username: String(r.username || ''),
        name: String(r.full_name || ''),
        email: String(r.email || ''),
        active: r.staff_active !== false && r.status === 'active',
        since: r.staff_since || '',
        last: r.last_activity || '',
        perms: Array.isArray(r.permissions) ? r.permissions : []
      };
    },
    adminTransaction: (r) => Object.assign(norm.transaction(r), { customer: String((r && r.customer) || '') }),
    adminDeposit: (r) => {
      r = r || {};
      return {
        id: String(r.id == null ? '' : r.id),
        short: String(r.short || ''),
        customer: String(r.customer || ''),
        amount: num(r.amount),
        fee: num(r.fee_amount),
        payable: num(r.payable_amount),
        status: String(r.status || 'pending').toLowerCase(),
        provider: String(r.provider || ''),
        reference: String(r.reference || ''),
        date: r.created_at || ''
      };
    },
    adminAudit: (r) => {
      r = r || {};
      return {
        id: String(r.id || ''), admin: String(r.admin || ''), username: String(r.username || ''), role: String(r.role || ''),
        action: String(r.action || ''), target: String(r.target || ''), details: r.details || {}, date: r.created_at || ''
      };
    }
  });

  const adminOrderRow = (o) => ({
    title: (o.short ? '#' + o.short + ' - ' : '') + o.name,
    subtitle: o.target,
    meta: [o.customer, Number.isFinite(o.quantity) ? 'Jumlah ' + Fmt.number(o.quantity) : '', Fmt.date(o.date),
      o.refunded > 0 ? 'Refund ' + Fmt.rupiah(o.refunded) : '',
      o.refill === 'processing' ? 'Refill diproses' : o.refill === 'completed' ? 'Refill selesai' : ''].filter(Boolean).join(' • '),
    status: o.status,
    statusText: STATUS_LABELS[o.status] || o.status,
    amount: Number.isFinite(o.amount) ? Fmt.rupiah(o.amount) : ''
  });

  const adminTxRow = (t) => {
    const r = Transactions.row(t);
    r.meta = [t.customer, r.meta].filter(Boolean).join(' • ');
    return r;
  };

  function adminEmpty(s, emptyEl, count, filtered, noMatch, none) {
    const empty = count === 0 && !s.loading;
    show(emptyEl, empty);
    if (!empty || !emptyEl) return;
    if (s.error) Empty.set(emptyEl, 'Data belum tersedia', s.error);
    else if (filtered && s.items.length) Empty.set(emptyEl, noMatch.title, noMatch.text);
    else Empty.set(emptyEl, none.title, none.text);
  }

  const adminFresh = () => ({
    overview: { loading: false },
    services: slice({ query: '', filter: 'all' }),
    orders: slice({ query: '', status: 'all' }),
    customers: slice({ query: '', role: '', status: '', sort: 'newest', page: 1, perPage: 20, total: 0, again: false }),
    staff: slice(),
    activity: slice({ actor: '' }),
    detail: null,
    deposits: slice({ query: '', status: 'all', from: '', to: '' }),
    audit: slice(),
    depositStats: { loading: false },
    guard: { loading: false, settings: null, tick: null }
  });

  const Admin = {
    st: adminFresh(),

    reset() {
      Admin.st = adminFresh();
      Admin.closeForm();
    },

    /* --- Ringkasan --- */
    async enterOverview() {
      if (!isAdmin()) return;
      const o = Admin.st.overview;
      if (o.loading) return;
      o.loading = true;
      Skeleton('admin-overview', true);
      const keys = ['customers', 'orders', 'active', 'completed', 'deposits', 'transactions'];
      try {
        const canOrders = canAny(['orders.manage', 'orders.status']);
        const canTx = can('reports.transactions');
        const res = await Promise.all([
          Api.adminStats(),
          canOrders ? Api.adminOrders({ limit: 5 }) : Promise.resolve([]),
          canTx ? Api.adminTransactions({ limit: 5 }) : Promise.resolve([])
        ]);
        const stats = res[0] || {};
        keys.forEach((k) => setText('admin-stat-' + k, stats[k] == null ? '-' : Fmt.number(num(stats[k]))));
        const hideCard = (id, on) => { const el = byId(id); const c = el && el.closest('.card, section'); if (c) c.hidden = !on; };
        hideCard('admin-recent-orders', canOrders);
        hideCard('admin-recent-transactions', canTx);
        const oRows = toList(res[1]).map(norm.adminOrder).map(adminOrderRow);
        const tRows = toList(res[2]).map(norm.adminTransaction).map(adminTxRow);
        fillList(byId('admin-recent-orders'), oRows);
        show(byId('admin-recent-orders-empty'), oRows.length === 0);
        fillList(byId('admin-recent-transactions'), tRows);
        show(byId('admin-recent-transactions-empty'), tRows.length === 0);
      } catch (err) {
        keys.forEach((k) => setText('admin-stat-' + k, '-'));
        if (err && err.code === 'NOT_CONNECTED') Toast.warning('Server belum terhubung', 'Data admin belum dapat dimuat.');
        else Toast.error('Gagal memuat ringkasan', describe(err));
      } finally {
        o.loading = false;
        Skeleton('admin-overview', false);
      }
    },

    /* --- Layanan --- */
    enterServices() {
      if (!isAdmin()) return;
      if (!Admin.st.services.attempted) Admin.loadServices();
      else Admin.renderServices();
    },
    loadServices(manual) {
      fetchInto(Admin.st.services, Api.adminServices, norm.adminService, {
        loading: (on) => {
          Skeleton('admin-services', on);
          if (on) show(byId('admin-services-empty'), false);
        },
        render: () => Admin.renderServices()
      }, manual);
    },
    renderServices() {
      const s = Admin.st.services;
      const list = byId('admin-services-list');
      const tpl = byId('tpl-admin-service');
      if (!list || !tpl) return;
      const q = s.query.trim().toLowerCase();
      const rows = s.items.filter((i) =>
        (s.filter === 'all' || (s.filter === 'active' ? i.active : !i.active)) &&
        (!q || (i.name + ' ' + catLabel(i.category) + ' ' + i.id).toLowerCase().indexOf(q) !== -1)
      );
      clear(list);
      const frag = document.createDocumentFragment();
      rows.forEach((i) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        setField(node, 'title', i.name);
        setField(node, 'subtitle', catLabel(i.category) + (Number.isFinite(i.price) ? ' • ' + Fmt.rupiah(i.price) + ' / 1.000' : ''));
        setField(node, 'meta', 'Min ' + Fmt.number(i.min) + ' • Maks ' + Fmt.number(i.max));
        const st = $('[data-field="status"]', node);
        if (st) {
          st.textContent = i.active ? 'Aktif' : 'Nonaktif';
          st.className = 'status status--' + (i.active ? 'completed' : 'expired');
        }
        $$('[data-id]', node).forEach((b) => { b.dataset.id = i.id; });
        setField(node, 'toggle', i.active ? 'Nonaktifkan' : 'Aktifkan');
        applyAccess(node);
        frag.appendChild(node);
      });
      list.appendChild(frag);
      setText('admin-services-count', rows.length + ' dari ' + s.items.length + ' layanan');
      adminEmpty(s, byId('admin-services-empty'), rows.length, Boolean(q) || s.filter !== 'all',
        { title: 'Layanan tidak ditemukan', text: 'Coba ubah kata kunci atau filter status.' },
        { title: 'Belum ada layanan', text: 'Tambahkan layanan pertama dengan tombol Tambah Layanan.' });
    },
    openForm(item) {
      const panel = byId('admin-service-panel');
      const form = byId('form-admin-service');
      if (!panel || !form) return;
      form.reset();
      Validate.clearForm(form);
      byId('admin-service-id').value = item ? item.id : '';
      setText('admin-service-title', item ? 'Ubah Layanan' : 'Tambah Layanan');
      const sel = byId('admin-service-platform');
      if (item) {
        if (!Array.from(sel.options).some((o) => o.value === item.category)) sel.add(new Option(catLabel(item.category), item.category));
        sel.value = item.category;
        byId('admin-service-name').value = item.name;
        byId('admin-service-description').value = item.description;
        byId('admin-service-price').value = Number.isFinite(item.price) ? item.price : '';
        byId('admin-service-min').value = Number.isFinite(item.min) ? item.min : '';
        byId('admin-service-max').value = Number.isFinite(item.max) ? item.max : '';
        byId('admin-service-active').checked = item.active;
      } else {
        byId('admin-service-active').checked = true;
      }
      // Staff hanya boleh mengubah kolom yang diizinkan; database menolak sisanya
      const editAll = !item || can('services.edit');
      ['admin-service-name', 'admin-service-platform', 'admin-service-description', 'admin-service-min', 'admin-service-max', 'admin-service-active']
        .forEach((fid) => { const el = byId(fid); if (el) el.disabled = !editAll; });
      const priceEl = byId('admin-service-price');
      if (priceEl) priceEl.disabled = Boolean(item) && !can('services.price');
      show(panel, true);
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      byId(editAll ? 'admin-service-name' : 'admin-service-price').focus({ preventScroll: true });
    },
    closeForm() {
      const form = byId('form-admin-service');
      if (form) { form.reset(); Validate.clearForm(form); }
      const idEl = byId('admin-service-id');
      if (idEl) idEl.value = '';
      show(byId('admin-service-panel'), false);
    },
    editService(id) {
      const item = Admin.st.services.items.find((i) => i.id === id);
      if (item) Admin.openForm(item);
    },
    async saveService(form) {
      const v = (id) => val(id).trim();
      const name = v('admin-service-name');
      const cat = val('admin-service-platform');
      const price = Number(v('admin-service-price'));
      const min = Number(v('admin-service-min'));
      const max = Number(v('admin-service-max'));
      const ok = Validate.run([
        ['admin-service-name', first(Check.required(name, 'Nama layanan'), Check.minLen(name, 3, 'Nama layanan'))],
        ['admin-service-platform', cat ? '' : 'Pilih kategori.'],
        ['admin-service-price', !v('admin-service-price') ? 'Harga wajib diisi.' : (!Number.isFinite(price) || price <= 0) ? 'Harga harus lebih dari 0.' : ''],
        ['admin-service-min', !v('admin-service-min') ? 'Minimum wajib diisi.' : (!Number.isInteger(min) || min < 1) ? 'Minimum harus angka bulat minimal 1.' : ''],
        ['admin-service-max', !v('admin-service-max') ? 'Maksimum wajib diisi.' : (!Number.isInteger(max) || max < 1) ? 'Maksimum harus angka bulat minimal 1.' : (max < min ? 'Maksimum tidak boleh lebih kecil dari minimum.' : '')]
      ]);
      if (!ok) return;
      const id = val('admin-service-id');
      const yes = await Modal.confirm({
        title: id ? 'Simpan perubahan layanan?' : 'Tambah layanan baru?',
        message: 'Perubahan harga berlaku untuk pesanan berikutnya.',
        rows: [['Nama', name], ['Harga / 1.000', Fmt.rupiah(price)], ['Min - Maks', Fmt.number(min) + ' - ' + Fmt.number(max)]],
        confirmText: 'Simpan'
      });
      if (!yes) return;
      const btn = byId('btn-admin-service-submit');
      setBusy(btn, true, 'Menyimpan...');
      try {
        const payload = {
          id: id || undefined, name: name, category: cat, description: v('admin-service-description'),
          price: price, min: min, max: max, active: byId('admin-service-active').checked
        };
        if (id && !can('services.edit')) {   // izin hanya harga
          Object.keys(payload).forEach((k) => { if (k !== 'id' && k !== 'price') delete payload[k]; });
        } else if (id && !can('services.price')) {
          delete payload.price;
        }
        await Api.adminSaveService(payload);
        Toast.success(id ? 'Layanan diperbarui' : 'Layanan ditambahkan', name);
        State.catalog.attempted = false;
        Admin.closeForm();
        Admin.st.services.attempted = false;
        Admin.loadServices();
      } catch (err) {
        submitError(err, 'Penyimpanan layanan');
      } finally {
        setBusy(btn, false);
      }
    },
    async deleteService(id) {
      const item = Admin.st.services.items.find((i) => i.id === id);
      if (!item) return;
      const yes = await Modal.confirm({
        title: 'Hapus layanan?',
        message: 'Layanan dihapus permanen. Jika sudah pernah dipesan, penghapusan ditolak dan sebaiknya dinonaktifkan saja.',
        rows: [['Layanan', item.name]],
        confirmText: 'Hapus'
      });
      if (!yes) return;
      Loading.show('Menghapus...');
      try {
        await Api.adminDeleteService(id);
        State.catalog.attempted = false;
        Toast.success('Layanan dihapus', item.name);
        Admin.st.services.attempted = false;
        Admin.loadServices();
      } catch (err) {
        submitError(err, 'Penghapusan layanan');
      } finally {
        Loading.hide();
      }
    },
    async toggleService(id) {
      const item = Admin.st.services.items.find((i) => i.id === id);
      if (!item) return;
      const next = !item.active;
      const yes = await Modal.confirm({
        title: next ? 'Aktifkan layanan?' : 'Nonaktifkan layanan?',
        message: next ? 'Layanan akan tampil di katalog pelanggan.' : 'Layanan akan disembunyikan dari katalog pelanggan.',
        rows: [['Layanan', item.name]],
        confirmText: next ? 'Aktifkan' : 'Nonaktifkan'
      });
      if (!yes) return;
      Loading.show('Menyimpan...');
      try {
        await Api.adminSaveService({ id: id, active: next });
        item.active = next;
        State.catalog.attempted = false;
        Toast.success(next ? 'Layanan diaktifkan' : 'Layanan dinonaktifkan', item.name);
        Admin.renderServices();
      } catch (err) {
        submitError(err, 'Perubahan status layanan');
      } finally {
        Loading.hide();
      }
    },

    /* --- Pesanan --- */
    enterOrders() {
      if (!isAdmin()) return;
      if (!Admin.st.orders.attempted) Admin.loadOrders();
      else Admin.renderOrders();
    },
    loadOrders(manual) {
      fetchInto(Admin.st.orders, () => Api.adminOrders({ limit: 200 }), norm.adminOrder, {
        loading: (on) => {
          Skeleton('admin-orders', on);
          if (on) show(byId('admin-orders-empty'), false);
        },
        render: () => Admin.renderOrders()
      }, manual);
    },
    renderOrders() {
      const s = Admin.st.orders;
      const list = byId('admin-orders-list');
      const tpl = byId('tpl-admin-order');
      if (!list || !tpl) return;
      const q = s.query.trim().toLowerCase();
      const rows = s.items.filter((o) =>
        (s.status === 'all' || o.status === s.status) &&
        (!q || (o.short + ' ' + o.id + ' ' + o.target + ' ' + o.name + ' ' + o.customer).toLowerCase().indexOf(q) !== -1)
      );
      const shown = rows.slice(0, 100);
      clear(list);
      const frag = document.createDocumentFragment();
      shown.forEach((o) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        const r = adminOrderRow(o);
        setField(node, 'title', r.title);
        setField(node, 'subtitle', r.subtitle);
        setField(node, 'meta', r.meta);
        setField(node, 'amount', r.amount);
        const st = $('[data-field="status"]', node);
        if (st) { st.textContent = r.statusText; st.className = 'status status--' + o.status; }
        const sel = $('select', node);
        if (sel) {
          const opts = ADMIN_STATUS.indexOf(o.status) === -1 ? ADMIN_STATUS.concat([o.status]) : ADMIN_STATUS;
          opts.forEach((value) => sel.add(new Option(STATUS_LABELS[value] || value, value)));
          sel.value = o.status;
          sel.dataset.orderId = o.id;
          sel.dataset.current = o.status;
          sel.setAttribute('aria-label', 'Ubah status pesanan ' + o.short);
          if (!can('orders.status') || o.refunded > 0 || FINAL_STATUS.indexOf(o.status) !== -1) sel.disabled = true;
        }
        const rsel = $('select[data-refill-id]', node);
        if (rsel) {
          if (o.status !== 'completed') rsel.hidden = true;
          else {
            REFILL_OPTS.forEach((p) => rsel.add(new Option(p[1], p[0])));
            rsel.value = o.refill || '';
            rsel.dataset.refillId = o.id;
            rsel.dataset.current = o.refill || '';
            rsel.setAttribute('aria-label', 'Status refill pesanan ' + o.short);
            if (!can('orders.status')) rsel.disabled = true;
          }
        }
        frag.appendChild(node);
      });
      list.appendChild(frag);
      setText('admin-orders-count', shown.length + ' dari ' + rows.length + ' pesanan' + (rows.length > shown.length ? ' (persempit dengan pencarian)' : ''));
      adminEmpty(s, byId('admin-orders-empty'), rows.length, Boolean(q) || s.status !== 'all',
        { title: 'Pesanan tidak ditemukan', text: 'Coba ubah kata kunci atau filter status.' },
        { title: 'Belum ada pesanan', text: 'Pesanan pelanggan akan tampil di sini.' });
    },
    async changeOrderStatus(sel) {
      const id = sel.dataset.orderId;
      const from = sel.dataset.current;
      const to = sel.value;
      if (!id || to === from) return;
      const item = Admin.st.orders.items.find((o) => o.id === id);
      const refunds = to === 'canceled' || to === 'failed';
      const partial = to === 'partial';
      const qty = item && Number.isFinite(item.quantity) ? item.quantity : null;
      const yes = await Modal.confirm({
        title: 'Ubah status pesanan?',
        message: refunds ? 'Dana pesanan (' + (item ? Fmt.rupiah(item.amount) : '') + ') akan otomatis dikembalikan 99% ke saldo pelanggan satu kali (1% biaya). Status akhir tidak dapat diubah lagi.'
          : partial ? 'Isi jumlah yang BELUM terkirim. Saldo dikembalikan sebanding lalu dipotong 1% (dibulatkan ke bawah), satu kali, dan status akhir tidak dapat diubah lagi.'
          : to === 'in_progress' ? 'Cooldown In Progress pelanggan mulai dihitung saat status ini pertama kali dipasang.'
          : 'Perubahan dicatat di log aktivitas.',
        rows: [['Pesanan', '#' + (item ? item.short : id.slice(0, 8))], ['Status', (STATUS_LABELS[from] || from) + ' → ' + (STATUS_LABELS[to] || to)]],
        input: partial ? { label: 'Jumlah belum terkirim (remains)', type: 'number', min: 1, max: qty || undefined } : null,
        confirmText: 'Ubah'
      });
      const remains = partial ? Number(Modal.inputValue) : null;
      if (!yes) { sel.value = from; return; }
      if (partial && !(Number.isInteger(remains) && remains >= 1 && (!qty || remains <= qty))) {
        sel.value = from;
        Toast.error('Jumlah tidak valid', 'Remains harus angka bulat antara 1 dan ' + (qty || 'jumlah pesanan') + '.');
        return;
      }
      sel.disabled = true;
      try {
        const res = await Api.adminSetOrderStatus({ id: id, status: to, remains: remains });
        State.orders.attempted = false;
        const refunded = res && Number(res.refunded) > 0 ? ' Dana ' + Fmt.rupiah(Number(res.refunded)) + ' dikembalikan.' : '';
        Toast.success('Status diperbarui', (STATUS_LABELS[to] || to) + '.' + refunded);
        Admin.loadOrders(true);
      } catch (err) {
        sel.value = from;
        submitError(err, 'Perubahan status pesanan');
      } finally {
        sel.disabled = false;
      }
    },
    async changeOrderRefill(sel) {
      const id = sel.dataset.refillId;
      const from = sel.dataset.current;
      const to = sel.value;
      if (!id || to === from) return;
      const item = Admin.st.orders.items.find((o) => o.id === id);
      const yes = await Modal.confirm({
        title: 'Ubah status refill?',
        message: to === 'processing' ? 'Selama Refill diproses, pelanggan tidak dapat memesan ulang ke target yang sama.' : 'Perubahan dicatat di log aktivitas.',
        rows: [['Pesanan', '#' + (item ? item.short : id.slice(0, 8))]],
        confirmText: 'Ubah'
      });
      if (!yes) { sel.value = from; return; }
      sel.disabled = true;
      try {
        await Api.adminSetRefill({ id: id, state: to });
        Toast.success('Status refill diperbarui', REFILL_OPTS.find((p) => p[0] === to)[1]);
        Admin.loadOrders(true);
      } catch (err) {
        sel.value = from;
        submitError(err, 'Perubahan status refill');
      } finally {
        sel.disabled = false;
      }
    },
  };

  /* --- Deposit (hanya memantau + pengaturan; status pembayaran tidak bisa diubah dari sini) --- */
  Object.assign(Admin, {
    enterDeposits() {
      if (!isAdmin()) return;
      Admin.loadDepositStats();
      if (isOwner()) { Admin.loadDepositSettings(); Admin.loadAudit(); }
      if (!Admin.st.deposits.attempted) Admin.loadDeposits();
      else Admin.renderDeposits();
    },
    refreshDeposits() {
      Admin.loadDepositStats();
      if (isOwner()) Admin.loadAudit();
      Admin.loadDeposits(true);
    },
    async loadDepositStats() {
      const o = Admin.st.depositStats;
      if (o.loading) return;
      o.loading = true;
      const ids = ['today', 'month', 'paid', 'pending', 'expired', 'credited', 'fee', 'fee-month'];
      try {
        const st = await Api.adminDepositStats();
        const money = (v) => (v == null ? '-' : Fmt.rupiah(num(v)));
        setText('admin-dep-today', money(st.today_total));
        setText('admin-dep-month', money(st.month_total));
        setText('admin-dep-paid', Fmt.number(num(st.paid_count)));
        setText('admin-dep-pending', Fmt.number(num(st.pending_count)));
        setText('admin-dep-expired', Fmt.number(num(st.expired_count)));
        setText('admin-dep-credited', money(st.credited_total));
        setText('admin-dep-fee', money(st.fee_total));
        setText('admin-dep-fee-month', money(st.month_fee));
        const review = num(st.review_count);
        show(byId('admin-dep-review'), review > 0);
        if (review > 0) {
          setText('admin-dep-review-text', review + ' pembayaran perlu diperiksa manual (nominal tidak cocok atau dibayar setelah kedaluwarsa). Saldo pelanggan tidak ditambah otomatis untuk kasus ini.');
        }
      } catch (err) {
        ids.forEach((k) => setText('admin-dep-' + k, '-'));
        if (err && err.code === 'NOT_CONNECTED') Toast.warning('Server belum terhubung', 'Data deposit belum dapat dimuat.');
        else Toast.error('Gagal memuat statistik deposit', describe(err));
      } finally {
        o.loading = false;
      }
    },
    async loadDepositSettings() {
      try {
        const cfg = await Api.adminDepositSettings();
        const set = (id, v) => { const el = byId(id); if (el) el.value = String(v); };
        set('admin-dep-min', cfg.min_amount);
        set('admin-dep-fee-pct', cfg.fee_percent);
        set('admin-dep-ttl', cfg.ttl_minutes);
        Deposit.settings = Object.assign({}, DEPOSIT_DEFAULTS, cfg);
      } catch (err) {
        if (!err || err.code !== 'NOT_CONNECTED') Toast.warning('Pengaturan deposit', describe(err));
      }
    },
    async saveDepositSettings(form) {
      const min = Number(val('admin-dep-min'));
      const fee = Number(val('admin-dep-fee-pct'));
      const ttl = Number(val('admin-dep-ttl'));
      const ok = Validate.run([
        ['admin-dep-min', !val('admin-dep-min').trim() ? 'Wajib diisi.' : (!Number.isInteger(min) || min < 1000) ? 'Bilangan bulat, minimal Rp1.000.' : ''],
        ['admin-dep-fee-pct', !val('admin-dep-fee-pct').trim() ? 'Wajib diisi.' : (!(fee >= 0 && fee <= 5) || Math.round(fee * 100) / 100 !== fee) ? 'Antara 0 dan 5, maksimal 2 angka desimal.' : ''],
        ['admin-dep-ttl', !val('admin-dep-ttl').trim() ? 'Wajib diisi.' : (!Number.isInteger(ttl) || ttl < 5 || ttl > 120) ? 'Bilangan bulat 5 sampai 120.' : '']
      ]);
      if (!ok) return;
      const old = Deposit.settings;
      const yes = await Modal.confirm({
        title: 'Simpan pengaturan deposit?',
        message: 'Berlaku untuk deposit baru. Deposit yang sudah dibuat tidak berubah. Tindakan ini dicatat di log admin.',
        rows: [
          ['Minimal deposit', Fmt.rupiah(old.min_amount) + ' → ' + Fmt.rupiah(min)],
          ['Biaya layanan', String(old.fee_percent).replace('.', ',') + '% → ' + String(fee).replace('.', ',') + '%'],
          ['Masa berlaku QR', old.ttl_minutes + ' → ' + ttl + ' menit']
        ],
        confirmText: 'Simpan'
      });
      if (!yes) return;
      const btn = byId('btn-admin-dep-settings');
      setBusy(btn, true, 'Menyimpan...');
      try {
        const cfg = await Api.adminSaveDepositSettings({ min_amount: min, fee_percent: fee, ttl_minutes: ttl });
        Deposit.settings = Object.assign({}, DEPOSIT_DEFAULTS, {
          min_amount: Number(cfg.min_amount), fee_percent: Number(cfg.fee_percent), ttl_minutes: Number(cfg.ttl_minutes)
        });
        Toast.success('Pengaturan disimpan', 'Berlaku untuk deposit baru.');
        Admin.loadAudit();
      } catch (err) {
        submitError(err, 'Pengaturan deposit');
      } finally {
        setBusy(btn, false);
      }
    },
    loadDeposits(manual) {
      fetchInto(Admin.st.deposits, () => Api.adminDeposits({ limit: 300 }), norm.adminDeposit, {
        loading: (on) => {
          Skeleton('admin-deposits', on);
          if (on) show(byId('admin-deposits-empty'), false);
        },
        render: () => Admin.renderDeposits()
      }, manual);
    },
    renderDeposits() {
      const s = Admin.st.deposits;
      const q = s.query.trim().toLowerCase();
      const from = s.from ? new Date(s.from + 'T00:00:00').getTime() : NaN;
      const to = s.to ? new Date(s.to + 'T23:59:59.999').getTime() : NaN;
      const rows = s.items.filter((d) => {
        const t = Date.parse(d.date);
        return (s.status === 'all' || d.status === s.status) &&
          (!Number.isFinite(from) || t >= from) &&
          (!Number.isFinite(to) || t <= to) &&
          (!q || (d.short + ' ' + d.id + ' ' + d.reference + ' ' + d.customer).toLowerCase().indexOf(q) !== -1);
      });
      const shown = rows.slice(0, 100);
      fillList(byId('admin-deposits-list'), shown.map((d) => ({
        title: (d.short ? '#' + d.short + ' - ' : '') + d.customer,
        subtitle: [d.reference, d.provider].filter(Boolean).join(' • '),
        meta: [Fmt.date(d.date), 'Bayar ' + Fmt.rupiah(d.payable), 'Biaya ' + Fmt.rupiah(d.fee)].join(' • '),
        status: d.status,
        statusText: DEPOSIT_STATUS_TEXT[d.status] || d.status,
        amount: Fmt.rupiah(d.amount)
      })));
      setText('admin-deposits-count', shown.length + ' dari ' + rows.length + ' deposit' + (rows.length > shown.length ? ' (persempit dengan filter)' : ''));
      adminEmpty(s, byId('admin-deposits-empty'), rows.length, Boolean(q) || s.status !== 'all' || Boolean(s.from) || Boolean(s.to),
        { title: 'Deposit tidak ditemukan', text: 'Coba ubah kata kunci, status, atau rentang tanggal.' },
        { title: 'Belum ada deposit', text: 'Deposit pelanggan akan tampil di sini.' });
    },
    async loadAudit() {
      const s = Admin.st.audit;
      try {
        const rows = toList(await Api.adminAuditLog({ limit: 20 }));
        s.items = rows.map(norm.adminAudit);
        s.attempted = true;
      } catch (_) { s.items = []; }
      fillList(byId('admin-audit-list'), s.items.map(activityRow));
      show(byId('admin-audit-empty'), s.items.length === 0);
    }
  });


  /* ===== 20c. PELANGGAN, STAFF, HAK AKSES, AKTIVITAS ===== */
  // Semua tindakan di sini dicek ulang oleh database (RLS + fungsi) atau Edge Function.
  const ROLE_TEXT = { owner: 'Owner', staff: 'Staff', customer: 'Pelanggan' };
  const ROLE_CLASS = { owner: 'processing', staff: 'pending', customer: 'expired' };
  const PERM_GROUPS = [
    ['Pelanggan', [
      ['customers.list', 'Melihat daftar pelanggan'],
      ['customers.detail', 'Melihat detail pelanggan'],
      ['balances.view', 'Melihat saldo pelanggan']]],
    ['Pesanan', [
      ['orders.manage', 'Mengelola pesanan (melihat)'],
      ['orders.status', 'Mengubah status pesanan & refund'],
      ['orders.locks', 'Anti double order (lihat kunci, buka kunci)']]],
    ['Layanan', [
      ['services.list', 'Melihat daftar layanan'],
      ['services.create', 'Menambah layanan'],
      ['services.edit', 'Mengedit layanan'],
      ['services.delete', 'Menghapus layanan'],
      ['services.price', 'Mengubah harga layanan']]],
    ['Deposit & laporan', [
      ['deposits.list', 'Melihat deposit'],
      ['deposits.verify', 'Memverifikasi deposit'],
      ['reports.transactions', 'Melihat laporan transaksi'],
      ['reports.finance', 'Melihat laporan keuangan']]],
    ['Lainnya', [['support.manage', 'Mengelola customer service']]]
  ];
  // izin yang butuh izin lain agar bisa dipakai
  const PERM_NEEDS = {
    'customers.detail': 'customers.list', 'balances.view': 'customers.list',
    'orders.status': 'orders.manage',
    'services.create': 'services.list', 'services.edit': 'services.list', 'services.delete': 'services.list', 'services.price': 'services.list',
    'deposits.verify': 'deposits.list', 'reports.finance': 'reports.transactions'
  };
  const ACTION_TEXT = {
    staff_login: 'Login Staff', customer_update: 'Ubah data pelanggan', password_reset: 'Reset password pelanggan',
    staff_appoint: 'Angkat Staff', staff_remove: 'Berhentikan Staff', staff_permissions: 'Ubah hak akses Staff',
    staff_activate: 'Aktifkan kembali Staff', staff_deactivate: 'Nonaktifkan Staff',
    account_suspend: 'Blokir akun', account_activate: 'Aktifkan akun',
    service_create: 'Tambah layanan', service_edit: 'Edit layanan', service_price: 'Ubah harga layanan', service_delete: 'Hapus layanan',
    order_status: 'Ubah status pesanan', update_deposit_settings: 'Ubah pengaturan deposit',
    order_refund: 'Refund pesanan', order_refill: 'Ubah status refill', order_unlock: 'Buka kunci order manual',
    update_order_guard: 'Ubah pengaturan anti double order', service_cooldown: 'Ubah cooldown layanan'
  };

  function activityDetail(a) {
    const d = a.details || {};
    switch (a.action) {
      case 'service_price': return (d.name || 'Layanan') + ': ' + Fmt.rupiah(num(d.from)) + ' → ' + Fmt.rupiah(num(d.to));
      case 'service_create': return (d.name || '') + (d.price != null ? ' • ' + Fmt.rupiah(num(d.price)) : '');
      case 'service_edit': case 'service_delete': return d.name || '';
      case 'order_status': return '#' + String(a.target).slice(0, 8) + ' ' + (STATUS_LABELS[d.from] || d.from || '') + ' → ' + (STATUS_LABELS[d.to] || d.to || '');
      case 'order_refund': return '#' + String(a.target).slice(0, 8) + ' ' + (STATUS_LABELS[d.status === 'cancelled' ? 'canceled' : d.status] || d.status || '') + ' • ' + Fmt.rupiah(num(d.amount));
      case 'order_refill': return '#' + String(a.target).slice(0, 8) + ': ' + (d.from || '-') + ' → ' + (d.to || '-');
      case 'order_unlock': return '#' + String(a.target).slice(0, 8) + (d.reason ? ' • ' + d.reason : '');
      case 'service_cooldown': return (d.name || 'Layanan') + ': ' + (d.from == null ? 'umum' : d.from + ' mnt') + ' → ' + (d.to == null ? 'umum' : d.to + ' mnt');
      case 'update_order_guard': {
        const n = d.new || {};
        return (n.enabled === false ? 'NONAKTIF' : 'Aktif') + ' • In Progress ' + n.in_progress_minutes + ' mnt • Completed ' + n.completed_cooldown_minutes + ' mnt • Partial ' + n.partial_cooldown_minutes + ' mnt';
      }
      case 'staff_permissions': return (d.username ? '@' + d.username + ': ' : '') + (Array.isArray(d.to) ? d.to.length : 0) + ' izin aktif';
      case 'customer_update': return d.username ? '@' + d.username : '';
      case 'update_deposit_settings': {
        const n = d.new || {};
        return Object.keys(n).length
          ? 'Minimal ' + Fmt.rupiah(num(n.min_amount)) + ', biaya ' + String(n.fee_percent).replace('.', ',') + '%, masa berlaku ' + n.ttl_minutes + ' menit'
          : '';
      }
      default: return d.username ? '@' + d.username : '';
    }
  }
  function activityRow(a) {
    return {
      title: ACTION_TEXT[a.action] || a.action,
      subtitle: activityDetail(a),
      meta: [a.admin + (a.role ? ' (' + (ROLE_TEXT[a.role] || a.role) + ')' : ''), Fmt.date(a.date)].filter(Boolean).join(' • '),
      status: 'completed', statusText: 'Tercatat', amount: ''
    };
  }
  function pwProblem(pw) {
    if (pw.length < 8) return 'Password minimal 8 karakter.';
    if (pw.length > 72) return 'Password maksimal 72 karakter.';
    if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) return 'Harus ada huruf besar, huruf kecil, dan angka.';
    return '';
  }
  const mk = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };

  Object.assign(Admin, {
    /* --- Pelanggan --- */
    enterCustomers() {
      if (!isAdmin() || !can('customers.list')) return;
      Admin.closeCustomer();
      if (!Admin.st.customers.attempted) Admin.loadCustomers();
      else Admin.renderCustomers();
    },
    async loadCustomers(manual) {
      const s = Admin.st.customers;
      if (s.loading) { s.again = true; return; }
      s.loading = true;
      s.error = null;
      Skeleton('admin-customers', true);
      show(byId('admin-customers-empty'), false);
      try {
        const res = await Api.adminListCustomers({
          search: s.query.trim(), role: s.role, status: s.status, sort: s.sort,
          limit: s.perPage, offset: (s.page - 1) * s.perPage
        });
        s.items = toList(res && res.rows).map(norm.adminCustomer);
        s.total = num(res && res.total) || 0;
      } catch (err) {
        s.items = [];
        s.total = 0;
        s.error = describe(err);
        if (err && err.code === 'NOT_CONNECTED') { if (manual) Toast.warning('Server belum terhubung', 'Data belum dapat dimuat.'); }
        else Toast.error('Gagal memuat pelanggan', s.error);
      } finally {
        s.loading = false;
        s.attempted = true;
        Skeleton('admin-customers', false);
        Admin.renderCustomers();
        if (s.again) { s.again = false; Admin.loadCustomers(); }
      }
    },
    renderCustomers() {
      const s = Admin.st.customers;
      const list = byId('admin-customers-list');
      const tpl = byId('tpl-admin-customer');
      if (!list || !tpl) return;
      clear(list);
      const frag = document.createDocumentFragment();
      s.items.forEach((c) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        setField(node, 'title', c.name || c.username || '(tanpa nama)');
        setField(node, 'subtitle', [c.username ? '@' + c.username : '', c.email].filter(Boolean).join(' • '));
        setField(node, 'meta', ['ID ' + c.short, c.phone ? 'WA ' + c.phone : 'WA -', Fmt.date(c.date) ? 'Bergabung ' + Fmt.date(c.date) : ''].filter(Boolean).join(' • '));
        setField(node, 'amount', c.balance == null ? '' : Fmt.rupiah(c.balance));
        const rl = $('[data-field="role"]', node);
        if (rl) { rl.textContent = ROLE_TEXT[c.role] || c.role; rl.className = 'status status--' + (ROLE_CLASS[c.role] || 'expired'); }
        const st = $('[data-field="status"]', node);
        if (st) { st.textContent = c.status === 'suspended' ? 'Diblokir' : 'Aktif'; st.className = 'status status--' + (c.status === 'suspended' ? 'failed' : 'completed'); }
        $$('[data-id]', node).forEach((b) => { b.dataset.id = c.id; });
        applyAccess(node);
        frag.appendChild(node);
      });
      list.appendChild(frag);
      const pages = Math.max(1, Math.ceil(s.total / s.perPage));
      setText('admin-customers-count', Fmt.number(s.total) + ' akun');
      setText('admin-customers-page', 'Halaman ' + s.page + ' dari ' + pages);
      show(byId('admin-customers-pager'), s.total > s.perPage);
      const filtered = Boolean(s.query.trim() || s.role || s.status);
      adminEmpty({ loading: s.loading, error: s.error, items: filtered ? [1] : [] }, byId('admin-customers-empty'), s.items.length, filtered,
        { title: 'Pelanggan tidak ditemukan', text: 'Coba ubah kata kunci atau filter.' },
        { title: 'Belum ada pelanggan', text: 'Pelanggan yang mendaftar akan tampil di sini.' });
    },
    customersPage(delta) {
      const s = Admin.st.customers;
      const pages = Math.max(1, Math.ceil(s.total / s.perPage));
      const next = Math.min(pages, Math.max(1, s.page + delta));
      if (next === s.page) return;
      s.page = next;
      Admin.loadCustomers();
    },
    customersFilter(key, value) {
      const s = Admin.st.customers;
      s[key] = value;
      s.page = 1;
      Admin.loadCustomers();
    },

    /* --- Detail pelanggan --- */
    async openCustomer(id) {
      if (!can('customers.detail') || !id) return;
      Loading.show('Memuat detail...');
      try {
        const d = await Api.adminCustomerDetail(id);
        Admin.st.detail = d;
        Admin.renderCustomer(d);
        show(byId('admin-customers-main'), false);
        show(byId('admin-customer-panel'), true);
        const p = byId('admin-customer-panel');
        if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {
        submitError(err, 'Detail pelanggan');
      } finally {
        Loading.hide();
      }
    },
    closeCustomer() {
      Admin.st.detail = null;
      show(byId('admin-customer-panel'), false);
      show(byId('admin-customers-main'), true);
      ['acd-pw', 'acd-pw2'].forEach((i) => { const el = byId(i); if (el) el.value = ''; });
    },
    renderCustomer(d) {
      const me = userOf() || {};
      const isSelf = d.id === me.id;
      setText('acd-name', d.full_name || d.username || 'Pelanggan');
      setText('acd-sub', (ROLE_TEXT[d.role] || d.role) + ' • ' + (d.status === 'suspended' ? 'Diblokir' : 'Aktif'));
      const info = byId('acd-info');
      clear(info);
      const rows = [
        ['Username', d.username ? '@' + d.username : '-'], ['Email', d.email || '-'], ['WhatsApp', d.phone || '-'],
        ['ID akun', d.id], ['Role', ROLE_TEXT[d.role] || d.role], ['Status akun', d.status === 'suspended' ? 'Diblokir' : 'Aktif'],
        ['Tanggal bergabung', Fmt.date(d.created_at) || '-'], ['Login terakhir', Fmt.date(d.last_sign_in_at) || 'Belum pernah'],
        ['Saldo', d.balance == null ? 'Tidak ada izin melihat saldo' : Fmt.rupiah(num(d.balance))]
      ];
      rows.forEach((r) => {
        const row = mk('div');
        row.appendChild(mk('dt', null, r[0]));
        row.appendChild(mk('dd', null, r[1]));
        info.appendChild(row);
      });
      const deps = Array.isArray(d.deposits) ? d.deposits : null;
      fillList(byId('acd-deposits'), (deps || []).map((x) => ({
        title: Fmt.rupiah(num(x.amount)), subtitle: 'Dibayar ' + Fmt.rupiah(num(x.payable_amount)),
        meta: Fmt.date(x.created_at), status: String(x.status || 'pending'), statusText: DEPOSIT_STATUS_TEXT[x.status] || x.status, amount: ''
      })));
      setText('acd-deposits-note', deps === null ? 'Anda tidak memiliki izin melihat deposit.' : deps.length ? '' : 'Belum ada deposit.');
      const ords = Array.isArray(d.orders) ? d.orders : null;
      fillList(byId('acd-orders'), (ords || []).map((x) => ({
        title: x.service_name || 'Layanan', subtitle: 'Jumlah ' + Fmt.number(num(x.quantity)),
        meta: Fmt.date(x.created_at), status: String(x.status === 'cancelled' ? 'canceled' : x.status),
        statusText: STATUS_LABELS[x.status === 'cancelled' ? 'canceled' : x.status] || x.status, amount: Fmt.rupiah(num(x.total_price))
      })));
      setText('acd-orders-note', ords === null ? 'Anda tidak memiliki izin melihat pesanan.' : ords.length ? '' : 'Belum ada pesanan.');

      // Bagian khusus Owner
      const editable = isOwner() && (d.role !== 'owner' || isSelf);
      const nameEl = byId('acd-edit-name'); const phoneEl = byId('acd-edit-phone');
      if (nameEl) nameEl.value = d.full_name || '';
      if (phoneEl) phoneEl.value = d.phone || '';
      show(byId('form-admin-customer-edit'), editable);
      show(byId('form-admin-reset-password'), isOwner() && d.role !== 'owner' && !isSelf);
      const act = byId('acd-actions');
      clear(act);
      if (isOwner() && d.role !== 'owner' && !isSelf) {
        const b = (label, action, data, cls) => {
          const btn = mk('button', 'btn ' + (cls || 'btn--ghost') + ' btn--sm', label);
          btn.type = 'button';
          btn.dataset.action = action;
          Object.keys(data).forEach((k) => { btn.dataset[k] = data[k]; });
          act.appendChild(btn);
        };
        if (d.role === 'customer') b('Jadikan Staff', 'admin-customer-role', { role: 'staff' }, 'btn--primary');
        else b('Kembalikan ke Pelanggan', 'admin-customer-role', { role: 'customer' });
        if (d.status === 'suspended') b('Aktifkan Akun', 'admin-customer-status', { status: 'active' }, 'btn--primary');
        else b('Blokir Akun', 'admin-customer-status', { status: 'suspended' }, 'btn--danger-ghost');
        if (d.role === 'staff') act.appendChild(mk('p', 'field__hint', 'Atur izin Staff di menu Manajemen Staff.'));
      } else if (isOwner()) {
        act.appendChild(mk('p', 'field__hint', 'Akun Owner dilindungi dan tidak dapat diubah role atau statusnya dari sini.'));
      }
    },
    async saveCustomerEdit() {
      const d = Admin.st.detail;
      if (!d || !isOwner()) return;
      const name = val('acd-edit-name').trim();
      const phone = val('acd-edit-phone').replace(/[^0-9+]/g, '');
      const ok = Validate.run([
        ['acd-edit-phone', phone && !/^\+?[0-9]{8,15}$/.test(phone) ? 'Nomor harus 8-15 digit.' : ''],
        ['acd-edit-name', name.length > 100 ? 'Maksimal 100 karakter.' : '']
      ]);
      if (!ok) return;
      const yes = await Modal.confirm({
        title: 'Simpan perubahan data?', message: 'Perubahan dicatat di log aktivitas.',
        rows: [['Nama', name || '-'], ['WhatsApp', phone || '-']], confirmText: 'Simpan'
      });
      if (!yes) return;
      const btn = byId('btn-acd-edit');
      setBusy(btn, true, 'Menyimpan...');
      try {
        await Api.adminUpdateCustomer({ id: d.id, name: name, phone: phone });
        Toast.success('Data diperbarui', name || d.username);
        Admin.st.customers.attempted = false;
        Admin.openCustomer(d.id);
      } catch (err) {
        submitError(err, 'Perubahan data');
      } finally {
        setBusy(btn, false);
      }
    },
    async resetPassword() {
      const d = Admin.st.detail;
      if (!d || !isOwner()) return;
      const pw = val('acd-pw');
      const pw2 = val('acd-pw2');
      const ok = Validate.run([
        ['acd-pw', pwProblem(pw)],
        ['acd-pw2', pw !== pw2 ? 'Konfirmasi password tidak sama.' : '']
      ]);
      if (!ok) return;
      const yes = await Modal.confirm({
        title: 'Reset password pelanggan?',
        message: 'Password lama akan diganti dan tidak bisa dilihat lagi. Tindakan ini dicatat di log aktivitas.',
        rows: [['Akun', (d.full_name || d.username || '') + (d.email ? ' (' + d.email + ')' : '')]],
        confirmText: 'Reset Password'
      });
      if (!yes) return;
      const btn = byId('btn-acd-reset');
      setBusy(btn, true, 'Memproses...');
      try {
        await Api.adminResetPassword({ id: d.id, password: pw });
        Toast.success('Password diganti', 'Sampaikan password baru kepada pelanggan lewat jalur aman.');
        byId('acd-pw').value = '';
        byId('acd-pw2').value = '';
        setText('acd-pw-hint', 'Minimal 8 karakter, ada huruf besar, huruf kecil, dan angka.');
      } catch (err) {
        submitError(err, 'Reset password');
      } finally {
        setBusy(btn, false);
      }
    },
    async setCustomerRole(role) {
      const d = Admin.st.detail;
      if (!d || !isOwner()) return;
      const toStaff = role === 'staff';
      const yes = await Modal.confirm({
        title: toStaff ? 'Angkat menjadi Staff?' : 'Kembalikan menjadi Pelanggan?',
        message: toStaff
          ? 'Akun ini menjadi Staff tanpa izin apa pun. Atur izinnya di Manajemen Staff.'
          : 'Semua izin Staff akun ini dihapus.',
        rows: [['Akun', d.full_name || d.username || d.email]], confirmText: toStaff ? 'Angkat' : 'Kembalikan'
      });
      if (!yes) return;
      Loading.show('Menyimpan...');
      try {
        await Api.adminSetRole({ id: d.id, role: role });
        Toast.success(toStaff ? 'Staff diangkat' : 'Dikembalikan menjadi pelanggan', d.full_name || d.username || '');
        Admin.st.customers.attempted = false;
        Admin.st.staff.attempted = false;
        Admin.openCustomer(d.id);
      } catch (err) {
        submitError(err, 'Perubahan role');
      } finally {
        Loading.hide();
      }
    },
    async setAccountStatus(status) {
      const d = Admin.st.detail;
      if (!d || !isOwner()) return;
      const block = status === 'suspended';
      const yes = await Modal.confirm({
        title: block ? 'Blokir akun ini?' : 'Aktifkan kembali akun?',
        message: block ? 'Akun tidak dapat masuk lagi sampai diaktifkan kembali. Saldo tidak berubah.' : 'Akun dapat masuk kembali.',
        rows: [['Akun', d.full_name || d.username || d.email]], confirmText: block ? 'Blokir' : 'Aktifkan'
      });
      if (!yes) return;
      Loading.show('Menyimpan...');
      try {
        await Api.adminSetAccountStatus({ id: d.id, status: status });
        Toast.success(block ? 'Akun diblokir' : 'Akun diaktifkan', d.full_name || d.username || '');
        Admin.st.customers.attempted = false;
        Admin.openCustomer(d.id);
      } catch (err) {
        submitError(err, 'Perubahan status akun');
      } finally {
        Loading.hide();
      }
    },

    /* --- Staff (khusus Owner) --- */
    enterStaff() {
      if (!isOwner()) return;
      Admin.closeStaffPanel();
      if (!Admin.st.staff.attempted) Admin.loadStaff();
      else Admin.renderStaff();
    },
    loadStaff(manual) {
      fetchInto(Admin.st.staff, Api.adminListStaff, norm.adminStaff, {
        loading: (on) => { Skeleton('admin-staff', on); if (on) show(byId('admin-staff-empty'), false); },
        render: () => Admin.renderStaff()
      }, manual);
    },
    renderStaff() {
      const s = Admin.st.staff;
      const list = byId('admin-staff-list');
      const tpl = byId('tpl-admin-staff');
      if (!list || !tpl) return;
      clear(list);
      const frag = document.createDocumentFragment();
      s.items.forEach((m) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        setField(node, 'title', m.name || m.username || '(tanpa nama)');
        setField(node, 'subtitle', [m.username ? '@' + m.username : '', m.email].filter(Boolean).join(' • '));
        setField(node, 'meta', [
          m.since ? 'Diangkat ' + Fmt.date(m.since) : '',
          'Aktivitas terakhir: ' + (Fmt.date(m.last) || 'belum ada'),
          m.perms.length + ' izin'
        ].filter(Boolean).join(' • '));
        const st = $('[data-field="status"]', node);
        if (st) { st.textContent = m.active ? 'Aktif' : 'Nonaktif'; st.className = 'status status--' + (m.active ? 'completed' : 'expired'); }
        setField(node, 'toggle', m.active ? 'Nonaktifkan' : 'Aktifkan');
        $$('[data-id]', node).forEach((b) => { b.dataset.id = m.id; });
        frag.appendChild(node);
      });
      list.appendChild(frag);
      adminEmpty(s, byId('admin-staff-empty'), s.items.length, false, { title: '', text: '' },
        { title: 'Belum ada Staff', text: 'Angkat pelanggan menjadi Staff dari halaman Manajemen Pelanggan.' });
    },
    closeStaffPanel() {
      show(byId('admin-staff-panel'), false);
      show(byId('admin-staff-main'), true);
    },
    openStaffPerms(id) {
      const m = Admin.st.staff.items.find((x) => x.id === id);
      if (!m || !isOwner()) return;
      byId('admin-staff-id').value = m.id;
      setText('admin-staff-title', 'Hak Akses: ' + (m.name || m.username));
      setText('admin-staff-sub', 'Centang fitur yang boleh dipakai Staff ini. Perubahan berlaku pada muat ulang berikutnya oleh Staff dan dicatat di log.');
      const box = byId('admin-perm-list');
      clear(box);
      PERM_GROUPS.forEach((g) => {
        box.appendChild(mk('p', 'perm-group', g[0]));
        g[1].forEach((p) => {
          const label = mk('label', 'perm-item');
          const input = document.createElement('input');
          input.type = 'checkbox';
          input.value = p[0];
          input.checked = m.perms.indexOf(p[0]) !== -1;
          label.appendChild(input);
          label.appendChild(mk('span', null, p[1]));
          box.appendChild(label);
        });
      });
      show(byId('admin-staff-main'), false);
      show(byId('admin-staff-panel'), true);
      byId('admin-staff-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    permChanged(input) {
      const box = byId('admin-perm-list');
      const get = (k) => $('input[value="' + k + '"]', box);
      if (input.checked) {
        const need = PERM_NEEDS[input.value];
        if (need && get(need)) get(need).checked = true;
      } else {
        Object.keys(PERM_NEEDS).forEach((k) => { if (PERM_NEEDS[k] === input.value && get(k)) get(k).checked = false; });
      }
    },
    async saveStaffPerms() {
      const id = val('admin-staff-id');
      const m = Admin.st.staff.items.find((x) => x.id === id);
      if (!m) return;
      const perms = $$('#admin-perm-list input:checked').map((i) => i.value);
      const yes = await Modal.confirm({
        title: 'Simpan hak akses Staff?', message: 'Perubahan dicatat di log aktivitas.',
        rows: [['Staff', m.name || m.username], ['Izin aktif', String(perms.length)]], confirmText: 'Simpan'
      });
      if (!yes) return;
      const btn = byId('btn-admin-staff-perms');
      setBusy(btn, true, 'Menyimpan...');
      try {
        await Api.adminSetPermissions({ id: id, permissions: perms });
        Toast.success('Hak akses disimpan', m.name || m.username);
        Admin.st.staff.attempted = false;
        Admin.closeStaffPanel();
        Admin.loadStaff();
      } catch (err) {
        submitError(err, 'Penyimpanan hak akses');
      } finally {
        setBusy(btn, false);
      }
    },
    async toggleStaff(id) {
      const m = Admin.st.staff.items.find((x) => x.id === id);
      if (!m) return;
      const next = !m.active;
      const yes = await Modal.confirm({
        title: next ? 'Aktifkan kembali Staff?' : 'Nonaktifkan Staff?',
        message: next ? 'Izin Staff berlaku kembali.' : 'Staff kehilangan akses panel sampai diaktifkan lagi. Akun tetap bisa dipakai sebagai pelanggan.',
        rows: [['Staff', m.name || m.username]], confirmText: next ? 'Aktifkan' : 'Nonaktifkan'
      });
      if (!yes) return;
      Loading.show('Menyimpan...');
      try {
        await Api.adminSetStaffActive({ id: id, active: next });
        Toast.success(next ? 'Staff diaktifkan' : 'Staff dinonaktifkan', m.name || m.username);
        Admin.st.staff.attempted = false;
        Admin.loadStaff();
      } catch (err) {
        submitError(err, 'Perubahan status Staff');
      } finally {
        Loading.hide();
      }
    },
    async removeStaff(id) {
      const m = Admin.st.staff.items.find((x) => x.id === id);
      if (!m) return;
      const yes = await Modal.confirm({
        title: 'Kembalikan menjadi Pelanggan?', message: 'Semua izin Staff dihapus.',
        rows: [['Staff', m.name || m.username]], confirmText: 'Kembalikan'
      });
      if (!yes) return;
      Loading.show('Menyimpan...');
      try {
        await Api.adminSetRole({ id: id, role: 'customer' });
        Toast.success('Staff diberhentikan', m.name || m.username);
        Admin.st.staff.attempted = false;
        Admin.st.customers.attempted = false;
        Admin.loadStaff();
      } catch (err) {
        submitError(err, 'Pemberhentian Staff');
      } finally {
        Loading.hide();
      }
    },

    /* --- Aktivitas --- */
    async enterActivity() {
      if (!isAdmin()) return;
      setText('admin-activity-sub', isOwner()
        ? 'Riwayat tindakan penting seluruh akun panel. Log tidak dapat diubah atau dihapus dari aplikasi.'
        : 'Riwayat tindakan Anda sendiri. Log tidak dapat diubah atau dihapus.');
      if (isOwner()) await Admin.fillActors();
      Admin.loadActivity();
    },
    async fillActors() {
      const sel = byId('admin-activity-actor');
      if (!sel || sel.dataset.filled === '1') return;
      try {
        const staff = toList(await Api.adminListStaff()).map(norm.adminStaff);
        const me = userOf() || {};
        clear(sel);
        sel.add(new Option('Semua akun', ''));
        sel.add(new Option('Saya (Owner)', me.id || ''));
        staff.forEach((m) => sel.add(new Option((m.name || m.username) + ' (Staff)', m.id)));
        sel.dataset.filled = '1';
      } catch (_) { /* filter tetap Semua akun */ }
    },
    async loadActivity() {
      const s = Admin.st.activity;
      if (s.loading) return;
      s.loading = true;
      Skeleton('admin-activity', true);
      show(byId('admin-activity-empty'), false);
      try {
        s.items = toList(await Api.adminAuditLog({ actor: s.actor || null, limit: 100 })).map(norm.adminAudit);
        s.error = null;
      } catch (err) {
        s.items = [];
        s.error = describe(err);
        if (!err || err.code !== 'NOT_CONNECTED') Toast.error('Gagal memuat aktivitas', s.error);
      } finally {
        s.loading = false;
        s.attempted = true;
        Skeleton('admin-activity', false);
      }
      fillList(byId('admin-activity-list'), s.items.map(activityRow));
      adminEmpty(s, byId('admin-activity-empty'), s.items.length, false, { title: '', text: '' },
        { title: 'Belum ada aktivitas', text: 'Tindakan penting akan tercatat di sini.' });
    }
  });

  // Pencarian, filter, dan ubah status pesanan (didaftarkan sekali saja)
  (function () {
    const search = {
      'admin-services-search': debounce((v) => { Admin.st.services.query = v; Admin.renderServices(); }, 200),
      'admin-orders-search': debounce((v) => { Admin.st.orders.query = v; Admin.renderOrders(); }, 200),
      'admin-customers-search': debounce((v) => { Admin.customersFilter('query', v); }, 350),
      'acd-pw': (v) => { setText('acd-pw-hint', v ? (pwProblem(v) || 'Password cukup kuat.') : 'Minimal 8 karakter, ada huruf besar, huruf kecil, dan angka.'); },
      'admin-deposits-search': debounce((v) => { Admin.st.deposits.query = v; Admin.renderDeposits(); }, 200)
    };
    document.addEventListener('input', (e) => {
      const fn = search[e.target.id];
      if (fn) fn(e.target.value);
    });
    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'admin-services-filter') { Admin.st.services.filter = t.value; Admin.renderServices(); }
      else if (t.id === 'admin-orders-status') { Admin.st.orders.status = t.value; Admin.renderOrders(); }
      else if (t.id === 'admin-customers-role') Admin.customersFilter('role', t.value);
      else if (t.id === 'admin-customers-status') Admin.customersFilter('status', t.value);
      else if (t.id === 'admin-customers-sort') Admin.customersFilter('sort', t.value);
      else if (t.id === 'admin-activity-actor') { Admin.st.activity.actor = t.value; Admin.loadActivity(); }
      else if (t.matches && t.matches('#admin-perm-list input[type="checkbox"]')) Admin.permChanged(t);
      else if (t.id === 'admin-deposits-status') { Admin.st.deposits.status = t.value; Admin.renderDeposits(); }
      else if (t.id === 'admin-deposits-from') { Admin.st.deposits.from = t.value; Admin.renderDeposits(); }
      else if (t.id === 'admin-deposits-to') { Admin.st.deposits.to = t.value; Admin.renderDeposits(); }
      else if (t.matches && t.matches('select[data-order-id]')) Admin.changeOrderStatus(t);
      else if (t.matches && t.matches('select[data-refill-id]')) Admin.changeOrderRefill(t);
      else if (t.matches && t.matches('select[data-guard-preset]')) Admin.guardPresetChanged(t);
    });
  })();


  /* ===== 20d. ANTI DOUBLE ORDER (admin) ===== */
  // Pengaturan hanya bisa diubah Owner (dicek ulang di database). Staff berizin orders.locks hanya melihat/membuka kunci.
  const GUARD_PRESETS = [[0, 'Tanpa cooldown'], [60, '1 jam'], [180, '3 jam'], [360, '6 jam'], [720, '12 jam'], [1440, '24 jam'],
    [2880, '48 jam'], [4320, '3 hari'], [10080, '7 hari'], [-1, 'Custom']];
  const GUARD_REASON_TEXT = {
    active: 'Pesanan masih aktif', refill: 'Refill diproses', cooldown_in_progress: 'Cooldown In Progress',
    cooldown_completed: 'Cooldown Completed', cooldown_partial: 'Cooldown Partial', awaiting_refund: 'Menunggu refund'
  };

  Object.assign(Admin, {
    enterGuard() {
      if (!can('orders.locks')) return;
      Admin.loadGuard();
    },
    guardPresetChanged(sel) {
      show(byId('guard-' + sel.dataset.guardPreset + '-custom'), sel.value === '-1');
    },
    fillPreset(kind, minutes) {
      const sel = byId('guard-' + kind);
      if (!sel) return;
      if (!sel.options.length) GUARD_PRESETS.forEach((p) => sel.add(new Option(p[1], String(p[0]))));
      const known = GUARD_PRESETS.some((p) => p[0] === minutes && p[0] !== -1);
      sel.value = known ? String(minutes) : '-1';
      byId('guard-' + kind + '-min').value = minutes;
      Admin.guardPresetChanged(sel);
    },
    async loadGuard() {
      const g = Admin.st.guard;
      if (g.loading) return;
      g.loading = true;
      clearInterval(g.tick);
      try {
        const res = await Promise.allSettled([Api.adminGuardOverview(), Api.adminOrderLocks(), Api.adminDuplicateLog()]);
        if (res[0].status === 'fulfilled') Admin.renderGuardSettings(res[0].value || {});
        else submitError(res[0].reason, 'Pemuatan pengaturan');
        Admin.renderGuardLocks(res[1].status === 'fulfilled' ? res[1].value || [] : []);
        Admin.renderGuardLog(res[2].status === 'fulfilled' ? res[2].value || [] : []);
      } finally {
        g.loading = false;
      }
    },
    renderGuardSettings(ov) {
      const st = ov.settings || {};
      Admin.st.guard.settings = st;
      const owner = isOwner();
      byId('guard-enabled').checked = st.enabled !== false;
      byId('guard-inprogress').value = st.in_progress_minutes == null ? 20 : st.in_progress_minutes;
      Admin.fillPreset('completed', st.completed_cooldown_minutes == null ? 1440 : st.completed_cooldown_minutes);
      Admin.fillPreset('partial', st.partial_cooldown_minutes == null ? 1440 : st.partial_cooldown_minutes);
      $$('#form-admin-guard input, #form-admin-guard select, #form-admin-guard button').forEach((el) => { el.disabled = !owner; });
      show(byId('btn-admin-guard-save'), owner);
      show(byId('admin-guard-owner-note'), !owner);

      const list = byId('admin-guard-services');
      const tpl = byId('tpl-admin-guard-service');
      clear(list);
      (ov.services || []).forEach((sv) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        setField(node, 'title', sv.name);
        setField(node, 'meta', catLabel(String(sv.platform || '').toLowerCase()) + (sv.cooldown_minutes == null ? ' • memakai pengaturan umum' : ''));
        const inp = $('[data-field="minutes"]', node);
        inp.value = sv.cooldown_minutes == null ? '' : sv.cooldown_minutes;
        inp.disabled = !owner;
        const btn = $('button', node);
        btn.dataset.id = sv.id;
        btn.disabled = !owner;
        list.appendChild(node);
      });
      if (!(ov.services || []).length) {
        const p = document.createElement('p');
        p.className = 'field__hint';
        p.textContent = 'Belum ada layanan.';
        list.appendChild(p);
      }
    },
    renderGuardLocks(rows) {
      const g = Admin.st.guard;
      const list = byId('admin-guard-locks');
      const tpl = byId('tpl-admin-lock');
      clear(list);
      const t0 = performance.now();
      rows.forEach((r) => {
        const node = tpl.content.firstElementChild.cloneNode(true);
        setField(node, 'title', r.customer + (r.username ? ' (@' + r.username + ')' : ''));
        setField(node, 'subtitle', r.target_url);
        setField(node, 'meta', [r.service_name, GUARD_REASON_TEXT[r.reason] || r.reason, '#' + String(r.order_id).slice(0, 8)].filter(Boolean).join(' • '));
        const st = $('[data-field="status"]', node);
        st.textContent = lockStatusText(r);
        st.className = 'status status--' + (r.status === 'cancelled' ? 'canceled' : r.status);
        const tm = $('[data-field="time"]', node);
        if (r.remaining_seconds == null) tm.textContent = 'Tanpa batas waktu';
        else { tm.dataset.end = String(t0 + r.remaining_seconds * 1000); tm.textContent = fmtCountdown(r.remaining_seconds); }
        $('[data-field="unlock"]', node).dataset.id = r.order_id;
        list.appendChild(node);
      });
      setText('admin-guard-locks-count', rows.length + ' target terkunci');
      show(byId('admin-guard-locks-empty'), rows.length === 0);
      g.tick = setInterval(() => {
        if (State.view !== 'admin-guard') { clearInterval(g.tick); return; }
        $$('#admin-guard-locks [data-end]').forEach((el) => {
          const left = Math.ceil((Number(el.dataset.end) - performance.now()) / 1000);
          el.textContent = left > 0 ? fmtCountdown(left) : 'Selesai';
        });
      }, 1000);
    },
    renderGuardLog(rows) {
      const list = byId('admin-guard-log');
      clear(list);
      rows.forEach((r) => {
        const node = document.createElement('article');
        node.className = 'list-item admin-item';
        const main = document.createElement('div');
        main.className = 'list-item__main';
        const h = document.createElement('h4');
        h.className = 'list-item__title';
        h.textContent = r.customer + (r.username ? ' (@' + r.username + ')' : '');
        const sub = document.createElement('p');
        sub.className = 'list-item__sub';
        sub.textContent = r.target_url || '';
        const meta = document.createElement('p');
        meta.className = 'list-item__meta';
        meta.textContent = [r.service_name, lockStatusText({ reason: r.reason, status: r.order_status }), GUARD_REASON_TEXT[r.reason] || r.reason, Fmt.date(r.created_at)].filter(Boolean).join(' • ');
        main.appendChild(h); main.appendChild(sub); main.appendChild(meta);
        node.appendChild(main);
        list.appendChild(node);
      });
      show(byId('admin-guard-log-empty'), rows.length === 0);
    },
    async saveGuard() {
      if (!isOwner()) return;
      const pick = (kind) => {
        const v = val('guard-' + kind);
        return v === '-1' ? Number(val('guard-' + kind + '-min')) : Number(v);
      };
      const inProgress = Number(val('guard-inprogress'));
      const completed = pick('completed');
      const partial = pick('partial');
      const okInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
      if (!okInt(inProgress, 1, 1440) || !okInt(completed, 0, 43200) || !okInt(partial, 0, 43200)) {
        Toast.error('Nilai tidak valid', 'In Progress 1-1440 menit; Completed dan Partial 0-43200 menit (bilangan bulat).');
        return;
      }
      const enabled = byId('guard-enabled').checked;
      const yes = await Modal.confirm({
        title: 'Simpan pengaturan anti double order?',
        message: enabled ? 'Perubahan berlaku untuk semua pemesanan berikutnya dan dicatat di log aktivitas.' : 'Sistem akan DIMATIKAN: pelanggan bisa memesan ulang ke target yang sama tanpa batas. Dicatat di log aktivitas.',
        rows: [['Status', enabled ? 'Aktif' : 'Nonaktif'], ['In Progress', inProgress + ' menit'], ['Completed', completed + ' menit'], ['Partial', partial + ' menit']],
        confirmText: 'Simpan'
      });
      if (!yes) return;
      const btn = byId('btn-admin-guard-save');
      setBusy(btn, true, 'Menyimpan...');
      try {
        await Api.adminUpdateOrderGuard({ enabled: enabled, in_progress: inProgress, completed: completed, partial: partial });
        Toast.success('Pengaturan disimpan', 'Anti double order diperbarui.');
        Admin.loadGuard();
      } catch (err) {
        submitError(err, 'Penyimpanan pengaturan');
      } finally {
        setBusy(btn, false);
      }
    },
    async saveServiceCooldown(btn) {
      if (!isOwner()) return;
      const row = btn.closest('.admin-item');
      const raw = $('[data-field="minutes"]', row).value.trim();
      const minutes = raw === '' ? null : Number(raw);
      if (minutes !== null && !(Number.isInteger(minutes) && minutes >= 0 && minutes <= 43200)) {
        Toast.error('Nilai tidak valid', 'Cooldown 0-43200 menit, atau kosongkan untuk pengaturan umum.');
        return;
      }
      btn.disabled = true;
      try {
        await Api.adminSetServiceCooldown({ service: btn.dataset.id, minutes: minutes });
        Toast.success('Cooldown layanan disimpan', minutes === null ? 'Memakai pengaturan umum.' : minutes + ' menit.');
        Admin.loadGuard();
      } catch (err) {
        submitError(err, 'Penyimpanan cooldown layanan');
      } finally {
        btn.disabled = false;
      }
    },
    async unlockOrder(id) {
      if (!id || !can('orders.locks')) return;
      const yes = await Modal.confirm({
        title: 'Buka kunci target ini?',
        message: 'Pelanggan akan bisa memesan lagi ke target ini sekarang. Tindakan dicatat di log aktivitas.',
        rows: [['Pesanan', '#' + String(id).slice(0, 8)]],
        input: { label: 'Alasan (opsional)', type: 'text', maxLength: 200 },
        confirmText: 'Buka Kunci'
      });
      const reason = (Modal.inputValue || '').trim();
      if (!yes) return;
      try {
        await Api.adminUnlockOrder({ id: id, reason: reason });
        Toast.success('Kunci dibuka', 'Target dapat dipesan kembali.');
        Admin.loadGuard();
      } catch (err) {
        submitError(err, 'Pembukaan kunci');
      }
    }
  });


  /* ===== 20e. PENYEDIA (Owner) ===== */
  Object.assign(Admin, {
    prov: { items: [], picked: new Set() },
    async providerBalance() {
      setText('provider-balance-text', 'Memeriksa...');
      try {
        const r = await Api.providerBalance();
        setText('provider-balance-text', 'Saldo penyedia: ' + r.balance + ' ' + r.currency);
      } catch (err) {
        setText('provider-balance-text', '');
        submitError(err, 'Pengecekan saldo penyedia');
      }
    },
    async providerMetaSync() {
      try {
        Loading.show('Mengambil info layanan dari penyedia...');
        const r = await Api.providerMetaSync();
        Loading.hide();
        Toast.success('Info layanan diperbarui', r.saved + ' layanan: ' + r.with_note + ' ada deskripsi, ' + r.with_refill + ' refill, ' + r.with_cancel + ' bisa batal, ' + (r.with_est || 0) + ' ada estimasi waktu, ' + (r.with_orders || 0) + ' ada total order. Kolom dari penyedia: ' + (r.keys || []).join(', '));
      } catch (err) {
        Loading.hide();
        submitError(err, 'Sinkron info layanan');
      }
    },
    async providerSyncAll() {
      try {
        const r = await Api.providerSync({});
        Toast.success('Sinkron selesai', (r.forwarded || 0) + ' pesanan dikirim, ' + (r.checked || 0) + ' dicek, ' + (r.changed || 0) + ' berubah.');
        Admin.loadOrders(true);
      } catch (err) {
        submitError(err, 'Sinkronisasi');
      }
    },
    async providerLoad() {
      show(byId('provider-import'), true);
      try {
        const r = await Api.providerListServices();
        Admin.prov.items = r.services || [];
        Admin.prov.picked = new Set();
        Admin.providerRender();
      } catch (err) {
        submitError(err, 'Pemuatan layanan penyedia');
      }
    },
    providerRender() {
      const list = byId('provider-list');
      if (!list) return;
      const q = val('provider-search').trim().toLowerCase();
      clear(list);
      Admin.prov.items.filter((s) => !q || (s.name + ' ' + s.category + ' ' + s.service).toLowerCase().indexOf(q) !== -1).slice(0, 100).forEach((s) => {
        const row = document.createElement('label');
        row.className = 'list-item admin-item';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.disabled = s.imported;
        cb.checked = Admin.prov.picked.has(s.service);
        cb.addEventListener('change', () => { cb.checked ? Admin.prov.picked.add(s.service) : Admin.prov.picked.delete(s.service); });
        const main = document.createElement('div');
        main.className = 'list-item__main';
        const t = document.createElement('h4');
        t.className = 'list-item__title';
        t.textContent = '#' + s.service + ' ' + s.name;
        const m = document.createElement('p');
        m.className = 'list-item__meta';
        m.textContent = [s.category, 'Harga penyedia ' + Fmt.rupiah(s.rate) + '/1000', 'Min ' + Fmt.number(s.min) + ' - Maks ' + Fmt.number(s.max), s.imported ? 'sudah diimpor' : ''].filter(Boolean).join(' • ');
        main.appendChild(t); main.appendChild(m);
        row.appendChild(cb); row.appendChild(main);
        list.appendChild(row);
      });
    },
    async deleteAllServices() {
      const n = Admin.st.services.items.length;
      const yes = await Modal.confirm({
        title: 'Hapus SEMUA layanan?',
        message: 'Semua layanan dihapus permanen. Yang sudah pernah dipesan hanya dinonaktifkan.',
        rows: [['Layanan saat ini', String(n)]],
        input: { label: 'Ketik HAPUS di kolom ini, lalu tekan tombol merah', type: 'text', maxLength: 20 },
        confirmText: 'Hapus Semua'
      });
      if (!yes) return;
      if (!/^hapus( semua)?$/i.test(String(Modal.inputValue || '').trim())) {
        Toast.error('Dibatalkan', 'Kamu belum mengetik HAPUS di kolom konfirmasi. Tidak ada yang dihapus.');
        return;
      }
      Loading.show('Menghapus semua layanan...');
      try {
        const r = await Api.ownerDeleteAllServices();
        State.catalog.attempted = false;
        Admin.st.services.attempted = false;
        Toast.success('Selesai', (r.deleted || 0) + ' layanan dihapus' + (r.kept ? ', ' + r.kept + ' dinonaktifkan karena sudah pernah dipesan' : '') + '.');
        Admin.loadServices();
      } catch (err) {
        submitError(err, 'Penghapusan semua layanan');
      } finally {
        Loading.hide();
      }
    },
    async providerImportAll() {
      const markup = Number(val('provider-markup'));
      if (val('provider-markup').trim() === '' || !(markup >= 0 && markup <= 500)) { Toast.error('Markup belum diisi', 'Isi markup 0-500 persen di kolom markup.'); return; }
      const yes = await Modal.confirm({
        title: 'Impor dan aktifkan SEMUA layanan?',
        message: 'Semua layanan penyedia yang belum ada akan dibuat dan LANGSUNG AKTIF dijual dengan harga penyedia + markup. Pastikan markup sudah menutup biaya Anda.',
        rows: [['Markup', markup + '%']],
        confirmText: 'Impor & Aktifkan'
      });
      if (!yes) return;
      try {
        const r = await Api.providerImportAll({ markup: markup });
        Toast.success('Impor selesai', r.imported + ' layanan diimpor dan diaktifkan, ' + r.skipped + ' dilewati.');
        State.catalog.attempted = false;
        Admin.loadServices(true);
      } catch (err) {
        submitError(err, 'Impor layanan');
      }
    },
    async providerImportRun() {
      const ids = Array.from(Admin.prov.picked);
      const markup = Number(val('provider-markup'));
      if (!ids.length) { Toast.error('Belum ada yang dipilih', 'Centang layanan yang akan diimpor.'); return; }
      if (val('provider-markup').trim() === '' || !(markup >= 0 && markup <= 500)) { Toast.error('Markup belum diisi', 'Isi markup 0-500 persen.'); return; }
      const yes = await Modal.confirm({
        title: 'Impor layanan?',
        message: 'Layanan dibuat NONAKTIF dengan harga jual = harga penyedia + markup. Aktifkan setelah Anda memeriksa harga.',
        rows: [['Jumlah', String(ids.length)], ['Markup', markup + '%']],
        confirmText: 'Impor'
      });
      if (!yes) return;
      try {
        const r = await Api.providerImport({ ids: ids, markup: markup });
        Toast.success('Impor selesai', r.imported + ' layanan diimpor, ' + r.skipped + ' dilewati.');
        State.catalog.attempted = false;
        Admin.loadServices(true);
        Admin.providerLoad();
      } catch (err) {
        submitError(err, 'Impor layanan');
      }
    }
  });

  /* ===== 21. HOOK HALAMAN ===== */
  const Hooks = {
    dashboard: () => Dashboard.enter(),
    catalog: () => Catalog.enter(),
    order: () => Order.enter(),
    deposit: () => Deposit.enter(),
    orders: () => Orders.enter(),
    transactions: () => Transactions.enter(),
    profile: () => Profile.render(),
    admin: () => Admin.enterOverview(),
    'admin-services': () => Admin.enterServices(),
    'admin-orders': () => Admin.enterOrders(),
    'admin-deposits': () => Admin.enterDeposits(),
    'admin-customers': () => Admin.enterCustomers(),
    'admin-guard': () => Admin.enterGuard(),
    'admin-staff': () => Admin.enterStaff(),
    'admin-activity': () => Admin.enterActivity()
  };
  // Halaman tambahan dikerjakan modul halaman.js
  ['contact', 'sistem', 'terms', 'privacy', 'disclaimer', 'faq', 'playground', 'docs', 'status', 'blog', 'updates', 'monitoring', 'tickets', 'voucher', 'referral', 'level', 'analytics', 'achievements', 'admin-achievements', 'admin-notify', 'admin-message', 'explorer', 'admin-onboarding', 'receipts', 'receipt', 'admin-receipts', 'deposit-wa', 'admin-wa-deposits', 'deposit-qris', 'admin-qris-deposits', 'nokos', 'admin-nokos', 'admin-payouts', 'admin-tickets', 'admin-vouchers', 'admin-blog', 'admin-ai', 'admin-site'].forEach((n) => {
    Hooks[n] = () => { if (window.BoostAjaPages) window.BoostAjaPages.enter(n); };
  });
  window.BoostAjaUI = {
    Toast: Toast, Modal: Modal, Fmt: Fmt, Router: Router, refreshBalance: () => Dashboard.refresh(),
    // Asisten hanya MEMBUKA halaman pemesanan dengan layanan terpilih. Pesanan tetap harus dikonfirmasi pelanggan lewat formulir resmi.
    orderService: (id) => Order.pick(String(id)),
    loggedIn: () => Boolean(State.session),
    addNotification: (type, title, message) => Notifications.add(type, title, message),
    setServerNotifications: (items) => Notifications.setServer(items),
    finishSocialLogin: (tokenHash) => Auth.finishSocial(tokenHash),
    openMenu: () => Menu.openSidebar(),
    closeMenu: () => Menu.closeSidebar(),
    userKey: () => { const u = (State.session && State.session.user) || {}; return String(u.id || u.email || ''); }
  };
  
  // Tombol Google hanya muncul bila provider Google aktif di Supabase
  Promise.resolve().then(() => (window.BoostAjaBackend && window.BoostAjaBackend.googleEnabled) ? window.BoostAjaBackend.googleEnabled() : false)
    .then((on) => { if (on) ['auth-google-login', 'auth-google-register'].forEach((id) => { const e = document.getElementById(id); if (e) { e.hidden = false; e.dataset.on = '1'; } }); })
    .catch(() => {});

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
    'logout': () => { try { Menu.closeSidebar(); } catch (e) { /* abaikan */ } return Auth.logout(); },
    'toggle-password': (el) => togglePassword(el),
    'lc-open': (el, ev) => { if (ev) ev.preventDefault(); Auth.lcOpen(); },
    'lc-back': (el, ev) => { if (ev) ev.preventDefault(); Auth.lcBack(); },
    'lc-resend': (el, ev) => { if (ev) ev.preventDefault(); Auth.lcResend(); },
    'reg-otp-resend': (el, ev) => { if (ev) ev.preventDefault(); Auth.otpResend(); },
    'reg-otp-back': (el, ev) => { if (ev) ev.preventDefault(); Auth.otpBack(); },
    'login-google': (el) => {
      const B = window.BoostAjaBackend;
      if (!B || !B.loginWithGoogle) return;
      if (el) el.disabled = true;
      Promise.resolve(B.loginWithGoogle()).catch((err) => {
        if (el) el.disabled = false;
        Toast.error('Gagal', (err && err.message) || 'Masuk dengan Google belum bisa dipakai saat ini.');
      });
    },
    'filter-category': (el) => Catalog.filterBy(el.dataset.category),
    'refresh-dashboard': () => Dashboard.refresh(),
    'quick-amount': (el) => Deposit.quick(el),
    'refresh-deposits': () => Deposit.load(true),
    'admin-refresh-deposits': () => Admin.refreshDeposits(),
    'deposit-check': () => Deposit.check(true),
    'deposit-close': () => Deposit.close(),
    'reload-catalog': () => Catalog.load(true),
    'order-service': (el) => Order.pick(el.dataset.serviceId),
    'reset-order': () => Order.reset(),
    'refresh-orders': () => Orders.load(true),
    'orders-prev': () => Orders.page(-1),
    'orders-next': () => Orders.page(1),
    'refresh-transactions': () => Transactions.load(true),
    'admin-refresh-overview': () => Admin.enterOverview(),
    'admin-refresh-services': () => Admin.loadServices(true),
    'admin-refresh-orders': () => Admin.loadOrders(true),
    'admin-refresh-customers': () => Admin.loadCustomers(true),
    'admin-new-service': () => Admin.openForm(null),
    'admin-cancel-service': () => Admin.closeForm(),
    'admin-edit-service': (el) => Admin.editService(el.dataset.id),
    'admin-toggle-service': (el) => Admin.toggleService(el.dataset.id),
    'admin-delete-service': (el) => Admin.deleteService(el.dataset.id),
    'admin-customers-prev': () => Admin.customersPage(-1),
    'admin-customers-next': () => Admin.customersPage(1),
    'admin-customer-open': (el) => Admin.openCustomer(el.dataset.id),
    'admin-customer-back': () => Admin.closeCustomer(),
    'admin-customer-role': (el) => Admin.setCustomerRole(el.dataset.role),
    'admin-customer-status': (el) => Admin.setAccountStatus(el.dataset.status),
    'admin-refresh-staff': () => Admin.loadStaff(true),
    'admin-staff-edit': (el) => Admin.openStaffPerms(el.dataset.id),
    'admin-staff-toggle': (el) => Admin.toggleStaff(el.dataset.id),
    'admin-staff-remove': (el) => Admin.removeStaff(el.dataset.id),
    'admin-staff-cancel': () => Admin.closeStaffPanel(),
    'admin-refresh-activity': () => Admin.loadActivity(),
    'admin-refresh-guard': () => Admin.loadGuard(),
    'admin-guard-unlock': (el) => Admin.unlockOrder(el.dataset.id),
    'admin-guard-service-save': (el) => Admin.saveServiceCooldown(el),
    'tutorial-play': () => Order.playTutorial(),
    'platform-pick': (el) => Platform.choose(el.dataset.platform),
    'platform-toggle': () => { const g = byId('platform-grid'), t = byId('platform-toggle'); if (!g) return; g.hidden = !g.hidden; t.setAttribute('aria-expanded', g.hidden ? 'false' : 'true'); t.classList.toggle('is-closed', g.hidden); },
    'order-refill': (el) => Orders.refill(el.dataset.id),
    'order-cancel': (el) => Orders.cancel(el.dataset.id),
    'provider-balance': () => Admin.providerBalance(),
    'provider-sync-all': () => Admin.providerSyncAll(),
    'provider-load-services': () => Admin.providerLoad(),
    'provider-import-run': () => Admin.providerImportRun(),
    'provider-import-all': () => Admin.providerImportAll(),
    'provider-meta-sync': () => Admin.providerMetaSync(),
    'services-delete-all': () => Admin.deleteAllServices(),
    'open-refill-terms': (el, e) => { e.preventDefault(); Menu.closeSidebar(); Order.openRefillTerms(); },
    'flag-tool': (el, e) => { if (!/^https:/i.test(el.getAttribute('href') || '')) { e.preventDefault(); Toast.info('Alat cek belum tersedia', 'Tautan alat cek Flag of Review belum diatur oleh admin.'); } }
  };

  const Submits = {
    'form-login': (f) => Auth.login(f),
    'form-register': (f) => Auth.register(f),
    'form-reg-otp': () => Auth.otpVerify(),
    'form-lc-send': () => Auth.lcSend(false),
    'form-lc-verify': () => Auth.lcVerify(),
    'form-deposit': (f) => Deposit.submit(f),
    'form-order': (f) => Order.submit(f),
    'form-profile': () => Profile.save(),
    'form-password': (f) => Profile.changePassword(f),
    'form-admin-service': (f) => Admin.saveService(f),
    'form-admin-deposit-settings': (f) => Admin.saveDepositSettings(f),
    'form-admin-customer-edit': () => Admin.saveCustomerEdit(),
    'form-admin-reset-password': () => Admin.resetPassword(),
    'form-admin-staff-perms': () => Admin.saveStaffPerms(),
    'form-admin-guard': () => Admin.saveGuard()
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
    if (fn) fn(el, e);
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
    else if (t.id === 'order-search') Combo.render();
    else if (t.id === 'order-quantity') Order.updateTotal();
    else if (t.id === 'order-target') Order.onTarget();
    else if (t.id === 'provider-search') Admin.providerRender();
    else if (t.id === 'deposit-amount') Deposit.preview();
  }

  function onChange(e) {
    const t = e.target;
    if (t.id) Validate.clear(t.id);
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

    const notice = Backend && Backend.takeNotice ? Backend.takeNotice() : null;
    if (notice) Toast[notice.type](notice.title, notice.message);
    
    window.__boostajaReady = true;
  }
init().catch((err) => {
  console.error('[BoostAja] Gagal inisialisasi', err);
  throw new Error('init gagal: ' + (err && err.stack ? err.stack : err));
});
})();