/* BoostAja.ID - BoostAja Assistant (Asisten Virtual Resmi BoostAja.ID)
   Prinsip keamanan:
   - Semua data layanan, harga, dan pesanan diambil dari database lewat akun pelanggan yang sedang login (dibatasi RLS).
     Pelanggan hanya bisa melihat pesanannya sendiri. Asisten TIDAK menulis data apa pun: tidak mengubah harga, saldo,
     atau membuat transaksi. Tombol "Pesan" hanya membuka formulir pemesanan resmi; pelanggan yang mengonfirmasinya.
   - Jawaban umum datang dari Edge Function "support-ai" (kunci AI hanya di server; ada pembatas pemakaian dan
     fallback FAQ). Jika server tidak bisa dihubungi, dipakai FAQ lokal di bawah.
   - Semua teks dari server/database dipasang dengan textContent (tanpa HTML). Tidak ada status/harga yang dikarang. */
(function () {
  'use strict';
  var B = function () { return window.BoostAjaBackend || {}; };
  var UI = function () { return window.BoostAjaUI || {}; };
  var L = function () { return window.BoostAjaLang; };
  var tr = function (s) { return L() ? L().t(s) : s; };
  var lang = function () { return L() ? L().get() : 'id'; };
  var KEY = 'ba_assistant_chat';
  var GREETING = 'Halo! Selamat datang di BoostAja.ID. Ada yang bisa saya bantu hari ini?';
  var root, sheet, listEl, inputEl, sendBtn, chipsEl, humanEl, discEl, tabs = {}, panels = {}, msgs = [], pending = false, lastSend = 0, contacts = null, mode = 'auto', topic = 'lainnya', monCache = null;

  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function load() { try { var v = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.slice(-20).filter(function (m) { return m && typeof m.content === 'string'; }) : []; } catch (e) { return []; } }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-20).map(function (m) { return { role: m.role, content: m.content, human: !!m.human }; }))); } catch (e) { /* abaikan */ } }
  function clean(t) { return String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[*]\s+/gm, '- ').trim(); }
  function rp(n) { return 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0)); }
  function num(n) { return new Intl.NumberFormat('id-ID').format(Number(n) || 0); }
  function norm(s) { return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9\s#.,-]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
  function dur(sec) {
    sec = Number(sec); if (!isFinite(sec) || sec <= 0) return '';
    if (sec < 90) return Math.round(sec) + ' detik';
    if (sec < 5400) return Math.round(sec / 60) + ' menit';
    if (sec < 172800) return Math.round(sec / 3600) + ' jam';
    return Math.round(sec / 86400) + ' hari';
  }

  /* ---------- Kamus maksud pelanggan ---------- */
  var PLAT = {
    tiktok: ['tiktok', 'tik tok', 'tt'], instagram: ['instagram', 'ig', 'insta'], youtube: ['youtube', 'yt', 'you tube'],
    facebook: ['facebook', 'fb'], twitter: ['twitter', 'tweet', 'x twitter'], telegram: ['telegram', 'tele'], spotify: ['spotify'],
    shopee: ['shopee'], whatsapp: ['whatsapp'], threads: ['threads'], soundcloud: ['soundcloud'], website: ['website', 'traffic']
  };
  var PLAT_LABEL = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook', twitter: 'X/Twitter', telegram: 'Telegram', spotify: 'Spotify', shopee: 'Shopee', whatsapp: 'WhatsApp', threads: 'Threads', soundcloud: 'SoundCloud', website: 'Website', lainnya: 'Lainnya' };
  var TYPES = {
    followers: { kw: 'follower', label: 'Followers', w: ['follower', 'followers', 'folower', 'pengikut'] },
    likes: { kw: 'like', label: 'Likes', w: ['like', 'likes'] },
    views: { kw: 'view', label: 'Views', w: ['view', 'views', 'viewers', 'tonton', 'penonton', 'tayangan'] },
    subscribers: { kw: 'subscriber', label: 'Subscribers', w: ['subscriber', 'subscribers', 'subs'] },
    comments: { kw: 'comment', label: 'Komentar', w: ['comment', 'comments', 'komentar', 'komen'] },
    shares: { kw: 'share', label: 'Share', w: ['share', 'shares', 'bagikan'] },
    saves: { kw: 'save', label: 'Save', w: ['save', 'saves', 'simpan'] },
    watch: { kw: 'watch', label: 'Watch Time', w: ['watch time', 'watchtime', 'jam tayang'] },
    members: { kw: 'member', label: 'Members', w: ['member', 'members', 'anggota'] },
    plays: { kw: 'play', label: 'Plays', w: ['play', 'plays', 'putar'] }
  };
  function findPlatform(q) {
    for (var k in PLAT) if (Object.prototype.hasOwnProperty.call(PLAT, k)) for (var i = 0; i < PLAT[k].length; i++) if (q.indexOf(' ' + PLAT[k][i] + ' ') !== -1) return k;
    return '';
  }
  function findType(q) {
    for (var k in TYPES) if (Object.prototype.hasOwnProperty.call(TYPES, k)) for (var i = 0; i < TYPES[k].w.length; i++) if (q.indexOf(' ' + TYPES[k].w[i] + ' ') !== -1) return k;
    return '';
  }
  function parseQty(raw) {
    var re = /(\d+(?:[.,]\d+)*)\s*(k|rb|ribu|jt|juta)?(?![a-z0-9])/gi, m, first = 0;
    var s = String(raw || '').toLowerCase();
    while ((m = re.exec(s))) {
      var t = m[1], unit = m[2] || '', val;
      if (/^\d{1,3}(\.\d{3})+$/.test(t)) val = parseFloat(t.replace(/\./g, ''));
      else val = parseFloat(t.replace(',', '.'));
      if (!isFinite(val)) continue;
      if (unit === 'k' || unit === 'rb' || unit === 'ribu') val *= 1000; else if (unit === 'jt' || unit === 'juta') val *= 1000000;
      val = Math.round(val);
      if (val >= 10 && val <= 1000000000) { if (unit) return val; if (!first) first = val; }
    }
    return first;
  }
  var ORDER_ID = /(?:#|\b)([0-9a-f]{8})(?:-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?\b/i;

  var STATUS_INFO = {
    pending: ['Menunggu', 'Pesanan sudah diterima sistem dan menunggu diproses.'],
    processing: ['Diproses', 'Pesanan sedang disiapkan untuk dikerjakan.'],
    in_progress: ['In Progress', 'Pesanan sedang dikerjakan. Hasil bertambah bertahap sesuai kecepatan layanan.'],
    completed: ['Selesai', 'Pesanan sudah selesai dikerjakan.'],
    partial: ['Partial', 'Sebagian pesanan terpenuhi. Saldo untuk bagian yang tidak terpenuhi dikembalikan otomatis ke saldo akun.'],
    canceled: ['Dibatalkan', 'Pesanan dibatalkan dan saldo dikembalikan sesuai aturan.'],
    cancelled: ['Dibatalkan', 'Pesanan dibatalkan dan saldo dikembalikan sesuai aturan.'],
    failed: ['Gagal', 'Pesanan tidak dapat diproses. Saldo dikembalikan sesuai aturan.']
  };

  /* ---------- FAQ lokal (cadangan bila server asisten tidak tersedia) ---------- */
  var FAQ = [
    { k: ['cara pesan', 'cara memesan', 'cara order', 'bagaimana order', 'buat pesanan', 'mulai order'], t: 'Cara memesan:\n1. Daftar lalu masuk.\n2. Isi saldo di menu Deposit.\n3. Buka Buat Pesanan, pilih kategori dan layanan, isi link/username target dan jumlah.\n4. Centang persetujuan, kirim, lalu pantau di Riwayat Pesanan.\nPastikan akun atau konten target tidak diprivat.' },
    { k: ['deposit', 'isi saldo', 'top up', 'topup', 'tambah saldo'], t: 'Deposit lewat admin dengan kode voucher: menu Deposit > Deposit via Admin, isi nominal (minimal Rp1.000), konfirmasi. Biaya penanganan 0,7% ditambahkan ke total bayar. Kamu mendapat kode deposit; hubungi admin lewat WhatsApp maksimal 1 jam, bayar sesuai arahan admin, lalu tukarkan kode voucher dari admin di menu Tukar Voucher.' },
    { k: ['aturan', 'ketentuan', 'syarat', 'rules'], t: 'Aturan utama: pastikan link benar dan akun/konten tidak diprivat; pesanan yang sudah dikirim tidak bisa diubah atau dibatalkan pelanggan; jangan memesan layanan lain ke link yang sama saat pesanan sebelumnya belum selesai; kecepatan dan drop hanyalah estimasi. Selengkapnya di menu Ketentuan Layanan.' },
    { k: ['refill', 'garansi', 'drop'], t: 'Refill adalah pengisian ulang jika jumlah turun lebih dari 30% sejak status Completed. Hanya untuk layanan berlabel Refill, tidak untuk status Partial, dan dijamin 1x. Klaim lewat tombol Refill di Riwayat Pesanan atau hubungi staf dengan Order ID. Layanan No Refill tidak mendapat refill.' },
    { k: ['referal', 'referral', 'komisi'], t: 'Setiap pelanggan punya kode referal di menu Referal. Komisi 1% dari pesanan teman yang berstatus Selesai, bisa ditukar ke saldo (min Rp1.000) atau ditarik ke e-wallet (min Rp10.000, diproses manual oleh admin).' },
    { k: ['voucher'], t: 'Buka menu Tukar Voucher, masukkan kode, lalu tekan Tukar. Saldo bertambah sesuai nilai voucher. Voucher dari deposit via admin hanya bisa dipakai akun yang membuat deposit itu.' },
    { k: ['receipt', 'bukti transaksi', 'invoice', 'struk'], t: 'Bukti transaksi ada di menu Receipt Saya: kamu bisa mencari nomor invoice, mengunduh PDF, atau membagikannya. Tombol Lihat Receipt juga muncul di Riwayat Pesanan dan Riwayat Transaksi.' },
    { k: ['level', 'hadiah level'], t: 'Level naik berdasarkan total pembelian layanan yang selesai. Setiap naik tingkat (Bronze sampai Sultan) ada hadiah saldo yang bisa ditukar ke saldo akun atau e-wallet. Lihat menu Level Saya.' },
    { k: ['lite', 'lemot', 'lambat', 'ringan'], t: 'Jika website terasa berat, pakai Mode Lite lewat menu (tombol Ganti ke Mode Lite). Tampilan jadi lebih ringan; kamu bisa kembali ke Mode Pro kapan saja.' }
  ];
  function localFaq(q) {
    var n = norm(q);
    for (var i = 0; i < FAQ.length; i++) for (var j = 0; j < FAQ[i].k.length; j++) if (n.indexOf(FAQ[i].k[j]) !== -1) return FAQ[i].t;
    return '';
  }

  /* ---------- Data (hanya baca) ---------- */
  function monitoring() {
    if (monCache && Date.now() - monCache.t < 300000) return monCache.p;
    var p = (UI().loggedIn && UI().loggedIn() && B().siteRpc) ? B().siteRpc('service_monitoring', { p_days: 7 }).then(function (rows) {
      var m = {}; (rows || []).forEach(function (r) { m[String(r.id)] = r; }); return m;
    }).catch(function () { return {}; }) : Promise.resolve({});
    monCache = { t: Date.now(), p: p };
    return p;
  }

  /* ---------- Kartu ---------- */
  function serviceCard(s, qty, mon) {
    var c = h('article', 'sa-card');
    var top = h('div', 'sa-card__top');
    add(top, h('span', 'sa-tag sa-tag--plat', PLAT_LABEL[s.platform] || s.platform));
    if (/no refill/i.test(s.name)) add(top, h('span', 'sa-tag sa-tag--mute', 'No Refill'));
    else if (/refill/i.test(s.name)) add(top, h('span', 'sa-tag sa-tag--ok', 'Refill'));
    add(c, top, h('h5', 'sa-card__name', s.name));
    add(c, h('div', 'sa-card__price', rp(s.price) + ' / 1.000'));
    add(c, h('div', 'sa-card__meta', 'Min ' + num(s.min) + ' • Maks ' + num(s.max)));
    if (qty) {
      if (qty < s.min || qty > s.max) add(c, h('div', 'sa-card__est sa-card__est--warn', 'Jumlah ' + num(qty) + ' di luar batas layanan ini (' + num(s.min) + '-' + num(s.max) + ').'));
      else add(c, h('div', 'sa-card__est', 'Estimasi biaya ' + num(qty) + ' unit: ' + rp(Math.ceil(s.price * qty / 1000))));
    }
    var m = mon && mon[s.id];
    if (m && Number(m.completed) >= 3 && Number(m.avg_seconds) > 0) add(c, h('div', 'sa-card__time', 'Rata-rata selesai sekitar ' + dur(m.avg_seconds) + ' (dari ' + m.completed + ' pesanan selesai, 7 hari terakhir).'));
    if (s.description && s.description.trim() && s.description.trim() !== s.name) add(c, h('p', 'sa-card__desc', s.description.trim().slice(0, 110)));
    var b = h('button', 'sa-btn', 'Pesan Layanan Ini'); b.type = 'button';
    b.addEventListener('click', function () { close(); if (UI().orderService) UI().orderService(s.id); });
    add(c, b);
    return c;
  }
  function orderCard(o) {
    var st = STATUS_INFO[o.status] || [o.status, ''];
    var c = h('article', 'sa-card');
    add(c, h('div', 'sa-card__top', null), h('h5', 'sa-card__name', o.service_name));
    add(c.firstChild, h('span', 'sa-tag sa-tag--plat', '#' + o.id), h('span', 'sa-tag sa-tag--' + (o.status === 'completed' ? 'ok' : (o.status === 'failed' || o.status === 'canceled') ? 'warn' : 'info'), st[0]));
    add(c, h('div', 'sa-card__meta', 'Jumlah ' + num(o.quantity) + ' • ' + rp(o.amount) + ' • ' + new Date(o.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })));
    if (st[1]) add(c, h('p', 'sa-card__desc', st[1]));
    if (['pending', 'processing', 'in_progress', 'completed', 'partial'].indexOf(o.status) !== -1 && o.uuid) {
      var a = h('a', 'sa-link-btn', 'Lihat Receipt'); a.href = '#receipt/order:' + o.uuid; a.addEventListener('click', close); add(c, a);
    }
    return c;
  }

  /* ---------- Staf ---------- */
  function safeNum(v) { return String(v || '').replace(/\D/g, ''); }
  function safeHandle(v) { return String(v || '').replace(/[^A-Za-z0-9._]/g, ''); }
  var TOPICS = { deposit: 'masalah deposit', pesanan: 'kendala pesanan', keluhan: 'keluhan', lainnya: 'pertanyaan lain' };
  function staffLinks(t, orderCode) {
    var c = contacts || {}, out = [];
    var msg = 'Halo admin BoostAja.ID, saya butuh bantuan terkait ' + (TOPICS[t] || TOPICS.lainnya) + '.' + (orderCode ? ' Order ID: ' + orderCode + '.' : '');
    if (safeNum(c.contact_whatsapp)) out.push({ cls: 'wa', label: 'Chat WhatsApp Staf', href: 'https://wa.me/' + safeNum(c.contact_whatsapp) + '?text=' + encodeURIComponent(msg), ext: true });
    if (safeHandle(c.contact_telegram)) out.push({ cls: 'tg', label: 'Telegram', href: 'https://t.me/' + safeHandle(c.contact_telegram), ext: true });
    if (safeHandle(c.contact_instagram)) out.push({ cls: 'ig', label: 'Instagram', href: 'https://ig.me/m/' + safeHandle(c.contact_instagram), ext: true });
    out.push({ cls: 'tk', label: 'Buat Tiket Bantuan', href: '#tickets', ext: false });
    return out;
  }
  function linkEl(l) {
    var a = h('a', 'sa-staff sa-staff--' + l.cls, l.label); a.href = l.href;
    if (l.ext) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } else a.addEventListener('click', close);
    return a;
  }
  function ensureContacts() {
    if (contacts || !B().siteSettings) return Promise.resolve(contacts || {});
    return B().siteSettings().then(function (c) { contacts = c || {}; return contacts; }).catch(function () { contacts = {}; return contacts; });
  }
  function handoff(t, orderCode, intro) {
    return ensureContacts().then(function () {
      return { text: intro || 'Untuk hal ini sebaiknya langsung dibantu staf kami. Pilih saluran yang paling nyaman, dan siapkan Order ID atau kode deposit agar lebih cepat.', staff: staffLinks(t, orderCode), human: true };
    });
  }

  /* ---------- Mesin jawaban ---------- */
  function respondServices(text, q) {
    var plat = findPlatform(q), type = findType(q), qty = parseQty(text);
    if (!plat && !type) return null;
    if (!B().assistantServices) return null;
    if (!type) {
      var chips = Object.keys(TYPES).slice(0, 6).map(function (k) { return { label: TYPES[k].label + ' ' + (PLAT_LABEL[plat] || ''), q: TYPES[k].label.toLowerCase() + ' ' + plat }; });
      return Promise.resolve({ text: 'Kamu butuh layanan ' + PLAT_LABEL[plat] + ' jenis apa? Pilih salah satu, atau ketik langsung (contoh: "5000 followers ' + plat + '").', chips: chips });
    }
    var kw = TYPES[type].kw;
    return Promise.all([
      B().assistantServices({ platform: plat, kw: kw, limit: 3 }),
      B().assistantServices({ platform: plat, kw: kw, refill: true, limit: 3 }),
      monitoring()
    ]).then(function (r) {
      var seen = {}, list = [];
      r[0].concat(r[1]).forEach(function (s) { if (!seen[s.id]) { seen[s.id] = 1; list.push(s); } });
      list = list.slice(0, 4);
      var label = TYPES[type].label + (plat ? ' ' + PLAT_LABEL[plat] : '');
      if (!list.length) return handoff('lainnya', '', 'Saya belum menemukan layanan ' + label + ' yang tersedia saat ini. Lihat daftar lengkap di Katalog, atau tanyakan ke staf.').then(function (m) { m.actions = [{ label: 'Buka Katalog', href: '#catalog' }]; return m; });
      return {
        text: 'Ini layanan ' + label + ' yang tersedia, diurutkan dari harga terendah' + (qty ? ' (estimasi untuk ' + num(qty) + ' unit)' : '') + '. Harga dan batas jumlah diambil langsung dari database BoostAja.ID saat ini.\n\nCatatan: hasil layanan media sosial bersifat estimasi dan tidak ada jaminan pertumbuhan akun tertentu.',
        cards: list.map(function (s) { return serviceCard(s, qty, r[2]); }),
        actions: [{ label: 'Lihat semua di Katalog', href: '#catalog' }]
      };
    });
  }
  function respondOrders(text, q) {
    if (!(UI().loggedIn && UI().loggedIn())) {
      return Promise.resolve({ text: 'Untuk melihat status pesananmu, silakan masuk dulu. Informasi pesanan hanya ditampilkan kepada pemiliknya. Kamu juga bisa memakai halaman Status Pesanan publik dengan Order ID lengkap.', actions: [{ label: 'Masuk', href: '#login' }, { label: 'Status Pesanan Publik', href: '#status' }] });
    }
    var idm = text.match(ORDER_ID), code = idm ? idm[1].toUpperCase() : '';
    if (code && !/[0-9]/.test(code) && !/#/.test(text)) code = '';
    return B().orders().then(function (rows) {
      var list = rows || [];
      if (code) {
        var f = list.filter(function (o) { return String(o.id).toUpperCase() === code; });
        if (!f.length) return { text: 'Saya tidak menemukan pesanan #' + code + ' di akunmu. Periksa lagi Order ID-nya, atau buka Riwayat Pesanan. Bila yakin benar, hubungi staf.', actions: [{ label: 'Riwayat Pesanan', href: '#orders' }], staff: null };
        return { text: 'Ini data pesanan #' + code + ' langsung dari sistem:', cards: f.map(orderCard), actions: [{ label: 'Riwayat Pesanan', href: '#orders' }] };
      }
      if (!list.length) return { text: 'Akunmu belum punya pesanan. Mau mulai memesan?', actions: [{ label: 'Buat Pesanan', href: '#order' }] };
      return { text: 'Ini ' + Math.min(3, list.length) + ' pesanan terbarumu, langsung dari sistem. Ketik Order ID (mis. #' + list[0].id + ') untuk melihat pesanan tertentu.', cards: list.slice(0, 3).map(orderCard), actions: [{ label: 'Semua Riwayat Pesanan', href: '#orders' }] };
    }).catch(function () { return { text: 'Maaf, data pesanan belum bisa dimuat sekarang. Coba lagi sebentar atau buka Riwayat Pesanan.', actions: [{ label: 'Riwayat Pesanan', href: '#orders' }] }; });
  }
  function respondDisruption() {
    var logged = UI().loggedIn && UI().loggedIn();
    return Promise.all([
      B().assistantFlagged ? B().assistantFlagged().catch(function () { return []; }) : [],
      logged && B().siteRpc ? B().siteRpc('list_service_updates', { p_limit: 40 }).catch(function () { return []; }) : [],
      monitoring()
    ]).then(function (r) {
      var lines = [], flagged = r[0] || [], upd = r[1] || [], mon = r[2] || {};
      var since = Date.now() - 3 * 86400000;
      var off = upd.filter(function (u) { return u.kind === 'deactivated' && new Date(u.created_at).getTime() > since; }).slice(0, 5);
      var bad = Object.keys(mon).map(function (k) { return mon[k]; }).filter(function (m) { return Number(m.orders) >= 5 && (Number(m.failed) / Number(m.orders)) >= 0.4; }).slice(0, 5);
      if (off.length) { lines.push('Dinonaktifkan sementara (3 hari terakhir):'); off.forEach(function (u) { lines.push('- ' + u.service_name); }); }
      if (flagged.length) { lines.push('Ditandai gangguan oleh admin pada namanya:'); flagged.slice(0, 5).forEach(function (s) { lines.push('- ' + s.name); }); }
      if (bad.length) { lines.push('Tingkat gagal/batal tinggi (>=40%) dalam 7 hari terakhir:'); bad.forEach(function (m) { lines.push('- ' + m.name + ' (' + m.failed + ' dari ' + m.orders + ' pesanan)'); }); }
      if (!lines.length) return { text: 'Berdasarkan data yang tersedia saat ini, saya tidak menemukan layanan yang ditandai gangguan, baru dinonaktifkan, atau punya tingkat gagal tinggi. Jika pesananmu bermasalah, saya bisa mengeceknya atau menghubungkanmu ke staf.', actions: [{ label: 'Pembaruan Layanan', href: '#updates' }, { label: 'Monitoring Layanan', href: '#monitoring' }] };
      return { text: 'Informasi layanan yang perlu diperhatikan (berdasarkan data sistem saat ini):\n' + lines.join('\n') + '\n\nIni bukan jaminan kondisi layanan lain. Untuk kendala pesananmu, hubungi staf.', actions: [{ label: 'Pembaruan Layanan', href: '#updates' }, { label: 'Monitoring Layanan', href: '#monitoring' }] };
    });
  }
  function respondGlossary(q) {
    for (var k in STATUS_INFO) if (Object.prototype.hasOwnProperty.call(STATUS_INFO, k) && k !== 'cancelled') {
      var words = [k.replace('_', ' '), STATUS_INFO[k][0].toLowerCase()];
      for (var i = 0; i < words.length; i++) if (q.indexOf(' ' + words[i] + ' ') !== -1) return { text: 'Status "' + STATUS_INFO[k][0] + '": ' + STATUS_INFO[k][1] };
    }
    return null;
  }

  function route(text) {
    var q = norm(text);
    if (/^ (halo|hai|hi|hello|hallo|pagi|siang|sore|malam|assalamualaikum|permisi|p) $/.test(q) || /^ (selamat (pagi|siang|sore|malam)) $/.test(q))
      return Promise.resolve({ text: GREETING });
    if (/(keluhan|komplain|complain|kecewa|penipuan|lapor|protes)/.test(q)) return handoff('keluhan', '', 'Mohon maaf atas ketidaknyamanannya. Keluhan sebaiknya disampaikan langsung ke staf agar ditangani dengan benar. Sertakan Order ID atau kode deposit bila ada.');
    var dep = /(deposit|saldo|voucher|bayar|transfer|top ?up|qris)/.test(q), prob = /(belum|tidak|gagal|hilang|masalah|kendala|error|salah|nyangkut|ga |gak |nggak)/.test(q);
    if (dep && prob) return handoff('deposit', '', 'Untuk masalah deposit, staf perlu mengecek pembayaranmu langsung. Siapkan kode deposit (DEP-XXXXXX) dan bukti pembayaran, jangan bayar ke tujuan selain yang diberikan admin resmi.');
    var ord = /(pesanan|order|orderan)/.test(q);
    var idm = text.match(ORDER_ID);
    if (ord && prob) return respondOrders(text, q).then(function (m) {
      return handoff('pesanan', idm ? idm[1].toUpperCase() : '', 'Jika status di atas belum sesuai atau pesanan bermasalah, staf bisa membantu mengecek. Siapkan Order ID.').then(function (h2) { m.staff = h2.staff; m.human = true; m.text += '\n\n' + h2.text; return m; });
    });
    if ((ord && /\b(status|cek|lacak|track|saya|riwayat|terakhir|mana)\b|pesananku|orderku/.test(q)) || (idm && (ord || /#/.test(text)))) return respondOrders(text, q);
    var gl = /(arti|maksud|apa itu|artinya)/.test(q) ? respondGlossary(q) : null;
    if (gl) return Promise.resolve(gl);
    if (/\b(gangguan|maintenance|bermasalah|down|error)\b|layanan (mati|off|nonaktif|tidak jalan)/.test(q) && !ord) return respondDisruption();
    if (/(hubungi|bicara|chat).*(staf|admin|cs|manusia|petugas)|live chat|customer service/.test(q)) return handoff('lainnya', '', 'Baik, ini saluran untuk menghubungi staf kami:');
    var sv = respondServices(text, q);
    if (sv) return sv;
    if (/(rekomendasi|rekomendasikan|saran|layanan apa|murah|termurah|estimasi|berapa harga|harga)/.test(q) && !findPlatform(q))
      return Promise.resolve({ text: 'Boleh. Kamu ingin layanan untuk platform apa? Pilih salah satu atau ketik kebutuhanmu, misalnya "5000 followers instagram".', chips: ['TikTok', 'Instagram', 'YouTube', 'Facebook', 'Telegram', 'Spotify'].map(function (p) { return { label: p, q: 'rekomendasi layanan ' + p.toLowerCase() }; }) });
    return null;
  }

  function aiAnswer(text) {
    var payload = msgs.filter(function (m) { return m.role === 'user' || m.role === 'assistant'; }).slice(-8).map(function (m) { return { role: m.role, content: m.content }; });
    if (!B().supportAi) return Promise.reject({ code: 'AI_NOT_CONFIGURED' });
    return B().supportAi(payload, lang()).then(function (r) {
      return { text: clean(r.reply), human: !!r.human };
    });
  }

  /* ---------- Tampilan ---------- */
  function renderMsg(m, live) {
    var row = h('div', 'sp-msg sp-msg--' + (m.role === 'user' ? 'me' : 'bot') + (live ? ' sp-msg--in' : ''));
    if (m.role !== 'user') add(row, h('span', 'sp-avatar'));
    var col = h('div', 'sp-col');
    if (m.content) add(col, add(h('div', 'sp-bubble'), (function () { var s = h('span'); s.textContent = m.content; return s; })()));
    (m.cards || []).forEach(function (c) { add(col, c); });
    if (m.staff && m.staff.length) { var box = h('div', 'sa-staffbox'); m.staff.forEach(function (l) { add(box, linkEl(l)); }); add(col, box); }
    if (m.actions && m.actions.length) {
      var ac = h('div', 'sa-actions');
      m.actions.forEach(function (a) { var el = h('a', 'sa-link-btn', a.label); el.href = a.href; el.addEventListener('click', close); add(ac, el); });
      add(col, ac);
    }
    if (m.chips && m.chips.length) {
      var cr = h('div', 'sa-qr');
      m.chips.forEach(function (c) { var q = typeof c === 'string' ? c : c.q, lb = typeof c === 'string' ? c : c.label; var b = h('button', 'sp__chip', lb); b.type = 'button'; b.addEventListener('click', function () { ask(q); }); add(cr, b); });
      add(col, cr);
    }
    if (m.human && !m.staff) { var hb = h('button', 'sp-handoff', tr('Hubungi Staf')); hb.type = 'button'; hb.addEventListener('click', function () { show('human'); }); add(col, hb); }
    add(row, col);
    listEl.appendChild(row);
    listEl.scrollTop = listEl.scrollHeight;
    return row;
  }
  function renderAll() {
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
    renderMsg({ role: 'assistant', content: tr(GREETING) });
    msgs.forEach(function (m) { renderMsg(m); });
    chipsEl.hidden = false;
  }
  function typing() {
    var row = h('div', 'sp-msg sp-msg--bot sp-typing'); add(row, h('span', 'sp-avatar'));
    var b = h('div', 'sp-bubble'); add(b, h('i'), h('i'), h('i')); add(row, b);
    listEl.appendChild(row); listEl.scrollTop = listEl.scrollHeight; return row;
  }
  function push(role, content, extra) {
    var m = { role: role, content: content };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) m[k] = extra[k];
    msgs.push(m); save(); return m;
  }
  function ask(text) {
    text = String(text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300);
    var now = Date.now();
    if (!text || pending || now - lastSend < 700) return;
    lastSend = now;
    show('ai');
    var um = push('user', text); renderMsg(um, true);
    inputEl.value = ''; pending = true; sendBtn.disabled = true;
    var t = typing(), started = Date.now();
    var work;
    try { work = route(text); } catch (e) { work = null; }
    Promise.resolve(work).then(function (m) {
      if (m) return m;
      return aiAnswer(text).catch(function (e) {
        var fb = localFaq(text);
        if (fb) return { text: fb };
        return handoff('lainnya', '', (e && e.code === 'RATE_LIMIT' && e.message) ? e.message : 'Maaf, saya belum bisa menjawab itu sekarang. Staf kami siap membantu:');
      });
    }).catch(function () {
      return { text: 'Maaf, terjadi kendala. Coba lagi sebentar atau hubungi staf.', human: true };
    }).then(function (m) {
      var wait = Math.max(0, 450 - (Date.now() - started));
      return new Promise(function (r) { setTimeout(function () { r(m); }, wait); });
    }).then(function (m) {
      t.remove();
      var rec = push('assistant', m.text || '', { human: !!m.human });
      rec.cards = m.cards; rec.staff = m.staff; rec.actions = m.actions; rec.chips = m.chips;
      renderMsg(rec, true);
    }).then(function () { pending = false; sendBtn.disabled = false; try { inputEl.focus(); } catch (e) { /* abaikan */ } });
  }

  function renderHuman() {
    while (humanEl.firstChild) humanEl.removeChild(humanEl.firstChild);
    var card = h('div', 'sp-card');
    add(card, h('div', 'sp-card__ic', '☎'), h('h4', null, tr('Hubungi Staf BoostAja.ID')),
      h('p', null, tr('Pilih topik agar pesan ke staf sudah terisi. Siapkan Order ID atau kode deposit agar lebih cepat dibantu.')));
    var tp = h('div', 'sa-topics');
    Object.keys(TOPICS).forEach(function (k) {
      var b = h('button', 'sp__chip' + (k === topic ? ' is-on' : ''), TOPICS[k].charAt(0).toUpperCase() + TOPICS[k].slice(1)); b.type = 'button';
      b.addEventListener('click', function () { topic = k; renderHuman(); });
      add(tp, b);
    });
    add(card, tp);
    var links = staffLinks(topic, '');
    if (!contacts) add(card, h('p', 'sp-note', tr('Memuat...')));
    links.forEach(function (l) { if (contacts || !l.ext) add(card, linkEl(l)); });
    add(humanEl, card);
  }

  function show(which) {
    ['ai', 'human'].forEach(function (k) {
      var on = k === which;
      tabs[k].classList.toggle('is-active', on); tabs[k].setAttribute('aria-selected', on ? 'true' : 'false');
      panels[k].hidden = !on;
    });
    if (which === 'human') { renderHuman(); ensureContacts().then(renderHuman); } else setTimeout(function () { try { inputEl.focus(); } catch (e) { /* abaikan */ } }, 60);
  }
  function open(tab) {
    build();
    root.hidden = false; document.body.classList.add('sp-open');
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('is-open'); }); });
    show(tab === 'human' ? 'human' : 'ai');
  }
  function close() {
    if (!root) return;
    root.classList.remove('is-open'); document.body.classList.remove('sp-open');
    setTimeout(function () { if (!root.classList.contains('is-open')) root.hidden = true; }, 280);
  }

  var CHIPS = [
    ['Rekomendasi layanan', 'rekomendasi layanan'], ['Estimasi harga', 'estimasi harga'], ['Cara memesan', 'Bagaimana cara memesan layanan?'],
    ['Cara deposit', 'Bagaimana cara deposit saldo?'], ['Aturan pemesanan', 'Apa saja aturan pemesanan?'], ['Cek pesanan saya', 'cek status pesanan saya'],
    ['Info gangguan', 'apakah ada gangguan layanan?'], ['Hubungi staf', 'hubungi staf']
  ];
  function build() {
    if (root) return;
    msgs = load();
    root = h('div', 'sp'); root.hidden = true; root.id = 'support';
    var back = h('div', 'sp__backdrop'); back.addEventListener('click', close);
    sheet = h('div', 'sp__sheet'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'BoostAja Assistant');
    var head = h('div', 'sp__head');
    var logo = h('span', 'sp__logo'); var img = document.createElement('img'); img.src = '/assets/logo-mark-96.webp?v=3'; img.alt = ''; img.width = 40; img.height = 40; add(logo, img, h('i', 'sp__dot'));
    var ti = h('div', 'sp__title'); add(ti, h('b', null, 'BoostAja Assistant'), h('small', null, tr('Asisten Virtual Resmi BoostAja.ID'))); add(head, logo, ti);
    var x = h('button', 'sp__x', '×'); x.type = 'button'; x.setAttribute('aria-label', tr('Tutup')); x.addEventListener('click', close); add(head, x);
    var tb = h('div', 'sp__tabs'); tb.setAttribute('role', 'tablist');
    [['ai', 'Asisten'], ['human', 'Hubungi Staf']].forEach(function (t) {
      var b = h('button', 'sp__tab', tr(t[1])); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(t[0]); }); tabs[t[0]] = b; add(tb, b);
    });
    var pa = h('div', 'sp__panel sp__panel--ai'); panels.ai = pa;
    listEl = h('div', 'sp__list'); listEl.setAttribute('aria-live', 'polite'); listEl.setAttribute('role', 'log');
    chipsEl = h('div', 'sp__chips');
    CHIPS.forEach(function (c) { var b = h('button', 'sp__chip', tr(c[0])); b.type = 'button'; b.addEventListener('click', function () { ask(c[1]); }); add(chipsEl, b); });
    var form = h('form', 'sp__form');
    inputEl = h('input'); inputEl.type = 'text'; inputEl.maxLength = 300; inputEl.autocomplete = 'off'; inputEl.placeholder = tr('Tulis pertanyaan Anda...'); inputEl.setAttribute('aria-label', tr('Tulis pertanyaan Anda...'));
    sendBtn = h('button', 'sp__send', '➤'); sendBtn.type = 'submit'; sendBtn.setAttribute('aria-label', tr('Kirim'));
    add(form, inputEl, sendBtn);
    form.addEventListener('submit', function (e) { e.preventDefault(); ask(inputEl.value); });
    discEl = h('p', 'sp__disc', tr('Jawaban bisa keliru dan tidak menjamin hasil. Jangan kirim password, OTP, atau API key.'));
    add(pa, listEl, chipsEl, form, discEl);
    var ph = h('div', 'sp__panel sp__panel--human'); panels.human = ph; humanEl = h('div', 'sp__human'); add(ph, humanEl);
    add(sheet, head, tb, pa, ph); add(root, back, sheet); document.body.appendChild(root);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root && !root.hidden) close(); });
    window.addEventListener('ba:lang', function () { if (root) { renderAll(); renderHuman(); inputEl.placeholder = tr('Tulis pertanyaan Anda...'); } });
    renderAll();
  }

  window.BoostAjaSupport = { open: open, close: close, _route: route, _parseQty: parseQty };
})();
