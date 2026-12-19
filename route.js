/* BoostAja.ID - alamat bersih tanpa tanda # (contoh: /admin-customers).
   Dimuat paling awal. Router lama memakai location.hash; berkas ini menjembatani:
   - BA_HASH(): nilai "hash" semu dari path (atau hash asli bila ada, mis. token email).
   - BA_GO(nama): pindah halaman tanpa memuat ulang, lalu memicu 'hashchange' sintetis agar semua modul lama tetap bekerja.
   - Tautan lama /#nama tetap dibuka dan otomatis diubah menjadi /nama.
   - 404.html mengarahkan alamat yang tidak ada berkas fisiknya ke /?r=... lalu dipulihkan di sini. */
(function () {
  'use strict';
  var AUTH = /^#(access_token|refresh_token|error|error_description|type=|code=|provider_token)/;
  function cleanPath() { return location.pathname.replace(/index\.html$/, '').replace(/^\/+|\/+$/g, ''); }
  function BA_HASH() {
    var p = cleanPath();
    if (p) return '#' + p + (location.search || '');
    return location.hash || '';
  }
  function fire() {
    try { window.dispatchEvent(new HashChangeEvent('hashchange')); }
    catch (e) { var ev = document.createEvent('Event'); ev.initEvent('hashchange', true, true); window.dispatchEvent(ev); }
  }
  function BA_GO(name, replace) {
    name = String(name || '').replace(/^#/, '').replace(/^\/+/, '');
    var url = '/' + name;
    var cur = location.pathname + location.search;
    try {
      if (replace) history.replaceState(null, '', url);
      else if (cur !== url) history.pushState(null, '', url);
      else { fire(); return; }
    } catch (e) { location.hash = name; return; }
    fire();
  }
  window.BA_HASH = BA_HASH; window.BA_GO = BA_GO;

  /* 1) Pulihkan alamat dari 404.html (?r=/nama) */
  try {
    var q = new URLSearchParams(location.search), r = q.get('r');
    if (r && location.pathname === '/' && r.charAt(0) === '/') { history.replaceState(null, '', r); }
  } catch (e) {}
  /* 2) Tautan lama /#nama -> /nama (kecuali token email/OAuth) */
  try {
    var h = location.hash;
    if (h && h.length > 1 && !AUTH.test(h) && /^#[a-z0-9]/i.test(h) && !cleanPath()) {
      var m = /^#([a-z0-9-]+(?:\/[^?#]*)?)(\?.*)?$/i.exec(h);
      if (m) history.replaceState(null, '', '/' + m[1] + (m[2] || ''));
    }
  } catch (e) {}
  /* 3) Tombol Kembali/Maju */
  window.addEventListener('popstate', fire);
  /* 4) Tautan <a href="#nama"> yang merupakan halaman aplikasi */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.length < 2 || href.indexOf('#i-') === 0 || a.target === '_blank') return;
    var name = href.slice(1).split(/[?/]/)[0];
    if (!name || !document.querySelector('[data-view="' + name + '"]')) return;
    e.preventDefault();
    BA_GO(href.slice(1));
  }, true);
})();
