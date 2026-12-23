/* BoostAja.ID - Masuk / daftar dengan Google dan Facebook lewat Clerk.
   Clerk hanya dipakai sebagai pintu masuk login sosial. Setelah berhasil, sesi Clerk ditukar di server
   (Edge Function "clerk-bridge") menjadi sesi Supabase biasa, sehingga saldo, pesanan, dan aturan RLS tetap sama.
   Hanya memakai Publishable Key Clerk (boleh publik). Tidak ada kunci rahasia di file ini. */
(function () {
  'use strict';

  var PK = 'pk_test_cHJvYmFibGUtcGlnZW9uLTc0NTAuY2xlcmsuYWNjb3VudHMuZGV2JA';
  var FAPI = '';
  try { FAPI = 'https://' + atob(PK.split('_')[2]).replace(/\$$/, ''); } catch (e) { /* abaikan */ }
  var BRIDGE = 'https://jsdzluohrqamadoyzszy.supabase.co/functions/v1/clerk-bridge';
  var BASE = location.origin + '/';
  var loading = null;

  function ui() { return window.BoostAjaUI || null; }
  function toast(type, title, msg) { var u = ui(); if (u && u.Toast) u.Toast.show(type, title, msg); }
  function waitUi() {
    return new Promise(function (resolve, reject) {
      var n = 0, t = setInterval(function () {
        if (ui() && ui().finishSocialLogin) { clearInterval(t); resolve(ui()); }
        else if (++n > 80) { clearInterval(t); reject(new Error('Halaman belum siap.')); }
      }, 100);
    });
  }

  /* ---------- Muat Clerk hanya saat dibutuhkan (tidak memperlambat halaman) ---------- */
  function loadClerk() {
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      if (!FAPI) { reject(new Error('Konfigurasi login belum benar.')); return; }
      if (window.Clerk && window.Clerk.loaded) { resolve(window.Clerk); return; }
      var s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.setAttribute('data-clerk-publishable-key', PK);
      s.src = FAPI + '/npm/@clerk/clerk-js@6/dist/clerk.browser.js';
      s.onload = function () {
        var C = window.Clerk;
        if (!C) { reject(new Error('Layanan login tidak termuat.')); return; }
        Promise.resolve(C.load()).then(function () { resolve(C); }).catch(reject);
      };
      s.onerror = function () { reject(new Error('Layanan login tidak bisa dimuat. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    });
    loading.catch(function () { loading = null; });
    return loading;
  }

  /* ---------- Layar tunggu saat kembali dari Google/Facebook (agar tidak terlihat "menggantung" di beranda) ---------- */
  var waitEl = null;
  function showWait() {
    if (waitEl || !document.body) return;
    try {
      var st = document.createElement('style');
      st.textContent = '#sso-wait{position:fixed;inset:0;z-index:400;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#06130d;color:#e8fff3;font:600 16px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center;padding:24px}'
        + '#sso-wait i{width:42px;height:42px;border-radius:50%;border:3px solid rgba(110,231,167,.25);border-top-color:#6ee7a7;animation:ssoSpin .8s linear infinite}'
        + '#sso-wait small{font-weight:500;opacity:.7}'
        + '@keyframes ssoSpin{to{transform:rotate(360deg)}}'
        + '@media (prefers-reduced-motion:reduce){#sso-wait i{animation:none}}';
      document.head.appendChild(st);
      waitEl = document.createElement('div');
      waitEl.id = 'sso-wait';
      waitEl.setAttribute('role', 'status');
      waitEl.innerHTML = '<i></i><div>Menyelesaikan masuk...</div><small>Mohon tunggu sebentar</small>';
      document.body.appendChild(waitEl);
    } catch (e) { /* abaikan */ }
  }
  function hideWait() {
    try { if (waitEl && waitEl.parentNode) waitEl.parentNode.removeChild(waitEl); } catch (e) { /* abaikan */ }
    waitEl = null;
  }
  // Bangunkan Edge Function lebih awal (menghindari jeda "cold start") selagi Clerk menyelesaikan prosesnya
  function warmBridge() {
    try { fetch(BRIDGE, { method: 'OPTIONS', mode: 'cors', keepalive: true }).catch(function () { /* abaikan */ }); } catch (e) { /* abaikan */ }
  }

  function busy(on) {
    var list = document.querySelectorAll('[data-action="social-google"], [data-action="social-facebook"]');
    for (var i = 0; i < list.length; i++) { list[i].disabled = !!on; list[i].classList.toggle('is-busy', !!on); }
  }

  /* ---------- 1) Tombol ditekan: kirim ke Google / Facebook ---------- */
  function start(strategy) {
    busy(true);
    loadClerk().then(async function (C) {
      // sesi Clerk sisa dari percobaan sebelumnya bisa membuat Clerk menolak login baru: akhiri dulu
      if (C.session) { try { await C.session.end(); } catch (e) { /* abaikan */ } }
      var back = BASE + '?sso=clerk';
      return C.client.signIn.authenticateWithRedirect({ strategy: strategy, redirectUrl: back, redirectUrlComplete: back });
    }).catch(function (e) {
      busy(false);
      toast('error', 'Gagal', (e && e.message) || 'Login sosial belum bisa dipakai saat ini.');
    });
  }

  /* ---------- 2) Kembali dari Google / Facebook: selesaikan dan tukar jadi sesi Supabase ---------- */
  function cleanUrl() { try { history.replaceState(null, '', location.pathname); } catch (e) { /* abaikan */ } }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // Galat tampil lama di layar masuk (bukan toast sekilas) beserta langkah yang gagal, agar mudah dilaporkan
  function showFailure(step, message, detail) {
    var text = message + (detail ? ' [' + step + ': ' + detail + ']' : ' [' + step + ']');
    try { sessionStorage.setItem('ba_sso_last', new Date().toISOString() + ' ' + text); } catch (e) { /* abaikan */ }
    var u = ui();
    try { if (u && u.Router && u.Router.go) u.Router.go('login'); } catch (e) { /* abaikan */ }
    setTimeout(function () {
      var a = document.getElementById('login-alert');
      if (a) { a.className = 'alert alert--error'; a.textContent = text; a.hidden = false; }
    }, 150);
    if (u && u.Toast) u.Toast.show('error', 'Gagal masuk', message, 12000);
  }

  function snapshot(C, dest) {
    var si = '', su = '';
    try { si = C.client && C.client.signIn ? String(C.client.signIn.status) : '-'; } catch (e) { /* abaikan */ }
    try { su = C.client && C.client.signUp ? String(C.client.signUp.status) : '-'; } catch (e) { /* abaikan */ }
    return 'tujuan=' + (dest || '-') + ', signIn=' + si + ', signUp=' + su + ', sesi=' + (C.session ? 'ada' : 'tidak');
  }

  async function finish(mode) {
    var step = 'mulai';
    var C = null, dest = '';
    try {
      step = 'muat-clerk';
      var pClerk = loadClerk();          // dimuat bersamaan dengan persiapan halaman, bukan bergantian
      var u = await waitUi();
      C = await pClerk;

      // "clerk" = baru kembali dari Google/Facebook; "done" = Clerk sudah memproses dan memindahkan halaman sendiri
      if (mode === 'clerk') {
        step = 'callback';
        await C.handleRedirectCallback({
          signInUrl: BASE + '?sso=fail', signUpUrl: BASE + '?sso=fail',
          firstFactorUrl: BASE + '?sso=fail', secondFactorUrl: BASE + '?sso=fail', resetPasswordUrl: BASE + '?sso=fail',
          signInForceRedirectUrl: BASE + '?sso=done', signUpForceRedirectUrl: BASE + '?sso=done',
          signInFallbackRedirectUrl: BASE + '?sso=done', signUpFallbackRedirectUrl: BASE + '?sso=done',
          continueSignUpUrl: BASE + '?sso=continue', verifyEmailAddressUrl: BASE + '?sso=continue', verifyPhoneNumberUrl: BASE + '?sso=continue'
        }, async function (to) { dest = String(to || ''); });
      }

      if (dest.indexOf('sso=continue') >= 0) {
        cleanUrl();
        showFailure('lanjut-daftar', 'Akun ini tidak membagikan email yang terverifikasi. Gunakan Google atau daftar dengan email.', snapshot(C, dest));
        return;
      }
      step = 'tunggu-sesi';
      for (var i = 0; i < 30 && !C.session; i++) await sleep(100);
      if (!C.session) {
        cleanUrl();
        showFailure('sesi', 'Masuk dibatalkan atau gagal. Silakan coba lagi.', snapshot(C, dest));
        return;
      }

      step = 'ambil-token';
      var token = await C.session.getToken();
      if (!token) throw new Error('token kosong');

      step = 'tukar-sesi';
      var res = await fetch(BRIDGE, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token })
      });
      var data = null; try { data = await res.json(); } catch (e) { /* abaikan */ }
      if (!res.ok || !data || !data.token_hash) {
        cleanUrl();
        showFailure('tukar-sesi', (data && data.error && data.error.message) || 'Gagal masuk. Silakan coba lagi.', 'http ' + res.status + (data && data.error ? ' ' + data.error.code : ''));
        return;
      }

      step = 'sesi-supabase';
      cleanUrl();
      await u.finishSocialLogin(data.token_hash);
      try { await C.session.end(); } catch (e) { /* abaikan */ }
    } catch (e) {
      cleanUrl();
      busy(false);
      showFailure(step, 'Login sosial belum berhasil. Silakan coba lagi.', String((e && e.message) || e).slice(0, 140) + (C ? ' | ' + snapshot(C, dest) : ''));
    } finally {
      hideWait();
    }
  }

  // Saat kembali dari Google/Facebook: mulai memuat Clerk dan membangunkan server SEKARANG, tanpa menunggu bagian lain halaman
  if (/[?&]sso=(clerk|done)(&|$)/.test(location.search || '')) {
    showWait();
    try { loadClerk().catch(function () { /* ditangani di finish() */ }); } catch (e) { /* abaikan */ }
    warmBridge();
  }

  function init() {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-action="social-google"], [data-action="social-facebook"]') : null;
      if (!b) return;
      e.preventDefault();
      start(b.getAttribute('data-action') === 'social-facebook' ? 'oauth_facebook' : 'oauth_google');
    });

    var q = location.search || '';
    var m = /[?&]sso=(clerk|done)(&|$)/.exec(q);
    if (m) {
      finish(m[1]);
    } else if (/[?&]sso=(fail|continue)(&|$)/.test(q)) {
      cleanUrl();
      waitUi().then(function () { showFailure('clerk', 'Masuk dibatalkan atau gagal. Silakan coba lagi.', /continue/.test(q) ? 'lanjut-daftar' : 'gagal'); }).catch(function () { /* abaikan */ });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
