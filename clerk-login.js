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
      s.src = FAPI + '/npm/@clerk/clerk-js@5/dist/clerk.browser.js';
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

  function busy(on) {
    var list = document.querySelectorAll('[data-action="social-google"], [data-action="social-facebook"]');
    for (var i = 0; i < list.length; i++) { list[i].disabled = !!on; list[i].classList.toggle('is-busy', !!on); }
  }

  /* ---------- 1) Tombol ditekan: kirim ke Google / Facebook ---------- */
  function start(strategy) {
    busy(true);
    loadClerk().then(function (C) {
      var back = BASE + '?sso=clerk';
      return C.client.signIn.authenticateWithRedirect({ strategy: strategy, redirectUrl: back, redirectUrlComplete: back });
    }).catch(function (e) {
      busy(false);
      toast('error', 'Gagal', (e && e.message) || 'Login sosial belum bisa dipakai saat ini.');
    });
  }

  /* ---------- 2) Kembali dari Google / Facebook: selesaikan dan tukar jadi sesi Supabase ---------- */
  function cleanUrl() { try { history.replaceState(null, '', location.pathname); } catch (e) { /* abaikan */ } }

  async function finish() {
    var u = await waitUi();
    toast('info', 'Menyelesaikan masuk', 'Mohon tunggu sebentar...');
    var C = await loadClerk();
    var dest = '';
    await C.handleRedirectCallback({
      signInUrl: BASE + '?sso=fail', signUpUrl: BASE + '?sso=fail',
      firstFactorUrl: BASE + '?sso=fail', secondFactorUrl: BASE + '?sso=fail', resetPasswordUrl: BASE + '?sso=fail',
      signInForceRedirectUrl: BASE + '?sso=done', signUpForceRedirectUrl: BASE + '?sso=done',
      signInFallbackRedirectUrl: BASE + '?sso=done', signUpFallbackRedirectUrl: BASE + '?sso=done',
      continueSignUpUrl: BASE + '?sso=continue', verifyEmailAddressUrl: BASE + '?sso=continue', verifyPhoneNumberUrl: BASE + '?sso=continue'
    }, async function (to) { dest = String(to || ''); });

    if (dest.indexOf('sso=continue') >= 0) {
      throw new Error('Akun ini tidak membagikan email yang terverifikasi. Gunakan Google atau daftar dengan email.');
    }
    // beri waktu singkat bila sesi baru aktif
    for (var i = 0; i < 20 && !C.session; i++) await new Promise(function (r) { setTimeout(r, 100); });
    if (!C.session) throw new Error('Masuk dibatalkan atau gagal. Silakan coba lagi.');

    var token = await C.session.getToken();
    if (!token) throw new Error('Sesi login tidak valid. Coba lagi.');

    var res = await fetch(BRIDGE, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token })
    });
    var data = null; try { data = await res.json(); } catch (e) { /* abaikan */ }
    if (!res.ok || !data || !data.token_hash) {
      throw new Error((data && data.error && data.error.message) || 'Gagal masuk. Silakan coba lagi.');
    }
    cleanUrl();
    await u.finishSocialLogin(data.token_hash);
    // sesi Clerk tidak dibutuhkan lagi; sesi yang dipakai situs adalah sesi Supabase
    try { await C.session.end(); } catch (e) { /* abaikan */ }
  }

  function init() {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-action="social-google"], [data-action="social-facebook"]') : null;
      if (!b) return;
      e.preventDefault();
      start(b.getAttribute('data-action') === 'social-facebook' ? 'oauth_facebook' : 'oauth_google');
    });

    var q = location.search || '';
    if (/[?&]sso=clerk(&|$)/.test(q)) {
      finish().catch(function (e) {
        cleanUrl();
        busy(false);
        toast('error', 'Gagal masuk', (e && e.message) || 'Silakan coba lagi.');
      });
    } else if (/[?&]sso=(fail|continue|done)(&|$)/.test(q)) {
      cleanUrl();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
