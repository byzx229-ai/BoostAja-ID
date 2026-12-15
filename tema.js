/* =========================================================
   BoostAja.ID - tema.js
   Lapisan tampilan tambahan: chip saldo di topbar, kartu info,
   kartu "Buat Pesanan", dan tombol Bantuan.
   Tidak mengubah logika script.js dan tidak membuat data apa pun.
   Tambahan V3: salinan saldo/info akun ([data-mirror]) dan nama menu
   baru. Dilindungi agar tidak berjalan dua kali.
   ========================================================= */
(function () {
  'use strict';
  if (window.__boostajaTemaLoaded) return;
  window.__boostajaTemaLoaded = true;

  var WA_URL = 'https://wa.me/6289674334587';

  var INFO = [
    { icon: 'i-info', title: 'Informasi Layanan', body: 'Pilih layanan di katalog, isi link target dan jumlah, lalu pantau statusnya di Riwayat Pesanan. Pastikan akun atau konten target tidak diprivat.' },
    { icon: 'i-shield', title: 'Baca Sebelum Memesan', body: 'Periksa batas minimum dan maksimum tiap layanan serta pastikan link target benar. Pesanan yang sudah dikirim tidak dapat diubah dari halaman ini.' }
  ];

  // Nama halaman di topbar mengikuti nama menu sidebar (router tetap memakai nama lama)
  var TITLE_MAP = { 'Katalog Layanan': 'Daftar Layanan', 'Buat Pesanan': 'Pesan Layanan' };

  // [slug kategori, label, monogram]
  var CATS = [
    ['all', 'Semua', null],
    ['instagram', 'Instagram', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>'],
    ['tiktok', 'TikTok', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/></svg>'],
    ['youtube', 'YouTube', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/></svg>'],
    ['facebook', 'Facebook', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-7c1.6 0 2.600 1 2.200 2.500L12.800 10H19a2 2 0 0 1 2 2.300l-1 6A2 2 0 0 1 18 20H7"/></svg>'],
    ['telegram', 'Telegram', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 8l9 6 9-6"/></svg>'],
    ['x', 'X (Twitter)', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'],
    ['lainnya', 'Lainnya', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/></svg>']
  ];

  function $(sel, root) { return (root || document).querySelector(sel); }

  function make(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html) n.innerHTML = html;
    return n;
  }

  function icon(id) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  /* ----- Topbar: chip saldo ----- */
  function buildBalanceChip() {
    var actions = $('.topbar__actions');
    if (!actions || $('#topbar-balance')) return;
    var chip = make('a', 'balance-chip', '<small>Sisa Saldo</small><strong id="topbar-balance">Rp -</strong>');
    chip.href = '#deposit';
    chip.dataset.nav = 'deposit';
    chip.setAttribute('aria-label', 'Sisa saldo, ketuk untuk deposit');
    actions.insertBefore(chip, actions.firstChild);
  }

  /* ----- Kartu info (buka-tutup) ----- */
  function buildInfo() {
    var wrap = make('section', 'info-list');
    wrap.setAttribute('aria-label', 'Informasi penting');
    INFO.forEach(function (it) {
      var d = make('details', 'info-item');
      var s = make('summary', 'info-item__head', icon(it.icon) + '<span></span>');
      s.lastChild.textContent = it.title;
      var b = make('div', 'info-item__body');
      b.textContent = it.body;
      d.appendChild(s);
      d.appendChild(b);
      wrap.appendChild(d);
    });
    return wrap;
  }

  /* ----- Kartu Buat Pesanan ----- */
  function buildOrderCard() {
    var card = make('section', 'order-card');
    card.setAttribute('aria-labelledby', 'order-card-title');
    card.appendChild(make('div', 'order-card__head', icon('i-cart') + '<h3 id="order-card-title">Pesan Layanan</h3>'));
    var tabs = make('div', 'order-tabs');
    [['tunggal', 'Pesanan Tunggal'], ['massal', 'Pesanan Massal'], ['favorit', 'Layanan Favorit']].forEach(function (m, i) {
      var t = make('button', 'order-tab' + (i === 0 ? ' is-active' : ''), '<i></i><span></span>');
      t.type = 'button';
      t.lastChild.textContent = m[1];
      t.addEventListener('click', function () {
        location.hash = 'order';
        setTimeout(function () {
          var r = document.querySelector('input[name="order-mode"][value="' + m[0] + '"]');
          if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
        }, 350);
      });
      tabs.appendChild(t);
    });
    card.appendChild(tabs);

    var grid = make('div', 'cat-grid');
    CATS.forEach(function (c) {
      var b = make('button', 'cat-btn');
      b.type = 'button';
      b.dataset.action = 'filter-category';
      b.dataset.category = c[0];
      b.innerHTML = '<span class="cat-btn__icon">' + (c[2] || icon('i-grid')) + '</span><span></span>';
      b.lastChild.textContent = c[1];
      grid.appendChild(b);
    });
    card.appendChild(grid);

    var cta = make('div', 'order-card__cta');
    var link = make('a', 'btn btn--primary btn--block', 'Lanjut ke Form Pesanan');
    link.href = '#order';
    link.dataset.nav = 'order';
    cta.appendChild(link);
    card.appendChild(cta);
    return card;
  }

  /* ----- Tombol Bantuan melayang ----- */
  function whenAppLayout(fn) {
    if (document.body.dataset.layout === 'app') { fn(); return; }
    var obs = new MutationObserver(function () {
      if (document.body.dataset.layout === 'app') { obs.disconnect(); fn(); }
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-layout'] });
  }

  function buildHelp() {
    if ($('#help')) return;
    var root = make('div', 'help');
    root.id = 'help';

    var bubble = make('div', 'help__bubble',
      '<p>Ada pertanyaan? <strong>BoostAja Assistant</strong> siap membantu, atau hubungi staf.</p>');
    bubble.hidden = true;
    var chat = make('button', 'help__link', 'Tanya sekarang');
    chat.type = 'button';
    chat.addEventListener('click', function () { if (window.BoostAjaSupport) window.BoostAjaSupport.open('ai'); });
    var close = make('button', 'help__close', icon('i-x'));
    close.type = 'button';
    close.setAttribute('aria-label', 'Tutup pesan bantuan');
    bubble.appendChild(chat);
    bubble.appendChild(close);

    var fab = make('button', 'help__fab', icon('i-chat') + '<span>Asisten</span>');
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Buka BoostAja Assistant');
    fab.addEventListener('click', function () { if (window.BoostAjaSupport) window.BoostAjaSupport.open('ai'); });

    root.appendChild(bubble);
    root.appendChild(fab);
    document.body.appendChild(root);

    function seen() { try { return sessionStorage.getItem('bj-help') === '1'; } catch (e) { return false; } }
    function mark() { try { sessionStorage.setItem('bj-help', '1'); } catch (e) { /* abaikan */ } }
    function hide() { bubble.hidden = true; mark(); }
    close.addEventListener('click', hide);

    if (!seen()) {
      whenAppLayout(function () {
        setTimeout(function () {
          bubble.hidden = false;
          setTimeout(hide, 12000);
        }, 2500);
      });
    }
  }

  /* ----- Sinkronisasi saldo dan inisial avatar ----- */
  function mapTitle() {
    var el = $('#page-title');
    if (!el) return;
    var now = el.textContent.trim();
    var to = TITLE_MAP[now];
    if (!to) return;
    el.textContent = to;
    document.title = to + ' - BoostAja.ID';
  }

  // Salin nilai elemen lain (teks atau isi kolom input) ke penanda data-mirror="id-sumber"
  function mirror() {
    var nodes = document.querySelectorAll('[data-mirror]');
    for (var i = 0; i < nodes.length; i++) {
      var src = document.getElementById(nodes[i].getAttribute('data-mirror'));
      if (!src) continue;
      var v = (src.tagName === 'INPUT' ? src.value : src.textContent) || '';
      v = v.trim() || '-';
      if (nodes[i].textContent !== v) nodes[i].textContent = v;
    }
  }

  function sync() {
    mapTitle();
    mirror();
    var bal = $('#balance-amount');
    var chip = $('#topbar-balance');
    if (bal && chip && chip.textContent !== bal.textContent) chip.textContent = bal.textContent;

    var nameEl = $('#user-name');
    var name = nameEl ? nameEl.textContent.trim() : '';
    if (!name || name === 'Pelanggan') return;
    var initial = name.charAt(0).toUpperCase();
    ['avatar-initial', 'profile-initial'].forEach(function (id) {
      var n = document.getElementById(id);
      if (n && n.textContent !== initial) n.textContent = initial;
    });
  }

  function watch() {
    var obs = new MutationObserver(sync);
    ['balance-amount', 'balance-status', 'user-name', 'avatar-initial', 'profile-initial', 'profile-display-name', 'page-title'].forEach(function (id) {
      var n = document.getElementById(id);
      if (n) obs.observe(n, { childList: true, characterData: true, subtree: true });
    });
    sync();
  }

  function init() {
    buildBalanceChip();

    var page = $('#view-dashboard .page');
    var grid = page && $('.grid-balance', page);
    if (grid && !$('.info-list', page)) {
      var info = buildInfo();
      var order = buildOrderCard();
      grid.parentNode.insertBefore(info, grid.nextSibling);
      grid.parentNode.insertBefore(order, info.nextSibling);
    }

    // Panel kategori lama disembunyikan (kodenya tetap ada), diganti kartu Buat Pesanan
    var old = $('#dashboard-categories');
    var oldPanel = old && old.closest('.panel');
    if (oldPanel) oldPanel.hidden = true;

    buildHelp();
    watch();
  }

  try { init(); } catch (err) { console.error('[BoostAja] tema:', err); }
})();


/* ===== Menu profil (dropdown di avatar topbar) ===== */
(function () {
  'use strict';
  if (window.__boostajaMenuLoaded) return;
  window.__boostajaMenuLoaded = true;

  function $(sel, root) { return (root || document).querySelector(sel); }

  function make(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html) n.innerHTML = html;
    return n;
  }

  function icon(id) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  // [alamat, nama rute, ikon, label]
  var ITEMS = [
    ['#profile', 'profile', 'i-user', 'Pengaturan Akun'],
    ['#transactions', 'transactions', 'i-file', 'Mutasi Saldo'],
    ['#orders', 'orders', 'i-clock', 'Riwayat Pesanan'],
    ['#deposit', 'deposit', 'i-wallet', 'Deposit']
  ];

  function init() {
    var avatar = $('.topbar__actions .avatar');
    if (!avatar || $('#profile-menu')) return;

    var menu = make('div', 'profile-menu');
    menu.id = 'profile-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'menu');

    menu.appendChild(make('div', 'profile-menu__head',
      '<span class="avatar profile-menu__avatar"><span id="pm-initial">?</span></span>' +
      '<div class="profile-menu__who"><strong id="pm-name">Pelanggan</strong><small id="pm-mail"></small></div>'));

    ITEMS.forEach(function (it) {
      var a = make('a', 'profile-menu__item', icon(it[2]) + '<span></span>');
      a.href = it[0];
      a.dataset.nav = it[1];
      a.setAttribute('role', 'menuitem');
      a.lastChild.textContent = it[3];
      menu.appendChild(a);
    });

    menu.appendChild(make('div', 'profile-menu__sep'));

    var out = make('button', 'profile-menu__item profile-menu__item--danger', icon('i-logout') + '<span>Keluar</span>');
    out.type = 'button';
    out.dataset.action = 'logout';
    out.setAttribute('role', 'menuitem');
    menu.appendChild(out);
    document.body.appendChild(menu);

    // Avatar menjadi tombol pembuka menu (bukan tautan langsung ke Profil)
    avatar.removeAttribute('href');
    avatar.removeAttribute('data-nav');
    avatar.setAttribute('role', 'button');
    avatar.setAttribute('tabindex', '0');
    avatar.setAttribute('aria-haspopup', 'menu');
    avatar.setAttribute('aria-expanded', 'false');
    avatar.setAttribute('aria-label', 'Menu akun');

    function fill() {
      var nameEl = $('#user-name');
      var name = nameEl ? nameEl.textContent.trim() : '';
      var mailInput = $('#profile-email');
      var mail = mailInput ? mailInput.value : '';
      $('#pm-name').textContent = name || 'Pelanggan';
      $('#pm-mail').textContent = mail;
      $('#pm-initial').textContent = name && name !== 'Pelanggan' ? name.charAt(0).toUpperCase() : '?';
      // Samakan foto avatar (berdasarkan gender) dengan avatar di topbar
      var src = $('.topbar__actions .avatar img.avatar__img');
      var box = $('#pm-initial').parentElement;
      var im = box.querySelector('img.avatar__img');
      if (src) {
        if (!im) { im = document.createElement('img'); im.className = 'avatar__img'; im.alt = ''; box.appendChild(im); }
        if (im.getAttribute('src') !== src.getAttribute('src')) im.setAttribute('src', src.getAttribute('src'));
        box.classList.add('avatar--photo');
      } else {
        if (im) im.remove();
        box.classList.remove('avatar--photo');
      }
    }

    function open() {
      fill();
      menu.hidden = false;
      avatar.setAttribute('aria-expanded', 'true');
    }

    function close() {
      menu.hidden = true;
      avatar.setAttribute('aria-expanded', 'false');
    }

    function toggle() { if (menu.hidden) open(); else close(); }

    avatar.addEventListener('click', function (e) { e.preventDefault(); toggle(); });
    avatar.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });

    document.addEventListener('click', function (e) {
      if (menu.hidden || e.target.closest('.topbar__actions .avatar')) return;
      var inside = e.target.closest('#profile-menu');
      if (!inside || e.target.closest('a, button')) close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) close();
    });

    window.addEventListener('hashchange', close);
  }

  try { init(); } catch (err) { console.error('[BoostAja] menu profil:', err); }
})();