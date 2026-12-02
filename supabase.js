/* =========================================================
   BoostAja.ID - supabase.js
   Hanya memakai Project URL dan Publishable Key.
   JANGAN pernah menaruh Secret Key atau service_role di file ini.
   ========================================================= */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://jsdzluohrqamadoyzszy.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_5PxQZdlN_SRvvlpO0tSvKQ_vYfGwbvp';
  // Tujuan tautan verifikasi email. Ganti dengan alamat situs Anda dan
  // daftarkan di Supabase > Authentication > URL Configuration > Redirect URLs.
  var EMAIL_REDIRECT_URL = 'https://byzx229-ai.github.io/BoostAja-ID/';
  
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

  function toUser(authUser, profile) {
    var p = profile || {};
    return {
      id: authUser.id,
      email: authUser.email || '',
      name: p.full_name || '',
      whatsapp: p.phone || '',
      role: p.role || 'customer'
    };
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

  async function loadUser(authUser) {
    try {
      var r = await withTimeout(
        sb.from('profiles').select('full_name, phone, role').eq('id', authUser.id).maybeSingle(),
        12000
      );
      if (r.error) console.error('[BoostAja] profil:', r.error.message);
      return toUser(authUser, r.data);
    } catch (e) {
      console.error('[BoostAja] profil gagal dimuat:', e && e.message);
      return toUser(authUser, null);
    }
  }
  async function loadUserLegacy(authUser) {
    var r = await sb.from('profiles').select('full_name, phone, role').eq('id', authUser.id).maybeSingle();
    if (r.error) console.error('[BoostAja] profil:', r.error.message);
    return toUser(authUser, r.data);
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