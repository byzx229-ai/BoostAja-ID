/* aurora.js — Dashboard Deep Teal Aurora: saldo, layanan populer, promo.
   Hanya data nyata: saldo dari #balance-amount, layanan dari RPC explorer_services,
   promo dari RPC my_active_promos (disembunyikan bila tidak ada). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var B = function () { return window.BoostAjaBackend || null; };
  var timer = null, loadedAt = 0;
  var nf = function (n) { return new Intl.NumberFormat('id-ID').format(n); };

  function syncBalance() {
    var src = $('balance-amount'), dst = $('au-balance');
    if (src && dst) dst.textContent = (src.textContent || 'Rp -').trim();
  }
  function watchBalance() {
    var src = $('balance-amount'); if (!src) return;
    syncBalance();
    if (window.MutationObserver) new MutationObserver(syncBalance).observe(src, { childList: true, characterData: true, subtree: true });
  }

  function rpc(name) {
    var b = B();
    if (!b || typeof b.siteRpc !== 'function') return Promise.reject(new Error('no-rpc'));
    return b.siteRpc(name);
  }

  function drawPopular(rows) {
    var grid = $('au-pop-grid'); if (!grid) return;
    grid.textContent = '';
    var list = (Array.isArray(rows) ? rows : []).filter(function (r) { return r && r.active !== false && (r.popular || Number(r.orders30) > 0); })
      .sort(function (a, b) { return (Number(b.orders30) || 0) - (Number(a.orders30) || 0); }).slice(0, 4);
    var box = $('au-popular');
    if (!list.length) { if (box) box.hidden = true; return; }
    if (box) box.hidden = false;
    list.forEach(function (r) {
      var a = document.createElement('a');
      a.className = 'au-pop'; a.href = '#explorer'; a.setAttribute('data-nav', 'explorer');
      var ic = document.createElement('span'); ic.className = 'au-ico'; ic.innerHTML = '<svg class="icon"><use href="#i-star"/></svg>';
      var t = document.createElement('strong'); t.textContent = String(r.name || 'Layanan');
      var p = document.createElement('span'); p.className = 'au-pop__meta';
      var pl = String(r.platform || '');
      p.textContent = (pl ? pl.charAt(0).toUpperCase() + pl.slice(1) + ' · ' : '') + 'Rp' + nf(Number(r.price) || 0) + ' / 1.000';
      a.appendChild(ic); a.appendChild(t); a.appendChild(p); grid.appendChild(a);
    });
  }

  function tick(end) {
    var el = $('au-promo-time'); if (!el) return;
    var ms = end - Date.now();
    if (ms <= 0) { el.hidden = true; clearInterval(timer); timer = null; var p = $('au-promo'); if (p) p.hidden = true; return; }
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
    var z = function (n) { return String(n).padStart(2, '0'); };
    el.hidden = false; el.textContent = 'Berakhir dalam ' + (d ? d + ' hari ' : '') + z(h) + ':' + z(m) + ':' + z(ss);
  }
  function drawPromo(rows) {
    var box = $('au-promo'); if (!box) return;
    if (timer) { clearInterval(timer); timer = null; }
    var p = Array.isArray(rows) && rows.length ? rows[0] : null;
    if (!p || !p.title) { box.hidden = true; return; }
    $('au-promo-title').textContent = String(p.title);
    $('au-promo-body').textContent = String(p.body || '');
    box.hidden = false;
    var tm = $('au-promo-time'); tm.hidden = true;
    var end = p.ends_at ? Date.parse(p.ends_at) : NaN;
    if (!isNaN(end)) { if (end <= Date.now()) { box.hidden = true; return; } tick(end); timer = setInterval(function () { tick(end); }, 1000); }
  }

  function load(force) {
    var view = $('view-dashboard');
    if (!view || view.hidden) return;
    syncBalance();
    if (!force && Date.now() - loadedAt < 30000) return;
    loadedAt = Date.now();
    rpc('explorer_services').then(drawPopular).catch(function () { var b = $('au-popular'); if (b) b.hidden = true; });
    rpc('my_active_promos').then(drawPromo).catch(function () { var b = $('au-promo'); if (b) b.hidden = true; });
  }

  function bindSearch() {
    var f = $('au-search'), i = $('au-search-input'); if (!f || !i) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = i.value.trim();
      location.hash = '#catalog';
      setTimeout(function () {
        var c = $('catalog-search');
        if (c) { c.value = q; c.dispatchEvent(new Event('input', { bubbles: true })); }
      }, 250);
    });
  }

  function init() {
    watchBalance();
    bindSearch();
    window.addEventListener('hashchange', function () { setTimeout(function () { load(false); }, 150); });
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-action="refresh-dashboard"]')) setTimeout(function () { load(true); }, 200); });
    setTimeout(function () { load(false); }, 600);
    setInterval(function () { load(false); }, 20000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.BoostAjaAurora = { reload: function () { load(true); } };
})();
