/* =========================================================
   BoostAja.ID - supabase.js
   Hanya memakai Project URL dan Publishable Key.
   JANGAN pernah menaruh Secret Key atau service_role di file ini.
   ========================================================= */
(function () {
  'use strict';
  if (window.BoostAjaBackend) return; // jangan diinisialisasi dua kali

  var SUPABASE_URL = 'https://jsdzluohrqamadoyzszy.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_5PxQZdlN_SRvvlpO0tSvKQ_vYfGwbvp';
  // Tujuan tautan verifikasi email. Otomatis memakai alamat situs yang sedang dibuka
  // (mis. https://namaanda.github.io/boostaja/). Alamat itu HARUS didaftarkan di
  // Supabase > Authentication > URL Configuration > Redirect URLs.
  // Opsional: isi SITE_URL untuk memakai alamat tetap.
  var SITE_URL = '';
  var EMAIL_REDIRECT_URL = SITE_URL ||
    (/^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') : undefined);

  /* ----- Baca hasil klik tautan email sebelum klien dibuat ----- */
  var urlNotice = null;
  (function () {
    var hash = new URLSearchParams((location.hash || '').replace(/^#/, ''));
    var query = new URLSearchParams(location.search || '');
    if (hash.get('error_description') || query.get('error_description')) {
      urlNotice = {
        type: 'error',
        title: 'Tautan tidak valid',
        message: 'Tautan verifikasi tidak valid atau sudah kedaluwarsa. Kirim ulang email verifikasi dari halaman masuk.'
      };
      try { history.replaceState(null, '', location.pathname); } catch (e) { /* abaikan */ }
    } else if (hash.get('type') === 'signup' && hash.get('access_token')) {
      urlNotice = { type: 'success', title: 'Email terverifikasi', message: 'Akun Anda sudah aktif.' };
    }
  })();

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('[BoostAja] SDK Supabase tidak termuat. Periksa koneksi internet dan tag script CDN.');
    window.BoostAjaBackend = { ready: false };
    return;
  }

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'implicit',
      storageKey: 'boostaja-auth'
    }
  });

  /* ----- Pesan error ----- */
  var MESSAGES = {
    invalid_credentials: 'Email atau password salah.',
    email_not_confirmed: 'Email belum diverifikasi. Buka email Anda atau kirim ulang email verifikasi.',
    user_already_exists: 'Email sudah terdaftar. Silakan masuk.',
    email_exists: 'Email sudah terdaftar. Silakan masuk.',
    weak_password: 'Password terlalu lemah. Gunakan minimal 8 karakter berisi huruf dan angka.',
    over_email_send_rate_limit: 'Terlalu banyak email terkirim. Tunggu beberapa menit lalu coba lagi.',
    over_request_rate_limit: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.',
    signup_disabled: 'Pendaftaran sedang ditutup.',
    email_address_invalid: 'Alamat email tidak valid.',
    validation_failed: 'Data yang dikirim tidak valid.'
  };

  function makeError(code, message) {
    var err = new Error(message);
    err.code = code;
    return err;
  }

  function isNetwork(error) {
    return Boolean(error) && (error.status === 0 || /failed to fetch|network|load failed/i.test(String(error.message || '')));
  }

  function fromAuthError(error) {
    if (isNetwork(error)) return makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    var msg = String((error && error.message) || '');
    var code = error && error.code ? String(error.code) : '';
    if (!code) {
      if (/invalid login credentials/i.test(msg)) code = 'invalid_credentials';
      else if (/email not confirmed/i.test(msg)) code = 'email_not_confirmed';
      else if (/already registered/i.test(msg)) code = 'user_already_exists';
      else if (/rate limit/i.test(msg)) code = 'over_email_send_rate_limit';
      else if (/password/i.test(msg) && /(weak|least|short)/i.test(msg)) code = 'weak_password';
    }
    return makeError(code || 'AUTH_ERROR', MESSAGES[code] || 'Terjadi kesalahan. Coba lagi.');
  }

  function fromDbError(error) {
    console.error('[BoostAja] database:', error && error.message);
    if (isNetwork(error)) return makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    if (error && (error.code === '42501' || error.status === 401)) return makeError('NO_SESSION', 'Sesi berakhir. Silakan masuk lagi.');
    return makeError('DB_ERROR', 'Data tidak dapat diproses saat ini. Coba lagi.');
  }

  /* ----- Pembantu ----- */
  var shortId = function (id) { return String(id || '').slice(0, 8).toUpperCase(); };
  var PLATFORM_ALIAS = { twitter: 'x' };
  function slug(platform) {
    var s = String(platform || '').trim().toLowerCase();
    return PLATFORM_ALIAS[s] || s || 'lainnya';
  }

  function toUser(authUser, profile, balance) {
    var p = profile || {};
    var u = {
      id: authUser.id,
      email: authUser.email || '',
      name: p.full_name || '',
      whatsapp: p.phone || '',
      role: p.role || 'customer'
    };
    // Saldo hanya diisi jika berhasil dihitung server. Tidak ada nilai tebakan.
    if (typeof balance === 'number' && isFinite(balance)) u.balance = balance;
    return u;
  }
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { reject(new Error('timeout')); }, ms);
      promise.then(
        function (v) { clearTimeout(timer); resolve(v); },
        function (e) { clearTimeout(timer); reject(e); }
      );
    });
  }

  // Saldo dihitung di database lewat fungsi get_my_balance() (lihat admin-setup.sql).
  // Jika fungsi belum dibuat atau gagal, hasilnya null dan tampilan menulis "Saldo belum tersedia".
  async function loadBalance() {
    try {
      var r = await withTimeout(sb.rpc('get_my_balance'), 6000);
      if (r.error) { console.error('[BoostAja] saldo:', r.error.message); return null; }
      var n = Number(r.data);
      return isFinite(n) ? n : null;
    } catch (e) {
      console.error('[BoostAja] saldo gagal dimuat:', e && e.message);
      return null;
    }
  }

  async function loadUser(authUser) {
    var balancePromise = loadBalance(); // berjalan paralel dengan profil, tidak pernah melempar error
    try {
      var r = await withTimeout(
        sb.from('profiles').select('full_name, phone, role').eq('id', authUser.id).maybeSingle(),
        8000
      );
      if (r.error) console.error('[BoostAja] profil:', r.error.message);
      return toUser(authUser, r.data, await balancePromise);
    } catch (e) {
      console.error('[BoostAja] profil gagal dimuat:', e && e.message);
      return toUser(authUser, null, await balancePromise);
    }
  }
  async function loadUserLegacy(authUser) {
    var r = await sb.from('profiles').select('full_name, phone, role').eq('id', authUser.id).maybeSingle();
    if (r.error) console.error('[BoostAja] profil:', r.error.message);
    return toUser(authUser, r.data);
  }

  /* ----- Admin: hak akses ditegakkan oleh RLS di database (lihat admin-setup.sql).
     Pengecekan role di frontend hanya mengatur tampilan menu. ----- */
  function fromAdminError(error) {
    console.error('[BoostAja] admin:', error && (error.code + ' ' + error.message));
    if (isNetwork(error)) return makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    if (error && error.code === '42501') return makeError('FORBIDDEN', 'Anda tidak memiliki izin admin untuk tindakan ini.');
    if (error && (error.code === '23514' || error.code === '22P02' || error.code === '23502')) {
      return makeError('INVALID', 'Data ditolak oleh aturan database. Periksa nilai yang diisi.');
    }
    return makeError('DB_ERROR', 'Data tidak dapat diproses saat ini. Coba lagi.');
  }

  function countOf(table, apply) {
    var q = sb.from(table).select('id', { count: 'exact', head: true });
    if (apply) q = apply(q);
    return q.then(function (r) {
      if (r.error) throw r.error;
      return r.count || 0;
    });
  }

  async function customerNames(ids) {
    var map = {};
    var list = Array.from(new Set((ids || []).filter(Boolean)));
    if (!list.length) return map;
    var r = await sb.from('profiles').select('id, full_name').in('id', list);
    if (!r.error) (r.data || []).forEach(function (p) { map[p.id] = p.full_name || ''; });
    return map;
  }

  function who(names, id) { return names[id] || ('ID ' + shortId(id)); }

  function cap(v, fallback) {
    var n = Number(v);
    return Math.min(isFinite(n) && n > 0 ? n : fallback, fallback);
  }

  async function currentAuthUser() {
    var u = await sb.auth.getUser();
    if (u.error || !u.data || !u.data.user) throw makeError('NO_SESSION', 'Sesi berakhir. Silakan masuk lagi.');
    return u.data.user;
  }

  /* ----- Antarmuka yang dipakai script.js ----- */
  var Backend = {
    ready: true,

    async me() {
      var s = await sb.auth.getSession();
      if ((location.hash || '').indexOf('access_token') !== -1) {
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* abaikan */ }
      }
      if (!s.data || !s.data.session) return null;
      var u = await sb.auth.getUser();
      if (u.error || !u.data || !u.data.user) return null;
      return { user: await loadUser(u.data.user) };
    },

    async login(p) {
      var r = await sb.auth.signInWithPassword({
        email: String(p.username || '').trim(),
        password: String(p.password || '')
      });
      if (r.error) throw fromAuthError(r.error);
      return { user: await loadUser(r.data.user) };
    },

    async register(p) {
      var r = await sb.auth.signUp({
        email: String(p.email || '').trim(),
        password: String(p.password || ''),
        options: {
          data: { full_name: String(p.name || '').trim(), phone: String(p.whatsapp || '').trim() },
          emailRedirectTo: EMAIL_REDIRECT_URL
        }
      });
      if (r.error) throw fromAuthError(r.error);
      // Email yang sudah terdaftar dikembalikan tanpa identitas
      if (r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) {
        throw makeError('user_already_exists', MESSAGES.user_already_exists);
      }
      return { needsVerification: !r.data.session };
    },

    async resendVerification(email) {
      var r = await sb.auth.resend({
        type: 'signup',
        email: String(email || '').trim(),
        options: { emailRedirectTo: EMAIL_REDIRECT_URL }
      });
      if (r.error) throw fromAuthError(r.error);
      return true;
    },

    async logout() {
      var r = await sb.auth.signOut({ scope: 'local' });
      if (r.error) console.error('[BoostAja] logout:', r.error.message);
      return true;
    },

    async updateProfile(p) {
      var authUser = await currentAuthUser();
      var r = await sb.from('profiles')
        .update({ full_name: String(p.name || '').trim(), phone: String(p.whatsapp || '').trim() })
        .eq('id', authUser.id)
        .select('full_name, phone, role')
        .maybeSingle();
      if (r.error) throw fromDbError(r.error);
      if (!r.data) throw makeError('NO_PROFILE', 'Profil tidak ditemukan.');
      return { user: toUser(authUser, r.data) };
    },

    async changePassword(p) {
      var authUser = await currentAuthUser();
      var check = await sb.auth.signInWithPassword({ email: authUser.email, password: String(p.current_password || '') });
      if (check.error) throw makeError('invalid_credentials', 'Password saat ini salah.');
      var r = await sb.auth.updateUser({ password: String(p.new_password || '') });
      if (r.error) throw fromAuthError(r.error);
      return true;
    },

    async services() {
      var r = await sb.from('services')
        .select('id, name, platform, description, price_per_1000, min_quantity, max_quantity')
        .eq('is_active', true) // pelanggan hanya melihat layanan aktif; ketersediaan diatur lewat kolom is_active
        .order('platform').order('name');
      if (r.error) throw fromDbError(r.error);
      return (r.data || []).map(function (s) {
        return {
          id: String(s.id), name: s.name, category: slug(s.platform), description: s.description || '',
          price: s.price_per_1000, min: s.min_quantity, max: s.max_quantity
        };
      });
    },

    async orders() {
      var r = await sb.from('orders')
        .select('id, target_url, quantity, total_price, status, created_at, services(name)')
        .order('created_at', { ascending: false }).limit(200);
      if (r.error) throw fromDbError(r.error);
      return (r.data || []).map(function (o) {
        return {
          id: shortId(o.id),
          service_name: o.services && o.services.name ? o.services.name : 'Layanan',
          target: o.target_url,
          quantity: o.quantity,
          status: o.status === 'cancelled' ? 'canceled' : o.status,
          amount: o.total_price,
          created_at: o.created_at
        };
      });
    },

    async transactions() {
      var r = await sb.from('wallet_transactions')
        .select('id, transaction_type, amount, status, description, created_at')
        .order('created_at', { ascending: false }).limit(200);
      if (r.error) throw fromDbError(r.error);
      var TYPE_MAP = { credit: 'deposit', debit: 'order', refund: 'refund' };
      return (r.data || []).map(function (t) {
        return {
          id: shortId(t.id), type: TYPE_MAP[t.transaction_type] || t.transaction_type,
          description: t.description || '', amount: t.amount, status: t.status, created_at: t.created_at
        };
      });
    },

    async deposits() {
      var r = await sb.from('deposits')
        .select('id, amount, payment_method, status, created_at')
        .order('created_at', { ascending: false }).limit(50);
      if (r.error) throw fromDbError(r.error);
      return (r.data || []).map(function (d) {
        return { id: shortId(d.id), amount: d.amount, method: d.payment_method, status: d.status, created_at: d.created_at };
      });
    },

    /* ===== Admin ===== */
    async adminStats() {
      try {
        var v = await Promise.all([
          countOf('profiles'),
          countOf('orders'),
          countOf('orders', function (q) { return q.in('status', ['pending', 'processing']); }),
          countOf('orders', function (q) { return q.eq('status', 'completed'); }),
          countOf('deposits', function (q) { return q.eq('status', 'pending'); }),
          countOf('wallet_transactions')
        ]);
        return { customers: v[0], orders: v[1], active: v[2], completed: v[3], deposits: v[4], transactions: v[5] };
      } catch (e) { throw fromAdminError(e); }
    },

    async adminServices() {
      var r = await sb.from('services')
        .select('id, name, platform, description, price_per_1000, min_quantity, max_quantity, is_active, created_at')
        .order('platform').order('name');
      if (r.error) throw fromAdminError(r.error);
      return (r.data || []).map(function (s) {
        return {
          id: String(s.id), name: s.name, category: slug(s.platform), description: s.description || '',
          price: s.price_per_1000, min: s.min_quantity, max: s.max_quantity,
          active: s.is_active === true, created_at: s.created_at
        };
      });
    },

    // Tambah (tanpa id) atau ubah (dengan id). Hanya kolom yang dikirim yang diubah.
    async adminSaveService(p) {
      p = p || {};
      var row = {};
      if (p.name !== undefined) row.name = String(p.name).trim();
      if (p.category !== undefined) row.platform = String(p.category).trim().toLowerCase();
      if (p.description !== undefined) row.description = String(p.description).trim();
      if (p.price !== undefined) row.price_per_1000 = Number(p.price);
      if (p.min !== undefined) row.min_quantity = Number(p.min);
      if (p.max !== undefined) row.max_quantity = Number(p.max);
      if (p.active !== undefined) row.is_active = Boolean(p.active);
      if (row.price_per_1000 !== undefined && !(row.price_per_1000 > 0)) throw makeError('INVALID', 'Harga harus lebih dari 0.');
      if (row.min_quantity !== undefined && !(row.min_quantity >= 1)) throw makeError('INVALID', 'Minimum harus minimal 1.');
      if (row.max_quantity !== undefined && row.min_quantity !== undefined && row.max_quantity < row.min_quantity) {
        throw makeError('INVALID', 'Maksimum tidak boleh lebih kecil dari minimum.');
      }
      var q = p.id ? sb.from('services').update(row).eq('id', p.id) : sb.from('services').insert(row);
      var r = await q.select('id').maybeSingle();
      if (r.error) throw fromAdminError(r.error);
      // RLS yang menolak UPDATE tidak menghasilkan error, hanya nol baris
      if (!r.data) throw makeError('FORBIDDEN', 'Perubahan tidak tersimpan. Pastikan akun Anda admin dan layanan masih ada.');
      return { id: String(r.data.id) };
    },

    async adminOrders(p) {
      var r = await sb.from('orders')
        .select('id, user_id, target_url, quantity, total_price, status, created_at, services(name)')
        .order('created_at', { ascending: false }).limit(cap(p && p.limit, 200));
      if (r.error) throw fromAdminError(r.error);
      var rows = r.data || [];
      var names = await customerNames(rows.map(function (o) { return o.user_id; }));
      return rows.map(function (o) {
        return {
          id: String(o.id), short: shortId(o.id),
          service_name: o.services && o.services.name ? o.services.name : 'Layanan',
          target: o.target_url, quantity: o.quantity,
          status: o.status === 'cancelled' ? 'canceled' : o.status,
          amount: o.total_price, created_at: o.created_at, customer: who(names, o.user_id)
        };
      });
    },

    // Mengubah status TIDAK memindahkan uang. Pengembalian dana ditangani backend aman.
    async adminSetOrderStatus(p) {
      p = p || {};
      var wanted = String(p.status || '');
      if (!p.id || !wanted) throw makeError('INVALID', 'Data pesanan tidak lengkap.');
      // Ejaan "canceled" bisa berbeda di database; coba kedua bentuk bila ditolak aturan nilai
      var candidates = wanted === 'canceled' ? ['cancelled', 'canceled'] : [wanted];
      var lastError = null;
      for (var i = 0; i < candidates.length; i++) {
        var r = await sb.from('orders').update({ status: candidates[i] }).eq('id', p.id).select('id').maybeSingle();
        if (!r.error) {
          if (!r.data) throw makeError('FORBIDDEN', 'Status tidak tersimpan. Pastikan akun Anda admin dan pesanan masih ada.');
          return true;
        }
        lastError = r.error;
        if (r.error.code !== '23514' && r.error.code !== '22P02') break;
      }
      throw fromAdminError(lastError);
    },

    async adminCustomers() {
      var r = await sb.from('profiles')
        .select('id, full_name, phone, role, created_at')
        .order('created_at', { ascending: false }).limit(500);
      if (r.error) throw fromAdminError(r.error);
      return (r.data || []).map(function (c) {
        return { id: String(c.id), short: shortId(c.id), name: c.full_name || '', phone: c.phone || '', role: c.role || 'customer', created_at: c.created_at };
      });
    },

    async adminTransactions(p) {
      var r = await sb.from('wallet_transactions')
        .select('id, user_id, transaction_type, amount, status, description, created_at')
        .order('created_at', { ascending: false }).limit(cap(p && p.limit, 200));
      if (r.error) throw fromAdminError(r.error);
      var rows = r.data || [];
      var names = await customerNames(rows.map(function (t) { return t.user_id; }));
      var TYPE_MAP = { credit: 'deposit', debit: 'order', refund: 'refund' };
      return rows.map(function (t) {
        return {
          id: shortId(t.id), type: TYPE_MAP[t.transaction_type] || t.transaction_type,
          description: t.description || '', amount: t.amount, status: t.status,
          created_at: t.created_at, customer: who(names, t.user_id)
        };
      });
    },

    // Pesanan dan deposit menyangkut uang: HARUS lewat backend aman (Edge Function),
    // bukan ditulis langsung dari browser.
    async createOrder() {
      throw makeError('NOT_CONNECTED', 'Pemesanan harus diproses oleh backend aman.');
    },
    async createDeposit() {
      throw makeError('NOT_CONNECTED', 'Deposit harus diproses oleh backend aman.');
    },

    takeNotice: function () {
      var n = urlNotice;
      urlNotice = null;
      return n;
    }
  };

  window.BoostAjaBackend = Object.freeze(Backend);
})();