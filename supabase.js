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
    (/^https?:$/.test(location.protocol) ? location.origin + '/' : undefined);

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
    otp_expired: 'Kode salah atau sudah kedaluwarsa. Periksa kodenya atau minta kode baru.',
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

  function toUser(authUser, profile, balance, access) {
    var p = profile || {};
    var a = access || {};
    var u = {
      id: authUser.id,
      email: authUser.email || '',
      name: p.full_name || '',
      username: p.username || a.username || '',
      whatsapp: p.phone || '',
      gender: (p.gender === 'male' || p.gender === 'female') ? p.gender : '',
      role: a.role || p.role || 'customer',
      // Daftar izin hanya untuk mengatur tampilan; hak akses sebenarnya dicek database.
      perms: Array.isArray(a.permissions) ? a.permissions : [],
      staffActive: a.staff_active !== false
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

  async function loadAccess() {
    try {
      var r = await withTimeout(sb.rpc('my_access'), 6000);
      if (r.error) { console.error('[BoostAja] akses:', r.error.message); return null; }
      return r.data || null;
    } catch (e) {
      console.error('[BoostAja] akses gagal dimuat:', e && e.message);
      return null;
    }
  }

  async function loadUser(authUser) {
    var balancePromise = loadBalance(); // berjalan paralel dengan profil, tidak pernah melempar error
    var accessPromise = loadAccess();
    try {
      var r = await withTimeout(
        sb.from('profiles').select('full_name, phone, role, username, gender').eq('id', authUser.id).maybeSingle(),
        8000
      );
      if (r.error) console.error('[BoostAja] profil:', r.error.message);
      var access = await accessPromise;
      if (access && (access.role === 'owner' || access.role === 'staff') && access.status === 'active') {
        // Catat login staf (database membatasi 1 catatan per 10 menit)
        sb.rpc('staff_touch_login').then(function () {}, function () {});
      }
      return toUser(authUser, r.data, await balancePromise, access);
    } catch (e) {
      console.error('[BoostAja] profil gagal dimuat:', e && e.message);
      return toUser(authUser, null, await balancePromise, await accessPromise);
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
    if (error && RPC_MESSAGES[String(error.message || '').trim()]) {
      var key = String(error.message).trim();
      return makeError(key, RPC_MESSAGES[key]);
    }
    if (error && error.code === '42501') return makeError('FORBIDDEN', 'Anda tidak memiliki izin untuk tindakan ini.');
    if (error && (error.code === '23514' || error.code === '22P02' || error.code === '23502')) {
      return makeError('INVALID', 'Data ditolak oleh aturan database. Periksa nilai yang diisi.');
    }
    return makeError('DB_ERROR', 'Data tidak dapat diproses saat ini. Coba lagi.');
  }

  var RPC_MESSAGES = {
    ONB_STATUS_INVALID: 'Status panduan tidak valid.', ONB_STEP_INVALID: 'Langkah panduan tidak dikenal.', ONB_TOPIC_INVALID: 'Topik panduan tidak valid.', ONB_STEPS_INVALID: 'Data langkah tidak valid.', ONB_TITLE_INVALID: 'Judul langkah harus 2-80 karakter.', ONB_BODY_INVALID: 'Isi langkah harus 2-400 karakter.', ONB_SORT_INVALID: 'Urutan langkah tidak valid.',
    MSG_NAME_INVALID: 'Nama template 3-60 karakter.', MSG_USER_INVALID: 'Pelanggan tidak ditemukan.', MSG_ORDER_INVALID: 'Pesanan tidak cocok dengan pelanggan.', NOTIFY_KIND_INVALID: 'Jenis notifikasi tidak valid.', NOTIFY_TARGET_INVALID: 'Penerima tidak valid.', NOTIFY_TITLE_INVALID: 'Judul 3-80 karakter.', NOTIFY_BODY_INVALID: 'Isi maksimal 600 karakter.', NOTIFY_CTA_INVALID: 'Tombol tidak valid. Isi teks tombol (maks. 24 karakter).', NOTIFY_END_INVALID: 'Waktu berakhir harus di masa depan.',
    ACH_CODE_INVALID: 'Kode achievement harus huruf kecil, angka atau _ (3-40 karakter).', ACH_NAME_INVALID: 'Nama 2-60 karakter, deskripsi maksimal 240 karakter.',
    ACH_ICON_INVALID: 'Ikon tidak valid.', ACH_TIER_INVALID: 'Tingkat badge atau kesulitan tidak valid.', ACH_METRIC_INVALID: 'Jenis syarat tidak valid.', ACH_VALUE_INVALID: 'Poin dan target harus angka yang valid (target lebih dari 0).',
    RECEIPT_NOT_FOUND: 'Receipt tidak ditemukan atau bukan milik akun Anda.',
    SUBJECT_INVALID: 'Subjek harus 3-120 karakter.',
    MESSAGE_INVALID: 'Pesan harus 1-2000 karakter.',
    VALUE_INVALID: 'Ada isian yang tidak valid.',
    TICKET_LIMIT: 'Anda masih punya 5 tiket terbuka. Tutup salah satu dulu.',
    TICKET_CLOSED: 'Tiket ini sudah ditutup.',
    REFERRAL_INSUFFICIENT: 'Saldo komisi tidak cukup.',
    LEVEL_INSUFFICIENT: 'Saldo hadiah level tidak cukup.',
    PAYOUT_MIN_BALANCE: 'Minimal pencairan ke saldo Rp1.000.',
    PAYOUT_MIN_EWALLET: 'Minimal penarikan ke e-wallet Rp10.000.',
    PAYOUT_METHOD_INVALID: 'Pilih e-wallet yang tersedia.',
    PAYOUT_NUMBER_INVALID: 'Nomor e-wallet harus 8-16 digit angka.',
    PAYOUT_NAME_INVALID: 'Nama pemilik akun 2-60 karakter.',
    PAYOUT_PENDING_LIMIT: 'Masih ada 3 permintaan penarikan yang menunggu. Tunggu diproses dulu.',
    PAYOUT_FINAL: 'Permintaan ini sudah diproses.',
    TICKET_FULL: 'Percakapan tiket sudah penuh. Buat tiket baru.',
    WA_AMOUNT_INVALID: 'Nominal deposit harus angka bulat 1.000 sampai 5.000.000.',
    RATE_LIMITED: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
    WA_DEPOSIT_LIMIT: 'Kamu masih punya 3 deposit yang menunggu konfirmasi. Selesaikan atau batalkan dulu salah satunya.',
    WA_DEPOSIT_NOT_FOUND: 'Kode deposit tidak ditemukan.',
    WA_DEPOSIT_LOCKED: 'Deposit ini sudah diproses admin dan tidak bisa diubah lagi.', QRIS_MANUAL_OFF: 'Deposit QRIS sedang tidak aktif. Gunakan jalur chat admin.', QRIS_SETTING_INVALID: 'Path gambar atau nama merchant tidak valid.', QRIS_PROOF_REQUIRED: 'Unggah bukti transfer (gambar) dulu.', QRIS_IMAGE_REQUIRED: 'Isi path gambar QRIS sebelum mengaktifkan.',
    WA_DEPOSIT_CANCELLED: 'Deposit ini sudah dibatalkan pelanggan.',
    VOUCHER_AMOUNT_INVALID: 'Nominal voucher 1.000 sampai 5.000.000.',
    VOUCHER_USES_INVALID: 'Batas pemakaian 1 sampai 100.000.',
    VOUCHER_EXPIRY_INVALID: 'Tanggal kedaluwarsa harus di masa depan.',
    VOUCHER_CODE_INVALID: 'Kode voucher: 4-32 karakter huruf besar, angka, - atau _.',
    VOUCHER_CODE_TAKEN: 'Kode voucher sudah dipakai.',
    TITLE_INVALID: 'Judul harus 3-140 karakter.',
    SELF_NOT_ALLOWED: 'Tindakan ini tidak boleh dilakukan pada akun Anda sendiri.',
    OWNER_PROTECTED: 'Akun Owner dilindungi dan tidak dapat diubah.',
    NOT_STAFF: 'Akun ini bukan Staff.',
    NOT_FOUND: 'Akun tidak ditemukan.',
    ROLE_INVALID: 'Role tidak valid.',
    PHONE_INVALID: 'Nomor WhatsApp tidak valid (8-15 digit).',
    ACCOUNT_BLOCKED: 'Akun Anda sedang tidak aktif. Hubungi admin.',
    TARGET_INVALID: 'Link atau username target tidak valid (tanpa spasi, 3-500 karakter).',
    QUANTITY_INVALID: 'Jumlah harus angka bulat lebih dari 0.',
    SERVICE_UNAVAILABLE: 'Layanan tidak tersedia atau sudah nonaktif.',
    QUANTITY_OUT_OF_RANGE: 'Jumlah di luar batas minimum/maksimum layanan.',
    PRICE_INVALID: 'Harga layanan tidak valid. Hubungi admin.',
    INSUFFICIENT_BALANCE: 'Saldo tidak cukup. Silakan deposit terlebih dahulu.',
    ORDER_FINAL: 'Pesanan ini sudah final dan dana sudah dikembalikan. Status tidak dapat diubah lagi.',
    STATUS_INVALID: 'Status tidak valid.',
    REMAINS_INVALID: 'Jumlah sisa (remains) harus antara 1 dan jumlah pesanan.',
    VALUE_INVALID: 'Nilai pengaturan tidak valid.'
  };
  // Penghubung ke panel penyedia (Edge Function smm-provider). Kunci API hanya ada di server.
  async function callProvider(body, fnName) {
    var r;
    try {
      r = await sb.functions.invoke(fnName || 'smm-provider', { body: body });
    } catch (e) {
      throw makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
    if (r.error) {
      var info = null;
      try { if (r.error.context && typeof r.error.context.json === 'function') info = await r.error.context.json(); } catch (e) { info = null; }
      var err = info && info.error;
      if (err && err.code) throw makeError(err.code, err.message || 'Tindakan tidak dapat diproses.');
      throw makeError('PROVIDER_ERROR', 'Tindakan tidak dapat diproses saat ini. Coba lagi.');
    }
    return r.data || {};
  }

  async function callAdminUsers(body) {
    var r;
    try {
      r = await sb.functions.invoke('admin-users', { body: body });
    } catch (e) {
      throw makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
    if (r.error) {
      var info = null;
      try { if (r.error.context && typeof r.error.context.json === 'function') info = await r.error.context.json(); } catch (e) { info = null; }
      var err = info && info.error;
      if (err && err.code) throw makeError(err.code, err.message || 'Tindakan tidak dapat diproses.');
      if (isNetwork(r.error) || r.error.name === 'FunctionsFetchError') {
        throw makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
      }
      throw makeError('ADMIN_ERROR', 'Tindakan tidak dapat diproses saat ini. Coba lagi.');
    }
    return r.data;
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
    var r = await sb.rpc('panel_user_names', { p_ids: list });
    if (!r.error) (r.data || []).forEach(function (p) { map[p.id] = p.full_name || p.username || ''; });
    return map;
  }

  /* ----- Cache data yang jarang berubah (pengaturan situs, pengaturan deposit, daftar layanan) -----
     Memori + sessionStorage per tab, kedaluwarsa singkat. Dibersihkan otomatis saat admin menyimpan perubahan.
     Hanya hasil berhasil yang disimpan; galat tidak pernah di-cache. */
  var CACHE_PREFIX = 'ba_c1:', memCache = {};
  function cacheGet(key) {
    var e = memCache[key];
    if (!e) { try { var raw = sessionStorage.getItem(CACHE_PREFIX + key); if (raw) e = memCache[key] = JSON.parse(raw); } catch (_) { e = null; } }
    return e && e.exp > Date.now() ? e : null;
  }
  function cacheSet(key, ttl, val) {
    var e = { exp: Date.now() + ttl, v: val }; memCache[key] = e;
    try { sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(e)); } catch (_) { /* penyimpanan penuh / diblokir: cukup memori */ }
  }
  function cacheClear(prefix) {
    Object.keys(memCache).forEach(function (k) { if (k.indexOf(prefix) === 0) delete memCache[k]; });
    try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf(CACHE_PREFIX + prefix) === 0) sessionStorage.removeItem(k); }); } catch (_) { /* abaikan */ }
  }
  var inflight = {};
  async function memo(key, ttl, load) {
    var hit = cacheGet(key); if (hit) return hit.v;
    if (inflight[key]) return inflight[key];           // permintaan kembar digabung jadi satu
    inflight[key] = Promise.resolve().then(load).then(function (v) { cacheSet(key, ttl, v); return v; }).finally(function () { delete inflight[key]; });
    return inflight[key];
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

  // Memanggil Edge Function "deposit". Token login ikut terkirim otomatis oleh supabase-js.
  async function callDeposit(body) {
    var r;
    try {
      r = await sb.functions.invoke('deposit', { body: body });
    } catch (e) {
      throw makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
    if (r.error) {
      var info = null;
      try { if (r.error.context && typeof r.error.context.json === 'function') info = await r.error.context.json(); } catch (e) { info = null; }
      var err = info && info.error;
      if (err && err.code) {
        var out = makeError(err.code, err.message || 'Deposit tidak dapat diproses.');
        if (err.min_amount) out.min_amount = Number(err.min_amount);
        throw out;
      }
      if (isNetwork(r.error) || r.error.name === 'FunctionsFetchError') {
        throw makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
      }
      throw makeError('DEPOSIT_ERROR', 'Deposit tidak dapat diproses saat ini. Coba lagi.');
    }
    return r.data;
  }

  /* ----- Antarmuka yang dipakai script.js ----- */
  var googlePromise = null;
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
          data: { full_name: String(p.name || '').trim(), phone: String(p.whatsapp || '').trim(), gender: (p.gender === 'male' || p.gender === 'female') ? p.gender : '' },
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

    // Verifikasi kode (OTP) yang dikirim ke email saat daftar
    async verifyOtp(p) {
      var r = await sb.auth.verifyOtp({
        email: String((p && p.email) || '').trim(),
        token: String((p && p.token) || '').replace(/\s+/g, ''),
        type: 'signup'
      });
      if (r.error) throw fromAuthError(r.error);
      return !!(r.data && r.data.session);
    },

    // Masuk tanpa password: kode dikirim ke email (hanya untuk akun yang sudah terdaftar)
    async sendLoginCode(email) {
      var r = await sb.auth.signInWithOtp({ email: String(email || '').trim(), options: { shouldCreateUser: false } });
      if (r.error) {
        var m = String(r.error.message || ''), c = String(r.error.code || '');
        // Email tidak terdaftar: jawaban dibuat sama agar tidak bisa dipakai menebak email pelanggan
        if (c === 'otp_disabled' || /signups? not allowed|user not found/i.test(m)) return true;
        throw fromAuthError(r.error);
      }
      return true;
    },

    async verifyLoginCode(p) {
      var r = await sb.auth.verifyOtp({
        email: String((p && p.email) || '').trim(),
        token: String((p && p.token) || '').replace(/\s+/g, ''),
        type: 'email'
      });
      if (r.error) throw fromAuthError(r.error);
      return !!(r.data && r.data.session);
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

    // Login Google: tombol hanya tampil bila provider Google sudah diaktifkan di Supabase (Authentication > Providers).
    googleEnabled() {
      if (!googlePromise) {
        googlePromise = fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) { return !!(j && j.external && j.external.google === true); })
          .catch(function () { return false; });
      }
      return googlePromise;
    },

    async loginWithGoogle() {
      var r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: EMAIL_REDIRECT_URL } });
      if (r.error) throw makeError('oauth_failed', 'Masuk dengan Google belum bisa dipakai saat ini.');
      return true;
    },

    // Masuk dengan token sekali pakai dari Edge Function clerk-bridge (login Google/Facebook lewat Clerk)
    async loginWithToken(tokenHash) {
      var r = await sb.auth.verifyOtp({ token_hash: String(tokenHash || ''), type: 'magiclink' });
      if (r.error) throw fromAuthError(r.error);
      return !!(r.data && r.data.session);
    },

    async logout() {
      var r = await sb.auth.signOut({ scope: 'local' });
      if (r.error) console.error('[BoostAja] logout:', r.error.message);
      return true;
    },

    async updateProfile(p) {
      var authUser = await currentAuthUser();
      var upd = { full_name: String(p.name || '').trim(), phone: String(p.whatsapp || '').trim() };
      if (p.gender === 'male' || p.gender === 'female') upd.gender = p.gender;
      var r = await sb.from('profiles')
        .update(upd)
        .eq('id', authUser.id)
        .select('full_name, phone, role, username, gender')
        .maybeSingle();
      if (r.error) throw fromDbError(r.error);
      if (!r.data) throw makeError('NO_PROFILE', 'Profil tidak ditemukan.');
      return { user: toUser(authUser, r.data, undefined, await loadAccess()) };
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
      var me = await currentAuthUser();
      var r = await sb.from('orders')
        .select('id, target_url, quantity, total_price, status, created_at, refunded_amount, refill_status, remains, services(name)')
        .eq('user_id', me.id)
        .order('created_at', { ascending: false }).limit(200);
      if (r.error) throw fromDbError(r.error);
      return (r.data || []).map(function (o) {
        return {
          refunded: o.refunded_amount, refill_status: o.refill_status, remains: o.remains,
          uuid: o.id,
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
      var me = await currentAuthUser();
      var r = await sb.from('wallet_transactions')
        .select('id, transaction_type, amount, status, description, created_at, reference_id')
        .eq('user_id', me.id)
        .order('created_at', { ascending: false }).limit(200);
      if (r.error) throw fromDbError(r.error);
      var TYPE_MAP = { credit: 'deposit', debit: 'order', refund: 'refund' };
      return (r.data || []).map(function (t) {
        return {
          id: shortId(t.id), type: TYPE_MAP[t.transaction_type] || t.transaction_type,
          description: t.description || '', amount: t.amount, status: t.status, created_at: t.created_at,
          // Referensi receipt memakai ID transaksi asli (saldo masuk) atau ID pesanan asli (pemakaian saldo)
          receipt: t.status !== 'completed' ? '' :
            (t.transaction_type === 'credit' ? 'wallet:' + t.id :
              (t.transaction_type === 'debit' && /^[0-9a-f-]{36}$/.test(String(t.reference_id || '')) ? 'order:' + t.reference_id : ''))
        };
      });
    },

    async deposits() {
      var me = await currentAuthUser();
      var r = await sb.from('deposits')
        .select('id, amount, fee_amount, payable_amount, payment_method, status, qr_string, qr_url, expires_at, created_at, paid_at')
        .eq('user_id', me.id)
        .order('created_at', { ascending: false }).limit(50);
      if (r.error) throw fromDbError(r.error);
      return (r.data || []).map(function (d) {
        return {
          id: String(d.id), short: shortId(d.id), amount: d.amount, fee_amount: d.fee_amount,
          payable_amount: d.payable_amount, method: d.payment_method, status: d.status,
          qr_string: d.qr_string, qr_url: d.qr_url, expires_at: d.expires_at,
          created_at: d.created_at, paid_at: d.paid_at
        };
      });
    },

    async depositRow(p) {
      var r = await sb.from('deposits')
        .select('id, amount, fee_amount, payable_amount, payment_method, status, qr_string, qr_url, expires_at, created_at, paid_at')
        .eq('id', String(p && p.id || '')).eq('user_id', (await currentAuthUser()).id).maybeSingle();
      if (r.error) throw fromDbError(r.error);
      return r.data || null;
    },

    // Pengaturan deposit (minimal, biaya, masa berlaku). Hanya untuk tampilan; server memvalidasi ulang.
    async depositSettings() {
      var r = await sb.from('deposit_settings').select('min_amount, fee_percent, ttl_minutes').eq('id', true).maybeSingle();
      if (r.error || !r.data) return null;
      return { min_amount: Number(r.data.min_amount), fee_percent: Number(r.data.fee_percent), ttl_minutes: Number(r.data.ttl_minutes) };
    },

    // Deposit dibuat dan diverifikasi HANYA oleh Edge Function "deposit". Browser tidak pernah mengubah saldo.
    async createDeposit(p) {
      return callDeposit({ action: 'create', amount: Number(p && p.amount) });
    },
    async depositConfig() {
      return callDeposit({ action: 'config' });
    },
    async checkDeposit(p) {
      return callDeposit({ action: 'status', deposit_id: String(p && p.id || '') });
    },
    async expireMyDeposits() {
      try { await sb.rpc('expire_my_deposits'); } catch (e) { /* abaikan */ }
      return true;
    },

    /* ===== Admin ===== */
    async adminStats() {
      var r = await sb.rpc('admin_overview_stats');
      if (r.error) throw fromAdminError(r.error);
      return r.data || {};   // angka yang tidak diizinkan untuk akun ini bernilai null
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
        .select('id, user_id, target_url, quantity, total_price, status, created_at, refill_status, refunded_amount, services(name)')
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
          amount: o.total_price, created_at: o.created_at, customer: who(names, o.user_id),
          refill_status: o.refill_status, refunded: o.refunded_amount
        };
      });
    },

    // Status + pengembalian dana dilakukan atomik oleh fungsi database (hanya Owner/Staff berizin).
    async adminSetOrderStatus(p) {
      p = p || {};
      if (!p.id || !p.status) throw makeError('INVALID', 'Data pesanan tidak lengkap.');
      var r = await sb.rpc('admin_set_order_status', {
        p_id: p.id, p_status: String(p.status), p_remains: p.remains == null ? null : Number(p.remains)
      });
      if (r.error) throw fromAdminError(r.error);
      return r.data || {};
    },

    async adminSetRefill(p) {
      var r = await sb.rpc('admin_set_refill', { p_id: p.id, p_state: p.state || '' });
      if (r.error) throw fromAdminError(r.error);
      return true;
    },

    // ---- Penyedia (panel SMM) ----
    providerForward: function (p) { return callProvider({ action: 'forward', order_id: p.id }); },
    providerSync: function (p) { return callProvider({ action: 'sync', order_id: p && p.id }); },
    providerRefill: function (p) { return callProvider({ action: 'refill', order_id: p.id }); },
    providerCancel: function (p) { return callProvider({ action: 'cancel', order_id: p.id }); },
    providerBalance: function () { return callProvider({ action: 'balance' }); },
    providerMetaSync: function () { return callProvider({}, 'smm-meta'); },
    nokosCall: function (body) { return callProvider(body, 'nokos'); },
    providerListServices: function () { return callProvider({ action: 'list_services' }); },
    providerImport: function (p) { return callProvider({ action: 'import_services', ids: p.ids, markup_percent: p.markup }); },
    providerImportAll: function (p) { return callProvider({ action: 'import_services', all: true, activate: true, markup_percent: p.markup }); },

    // ---- Anti double order ----
    async checkOrderTarget(p) {
      var r = await sb.rpc('check_order_target', { p_target: String((p && p.target) || '') });
      if (r.error) throw fromDbError(r.error);
      return r.data || { locked: false };
    },
    async orderGuardSettings() {
      var r = await sb.rpc('get_order_guard_settings');
      if (r.error) throw fromDbError(r.error);
      return r.data || {};
    },
    async adminGuardOverview() {
      var r = await sb.rpc('admin_order_guard_overview');
      if (r.error) throw fromAdminError(r.error);
      return r.data || {};
    },
    async adminUpdateOrderGuard(p) {
      var r = await sb.rpc('admin_update_order_guard', {
        p_enabled: Boolean(p.enabled), p_in_progress: Number(p.in_progress),
        p_completed: Number(p.completed), p_partial: Number(p.partial)
      });
      if (r.error) throw fromAdminError(r.error);
      return r.data || {};
    },
    async adminSetServiceCooldown(p) {
      var r = await sb.rpc('owner_set_service_cooldown', {
        p_service: Number(p.service), p_minutes: p.minutes == null ? null : Number(p.minutes)
      });
      if (r.error) throw fromAdminError(r.error);
      return true;
    },
    async adminOrderLocks() {
      var r = await sb.rpc('admin_order_locks');
      if (r.error) throw fromAdminError(r.error);
      return r.data || [];
    },
    async adminDuplicateLog() {
      var r = await sb.rpc('admin_duplicate_log', { p_limit: 100 });
      if (r.error) throw fromAdminError(r.error);
      return r.data || [];
    },
    async adminUnlockOrder(p) {
      var r = await sb.rpc('admin_unlock_order', { p_order: p.id, p_reason: p.reason || '' });
      if (r.error) throw fromAdminError(r.error);
      return true;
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

    /* ----- Admin: deposit (hanya membaca + pengaturan; status pembayaran TIDAK bisa diubah dari sini) ----- */
    async adminDepositStats() {
      var r = await sb.rpc('admin_deposit_stats');
      if (r.error) throw fromAdminError(r.error);
      var o = r.data || {};
      var out = {};
      Object.keys(o).forEach(function (k) { out[k] = o[k] == null ? null : (Number(o[k]) || 0); }); // null = tidak ada izin
      return out;
    },

    async adminDeposits(p) {
      var r = await sb.from('deposits')
        .select('id, user_id, amount, fee_amount, payable_amount, status, provider, payment_reference, created_at, paid_at, expires_at')
        .order('created_at', { ascending: false }).limit(cap(p && p.limit, 300));
      if (r.error) throw fromAdminError(r.error);
      var rows = r.data || [];
      var names = await customerNames(rows.map(function (d) { return d.user_id; }));
      return rows.map(function (d) {
        return {
          id: String(d.id), short: shortId(d.id), customer: who(names, d.user_id),
          amount: d.amount, fee_amount: d.fee_amount, payable_amount: d.payable_amount,
          status: d.status, provider: d.provider || '', reference: d.payment_reference || '',
          created_at: d.created_at, paid_at: d.paid_at, expires_at: d.expires_at
        };
      });
    },

    async adminDepositSettings() {
      var s = await Backend.depositSettings();
      if (!s) throw makeError('DB_ERROR', 'Pengaturan deposit tidak dapat dimuat. Jalankan deposit-setup.sql terlebih dahulu.');
      return s;
    },

    async adminSaveDepositSettings(p) {
      p = p || {};
      var r = await sb.rpc('admin_update_deposit_settings', {
        p_min: Number(p.min_amount), p_fee: Number(p.fee_percent), p_ttl: Number(p.ttl_minutes)
      });
      if (r.error) {
        var m = String(r.error.message || '');
        if (/MIN_INVALID/.test(m)) throw makeError('INVALID', 'Minimal deposit harus bilangan bulat dan tidak kurang dari Rp1.000.');
        if (/FEE_INVALID/.test(m)) throw makeError('INVALID', 'Biaya layanan harus antara 0% dan 5%.');
        if (/TTL_INVALID/.test(m)) throw makeError('INVALID', 'Masa berlaku QR harus antara 5 dan 120 menit.');
        throw fromAdminError(r.error);
      }
      return r.data;
    },

    // Riwayat aktivitas. Owner melihat semua (atau satu akun), Staff hanya miliknya.
    async adminAuditLog(p) {
      p = p || {};
      var r = await sb.rpc('admin_audit_list', {
        p_actor: p.actor || null, p_limit: cap(p.limit, 50), p_offset: Math.max(0, Number(p.offset) || 0)
      });
      if (r.error) throw fromAdminError(r.error);
      return (r.data || []).map(function (a) {
        return {
          id: String(a.id), admin: a.actor_name || 'Akun', username: a.actor_username || '', role: a.actor_role || '',
          action: a.action, target: a.target || '', details: a.details || {}, created_at: a.created_at
        };
      });
    },

    /* ===== Pelanggan, Staff, hak akses (semua dicek ulang oleh database / Edge Function) ===== */
    async adminListCustomers(p) {
      p = p || {};
      var r = await sb.rpc('admin_list_customers', {
        p_search: p.search || null, p_role: p.role || null, p_status: p.status || null,
        p_sort: p.sort === 'oldest' ? 'oldest' : 'newest', p_limit: cap(p.limit, 50), p_offset: Math.max(0, Number(p.offset) || 0)
      });
      if (r.error) throw fromAdminError(r.error);
      return r.data || { total: 0, rows: [] };
    },
    async adminCustomerDetail(id) {
      var r = await sb.rpc('admin_customer_detail', { p_id: id });
      if (r.error) throw fromAdminError(r.error);
      return r.data;
    },
    async adminUpdateCustomer(p) {
      var r = await sb.rpc('owner_update_customer', { p_id: p.id, p_full_name: p.name || '', p_phone: p.phone || '' });
      if (r.error) throw fromAdminError(r.error);
      return true;
    },
    async adminListStaff() {
      var r = await sb.rpc('admin_list_staff');
      if (r.error) throw fromAdminError(r.error);
      return r.data || [];
    },
    async adminSetRole(p) {
      var r = await sb.rpc('owner_set_role', { p_id: p.id, p_role: p.role });
      if (r.error) throw fromAdminError(r.error);
      return true;
    },
    async adminSetPermissions(p) {
      var r = await sb.rpc('owner_set_permissions', { p_id: p.id, p_perms: p.permissions || [] });
      if (r.error) throw fromAdminError(r.error);
      return true;
    },
    async adminSetStaffActive(p) {
      var r = await sb.rpc('owner_set_staff_active', { p_id: p.id, p_active: Boolean(p.active) });
      if (r.error) throw fromAdminError(r.error);
      return true;
    },
    // Reset password & blokir akun memakai Service Role di Edge Function, tidak pernah di browser.
    async adminResetPassword(p) {
      return callAdminUsers({ action: 'reset_password', user_id: p.id, password: p.password });
    },
    async adminSetAccountStatus(p) {
      return callAdminUsers({ action: 'set_account_status', user_id: p.id, status: p.status });
    },
    /* ----- Halaman tambahan: tiket, voucher, pembaruan, monitoring, blog, status publik ----- */
    async siteRpc(name, args) {
      var r = await sb.rpc(name, args || {});
      if (r.error) throw fromAdminError(r.error);
      return r.data;
    },
    async siteMyTickets() {
      var r = await sb.from('tickets').select('id, department, subject, status, created_at, updated_at').order('updated_at', { ascending: false }).limit(100);
      if (r.error) throw fromAdminError(r.error);
      return r.data || [];
    },
    async siteTicketMessages(id) {
      var r = await sb.from('ticket_messages').select('id, is_staff, body, created_at').eq('ticket_id', id).order('created_at', { ascending: true }).limit(200);
      if (r.error) throw fromAdminError(r.error);
      return r.data || [];
    },
    async siteSettings() {
      var r = await sb.from('site_settings').select('key, value').limit(20);
      if (r.error) throw fromAdminError(r.error);
      var o = {}; (r.data || []).forEach(function (x) { o[x.key] = x.value; });
      return o;
    },
    async supportMode() {
      try { var r = await sb.functions.invoke('support-ai', { body: { ping: true } }); return (r.data && r.data.mode) || 'auto'; }
      catch (e) { return 'auto'; }
    },
    async supportAi(messages, lang) {
      var r;
      try { r = await sb.functions.invoke('support-ai', { body: { messages: messages, lang: lang || 'id' } }); }
      catch (e) { throw makeError('NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'); }
      if (r.error) {
        var info = null;
        try { if (r.error.context && typeof r.error.context.json === 'function') info = await r.error.context.json(); } catch (e) { info = null; }
        var er = info && info.error;
        if (er && er.code) throw makeError(er.code, er.message || 'Asisten AI tidak dapat menjawab saat ini.');
        throw makeError('AI_ERROR', 'Asisten AI tidak dapat menjawab saat ini. Coba lagi atau hubungi admin.');
      }
      return r.data || {};
    },
    /* ----- BoostAja Assistant: HANYA BACA (tidak menulis, tidak membuat transaksi). Dibatasi RLS. ----- */
    async assistantServices(p) {
      p = p || {};
      var clean = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().slice(0, 30); };
      var q = sb.from('services')
        .select('id, name, platform, description, price_per_1000, min_quantity, max_quantity')
        .eq('is_active', true)
        .not('name', 'ilike', '%gangguan%');
      if (p.platform) q = q.eq('platform', clean(p.platform));
      if (p.kw) q = q.ilike('name', '%' + clean(p.kw) + '%');
      if (p.refill) q = q.ilike('name', '%refill%').not('name', 'ilike', '%no refill%');
      var r = await q.order('price_per_1000', { ascending: true }).limit(Math.min(Math.max(Number(p.limit) || 4, 1), 8));
      if (r.error) throw fromDbError(r.error);
      return (r.data || []).map(function (s) {
        return { id: String(s.id), name: s.name, platform: s.platform, description: s.description || '',
          price: Number(s.price_per_1000), min: Number(s.min_quantity), max: Number(s.max_quantity) };
      });
    },
    async assistantFlagged() {
      var r = await sb.from('services').select('id, name, platform').eq('is_active', true).ilike('name', '%gangguan%').limit(6);
      if (r.error) throw fromDbError(r.error);
      return r.data || [];
    },
    async favList() {
      var r = await sb.from('service_favorites').select('service_id').limit(300);
      if (r.error) throw fromAdminError(r.error);
      return (r.data || []).map(function (x) { return String(x.service_id); });
    },
    async favAdd(p) {
      var r = await sb.from('service_favorites').insert({ service_id: Number(p.id) });
      if (r.error && r.error.code !== '23505') throw fromAdminError(r.error);
      return {};
    },
    async favRemove(p) {
      var r = await sb.from('service_favorites').delete().eq('service_id', Number(p.id));
      if (r.error) throw fromAdminError(r.error);
      return {};
    },
    async siteBlogList() {
      var r = await sb.from('blog_posts').select('id, slug, title, excerpt, category, is_published, published_at, created_at').order('created_at', { ascending: false }).limit(100);
      if (r.error) throw fromAdminError(r.error);
      return r.data || [];
    },
    async siteBlogGet(slug) {
      var r = await sb.from('blog_posts').select('id, slug, title, excerpt, body, category, is_published, published_at').eq('slug', slug).maybeSingle();
      if (r.error) throw fromAdminError(r.error);
      return r.data;
    },
    async ownerDeleteAllServices() {
      var r = await sb.rpc('owner_delete_all_services');
      if (r.error) throw fromAdminError(r.error);
      return r.data || {};
    },
    async adminDeleteService(id) {
      var r = await sb.from('services').delete().eq('id', id).select('id').maybeSingle();
      if (r.error) {
        if (r.error.code === '23503') throw makeError('IN_USE', 'Layanan sudah dipakai pesanan dan tidak bisa dihapus. Nonaktifkan saja.');
        throw fromAdminError(r.error);
      }
      if (!r.data) throw makeError('FORBIDDEN', 'Layanan tidak terhapus. Periksa izin akun Anda.');
      return true;
    },

    // Pesanan menyangkut uang: semua pemeriksaan (saldo, anti double order, kunci) dilakukan di fungsi database.
    // Hasil bisa {ok:false, code:'ORDER_LOCKED', ...}; error lain dilempar sebagai exception.
    async createOrder(p) {
      p = p || {};
      var r = await sb.rpc('create_order', {
        p_service_id: Number(p.service_id), p_target: String(p.target || ''), p_quantity: Number(p.quantity)
      });
      if (r.error) throw fromAdminError(r.error);
      return r.data || {};
    },

    takeNotice: function () {
      var n = urlNotice;
      urlNotice = null;
      return n;
    }
  };

  /* ----- Pasang cache pada pembacaan yang jarang berubah; bersihkan saat data diubah ----- */
  function clone(v) { try { return v == null ? v : JSON.parse(JSON.stringify(v)); } catch (_) { return v; } }
  [['services', 3 * 60 * 1000], ['siteSettings', 10 * 60 * 1000], ['depositSettings', 10 * 60 * 1000]].forEach(function (c) {
    var name = c[0], ttl = c[1], orig = Backend[name];
    if (typeof orig !== 'function') return;
    Backend[name] = function () { var self = this, args = arguments; return memo(name, ttl, function () { return orig.apply(self, args); }).then(clone); };
  });
  [['adminSaveService', 'services'], ['adminDeleteService', 'services'], ['adminSaveDepositSettings', 'depositSettings']].forEach(function (c) {
    var orig = Backend[c[0]]; if (typeof orig !== 'function') return;
    Backend[c[0]] = function () { return orig.apply(this, arguments).then(function (v) { cacheClear(c[1]); return v; }); };
  });
  (function () {
    var orig = Backend.siteRpc; if (typeof orig !== 'function') return;
    Backend.siteRpc = function (name) { var p = orig.apply(this, arguments); if (/site_settings/.test(String(name))) p = p.then(function (v) { cacheClear('siteSettings'); return v; }); return p; };
  })();
  try {
    var lastUid;   // hanya bersihkan saat akun berganti (token refresh tidak menghapus cache)
    sb.auth.onAuthStateChange(function (ev, session) {
      var uid = session && session.user ? session.user.id : null;
      if (lastUid !== undefined && uid !== lastUid) { memCache = {}; cacheClear(''); }
      lastUid = uid;
    });
  } catch (_) { /* abaikan */ }

  window.BoostAjaBackend = Object.freeze(Backend);
})();