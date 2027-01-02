/* BoostAja.ID - halaman tambahan: Kontak, Ketentuan, FAQ, Status Pesanan, Pembaruan, Monitoring,
   Blog, Tiket, Voucher + panel admin (Tiket, Voucher, Blog).
   Semua data dari database lewat RPC/RLS. Teks dari pengguna SELALU dipasang dengan textContent (tanpa HTML). */
(function () {
  'use strict';

  var WA = 'https://wa.me/6289674334587';
  var UI = function () { return window.BoostAjaUI || {}; };
  var B = function () { return window.BoostAjaBackend || {}; };

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function rp(n) { return 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0)); }
  function dt(v) {
    if (!v) return '-';
    var d = new Date(v);
    return isNaN(d) ? '-' : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function dur(sec) {
    sec = Number(sec);
    if (!isFinite(sec) || sec <= 0) return '-';
    if (sec < 90) return Math.round(sec) + ' detik';
    if (sec < 5400) return Math.round(sec / 60) + ' menit';
    if (sec < 172800) return Math.round(sec / 3600) + ' jam';
    return Math.round(sec / 86400) + ' hari';
  }
  function err(e, title) {
    var u = UI();
    if (u.Toast) u.Toast.error(title || 'Gagal', (e && e.message) || 'Coba lagi.');
  }
  function ok(t, m) { var u = UI(); if (u.Toast) u.Toast.success(t, m); }
  function field(label, control, id, hint) {
    var f = h('div', 'field');
    var l = h('label', null, label);
    if (id) { l.setAttribute('for', id); control.id = id; }
    add(f, l, control);
    if (hint) add(f, h('small', 'muted', hint));
    return f;
  }
  function input(type, max, ph) {
    var i = document.createElement('input');
    i.type = type;
    if (max) i.maxLength = max;
    if (ph) i.placeholder = ph;
    i.autocomplete = 'off';
    return i;
  }
  function area(max, rows, ph) {
    var t = document.createElement('textarea');
    t.maxLength = max; t.rows = rows || 5;
    if (ph) t.placeholder = ph;
    return t;
  }
  function btn(text, cls, fn) {
    var b = h('button', 'btn ' + (cls || 'btn--primary'), text);
    b.type = 'button';
    if (fn) b.addEventListener('click', fn);
    return b;
  }
  function badge(text, kind) { return h('span', 'hl-badge hl-badge--' + (kind || 'info'), text); }
  function empty(title, text) {
    var d = h('div', 'empty-state');
    add(d, h('h4', null, title), h('p', null, text));
    return d;
  }
  function busy(root, text) { clr(root); add(root, h('p', 'muted hl-loading', text || 'Memuat...')); }
  function sub() { return (BA_HASH() || '').replace(/^#/, '').split('/').slice(1).join('/').split('?')[0]; }

  var views = {};
  function makeView(name, title, subtitle, withRefresh) {
    var sec = h('section', 'view');
    sec.id = 'view-' + name;
    sec.dataset.view = name;
    sec.hidden = true;
    var page = h('div', 'page container-app hl-page');
    var head = h('div', 'page__head');
    var left = h('div');
    add(left, h('h2', 'page__title', title), h('p', 'page__sub', subtitle));
    add(head, left);
    if (withRefresh) add(head, btn('Muat Ulang', 'btn--ghost btn--sm', function () { render(name); }));
    var body = h('div', 'hl-body');
    add(page, head, body);
    sec.appendChild(page);
    views[name] = { sec: sec, body: body, sub: left.querySelector('.page__sub'), title: left.querySelector('.page__title') };
    return views[name];
  }

  /* ---------------- TEKS STATIS ---------------- */
  var FAQ = [
    ['Berapa lama pesanan diproses?', 'Pesanan diteruskan ke sistem begitu dibuat. Waktu selesai berbeda tiap layanan; perkiraan rata-rata bisa dilihat di halaman Monitoring.'],
    ['Apa arti status pesanan?', 'Menunggu: baru dibuat. Diproses / In Progress: sedang dikerjakan. Selesai: tuntas. Partial: sebagian terkirim, sisa saldo otomatis dikembalikan (99%). Gagal/Dibatalkan: saldo otomatis dikembalikan (99%).'],
    ['Apakah saldo dikembalikan jika pesanan gagal?', 'Ya. Pesanan yang gagal (error), dibatalkan, atau partial dikembalikan otomatis ke saldo sebesar 99% dari bagian yang tidak terkirim; 1% menjadi biaya penanganan. Contoh: pesan Rp10.000, yang masuk Rp5.000, maka Rp4.950 kembali ke saldo. Tidak perlu mengajukan apa pun.'],
    ['Apa itu partial?', 'Partial berarti sebagian pesanan sudah masuk, sisanya tidak bisa dikerjakan. Bagian yang sudah masuk tetap dihitung, bagian yang tidak masuk dikembalikan ke saldo sebesar 99% (1% biaya).'],
    ['Bagaimana cara membatalkan pesanan?', 'Buka menu Pesanan lalu tekan Batalkan pada pesanan berstatus Menunggu, Diproses, atau In Progress. Saldo dikembalikan 99% dari harga pesanan (1% biaya pembatalan). Bagian yang sudah terkirim tidak dikembalikan, dan pembatalan tidak bisa diulang atau dibatalkan lagi.'],
    ['Kenapa tidak boleh order link yang sama berulang kali?', 'Sistem anti double order menahan pesanan ke target yang sama selama pesanan sebelumnya belum selesai, agar jumlah tidak berlipat dan garansi tidak hangus.'],
    ['Bagaimana cara isi saldo?', 'Buka menu Deposit, masukkan nominal (minimal Rp1.000), lalu konfirmasi. Kamu mendapat kode deposit dan halaman panduan; hubungi admin lewat WhatsApp (tombol sudah terisi otomatis) maksimal 1 jam setelahnya. Biaya penanganan 0,7% ditambahkan ke total bayar. Setelah pembayaran dicek, admin mengirim kode voucher yang kamu tukar di menu Tukar Voucher, dan saldo masuk 100% sesuai nominal.'],
    ['Apa itu refill?', 'Pengisian ulang jika jumlah turun pada layanan yang bergaransi. Syarat lengkap ada di halaman Buat Pesanan bagian Ketentuan Refill.'],
    ['Bagaimana cara memakai voucher?', 'Buka menu Tukar Voucher, masukkan kode, lalu tekan Tukar. Nominal langsung masuk ke saldo. Satu voucher hanya bisa dipakai sekali per akun.'],
    ['Saya salah memasukkan link/username, bagaimana?', 'Pesanan yang sudah berjalan tidak bisa diubah. Pastikan target benar dan akun tidak private sebelum memesan. Jika ragu, hubungi kami lewat tiket sebelum memesan.'],
    ['Saya butuh bantuan, ke mana?', 'Buat tiket di menu Tiket Bantuan, atau chat WhatsApp kami. Sertakan Order ID agar cepat dibantu.']
  ];
  var TERMS = [
    ['Penggunaan layanan', 'BoostAja.ID menyediakan layanan pemasaran media sosial. Dengan memesan, kamu menyatakan bertanggung jawab atas target yang dimasukkan dan setuju mengikuti ketentuan ini.'],
    ['Target pesanan', 'Pastikan link atau username benar dan akun tidak diprivat selama pesanan berjalan. Kesalahan target dari pihak pelanggan tidak bisa dikembalikan jika pesanan sudah diproses.'],
    ['Saldo dan deposit', 'Saldo dipakai untuk membeli layanan dan tidak dapat diuangkan kembali. Deposit minimal Rp1.000 dengan biaya layanan 0,7% yang ditambahkan ke tagihan. Saldo bertambah hanya setelah pembayaran terkonfirmasi.'],
    ['Pengembalian dana', 'Pesanan gagal, dibatalkan, atau partial dikembalikan otomatis ke saldo sebesar 99% dari bagian yang tidak terkirim. 1% adalah biaya penanganan.'],
    ['Anti double order', 'Satu target tidak bisa dipesan lagi pada layanan yang sama selama pesanan sebelumnya belum selesai. Jangan membuat pesanan ganda lewat jalur lain karena dapat menghanguskan garansi.'],
    ['Refill dan garansi', 'Garansi hanya berlaku pada layanan yang mencantumkannya, selama masa garansi, dan mengikuti Ketentuan Refill di halaman Buat Pesanan. Layanan berlabel No Refill tidak bergaransi.'],
    ['Hasil layanan', 'Kecepatan dan kestabilan dapat berubah mengikuti kebijakan platform. Kami tidak menjamin hasil yang bergantung pada pihak ketiga di luar kendali kami.'],
    ['Akun dan keamanan', 'Jaga kerahasiaan password. Kami dapat menonaktifkan akun yang menyalahgunakan layanan, mencoba curang pada voucher/deposit, atau melanggar hukum.'],
    ['Perubahan ketentuan', 'Ketentuan dan harga dapat berubah sewaktu-waktu. Perubahan harga layanan tampil di halaman Pembaruan.']
  ];


  var PRIVACY = [
    ['Siapa kami', 'BoostAja.ID adalah layanan online yang dikelola secara perorangan. Pertanyaan tentang data pribadi bisa dikirim lewat halaman Kontak Kami atau Tiket Bantuan.'],
    ['Data yang kami kumpulkan', 'Data akun (email, nama, username, dan nomor telepon bila kamu isi). Jika masuk dengan Google, kami menerima email dan nama dari akun Google-mu; kami tidak melihat password Google. Data pesanan (layanan, link atau username target, jumlah). Data saldo (riwayat deposit, pemakaian, dan pengembalian dana) serta bukti pembayaran bila kamu unggah. Isi tiket dan pesan bantuan. Data teknis dasar (jenis perangkat dan browser) untuk keamanan dan mencegah penyalahgunaan.'],
    ['Untuk apa data dipakai', 'Menjalankan akun dan pesananmu, memproses deposit dan pengembalian dana, membalas bantuan, mencegah penipuan dan penyalahgunaan, serta memenuhi kewajiban hukum.'],
    ['Persetujuan', 'Dengan mendaftar dan mencentang persetujuan pada formulir pendaftaran, kamu menyetujui pemrosesan data sesuai kebijakan ini. Kamu bisa menarik persetujuan kapan saja dengan menghubungi kami; akun dan layanan yang bergantung pada data tersebut tidak bisa dilanjutkan setelah itu.'],
    ['Dengan siapa data dibagikan', 'Kami tidak menjual data pribadimu. Data dibagikan terbatas kepada: (1) penyedia layanan pihak ketiga yang mengerjakan pesananmu, hanya data yang diperlukan seperti link atau username target dan jumlah pesanan; (2) penyedia infrastruktur untuk penyimpanan data dan login; (3) pihak berwenang bila diwajibkan oleh hukum.'],
    ['Berapa lama data disimpan', 'Data akun disimpan selama akunmu aktif. Catatan transaksi disimpan hingga 2 tahun setelah akun dihapus untuk penyelesaian sengketa dan pembukuan, lalu dihapus atau dianonimkan.'],
    ['Keamanan', 'Akses ke data dibatasi per akun dan per peran di sisi server. Password dikelola sistem autentikasi dan tidak kami simpan sebagai teks biasa. Tidak ada sistem yang bebas risiko sepenuhnya, jadi jaga kerahasiaan password dan jangan bagikan kode OTP kepada siapa pun.'],
    ['Hakmu atas data', 'Kamu berhak meminta akses, perbaikan, penghapusan, pembatasan, atau menolak pemrosesan data pribadimu, sesuai UU Perlindungan Data Pribadi. Ajukan lewat Tiket Bantuan atau Kontak Kami. Kami berusaha menjawab dalam 14 hari. Penghapusan tidak berlaku untuk data yang wajib kami simpan menurut hukum atau untuk menyelesaikan sengketa yang sedang berjalan.'],
    ['Usia pengguna', 'Layanan ditujukan untuk pengguna berusia 17 tahun ke atas.'],
    ['Perubahan kebijakan', 'Kebijakan ini dapat diperbarui. Versi terbaru selalu ada di halaman ini. Berlaku sejak 2 Januari 2027.']
  ];
  var DISCLAIMER = [
    ['Tidak ada jaminan hasil permanen', 'Angka followers, likes, views, atau subscribers bisa turun setelah pesanan selesai. Hanya layanan yang mencantumkan garansi yang bisa diisi ulang (refill), selama masa garansi dan sesuai Ketentuan Refill. Layanan berlabel No Refill tidak bergaransi.'],
    ['Risiko terhadap akun', 'Platform seperti Instagram, TikTok, Facebook, dan YouTube dapat mengubah aturan kapan saja. Penggunaan layanan peningkatan metrik dapat berisiko terhadap akunmu, termasuk pembatasan atau penangguhan oleh platform. Risiko ini ditanggung pengguna.'],
    ['Tidak berafiliasi dengan platform', 'BoostAja.ID tidak berafiliasi dengan, disponsori, atau didukung oleh platform media sosial mana pun. Semua nama platform adalah milik pemiliknya masing-masing.'],
    ['Tanggung jawab target', 'Pastikan link atau username benar dan akun tidak diprivat selama pesanan berjalan. Kesalahan target tidak dapat dikembalikan bila pesanan sudah diproses. Dilarang memesan untuk konten yang melanggar hukum.'],
    ['Layanan nokos (nomor verifikasi)', 'Nomor bersifat sementara untuk menerima kode verifikasi (OTP) satu kali dan tidak bisa dipakai ulang setelah masa berlaku habis. Ketersediaan nomor tergantung stok penyedia dan bisa kosong sewaktu-waktu. Jika kode tidak masuk dalam batas waktu, saldo dikembalikan sesuai ketentuan di halaman Beli Nomor. Dilarang memakai nomor untuk penipuan, penyalahgunaan akun orang lain, atau kegiatan yang melanggar hukum; kamu bertanggung jawab atas pemakaiannya.'],
    ['Batas tanggung jawab', 'Tanggung jawab kami terbatas pada nilai pesanan yang bermasalah, dan diselesaikan lewat pengembalian saldo atau refill sesuai ketentuan. Kami tidak bertanggung jawab atas kerugian tidak langsung, termasuk hilangnya peluang atau pendapatan.']
  ];

  /* ---------------- HALAMAN PUBLIK ---------------- */
  function renderContact(v) {
    busy(v.body);
    B().siteSettings().then(function (c) {
      clr(v.body);
      var g = h('div', 'hl-cards');
      function card(title, text, linkText, href, internal) {
        var d = h('div', 'card hl-card');
        add(d, h('h4', null, title), h('p', 'muted', text));
        if (href) {
          var a = h('a', 'btn btn--ghost btn--sm', linkText);
          a.href = href;
          if (!internal) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          add(d, a);
        }
        return d;
      }
      add(g, card('Tiket Bantuan', 'Cara paling rapi untuk pertanyaan pesanan atau deposit. Masuk dulu untuk membuat tiket.', 'Buka Tiket', '#tickets', true));
      if (c.contact_whatsapp) add(g, card('WhatsApp', 'Chat langsung dengan admin. +' + c.contact_whatsapp, 'Chat WhatsApp', 'https://wa.me/' + encodeURIComponent(c.contact_whatsapp)));
      if (c.contact_telegram) add(g, card('Telegram', '@' + c.contact_telegram, 'Buka Telegram', 'https://t.me/' + encodeURIComponent(c.contact_telegram)));
      if (c.contact_instagram) add(g, card('Instagram', '@' + c.contact_instagram, 'Buka Instagram', 'https://instagram.com/' + encodeURIComponent(c.contact_instagram)));
      if (c.contact_email) add(g, card('Email', c.contact_email, 'Kirim Email', 'mailto:' + c.contact_email));
      if (c.contact_address) add(g, card('Alamat', c.contact_address));
      add(v.body, g);
    }).catch(function (e) { clr(v.body); err(e, 'Kontak gagal dimuat'); });
  }
  function renderTerms(v) {
    clr(v.body);
    var c = h('div', 'card hl-prose');
    TERMS.forEach(function (t, i) { add(c, h('h4', null, (i + 1) + '. ' + t[0]), h('p', null, t[1])); });
    add(v.body, c);
  }
  function renderProse(v, list, note) {
    clr(v.body);
    var c = h('div', 'card hl-prose');
    list.forEach(function (t, i) { add(c, h('h4', null, (i + 1) + '. ' + t[0]), h('p', null, t[1])); });
    if (note) { var a = h('a', 'btn btn--ghost btn--sm', 'Hubungi kami'); a.href = '#contact'; add(c, a); }
    add(v.body, c);
  }
  function renderPrivacy(v) { renderProse(v, PRIVACY, true); }
  function renderDisclaimer(v) { renderProse(v, DISCLAIMER, true); }
  function renderSistem(v) {
    busy(v.body);
    B().siteRpc('public_system_status', {}).then(function (r) {
      clr(v.body);
      var ok = r.status === 'normal';
      var top = h('div', 'card hl-card');
      add(top, add(h('div', 'hl-row__top'), h('strong', null, ok ? 'Semua berjalan normal' : 'Sedang ada gangguan'), badge(ok ? 'Normal' : 'Terganggu', ok ? 'ok' : 'warn')));
      add(top, h('p', 'muted', ok ? 'Pesanan diproses seperti biasa.' : 'Sebagian pesanan mungkin tertunda. Tim sedang memeriksa. Saldo pesanan yang gagal dikembalikan otomatis.'));
      add(v.body, top);
      var g = h('div', 'hl-cards');
      function item(title, text, kind) { var d = h('div', 'card hl-card'); add(d, add(h('div', 'hl-row__top'), h('strong', null, title), badge(text, kind))); return d; }
      add(g, item('Deposit QRIS', r.deposit_qris_aktif ? 'Aktif' : 'Nonaktif', r.deposit_qris_aktif ? 'ok' : 'warn'));
      add(g, item('Beli Nomor (nokos)', r.nokos_aktif ? 'Aktif' : 'Nonaktif', r.nokos_aktif ? 'ok' : 'warn'));
      var fin = Number(r.finished_24h) || 0;
      var sr = h('div', 'card hl-card');
      add(sr, h('strong', null, 'Pesanan 24 jam terakhir'));
      add(sr, h('p', 'muted', (Number(r.orders_24h) || 0) + ' pesanan masuk. ' + (fin ? 'Dari ' + fin + ' yang sudah selesai diproses, ' + r.success_pct + '% berhasil.' : 'Belum ada yang selesai diproses, jadi persentase belum bisa dihitung.')));
      add(g, sr);
      add(v.body, g);
      add(v.body, h('p', 'muted', 'Diperbarui ' + new Date(r.updated_at).toLocaleString('id-ID') + '. Punya kendala? Buat tiket di menu Tiket Bantuan atau lihat halaman Kontak Kami.'));
    }).catch(function (e) { clr(v.body); err(e, 'Status sistem gagal dimuat'); });
  }
  function renderFaq(v) {
    clr(v.body);
    FAQ.forEach(function (q) {
      var d = h('details', 'acc hl-faq');
      var s = h('summary'); add(s, h('span', 'acc__title', q[0]));
      add(d, s, add(h('div', 'acc__body'), h('p', null, q[1])));
      add(v.body, d);
    });
  }
  var STATUS_ID = { pending: 'Menunggu', processing: 'Diproses', in_progress: 'In Progress', completed: 'Selesai', partial: 'Partial', failed: 'Gagal', cancelled: 'Dibatalkan', canceled: 'Dibatalkan' };
  function statusKind(s) { return s === 'completed' ? 'ok' : (s === 'failed' || s === 'cancelled' || s === 'canceled') ? 'bad' : s === 'partial' ? 'warn' : 'info'; }
  function renderStatus(v) {
    clr(v.body);
    var form = h('form', 'card hl-card');
    var inp = input('text', 40, 'Tempel Order ID (contoh: 1a2b3c4d-....)');
    inp.setAttribute('inputmode', 'text');
    var out = h('div', 'hl-result');
    var sbtn = btn('Cek Status', 'btn--primary'); sbtn.type = 'submit';
    add(form, field('Order ID', inp, 'status-id', 'Order ID ada di Riwayat Pesanan. Hanya status yang ditampilkan, bukan data akun.'), sbtn, out);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var id = inp.value.trim();
      if (!id) { err({ message: 'Isi Order ID dulu.' }, 'Belum diisi'); return; }
      busy(out, 'Memeriksa...');
      B().siteRpc('public_order_status', { p_id: id }).then(function (r) {
        clr(out);
        if (!r || !r.found) { add(out, empty('Tidak ditemukan', 'Order ID tidak cocok dengan pesanan mana pun. Periksa lagi penulisannya.')); return; }
        var t = h('div', 'hl-kv');
        function row(k, val) { add(t, add(h('div', 'hl-kv__row'), h('span', 'muted', k), typeof val === 'string' ? h('strong', null, val) : val)); }
        row('Layanan', r.service || '-');
        row('Status', badge(STATUS_ID[r.status] || r.status, statusKind(r.status)));
        row('Jumlah', new Intl.NumberFormat('id-ID').format(r.quantity || 0));
        if (r.remains != null) row('Sisa', new Intl.NumberFormat('id-ID').format(r.remains));
        row('Dibuat', dt(r.created_at));
        if (r.completed_at) row('Selesai', dt(r.completed_at));
        add(out, t);
      }).catch(function (e2) { clr(out); err(e2, 'Cek status gagal'); });
    });
    add(v.body, form);
  }

  /* ---------------- BLOG ---------------- */
  function renderBody(parent, text) {
    String(text || '').split(/\n{2,}/).forEach(function (blk) {
      blk = blk.trim();
      if (!blk) return;
      if (/^##\s+/.test(blk)) add(parent, h('h3', null, blk.replace(/^##\s+/, '')));
      else add(parent, h('p', null, blk));
    });
  }
  function renderBlog(v) {
    var slug = sub();
    busy(v.body);
    if (slug) {
      B().siteBlogGet(decodeURIComponent(slug)).then(function (p) {
        clr(v.body);
        v.title.textContent = p ? p.title : 'Artikel';
        if (!p) { add(v.body, empty('Artikel tidak ditemukan', 'Artikel sudah dihapus atau belum diterbitkan.')); }
        else {
          var c = h('article', 'card hl-prose');
          add(c, add(h('p', 'muted'), badge(p.category, 'info'), document.createTextNode(' ' + dt(p.published_at))));
          renderBody(c, p.body);
          add(v.body, c);
        }
        var back = h('a', 'btn btn--ghost btn--sm', 'Kembali ke Blog'); back.href = '#blog';
        add(v.body, back);
      }).catch(function (e) { clr(v.body); err(e, 'Artikel gagal dimuat'); });
      return;
    }
    v.title.textContent = 'Blog';
    B().siteBlogList().then(function (list) {
      clr(v.body);
      list = list.filter(function (p) { return p.is_published; });
      if (!list.length) { add(v.body, empty('Belum ada artikel', 'Artikel akan muncul di sini setelah diterbitkan.')); return; }
      var g = h('div', 'hl-cards');
      list.forEach(function (p) {
        var c = h('a', 'card hl-card hl-link');
        c.href = '#blog/' + encodeURIComponent(p.slug);
        add(c, badge(p.category, 'info'), h('h4', null, p.title), h('p', 'muted', p.excerpt || ''), h('small', 'muted', dt(p.published_at)));
        add(g, c);
      });
      add(v.body, g);
    }).catch(function (e) { clr(v.body); err(e, 'Blog gagal dimuat'); });
  }

  /* ---------------- PEMBARUAN & MONITORING ---------------- */
  var UPD = { price_up: ['Harga naik', 'bad'], price_down: ['Harga turun', 'ok'], activated: ['Diaktifkan', 'ok'], deactivated: ['Dinonaktifkan', 'warn'] };
  function renderUpdates(v) {
    busy(v.body);
    B().siteRpc('list_service_updates', { p_limit: 100 }).then(function (rows) {
      clr(v.body);
      if (!rows || !rows.length) { add(v.body, empty('Belum ada pembaruan', 'Perubahan harga dan status layanan akan tercatat di sini.')); return; }
      var l = h('div', 'hl-list');
      rows.forEach(function (r) {
        var k = UPD[r.kind] || [r.kind, 'info'];
        var row = h('div', 'card hl-row');
        var info = h('div');
        add(info, h('strong', null, r.service_name));
        var line = dt(r.created_at);
        if (r.kind === 'price_up' || r.kind === 'price_down') line += ' • ' + rp(r.old_value) + ' → ' + rp(r.new_value) + ' /1000';
        add(info, h('div', 'muted', line));
        add(row, info, badge(k[0], k[1]));
        add(l, row);
      });
      add(v.body, l);
    }).catch(function (e) { clr(v.body); err(e, 'Pembaruan gagal dimuat'); });
  }
  function renderMonitoring(v) {
    busy(v.body);
    B().siteRpc('service_monitoring', { p_days: 7 }).then(function (rows) {
      clr(v.body);
      if (!rows || !rows.length) { add(v.body, empty('Belum ada data', 'Data muncul setelah ada pesanan dalam 7 hari terakhir.')); return; }
      var l = h('div', 'hl-list');
      rows.forEach(function (r) {
        var done = Number(r.completed) || 0, tot = Number(r.orders) || 0;
        var pct = tot ? Math.round(done * 100 / tot) : 0;
        var row = h('div', 'card hl-row hl-row--col');
        add(row, add(h('div', 'hl-row__top'), h('strong', null, r.name), badge(r.is_active ? 'Aktif' : 'Nonaktif', r.is_active ? 'ok' : 'warn')));
        add(row, h('div', 'muted', tot + ' pesanan • ' + pct + '% selesai • ' + (r.partial || 0) + ' partial • ' + (r.failed || 0) + ' gagal • rata-rata ' + dur(r.avg_seconds)));
        var bar = h('div', 'hl-bar'), fill = h('span'); fill.style.width = pct + '%';
        add(bar, fill); add(row, bar);
        add(l, row);
      });
      add(v.body, l);
    }).catch(function (e) { clr(v.body); err(e, 'Monitoring gagal dimuat'); });
  }

  /* ---------------- VOUCHER ---------------- */
  var VMSG = {
    VOUCHER_INVALID: 'Kode voucher tidak ditemukan.', VOUCHER_INACTIVE: 'Voucher ini sudah dinonaktifkan.',
    VOUCHER_EXPIRED: 'Voucher sudah kedaluwarsa.', VOUCHER_EXHAUSTED: 'Kuota voucher sudah habis.',
    VOUCHER_USED: 'Kamu sudah pernah memakai voucher ini.', VOUCHER_RATE_LIMIT: 'Terlalu banyak percobaan salah. Coba lagi 10 menit lagi.'
  };
  function renderVoucher(v) {
    clr(v.body);
    var form = h('form', 'card hl-card');
    var code = input('text', 32, 'Masukkan kode voucher');
    code.style.textTransform = 'uppercase';
    var go = btn('Tukar', 'btn--primary'); go.type = 'submit';
    add(form, field('Kode Voucher', code, 'voucher-code'), go);
    var hist = h('div', 'hl-hist');
    add(v.body, form, h('h4', 'hl-sub', 'Riwayat Penukaran'), hist);
    function loadHist() {
      busy(hist);
      B().siteRpc('my_voucher_history').then(function (rows) {
        clr(hist);
        if (!rows || !rows.length) { add(hist, empty('Belum ada penukaran', 'Voucher yang kamu tukar akan tercatat di sini.')); return; }
        rows.forEach(function (r) {
          add(hist, add(h('div', 'card hl-row'), add(h('div'), h('strong', null, r.code), h('div', 'muted', dt(r.created_at))), badge('+ ' + rp(r.amount), 'ok')));
        });
      }).catch(function (e) { clr(hist); err(e, 'Riwayat gagal dimuat'); });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = code.value.trim();
      if (!c) { err({ message: 'Isi kode voucher dulu.' }, 'Belum diisi'); return; }
      go.disabled = true;
      B().siteRpc('redeem_voucher', { p_code: c }).then(function (r) {
        if (r && r.ok) {
          ok('Voucher berhasil', rp(r.amount) + ' masuk ke saldo.');
          code.value = '';
          if (UI().refreshBalance) UI().refreshBalance();
          loadHist();
        } else err({ message: VMSG[r && r.code] || 'Voucher tidak bisa dipakai.' }, 'Voucher gagal');
      }).catch(function (e2) { err(e2, 'Voucher gagal'); }).then(function () { go.disabled = false; });
    });
    loadHist();
  }

  /* ---------------- TIKET (pelanggan) ---------------- */
  var DEPT = { pesanan: 'Pesanan', deposit: 'Deposit', akun: 'Akun', lainnya: 'Lainnya' };
  var TST = { open: ['Menunggu balasan', 'warn'], answered: ['Sudah dibalas', 'ok'], closed: ['Ditutup', 'info'] };
  function thread(root, id, isAdmin, onChange) {
    busy(root);
    B().siteTicketMessages(id).then(function (msgs) {
      clr(root);
      var box = h('div', 'hl-thread');
      msgs.forEach(function (m) {
        var b = h('div', 'hl-msg' + (m.is_staff ? ' hl-msg--staff' : ''));
        add(b, h('small', 'muted', (m.is_staff ? 'Admin' : isAdmin ? 'Pelanggan' : 'Kamu') + ' • ' + dt(m.created_at)), h('p', null, m.body));
        add(box, b);
      });
      add(root, box);
    }).catch(function (e) { clr(root); err(e, 'Percakapan gagal dimuat'); });
  }
  function renderTickets(v) {
    var id = sub();
    clr(v.body);
    if (id) { renderTicketDetail(v, id); return; }
    v.title.textContent = 'Tiket Bantuan';
    var form = h('form', 'card hl-card');
    var dep = document.createElement('select');
    Object.keys(DEPT).forEach(function (k) { var o = h('option', null, DEPT[k]); o.value = k; dep.appendChild(o); });
    var subj = input('text', 120, 'Ringkas masalahmu');
    var msg = area(2000, 5, 'Jelaskan masalahmu. Sertakan Order ID bila terkait pesanan.');
    var go = btn('Kirim Tiket', 'btn--primary'); go.type = 'submit';
    add(form, h('h4', null, 'Buat Tiket Baru'), field('Departemen', dep, 'tk-dep'), field('Subjek', subj, 'tk-subj'), field('Pesan', msg, 'tk-msg'), go);
    var list = h('div', 'hl-list');
    add(v.body, form, h('h4', 'hl-sub', 'Tiket Saya'), list);
    function load() {
      busy(list);
      B().siteMyTickets().then(function (rows) {
        clr(list);
        if (!rows.length) { add(list, empty('Belum ada tiket', 'Tiket yang kamu buat akan tampil di sini.')); return; }
        rows.forEach(function (t) {
          var k = TST[t.status] || [t.status, 'info'];
          var a = h('a', 'card hl-row hl-link'); a.href = '#tickets/' + t.id;
          add(a, add(h('div'), h('strong', null, t.subject), h('div', 'muted', (DEPT[t.department] || t.department) + ' • ' + dt(t.updated_at))), badge(k[0], k[1]));
          add(list, a);
        });
      }).catch(function (e) { clr(list); err(e, 'Tiket gagal dimuat'); });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      go.disabled = true;
      B().siteRpc('create_ticket', { p_department: dep.value, p_subject: subj.value, p_body: msg.value }).then(function (tid) {
        ok('Tiket terkirim', 'Kami akan membalas secepatnya.');
        subj.value = ''; msg.value = '';
        BA_GO('tickets/' + tid);
      }).catch(function (e2) { err(e2, 'Tiket gagal dikirim'); }).then(function () { go.disabled = false; });
    });
    load();
  }
  function renderTicketDetail(v, id) {
    v.title.textContent = 'Detail Tiket';
    var head = h('div'), conv = h('div'), reply = h('form', 'card hl-card');
    var back = h('a', 'btn btn--ghost btn--sm', 'Kembali ke Tiket'); back.href = '#tickets';
    add(v.body, back, head, conv, reply);
    var msg = area(2000, 4, 'Tulis balasan...');
    var go = btn('Kirim Balasan', 'btn--primary'); go.type = 'submit';
    var close = btn('Tutup Tiket', 'btn--ghost btn--sm');
    add(reply, field('Balasan', msg, 'tk-reply'), go, close);
    function load() {
      B().siteMyTickets().then(function (rows) {
        var t = rows.filter(function (x) { return x.id === id; })[0];
        clr(head);
        if (!t) { add(head, empty('Tiket tidak ditemukan', 'Tiket tidak ada atau bukan milikmu.')); reply.hidden = true; return; }
        var k = TST[t.status] || [t.status, 'info'];
        add(head, add(h('div', 'card hl-row'), add(h('div'), h('strong', null, t.subject), h('div', 'muted', (DEPT[t.department] || t.department) + ' • ' + dt(t.created_at))), badge(k[0], k[1])));
        reply.hidden = t.status === 'closed';
        thread(conv, id, false);
      }).catch(function (e) { err(e, 'Tiket gagal dimuat'); });
    }
    reply.addEventListener('submit', function (e) {
      e.preventDefault(); go.disabled = true;
      B().siteRpc('reply_ticket', { p_id: id, p_body: msg.value }).then(function () { msg.value = ''; load(); })
        .catch(function (e2) { err(e2, 'Balasan gagal'); }).then(function () { go.disabled = false; });
    });
    close.addEventListener('click', function () {
      B().siteRpc('close_ticket', { p_id: id }).then(function () { ok('Tiket ditutup'); load(); }).catch(function (e2) { err(e2, 'Gagal menutup'); });
    });
    load();
  }

  /* ---------------- ADMIN: TIKET ---------------- */
  function renderAdminTickets(v) {
    var id = sub();
    clr(v.body);
    if (id) { renderAdminTicketDetail(v, id); return; }
    v.title.textContent = 'Tiket Pelanggan';
    var tabs = h('div', 'hl-actions');
    var list = h('div', 'hl-list');
    add(v.body, tabs, list);
    var cur = window.__tkFilter || 'open';
    [['open', 'Menunggu balasan'], ['answered', 'Sudah dibalas'], ['closed', 'Ditutup'], ['', 'Semua']].forEach(function (f) {
      add(tabs, btn(f[1], f[0] === cur ? 'btn--primary btn--sm' : 'btn--ghost btn--sm', function () { window.__tkFilter = f[0]; render('admin-tickets'); }));
    });
    busy(list);
    B().siteRpc('admin_list_tickets', { p_status: cur || null, p_limit: 100 }).then(function (rows) {
      clr(list);
      if (!rows || !rows.length) { add(list, empty('Belum ada tiket', 'Tiket dari pelanggan akan tampil di sini.')); return; }
      rows.forEach(function (t) {
        var k = TST[t.status] || [t.status, 'info'];
        var a = h('a', 'card hl-row hl-link'); a.href = '#admin-tickets/' + t.id;
        add(a, add(h('div'), h('strong', null, t.subject), h('div', 'muted', t.customer + ' • ' + (DEPT[t.department] || t.department) + ' • ' + dt(t.updated_at))), badge(k[0], k[1]));
        add(list, a);
      });
    }).catch(function (e) { clr(list); err(e, 'Tiket gagal dimuat'); });
  }
  function renderAdminTicketDetail(v, id) {
    v.title.textContent = 'Balas Tiket';
    var back = h('a', 'btn btn--ghost btn--sm', 'Kembali'); back.href = '#admin-tickets';
    var conv = h('div'), reply = h('form', 'card hl-card');
    var msg = area(2000, 4, 'Tulis balasan untuk pelanggan...');
    var go = btn('Kirim Balasan', 'btn--primary'); go.type = 'submit';
    var close = btn('Tutup Tiket', 'btn--ghost btn--sm');
    add(reply, field('Balasan', msg, 'atk-reply'), go, close);
    add(v.body, back, conv, reply);
    function load() { thread(conv, id, true); }
    reply.addEventListener('submit', function (e) {
      e.preventDefault(); go.disabled = true;
      B().siteRpc('admin_reply_ticket', { p_id: id, p_body: msg.value }).then(function () { msg.value = ''; ok('Balasan terkirim'); load(); })
        .catch(function (e2) { err(e2, 'Balasan gagal'); }).then(function () { go.disabled = false; });
    });
    close.addEventListener('click', function () {
      B().siteRpc('close_ticket', { p_id: id }).then(function () { ok('Tiket ditutup'); BA_GO('admin-tickets'); }).catch(function (e2) { err(e2, 'Gagal menutup'); });
    });
    load();
  }

  /* ---------------- ADMIN: VOUCHER (Owner) ---------------- */
  function renderAdminVouchers(v) {
    clr(v.body);
    var form = h('form', 'card hl-card');
    var code = input('text', 32, 'Kosongkan = kode acak');
    code.style.textTransform = 'uppercase';
    var amt = input('number', 0); amt.min = 1000; amt.max = 5000000; amt.step = 1; amt.placeholder = 'Nominal (Rp)';
    var uses = input('number', 0); uses.min = 1; uses.max = 100000; uses.value = 1;
    var exp = input('date', 0);
    var note = input('text', 200, 'Catatan internal (opsional)');
    var go = btn('Buat Voucher', 'btn--primary'); go.type = 'submit';
    var rnd = h('div', 'hl-actions');
    var lenSel = h('select'); [4, 5, 6, 8, 10].forEach(function (n) { var o = h('option', null, n + ' angka'); o.value = n; if (n === 6) o.selected = true; lenSel.appendChild(o); });
    var rndBtn = btn('Angka acak', 'btn--ghost btn--sm', function () {
      var n = Number(lenSel.value) || 6, arr = new Uint32Array(n), out = '';
      (window.crypto || window.msCrypto).getRandomValues(arr);
      for (var i = 0; i < n; i++) out += String(arr[i] % 10);
      code.value = out;
    }); rndBtn.type = 'button';
    add(rnd, lenSel, rndBtn);
    var rmin = input('number', 0); rmin.min = 1000; rmin.max = 5000000; rmin.step = 1; rmin.value = 1000; rmin.style.maxWidth = '120px';
    var rmax = input('number', 0); rmax.min = 1000; rmax.max = 5000000; rmax.step = 1; rmax.value = 10000; rmax.style.maxWidth = '120px';
    var rndAmt = btn('Nominal acak', 'btn--ghost btn--sm', function () {
      var lo = Math.max(1000, Math.floor(Number(rmin.value) || 1000)), hi = Math.min(5000000, Math.floor(Number(rmax.value) || 10000));
      if (hi < lo) { var t = lo; lo = hi; hi = t; }
      var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a);
      amt.value = lo + (a[0] % (hi - lo + 1));
    }); rndAmt.type = 'button';
    var rnd2 = h('div', 'hl-actions'); add(rnd2, rmin, h('span', 'muted', 's/d'), rmax, rndAmt);
    add(form, h('h4', null, 'Buat Voucher'), field('Kode', code, 'av-code', 'Boleh angka saja, mis. 8567 (minimal 4 karakter). Kode 4 angka mudah ditebak, disarankan 6 angka atau lebih.'), rnd, field('Nominal (Rp)', amt, 'av-amt', 'Minimal Rp1.000, maksimal Rp5.000.000. Boleh angka bebas, mis. 8567. Atur rentang lalu tekan Nominal acak.'), rnd2,
      field('Batas pemakaian (jumlah akun)', uses, 'av-uses'), field('Kedaluwarsa (opsional)', exp, 'av-exp'), field('Catatan', note, 'av-note'), go);
    var list = h('div', 'hl-list');
    add(v.body, form, h('h4', 'hl-sub', 'Daftar Voucher'), list);
    function load() {
      busy(list);
      B().siteRpc('admin_list_vouchers').then(function (rows) {
        clr(list);
        if (!rows || !rows.length) { add(list, empty('Belum ada voucher', 'Voucher yang kamu buat tampil di sini.')); return; }
        rows.forEach(function (r) {
          var expired = r.expires_at && new Date(r.expires_at) <= new Date();
          var live = r.is_active && !expired && r.used_count < r.max_uses;
          var row = h('div', 'card hl-row');
          var info = h('div');
          add(info, h('strong', null, r.code + ' • ' + rp(r.amount)),
            h('div', 'muted', 'Terpakai ' + r.used_count + '/' + r.max_uses + (r.expires_at ? ' • s/d ' + dt(r.expires_at) : '') + (r.note ? ' • ' + r.note : '')));
          var side = h('div', 'hl-actions');
          add(side, badge(live ? 'Aktif' : r.is_active ? 'Habis/Expired' : 'Nonaktif', live ? 'ok' : 'warn'),
            btn(r.is_active ? 'Nonaktifkan' : 'Aktifkan', 'btn--ghost btn--sm', function () {
              B().siteRpc('admin_set_voucher_active', { p_id: r.id, p_active: !r.is_active }).then(load).catch(function (e) { err(e, 'Gagal'); });
            }));
          add(row, info, side);
          add(list, row);
        });
      }).catch(function (e) { clr(list); err(e, 'Voucher gagal dimuat'); });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); go.disabled = true;
      var expIso = exp.value ? new Date(exp.value + 'T23:59:59').toISOString() : null;
      B().siteRpc('admin_create_voucher', { p_code: code.value, p_amount: Number(amt.value), p_max_uses: Number(uses.value), p_expires_at: expIso, p_note: note.value })
        .then(function (r) { ok('Voucher dibuat', 'Kode: ' + r.code); code.value = ''; note.value = ''; load(); })
        .catch(function (e2) { err(e2, 'Voucher gagal dibuat'); }).then(function () { go.disabled = false; });
    });
    load();
  }

  /* ---------------- ADMIN: BLOG (Owner) ---------------- */
  function renderAdminBlog(v) {
    clr(v.body);
    var editId = null;
    var form = h('form', 'card hl-card');
    var title = input('text', 140, 'Judul artikel');
    var cat = input('text', 40, 'Kategori, mis. Tips'); cat.value = 'Umum';
    var exc = input('text', 300, 'Ringkasan singkat');
    var body = area(20000, 10, 'Isi artikel. Pisahkan paragraf dengan baris kosong. Awali baris dengan ## untuk subjudul.');
    var pub = document.createElement('input'); pub.type = 'checkbox'; pub.id = 'ab-pub';
    var pubWrap = h('div', 'field field--check'); var pl = h('label', null, ' Terbitkan sekarang'); pl.setAttribute('for', 'ab-pub');
    pl.insertBefore(pub, pl.firstChild); add(pubWrap, pl);
    var go = btn('Simpan Artikel', 'btn--primary'); go.type = 'submit';
    var cancel = btn('Batal Edit', 'btn--ghost btn--sm'); cancel.hidden = true;
    var formTitle = h('h4', null, 'Tulis Artikel');
    add(form, formTitle, field('Judul', title, 'ab-title'), field('Kategori', cat, 'ab-cat'), field('Ringkasan', exc, 'ab-exc'), field('Isi', body, 'ab-body'), pubWrap, go, cancel);
    var list = h('div', 'hl-list');
    add(v.body, form, h('h4', 'hl-sub', 'Daftar Artikel'), list);
    function reset() { editId = null; title.value = ''; exc.value = ''; body.value = ''; cat.value = 'Umum'; pub.checked = false; cancel.hidden = true; formTitle.textContent = 'Tulis Artikel'; }
    cancel.addEventListener('click', reset);
    function load() {
      busy(list);
      B().siteBlogList().then(function (rows) {
        clr(list);
        if (!rows.length) { add(list, empty('Belum ada artikel', 'Artikel yang kamu tulis tampil di sini.')); return; }
        rows.forEach(function (p) {
          var row = h('div', 'card hl-row');
          add(row, add(h('div'), h('strong', null, p.title), h('div', 'muted', p.category + ' • ' + dt(p.created_at))));
          var side = h('div', 'hl-actions');
          add(side, badge(p.is_published ? 'Terbit' : 'Draf', p.is_published ? 'ok' : 'warn'),
            btn('Edit', 'btn--ghost btn--sm', function () {
              B().siteBlogGet(p.slug).then(function (full) {
                if (!full) return;
                editId = full.id; title.value = full.title; cat.value = full.category; exc.value = full.excerpt; body.value = full.body; pub.checked = full.is_published;
                cancel.hidden = false; formTitle.textContent = 'Edit Artikel'; window.scrollTo(0, 0);
              }).catch(function (e) { err(e, 'Gagal memuat'); });
            }),
            btn('Hapus', 'btn--danger-ghost btn--sm', function () {
              var M = UI().Modal;
              var run = function () { B().siteRpc('admin_delete_blog', { p_id: p.id }).then(function () { ok('Artikel dihapus'); if (editId === p.id) reset(); load(); }).catch(function (e) { err(e, 'Gagal menghapus'); }); };
              if (M && M.confirm) M.confirm({ title: 'Hapus artikel?', message: p.title, confirmText: 'Hapus' }).then(function (y) { if (y) run(); });
              else run();
            }));
          add(row, side);
          add(list, row);
        });
      }).catch(function (e) { clr(list); err(e, 'Artikel gagal dimuat'); });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); go.disabled = true;
      B().siteRpc('admin_save_blog', { p_id: editId, p_title: title.value, p_excerpt: exc.value, p_body: body.value, p_category: cat.value, p_publish: pub.checked })
        .then(function () { ok('Artikel disimpan'); reset(); load(); })
        .catch(function (e2) { err(e2, 'Artikel gagal disimpan'); }).then(function () { go.disabled = false; });
    });
    load();
  }


  /* ---------------- ADMIN: PENGETAHUAN AI (Owner) ---------------- */
  function renderAdminAi(v) {
    clr(v.body);
    var editId = null;
    var intro = section('Ajari Asisten AI');
    add(intro, h('p', 'muted', 'Tanpa kunci AI, asisten menjawab otomatis dari panduan website (pencocok kata kunci, gratis); catatan di bawah ikut dipakai. Jika secret ANTHROPIC_API_KEY diisi, asisten berubah menjadi AI penuh. AI sudah memahami cara kerja website (pemesanan, deposit, refill, referal, API) dan ringkasan katalog. Tambahkan catatan di sini untuk hal yang khusus di tempatmu: promo, jam admin, aturan baru, jawaban untuk pertanyaan yang sering muncul. Catatan aktif dibaca AI setiap kali menjawab. Jangan tulis password, API key, atau data pribadi pelanggan.'));
    var form = h('form', 'card hl-card');
    var title = input('text', 120, 'Judul catatan, mis. Promo akhir tahun');
    var body = area(3000, 6, 'Isi catatan. Tulis seperti menjelaskan ke pegawai baru.');
    var act = document.createElement('input'); act.type = 'checkbox'; act.id = 'ai-act'; act.checked = true;
    var aw = h('div', 'field field--check'); var al = h('label', null, ' Aktif (dibaca AI)'); al.setAttribute('for', 'ai-act'); al.insertBefore(act, al.firstChild); add(aw, al);
    var go = btn('Simpan Catatan', 'btn--primary'); go.type = 'submit';
    var cancel = btn('Batal Edit', 'btn--ghost btn--sm'); cancel.hidden = true;
    var ft = h('h4', null, 'Tambah Catatan');
    add(form, ft, field('Judul', title, 'ai-title'), field('Isi', body, 'ai-body'), aw, go, cancel);

    var tester = h('div', 'card hl-card');
    var q = input('text', 300, 'Coba tanya AI, mis. Berapa minimal deposit?');
    var tb = btn('Tanya', 'btn--ghost btn--sm'); var ans = h('p', 'muted', '');
    add(tester, h('h4', null, 'Uji Asisten AI'), q, tb, ans);
    tb.addEventListener('click', function () {
      if (!q.value.trim()) return;
      tb.disabled = true; ans.textContent = 'Menunggu jawaban...';
      B().supportAi([{ role: 'user', content: q.value }], 'id').then(function (r) { ans.textContent = String(r.reply || '-').replace(/\*\*(.+?)\*\*/g, '$1'); })
        .catch(function (e) { ans.textContent = (e && e.code === 'AI_NOT_CONFIGURED') ? 'Gagal.' : ((e && e.message) || 'Gagal.'); })
        .then(function () { tb.disabled = false; });
    });

    var list = h('div', 'hl-list');
    add(v.body, intro, form, tester, h('h4', 'hl-sub', 'Catatan'), list);
    function reset() { editId = null; title.value = ''; body.value = ''; act.checked = true; cancel.hidden = true; ft.textContent = 'Tambah Catatan'; }
    cancel.addEventListener('click', reset);
    function load() {
      busy(list);
      B().siteRpc('admin_list_ai_knowledge').then(function (rows) {
        clr(list);
        if (!rows || !rows.length) { add(list, empty('Belum ada catatan', 'AI memakai pengetahuan bawaan tentang website.')); return; }
        rows.forEach(function (n) {
          var row = h('div', 'card hl-row hl-row--col');
          add(row, add(h('div', 'hl-row__top'), h('strong', null, n.title), badge(n.is_active ? 'Aktif' : 'Nonaktif', n.is_active ? 'ok' : 'warn')));
          add(row, h('div', 'muted', n.content.length > 160 ? n.content.slice(0, 160) + '...' : n.content));
          var side = h('div', 'hl-actions');
          add(side, btn('Edit', 'btn--ghost btn--sm', function () {
            editId = n.id; title.value = n.title; body.value = n.content; act.checked = n.is_active; cancel.hidden = false; ft.textContent = 'Edit Catatan'; window.scrollTo(0, 0);
          }), btn('Hapus', 'btn--danger-ghost btn--sm', function () {
            var M = UI().Modal;
            var run = function () { B().siteRpc('admin_delete_ai_knowledge', { p_id: n.id }).then(function () { ok('Catatan dihapus'); if (editId === n.id) reset(); load(); }).catch(function (e) { err(e, 'Gagal menghapus'); }); };
            if (M && M.confirm) M.confirm({ title: 'Hapus catatan?', message: n.title, confirmText: 'Hapus' }).then(function (y) { if (y) run(); }); else run();
          }));
          add(row, side); add(list, row);
        });
      }).catch(function (e) { clr(list); err(e, 'Catatan gagal dimuat'); });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); go.disabled = true;
      B().siteRpc('admin_save_ai_knowledge', { p_id: editId, p_title: title.value, p_content: body.value, p_active: act.checked })
        .then(function () { ok('Catatan disimpan'); reset(); load(); })
        .catch(function (e2) { err(e2, 'Gagal menyimpan'); }).then(function () { go.disabled = false; });
    });
    load();
  }

  /* ---------------- ADMIN: PENGATURAN SITUS (Owner) ---------------- */
  var SET_FIELDS = [['contact_whatsapp', 'WhatsApp (angka saja, mis. 6289674334587)'], ['contact_telegram', 'Username Telegram (tanpa @)'],
    ['contact_instagram', 'Username Instagram (tanpa @)'], ['contact_email', 'Email'], ['contact_address', 'Alamat']];
  function renderAdminSite(v) {
    busy(v.body);
    B().siteSettings().then(function (c) {
      clr(v.body);
      var form = h('form', 'card hl-card');
      var inputs = {};
      add(form, h('p', 'muted', 'Isi hanya yang ingin ditampilkan di halaman Kontak Kami. Kolom kosong disembunyikan.'));
      SET_FIELDS.forEach(function (f) { var i = input('text', 300); i.value = c[f[0]] || ''; inputs[f[0]] = i; add(form, field(f[1], i, 'st-' + f[0])); });
      var go = btn('Simpan', 'btn--primary'); go.type = 'submit'; add(form, go);
      form.addEventListener('submit', function (e) {
        e.preventDefault(); go.disabled = true;
        var o = {}; SET_FIELDS.forEach(function (f) { o[f[0]] = inputs[f[0]].value; });
        B().siteRpc('admin_save_site_settings', { p_values: o }).then(function () { ok('Tersimpan', 'Halaman Kontak Kami diperbarui.'); })
          .catch(function (e2) { err(e2, 'Gagal menyimpan'); }).then(function () { go.disabled = false; });
      });
      add(v.body, form);
    }).catch(function (e) { clr(v.body); err(e, 'Pengaturan gagal dimuat'); });
  }


  /* ---------------- DOKUMENTASI API ---------------- */
  var API_URL = 'https://jsdzluohrqamadoyzszy.supabase.co/functions/v1/api-v1';
  function code(text) {
    var wrap = h('div', 'hl-code');
    var pre = h('pre'); pre.appendChild(h('code', null, text));
    var cp = btn('Salin', 'btn--ghost btn--sm', function () {
      try { navigator.clipboard.writeText(text).then(function () { ok('Tersalin', ''); }, function () { err({ message: 'Salin manual dengan menahan teks.' }, 'Gagal menyalin'); }); }
      catch (e) { err({ message: 'Salin manual dengan menahan teks.' }, 'Gagal menyalin'); }
    });
    add(wrap, cp, pre);
    return wrap;
  }
  function section(title) { var c = h('section', 'card hl-prose'); add(c, h('h3', null, title)); return c; }
  function paramTable(rows) {
    var t = h('div', 'hl-params');
    rows.forEach(function (r) {
      add(t, add(h('div', 'hl-params__row'), h('code', null, r[0]), h('span', 'muted', r[1]), h('span', null, r[2])));
    });
    return t;
  }
  function renderDocs(v) {
    clr(v.body);
    // --- API key
    var keyBox = section('API Key Kamu');
    var keyBody = h('div'); add(keyBox, keyBody);
    function drawKey() {
      busy(keyBody);
      B().siteRpc('my_api_key_info').then(function (info) {
        clr(keyBody);
        add(keyBody, h('p', 'muted', 'API key dipakai untuk memesan lewat program kamu sendiri. Jaga kerahasiaannya seperti password: siapa pun yang memegangnya bisa memakai saldomu.'));
        if (info && info.prefix) {
          add(keyBody, h('p', null, 'Key aktif: ' + info.prefix + '••••••••  (dibuat ' + dt(info.created_at) + ', terakhir dipakai ' + (info.last_used_at ? dt(info.last_used_at) : 'belum pernah') + ')'));
        } else add(keyBody, h('p', 'muted', 'Kamu belum punya API key.'));
        var row = h('div', 'hl-actions');
        add(row, btn(info && info.prefix ? 'Buat Ulang Key' : 'Buat API Key', 'btn--primary btn--sm', function () {
          var M = UI().Modal;
          var run = function () {
            B().siteRpc('generate_api_key').then(function (r) { showNewKey(r.key); }).catch(function (e) { err(e, 'Gagal membuat key'); });
          };
          if (info && info.prefix && M && M.confirm) M.confirm({ title: 'Buat ulang API key?', message: 'Key lama langsung berhenti berfungsi di semua program yang memakainya.', confirmText: 'Buat Ulang' }).then(function (y) { if (y) run(); });
          else run();
        }));
        if (info && info.prefix) add(row, btn('Hapus Key', 'btn--danger-ghost btn--sm', function () {
          B().siteRpc('revoke_api_key').then(function () { ok('Key dihapus', ''); drawKey(); }).catch(function (e) { err(e, 'Gagal menghapus'); });
        }));
        add(keyBody, row);
      }).catch(function () {
        clr(keyBody);
        add(keyBody, h('p', 'muted', 'Masuk ke akunmu untuk membuat API key.'));
        var a = h('a', 'btn btn--primary btn--sm', 'Masuk'); a.href = '#login'; add(keyBody, a);
      });
    }
    function showNewKey(k) {
      clr(keyBody);
      add(keyBody, h('p', null, 'API key baru kamu. Simpan sekarang, key ini hanya ditampilkan sekali dan tidak bisa dilihat lagi.'), code(k));
      add(keyBody, btn('Selesai', 'btn--ghost btn--sm', drawKey));
    }
    drawKey();
    add(v.body, keyBox);

    // --- Umum
    var g = section('Informasi Umum');
    add(g, h('p', null, 'Semua permintaan memakai metode POST ke satu alamat. Kirim sebagai form (application/x-www-form-urlencoded) atau JSON. Jawaban selalu JSON.'));
    add(g, code(API_URL));
    add(g, paramTable([
      ['key', 'wajib', 'API key kamu.'],
      ['action', 'wajib', 'profile, services, order, atau status.']
    ]));
    add(g, h('p', 'muted', 'Batas 60 permintaan per menit per key. Pesanan lewat API memakai aturan yang sama dengan website: pengecekan saldo, batas jumlah, dan anti double order.'));
    add(g, h('p', null, 'Jawaban sukses:'), code('{ "status": true, "data": ... }'));
    add(g, h('p', null, 'Jawaban gagal:'), code('{ "status": false, "error": { "code": "INSUFFICIENT_BALANCE", "message": "Saldo tidak cukup." } }'));
    add(v.body, g);

    var s1 = section('1. Profil dan Saldo  (action=profile)');
    add(s1, paramTable([['key', 'wajib', 'API key.'], ['action', 'wajib', 'profile']]));
    add(s1, code('curl -X POST ' + API_URL + ' \\\n  -d key=API_KEY_KAMU -d action=profile'), h('p', null, 'Contoh hasil:'), code('{ "status": true, "data": { "username": "budi", "balance": 125000 } }'));
    add(v.body, s1);

    var s2 = section('2. Daftar Layanan  (action=services)');
    add(s2, h('p', 'muted', 'Hanya layanan aktif, diurutkan dari termurah. rate = harga per 1.000.'));
    add(s2, code('curl -X POST ' + API_URL + ' \\\n  -d key=API_KEY_KAMU -d action=services'), h('p', null, 'Contoh hasil:'),
      code('{ "status": true, "data": [\n  { "id": 4, "name": "Instagram Views", "category": "instagram",\n    "description": "", "rate": 300, "min": 100, "max": 100000 }\n] }'));
    add(v.body, s2);

    var s3 = section('3. Buat Pesanan  (action=order)');
    add(s3, paramTable([
      ['service', 'wajib', 'ID layanan dari daftar layanan.'],
      ['target', 'wajib', 'Link atau username target, tanpa spasi.'],
      ['quantity', 'wajib', 'Jumlah, angka bulat antara min dan max layanan.']
    ]));
    add(s3, code('curl -X POST ' + API_URL + ' \\\n  -d key=API_KEY_KAMU -d action=order \\\n  -d service=4 -d target=https://instagram.com/akunku -d quantity=1000'),
      h('p', null, 'Contoh hasil (id = ID pesanan, dipakai untuk cek status):'),
      code('{ "status": true, "data": { "id": "1a2b3c4d-....", "charge": 300, "balance": 124700, "status": "pending" } }'));
    add(v.body, s3);

    var s4 = section('4. Cek Status  (action=status)');
    add(s4, paramTable([['id', 'wajib', 'ID pesanan. Bisa banyak, dipisah koma, maksimal 50.']]));
    add(s4, code('curl -X POST ' + API_URL + ' \\\n  -d key=API_KEY_KAMU -d action=status -d id=ID1,ID2'),
      h('p', null, 'Contoh hasil:'),
      code('{ "status": true, "data": {\n  "ID1": { "status": "completed", "service": "Instagram Views", "quantity": 1000, "remains": null, "charge": 300, "created_at": "..." },\n  "ID2": { "error": "NOT_FOUND" }\n} }'));
    add(s4, h('p', 'muted', 'Arti status: pending (menunggu), processing / in_progress (sedang dikerjakan), completed (selesai), partial (sebagian, sisa dikembalikan ke saldo), cancelled / failed (dibatalkan atau gagal, dana dikembalikan).'));
    add(v.body, s4);

    var s5 = section('Contoh Kode');
    add(s5, h('h4', null, 'PHP'), code('<?php\n$ch = curl_init("' + API_URL + '");\ncurl_setopt_array($ch, [\n  CURLOPT_POST => true,\n  CURLOPT_RETURNTRANSFER => true,\n  CURLOPT_POSTFIELDS => http_build_query([\n    "key" => "API_KEY_KAMU", "action" => "order",\n    "service" => 4, "target" => "https://instagram.com/akunku", "quantity" => 1000,\n  ]),\n]);\n$hasil = json_decode(curl_exec($ch), true);\nprint_r($hasil);'));
    add(s5, h('h4', null, 'Python'), code('import requests\n\nr = requests.post("' + API_URL + '", data={\n    "key": "API_KEY_KAMU", "action": "order",\n    "service": 4, "target": "https://instagram.com/akunku", "quantity": 1000,\n})\nprint(r.json())'));
    add(v.body, s5);

    var s6 = section('Kode Error');
    add(s6, paramTable([
      ['KEY_INVALID', '401', 'API key salah, dihapus, atau akun tidak aktif.'],
      ['RATE_LIMIT', '429', 'Lebih dari 60 permintaan per menit.'],
      ['INSUFFICIENT_BALANCE', '402', 'Saldo tidak cukup.'],
      ['SERVICE_UNAVAILABLE', '400', 'Layanan tidak ada atau nonaktif.'],
      ['QUANTITY_OUT_OF_RANGE', '400', 'Jumlah di luar batas layanan.'],
      ['TARGET_INVALID', '400', 'Target tidak valid.'],
      ['ORDER_LOCKED', '409', 'Target masih punya pesanan berjalan (anti double order).'],
      ['ID_INVALID', '400', 'Format ID pesanan salah.'],
      ['ACTION_INVALID', '400', 'action tidak dikenal.']
    ]));
    add(v.body, s6);
  }


  /* ---------------- REFERAL ---------------- */
  var REF_KEY = 'ba_ref';
  function refStore(v) { try { if (v) localStorage.setItem(REF_KEY, v); else localStorage.removeItem(REF_KEY); } catch (e) { /* abaikan */ } }
  function refRead() { try { return localStorage.getItem(REF_KEY) || ''; } catch (e) { return ''; } }
  function captureRef() {
    var m = /[?&]ref=([A-Za-z0-9]{8})\b/.exec(BA_HASH() || '') || /[?&]ref=([A-Za-z0-9]{8})\b/.exec(location.search || '');
    if (m) refStore(m[1].toUpperCase());
  }
  captureRef();
  window.addEventListener('hashchange', captureRef);
  var REF_MSG = {
    REFERRAL_INVALID: 'Kode referal tidak ditemukan.', REFERRAL_SELF: 'Kamu tidak bisa memakai kode referalmu sendiri.',
    REFERRAL_ALREADY: 'Akunmu sudah terhubung dengan kode referal.', REFERRAL_RATE_LIMIT: 'Terlalu banyak percobaan salah. Coba lagi 10 menit lagi.',
    REFERRAL_TOO_LATE: 'Kode referal hanya bisa dipakai di 7 hari pertama dan sebelum membuat pesanan.'
  };
  // Dipanggil setelah login: pasang kode referal dari tautan (sekali).
  var refBusy = false;
  function afterLogin() {
    var c = refRead();
    if (!c || refBusy || !B().siteRpc) return;
    refBusy = true;
    B().siteRpc('apply_referral', { p_code: c }).then(function (r) {
      refStore('');
      if (r && r.ok) ok('Kode referal terpasang', 'Pemilik kode akan mendapat komisi dari pesananmu.');
    }).catch(function () { /* coba lagi pada login berikutnya */ }).then(function () { refBusy = false; });
  }
  var PAYOUT_MSG = {
    PAYOUT_MIN_BALANCE: 'Minimal pencairan ke saldo Rp1.000.', PAYOUT_MIN_EWALLET: 'Minimal penarikan ke e-wallet Rp10.000.',
    REFERRAL_INSUFFICIENT: 'Saldo komisi tidak cukup.', LEVEL_INSUFFICIENT: 'Saldo hadiah level tidak cukup.', PAYOUT_METHOD_INVALID: 'Pilih e-wallet yang tersedia.',
    PAYOUT_NUMBER_INVALID: 'Nomor e-wallet harus 8-16 digit angka.', PAYOUT_NAME_INVALID: 'Nama pemilik akun 2-60 karakter.',
    PAYOUT_PENDING_LIMIT: 'Masih ada 3 permintaan penarikan yang menunggu. Tunggu diproses dulu.', PAYOUT_FINAL: 'Permintaan ini sudah diproses.'
  };
  function perr(e, title) {
    var m = e && PAYOUT_MSG[e.code];
    err(m ? { message: m } : e, title);
  }
  var PST = { completed: ['Masuk saldo', 'ok'], pending: ['Menunggu', 'warn'], paid: ['Sudah dibayar', 'ok'], rejected: ['Ditolak', 'bad'] };
  function stat(label, value) {
    var c = h('div', 'card hl-stat');
    add(c, h('span', 'muted', label), h('strong', null, value));
    return c;
  }
  function renderReferral(v) {
    busy(v.body);
    B().siteRpc('my_referral').then(function (info) {
      clr(v.body);
      var link = location.origin + '/register?ref=' + info.code;
      var share = section('Kode & Tautan Referalmu');
      add(share, h('p', 'muted', 'Bagikan tautan ini. Setiap kali pesanan temanmu SELESAI, kamu mendapat komisi 1% dari nilai pesanannya, tanpa mengurangi apa pun dari temanmu.'));
      add(share, h('p', null, 'Kode: ' + info.code), code(link));
      var g = h('div', 'hl-cards');
      add(g, stat('Teman terdaftar', String(info.referred_count)), stat('Total komisi', rp(info.total_earned)), stat('Bisa ditarik', rp(info.available)),
        stat('Menunggu diproses', rp(info.pending)), stat('Sudah ditarik', rp(info.withdrawn)));
      add(v.body, share, g);

      // pakai kode orang lain
      if (!info.has_referrer) {
        var f0 = h('form', 'card hl-card');
        var ci = input('text', 8, 'Kode referal teman'); ci.style.textTransform = 'uppercase';
        var cb = btn('Pakai Kode', 'btn--primary'); cb.type = 'submit';
        add(f0, h('h4', null, 'Punya Kode Referal?'), field('Kode dari temanmu', ci, 'rf-code', 'Hanya bisa dipakai di 7 hari pertama akun dan sebelum kamu membuat pesanan.'), cb);
        f0.addEventListener('submit', function (e) {
          e.preventDefault(); cb.disabled = true;
          B().siteRpc('apply_referral', { p_code: ci.value }).then(function (r) {
            if (r && r.ok) { ok('Kode terpasang', 'Terima kasih!'); render('referral'); }
            else err({ message: REF_MSG[r && r.code] || 'Kode tidak bisa dipakai.' }, 'Gagal');
          }).catch(function (e2) { err(e2, 'Gagal'); }).then(function () { cb.disabled = false; });
        });
        add(v.body, f0);
      }

      // tarik ke saldo
      var f1 = h('form', 'card hl-card');
      var a1 = input('number', 0, 'Nominal (Rp)'); a1.min = 1000; a1.step = 1;
      var b1 = btn('Cairkan ke Saldo Akun', 'btn--primary'); b1.type = 'submit';
      add(f1, h('h4', null, 'Tukar ke Saldo Akun'), field('Nominal (min Rp1.000)', a1, 'rf-bal', 'Langsung masuk ke saldo akun BoostAja dan bisa dipakai memesan.'), b1);
      f1.addEventListener('submit', function (e) {
        e.preventDefault(); b1.disabled = true;
        B().siteRpc('referral_to_balance', { p_amount: Number(a1.value) }).then(function (r) {
          ok('Berhasil', rp(r.amount) + ' masuk ke saldo akun.');
          if (UI().refreshBalance) UI().refreshBalance();
          render('referral');
        }).catch(function (e2) { perr(e2, 'Gagal mencairkan'); }).then(function () { b1.disabled = false; });
      });
      // tarik ke ewallet
      var f2 = h('form', 'card hl-card');
      var m2 = document.createElement('select');
      [['DANA', 'DANA'], ['OVO', 'OVO'], ['GOPAY', 'GoPay'], ['SHOPEEPAY', 'ShopeePay'], ['LINKAJA', 'LinkAja']].forEach(function (x) { var o = h('option', null, x[1]); o.value = x[0]; m2.appendChild(o); });
      var n2 = input('text', 20, 'Nomor e-wallet'); n2.setAttribute('inputmode', 'numeric');
      var p2 = input('text', 60, 'Nama pemilik akun');
      var a2 = input('number', 0, 'Nominal (Rp)'); a2.min = 10000; a2.step = 1;
      var b2 = btn('Ajukan Penarikan', 'btn--primary'); b2.type = 'submit';
      add(f2, h('h4', null, 'Tarik ke E-Wallet'), field('E-wallet', m2, 'rf-ew'), field('Nomor e-wallet', n2, 'rf-num'), field('Nama pemilik akun', p2, 'rf-name'),
        field('Nominal (min Rp10.000)', a2, 'rf-ewamt', 'Dibayar manual oleh admin ke nomor yang kamu isi. Pastikan nomor benar; kesalahan nomor bukan tanggung jawab kami.'), b2);
      f2.addEventListener('submit', function (e) {
        e.preventDefault(); b2.disabled = true;
        B().siteRpc('referral_request_ewallet', { p_amount: Number(a2.value), p_method: m2.value, p_number: n2.value, p_name: p2.value }).then(function (r) {
          ok('Permintaan terkirim', rp(r.amount) + ' akan dikirim ke e-walletmu setelah diproses admin.');
          render('referral');
        }).catch(function (e2) { perr(e2, 'Gagal mengajukan'); }).then(function () { b2.disabled = false; });
      });
      var forms = h('div', 'hl-cards'); add(forms, f1, f2); add(v.body, forms);

      // riwayat
      var hist = h('div'); add(v.body, h('h4', 'hl-sub', 'Riwayat'), hist); busy(hist);
      B().siteRpc('my_referral_history').then(function (hd) {
        clr(hist);
        var any = false;
        (hd.payouts || []).forEach(function (p) {
          any = true;
          var k = PST[p.status] || [p.status, 'info'];
          add(hist, add(h('div', 'card hl-row'), add(h('div'), h('strong', null, (p.kind === 'balance' ? 'Ke saldo akun' : 'E-wallet ' + p.method + ' ••' + (p.account_tail || '')) + ' • ' + rp(p.amount)),
            h('div', 'muted', dt(p.created_at) + (p.note ? ' • ' + p.note : ''))), badge(k[0], k[1])));
        });
        (hd.commissions || []).forEach(function (c) {
          any = true;
          add(hist, add(h('div', 'card hl-row'), add(h('div'), h('strong', null, 'Komisi dari ' + c.who), h('div', 'muted', dt(c.created_at) + ' • pesanan ' + rp(c.order_total))), badge('+ ' + rp(c.amount), 'ok')));
        });
        if (!any) add(hist, empty('Belum ada riwayat', 'Komisi muncul setelah pesanan temanmu selesai.'));
        // tumpukan avatar teman yang pernah memberi komisi (nama dari data riwayat, bukan contoh)
        var whos = []; (hd.commissions || []).forEach(function (c) { if (c.who && whos.indexOf(c.who) < 0) whos.push(c.who); });
        if (whos.length && window.BoostAjaMotion && hist.parentNode && !hist.parentNode.querySelector('.avs')) {
          hist.parentNode.insertBefore(window.BoostAjaMotion.avatars(whos), hist);
        }
      }).catch(function (e) { clr(hist); err(e, 'Riwayat gagal dimuat'); });
    }).catch(function (e) { clr(v.body); err(e, 'Referal gagal dimuat'); });
  }

  /* ---------------- ADMIN: PENARIKAN KOMISI (Owner) ---------------- */
  function renderAdminPayouts(v) {
    clr(v.body);
    var tabs = h('div', 'hl-actions'), list = h('div', 'hl-list');
    add(v.body, tabs, list);
    var cur = window.__poFilter == null ? 'pending' : window.__poFilter;
    [['pending', 'Menunggu'], ['paid', 'Dibayar'], ['rejected', 'Ditolak'], ['', 'Semua']].forEach(function (f) {
      add(tabs, btn(f[1], f[0] === cur ? 'btn--primary btn--sm' : 'btn--ghost btn--sm', function () { window.__poFilter = f[0]; render('admin-payouts'); }));
    });
    busy(list);
    B().siteRpc('admin_list_payouts', { p_status: cur || null }).then(function (rows) {
      clr(list);
      if (!rows || !rows.length) { add(list, empty('Tidak ada permintaan', 'Permintaan penarikan e-wallet akan tampil di sini.')); return; }
      rows.forEach(function (r) {
        var k = PST[r.status] || [r.status, 'info'];
        var row = h('div', 'card hl-row hl-row--col');
        add(row, add(h('div', 'hl-row__top'), h('strong', null, rp(r.amount) + ' • ' + r.method + (r.source === 'level' ? ' • Hadiah Level' : ' • Komisi Referal')), badge(k[0], k[1])));
        add(row, h('div', null, r.account_number + ' a.n. ' + r.account_name), h('div', 'muted', 'Pelanggan: ' + r.customer + ' • ' + dt(r.created_at) + (r.note ? ' • ' + r.note : '')));
        if (r.status === 'pending') {
          var act = h('div', 'hl-actions');
          var go = function (a) {
            B().siteRpc('admin_process_payout', { p_id: r.id, p_action: a, p_note: null }).then(function () { ok(a === 'paid' ? 'Ditandai dibayar' : 'Ditolak, komisi dikembalikan'); render('admin-payouts'); })
              .catch(function (e) { perr(e, 'Gagal'); });
          };
          add(act, btn('Sudah Saya Transfer', 'btn--primary btn--sm', function () {
            var M = UI().Modal;
            if (M && M.confirm) M.confirm({ title: 'Tandai sudah dibayar?', message: 'Pastikan kamu sudah mentransfer ' + rp(r.amount) + ' ke ' + r.method + ' ' + r.account_number + '. Tindakan ini tidak bisa dibatalkan.', confirmText: 'Sudah Transfer' }).then(function (y) { if (y) go('paid'); });
            else go('paid');
          }), btn('Tolak', 'btn--danger-ghost btn--sm', function () { go('rejected'); }));
          add(row, act);
        }
        add(list, row);
      });
    }).catch(function (e) { clr(list); err(e, 'Penarikan gagal dimuat'); });
  }

  /* ---------------- LEVEL PELANGGAN ---------------- */
  var TIER_CLS = { bronze: 'lv--bronze', silver: 'lv--silver', gold: 'lv--gold', platinum: 'lv--platinum', diamond: 'lv--diamond', legend: 'lv--legend', sultan: 'lv--sultan' };
  function renderLevel(v) {
    clr(v.body);
    v.sub.textContent = 'Makin banyak transaksi, makin tinggi level dan hadiahmu.';
    var holder = h('div'); add(v.body, holder); busy(holder);
    B().siteRpc('my_level').then(function (d) {
      clr(holder);
      var cls = TIER_CLS[d.tier] || '';
      var hero = h('div', 'card hl-card lv-hero ' + cls);
      var from = Number(d.level_from), to = Number(d.level_to), sp = Number(d.spent);
      var pct = Math.max(0, Math.min(100, Math.round(((sp - from) / (to - from)) * 100)));
      add(hero, add(h('div', 'lv-hero__top'), h('div', 'lv-badge', 'Lv ' + d.level), add(h('div'), h('strong', 'lv-hero__tier', d.tier_name), h('div', 'muted', 'Total transaksi ' + rp(sp)))));
      var bar = h('div', 'lv-bar'); var fill = h('span'); fill.style.width = pct + '%'; add(bar, fill);
      bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuenow', String(pct)); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
      add(hero, bar, h('div', 'muted lv-hero__note', 'Level ' + (d.level + 1) + ' tercapai di total transaksi ' + rp(to) + ' (kurang ' + rp(Math.max(0, to - sp)) + ').'));
      if (d.next_tier) add(hero, h('div', 'lv-hero__next', 'Naik ke ' + d.next_tier_name + ' di ' + rp(d.next_tier_spent) + ' • hadiah ' + rp(d.next_tier_reward)));
      add(holder, hero);

      var g = h('div', 'hl-cards');
      add(g, stat('Hadiah terkumpul', rp(d.rewards_total)), stat('Saldo hadiah', rp(d.available)), stat('Menunggu diproses', rp(d.pending)), stat('Sudah ditarik', rp(d.withdrawn)));
      add(holder, h('h4', 'hl-sub', 'Hadiah Level'), g);
      var f1 = h('form', 'card hl-card');
      var a1 = input('number', 0, 'Nominal (Rp)'); a1.min = 1000; a1.step = 1;
      var b1 = btn('Tukar ke Saldo Akun', 'btn--primary'); b1.type = 'submit';
      add(f1, h('h4', null, 'Tukar ke Saldo Akun'), field('Nominal (min Rp1.000)', a1, 'lv-bal', 'Langsung masuk ke saldo akun BoostAja dan bisa dipakai memesan.'), b1);
      f1.addEventListener('submit', function (e) {
        e.preventDefault(); b1.disabled = true;
        B().siteRpc('level_to_balance', { p_amount: Number(a1.value) }).then(function (r) {
          ok('Berhasil', rp(r.amount) + ' masuk ke saldo akun.');
          if (UI().refreshBalance) UI().refreshBalance();
          render('level');
        }).catch(function (e2) { perr(e2, 'Gagal menukar'); }).then(function () { b1.disabled = false; });
      });
      var f2 = h('form', 'card hl-card');
      var m2 = document.createElement('select');
      [['DANA', 'DANA'], ['OVO', 'OVO'], ['GOPAY', 'GoPay'], ['SHOPEEPAY', 'ShopeePay'], ['LINKAJA', 'LinkAja']].forEach(function (x) { var o = h('option', null, x[1]); o.value = x[0]; m2.appendChild(o); });
      var n2 = input('text', 20, 'Nomor e-wallet'); n2.setAttribute('inputmode', 'numeric');
      var p2 = input('text', 60, 'Nama pemilik akun');
      var a2 = input('number', 0, 'Nominal (Rp)'); a2.min = 10000; a2.step = 1;
      var b2 = btn('Ajukan Penarikan', 'btn--primary'); b2.type = 'submit';
      add(f2, h('h4', null, 'Tarik ke E-Wallet'), field('E-wallet', m2, 'lv-ew'), field('Nomor e-wallet', n2, 'lv-num'), field('Nama pemilik akun', p2, 'lv-name'),
        field('Nominal (min Rp10.000)', a2, 'lv-ewamt', 'Dibayar manual oleh admin ke nomor yang kamu isi. Pastikan nomor benar; kesalahan nomor bukan tanggung jawab kami.'), b2);
      f2.addEventListener('submit', function (e) {
        e.preventDefault(); b2.disabled = true;
        B().siteRpc('level_request_ewallet', { p_amount: Number(a2.value), p_method: m2.value, p_number: n2.value, p_name: p2.value }).then(function (r) {
          ok('Permintaan terkirim', rp(r.amount) + ' akan dikirim ke e-walletmu setelah diproses admin.');
          render('level');
        }).catch(function (e2) { perr(e2, 'Gagal mengajukan'); }).then(function () { b2.disabled = false; });
      });
      var forms = h('div', 'hl-cards'); add(forms, f1, f2); add(holder, forms);
      if ((d.payouts || []).length) {
        add(holder, h('h4', 'hl-sub', 'Riwayat Penukaran Hadiah'));
        (d.payouts || []).forEach(function (p) {
          var k2 = PST[p.status] || [p.status, 'info'];
          add(holder, add(h('div', 'card hl-row'), add(h('div'), h('strong', null, (p.kind === 'balance' ? 'Ke saldo akun' : 'E-wallet ' + p.method + ' ••' + (p.account_tail || '')) + ' • ' + rp(p.amount)),
            h('div', 'muted', dt(p.created_at) + (p.note ? ' • ' + p.note : ''))), badge(k2[0], k2[1])));
        });
      }

      add(holder, h('h4', 'hl-sub', 'Daftar Tingkatan'));
      var list = h('div', 'hl-hist');
      (d.tiers || []).forEach(function (t) {
        var row = h('div', 'card hl-row lv-row ' + (TIER_CLS[t.code] || '') + (t.code === d.tier ? ' is-now' : ''));
        var range = t.max_level ? ('Level ' + t.min_level + '-' + t.max_level) : ('Level ' + t.min_level + ' ke atas');
        var spent = t.code === 'sultan' ? ('Transaksi ' + rp(t.min_spent) + ' ke atas') : null;
        var nextTier = (d.tiers || [])[(d.tiers || []).indexOf(t) + 1];
        if (!spent) spent = 'Transaksi ' + rp(t.min_spent) + ' - ' + rp(nextTier ? nextTier.min_spent : t.min_spent);
        add(row, add(h('div'), h('strong', null, t.name + ' • ' + range), h('div', 'muted', spent), h('div', 'muted', 'Hadiah ' + rp(t.reward) + (t.reward_at_spent > t.min_spent ? ' (saat total transaksi ' + rp(t.reward_at_spent) + ')' : ''))),
          badge(t.got ? 'Hadiah diterima' : (t.code === d.tier ? 'Level kamu' : 'Belum'), t.got ? 'ok' : (t.code === d.tier ? 'info' : 'warn')));
        add(list, row);
      });
      add(holder, list, h('p', 'muted hl-note', 'Total transaksi dihitung dari pesanan yang selesai (atau sebagian selesai) setelah dikurangi pengembalian dana. Hadiah tiap tingkat diberikan satu kali.'));
    }).catch(function (e) { clr(holder); err(e, 'Level gagal dimuat'); });
  }

  /* ---------------- DEPOSIT VIA ADMIN (kode voucher) ---------------- */
  var WA_NUM = '6289674334587';
  var WST = {
    waiting: ['Menunggu konfirmasi', 'warn'], paid_claimed: ['Menunggu dicek admin', 'info'], voucher_ready: ['Voucher siap ditukar', 'info'],
    redeemed: ['Selesai', 'ok'], expired: ['Waktu konfirmasi habis', 'bad'], cancelled: ['Dibatalkan', 'bad']
  };
  var waTimer = null, waPoll = null;
  function waStop() { if (waTimer) clearInterval(waTimer); if (waPoll) clearInterval(waPoll); waTimer = waPoll = null; }
  function waFee(a) { return Math.floor((a * 70 + 5000) / 10000); }
  function waMsg(d) {
    return 'Deposit melalui kode voucher kode ' + d.code + '\nNominal: ' + rp(d.amount) + '\nTotal bayar: ' + rp(d.total);
  }
  function copyText(t, label) {
    try {
      navigator.clipboard.writeText(t).then(function () { ok('Tersalin', label || ''); }, function () { err({ message: 'Salin manual dengan menahan teks.' }, 'Gagal menyalin'); });
    } catch (e) { err({ message: 'Salin manual dengan menahan teks.' }, 'Gagal menyalin'); }
  }
  function waNumber() {
    return Promise.resolve(B().siteSettings ? B().siteSettings() : {}).then(function (c) {
      var n = String((c && c.contact_whatsapp) || '').replace(/\D/g, '');
      return n.length >= 9 ? n : WA_NUM;
    }).catch(function () { return WA_NUM; });
  }

  var WA_ROUTE = { voucher: 'deposit-wa', qris: 'deposit-qris' };
  function renderDepositWa(v) {
    waStop();
    var c = sub().toUpperCase();
    if (/^DEP-[A-Z0-9]{6}$/.test(c)) renderWaInstruction(v, c, 'voucher'); else renderWaForm(v, 'voucher');
  }
  function renderDepositQris(v) {
    waStop();
    var c = sub().toUpperCase();
    if (/^DEP-[A-Z0-9]{6}$/.test(c)) renderWaInstruction(v, c, 'qris'); else renderWaForm(v, 'qris');
  }

  function renderWaForm(v, mode) {
    clr(v.body);
    var isQ = mode === 'qris';
    v.sub.textContent = isQ ? 'Bayar ke QRIS, kirim bukti transfer, lalu admin menambah saldo. Biaya penanganan 0,7%.' : 'Isi saldo lewat admin dengan kode voucher. Biaya penanganan 0,7%.';
    var holder = h('div'); add(v.body, holder);
    if (!isQ) { buildWaForm(holder, v, mode); return; }
    busy(holder);
    B().siteRpc('qris_manual_info').then(function (c) {
      clr(holder);
      if (!c || c.enabled !== true) { add(holder, empty('Deposit QRIS belum aktif', 'Untuk sementara gunakan Deposit via Admin (kode voucher).')); var a = h('a', 'btn btn--primary', 'Deposit via Admin'); a.href = '#deposit-wa'; add(holder, a); return; }
      buildWaForm(holder, v, mode);
    }).catch(function (e) { clr(holder); err(e, 'Halaman gagal dimuat'); });
  }

  function buildWaForm(root, v, mode) {
    var isQ = mode === 'qris', route = WA_ROUTE[mode];
    var form = h('form', 'card hl-card');
    var amt = input('number', 9, 'Minimal 1.000'); amt.inputMode = 'numeric'; amt.min = '1000'; amt.max = '5000000'; amt.step = '1';
    var sum = h('dl', 'deposit-summary');
    function line(k, cls) { var d = h('div', cls || null); var dd = h('dd', null, 'Rp -'); add(d, h('dt', null, k), dd); add(sum, d); return dd; }
    var sAmt = line('Nominal deposit'), sFee = line('Biaya penanganan 0,7%'), sUni = line('Kode unik (ikut masuk saldo)'), sTot = line('Total bayar', 'deposit-summary__total'), sGot = line('Saldo masuk', 'deposit-summary__credit');
    var pend = null, seq = 0, tm = null;
    function goodAmt() { var a = Number(amt.value); return amt.value !== '' && isFinite(a) && a === Math.floor(a) && a >= 1000 && a <= 5000000 ? a : 0; }
    function upd() {
      var a = goodAmt(), raw = Number(amt.value), has = amt.value !== '' && isFinite(raw) && raw === Math.floor(raw) && raw > 0, u = pend && pend.amount === a ? pend.unique_code : null;
      sAmt.textContent = has ? rp(raw) : 'Rp -'; sFee.textContent = has ? rp(waFee(raw)) : 'Rp -';
      sUni.textContent = u != null ? rp(u) : (a ? 'Menghitung...' : 'Rp -');
      sTot.textContent = u != null ? rp(a + waFee(a) + u) : 'Rp -'; sGot.textContent = u != null ? rp(a + u) : 'Rp -';
    }
    function fetchUnique() {
      var a = goodAmt(); pend = null; upd();
      clearTimeout(tm); if (!a) return;
      var my = ++seq;
      tm = setTimeout(function () {
        B().siteRpc('preview_deposit_unique', { p_amount: a }).then(function (r) { if (my === seq && r && goodAmt() === a) { pend = { amount: a, unique_code: r.unique_code }; upd(); } })
          .catch(function () { if (my === seq) sUni.textContent = 'Ditentukan saat dibuat'; });
      }, 350);
    }
    amt.addEventListener('input', fetchUnique);
    if (isQ && window.BA_DEP_AMT) { amt.value = String(window.BA_DEP_AMT); window.BA_DEP_AMT = null; fetchUnique(); }
    var chips = h('div', 'chip-row');
    [10000, 25000, 50000, 100000].forEach(function (n) {
      var b = h('button', 'chip', new Intl.NumberFormat('id-ID').format(n)); b.type = 'button';
      b.addEventListener('click', function () { amt.value = String(n); fetchUnique(); });
      add(chips, b);
    });
    var go = btn('Lanjut Deposit', 'btn--primary btn--block btn--lg'); go.type = 'submit';
    add(form, field('Jumlah Deposit (Rp)', amt, 'wa-amt', 'Minimal Rp1.000. Kode unik 1-150 ditambahkan ke total bayar dan ikut masuk ke saldo kamu, biaya penanganan 0,7% hanya ke total bayar.'), chips, sum, go);
    var hist = h('div', 'hl-hist');
    add(root, form, h('h4', 'hl-sub', isQ ? 'Riwayat Deposit QRIS' : 'Riwayat Deposit via Admin'), hist);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var a = goodAmt();
      if (!a) { err({ message: 'Nominal harus angka bulat 1.000 sampai 5.000.000.' }, 'Nominal belum benar'); return; }
      var f = waFee(a), M = UI().Modal, u = pend && pend.amount === a ? pend.unique_code : null;
      var run = function () {
        go.disabled = true;
        B().siteRpc(isQ ? 'create_qris_deposit' : 'create_wa_deposit', { p_amount: a, p_unique: u }).then(function (d) {
          ok('Deposit dibuat', isQ ? 'Kode deposit ' + d.code + '. Bayar tepat ' + rp(d.total) + ', lalu kirim bukti transfer.' : 'Kode deposit ' + d.code + '. Total bayar ' + rp(d.total) + '. Segera konfirmasi lewat WhatsApp admin.');
          BA_GO(route + '/' + d.code);
        }).catch(function (e2) { err(e2, 'Deposit gagal dibuat'); }).then(function () { go.disabled = false; });
      };
      var rows = [['Nominal deposit', rp(a)], ['Biaya penanganan 0,7%', rp(f)]];
      if (u != null) rows.push(['Kode unik', rp(u)], ['Total bayar', rp(a + f + u)], ['Saldo masuk', rp(a + u)]); else rows.push(['Total bayar', 'dengan kode unik 1-150'], ['Saldo masuk', 'nominal + kode unik']);
      if (M && M.confirm) M.confirm({
        title: 'Buat deposit?', message: isQ ? 'Setelah dibuat kamu punya waktu 1 jam untuk membayar ke QRIS dan mengirim bukti transfer. Bayar dengan nominal yang persis sama.' : 'Setelah dibuat kamu mendapat kode deposit dan punya waktu 1 jam untuk menghubungi admin lewat WhatsApp.',
        rows: rows, confirmText: 'Buat Deposit'
      }).then(function (y) { if (y) run(); }); else run();
    });

    busy(hist);
    B().siteRpc('my_wa_deposits').then(function (rows) {
      clr(hist);
      rows = (rows || []).filter(function (r) { return (r.method || 'voucher') === mode; });
      if (!rows.length) { add(hist, empty('Belum ada deposit', isQ ? 'Deposit QRIS yang kamu buat tampil di sini.' : 'Deposit via admin yang kamu buat tampil di sini.')); return; }
      rows.forEach(function (r) {
        var k = WST[r.status] || [r.status, 'info'];
        var row = h('a', 'card hl-row'); row.href = '#' + route + '/' + r.code;
        add(row, add(h('div'), h('strong', null, r.code + ' • ' + rp(r.amount)), h('div', 'muted', dt(r.created_at) + ' • bayar ' + rp(r.total))), badge(k[0], k[1]));
        add(hist, row);
      });
    }).catch(function (e) { clr(hist); err(e, 'Riwayat gagal dimuat'); });
  }

  function renderWaInstruction(v, code, mode) {
    var route = WA_ROUTE[mode] || 'deposit-wa';
    clr(v.body);
    v.sub.textContent = 'Ikuti langkah di bawah untuk menyelesaikan deposit.';
    var state = { d: null, offset: 0 };
    var holder = h('div');
    add(v.body, holder);

    function draw(d, wa, cfg) {
      clr(holder);
      var k = WST[d.status] || [d.status, 'info'];
      var open = d.status === 'waiting', t0 = Date.parse(d.expires_at);
      var top = h('div', 'card hl-card dep-wa-top');
      var tl = h('div', 'dep-wa-timer');
      var tv = h('strong', null, '--:--');
      if (open) add(tl, h('span', null, d.method === 'qris' ? 'Bayar paling lama dalam ' : 'Konfirmasi ke admin via WhatsApp paling lama dalam '), tv);
      else if (d.status === 'expired') add(tl, h('span', null, 'Waktu konfirmasi sudah habis. Jika kamu sudah membayar, tetap hubungi admin dengan kode ini.'));
      else add(tl, h('span', null, k[0]));
      var codeRow = h('div', 'dep-wa-code');
      add(codeRow, h('small', 'muted', 'Kode deposit'), h('strong', 'dep-wa-code__v', d.code), badge(k[0], k[1]),
        btn('Salin', 'btn--ghost btn--sm', function () { copyText(d.code, 'Kode deposit'); }));
      add(top, tl, codeRow);
      add(holder, top);
      if (open) {
        var tick = function () {
          var left = Math.max(0, Math.floor((t0 - (Date.now() + state.offset)) / 1000));
          tv.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
          if (left <= 0) { waStop(); state.d = null; refresh(); }
        };
        tick(); waTimer = setInterval(tick, 1000);
      }

      var sum = h('dl', 'deposit-summary card hl-card');
      (d.unique_code > 0 ? [['Nominal deposit', rp(d.amount)], ['Biaya penanganan 0,7%', rp(d.fee)], ['Kode unik (ikut masuk saldo)', rp(d.unique_code)], ['Total bayar', rp(d.total), 'deposit-summary__total'], ['Saldo masuk', rp(d.amount + d.unique_code), 'deposit-summary__credit']] : [['Nominal deposit', rp(d.amount)], ['Biaya penanganan 0,7%', rp(d.fee)], ['Total bayar', rp(d.total), 'deposit-summary__total'], ['Saldo masuk', rp(d.amount), 'deposit-summary__credit']]).forEach(function (r) {
        add(sum, add(h('div', r[2] || null), h('dt', null, r[0]), h('dd', null, r[1])));
      });
      add(holder, sum);
      if (d.method === 'qris') { drawQris(d, wa, cfg); return; }

      if (d.status === 'waiting' || d.status === 'expired' || d.status === 'voucher_ready') {
        var a = h('a', 'btn btn--primary btn--block btn--lg');
        a.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(waMsg(d));
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        add(a, h('span', null, 'Konfirmasi via WhatsApp Admin'));
        add(holder, a, h('p', 'muted hl-note', 'Pesan sudah terisi otomatis: "Deposit melalui kode voucher kode ' + d.code + '". Jangan ubah kodenya.'));
      }

      var how = h('section', 'card hl-prose');
      add(how, h('h3', null, 'Cara Pembayaran'));
      var ol = h('ol', 'dep-wa-steps');
      ['Tekan tombol WhatsApp di atas dan kirim pesan yang sudah terisi (kode deposit ' + d.code + ').',
       'Admin membalas dengan tujuan pembayaran. Bayar tepat ' + rp(d.total) + ' (sudah termasuk biaya penanganan 0,7%).',
       'Kirim bukti pembayaran di chat WhatsApp yang sama.',
       'Setelah pembayaran dicek, admin mengirim kode voucher kepadamu lewat WhatsApp.'
      ].forEach(function (t) { add(ol, h('li', null, t)); });
      add(how, ol, h('h3', null, 'Cara Memasukkan Kode Voucher'));
      var ol2 = h('ol', 'dep-wa-steps');
      ['Buka menu Tukar Voucher (tombol di bawah).', 'Tempel kode voucher dari admin, lalu tekan Tukar.', 'Saldo ' + rp(d.amount + (d.unique_code || 0)) + ' langsung masuk ke akunmu.'].forEach(function (t) { add(ol2, h('li', null, t)); });
      add(how, ol2);
      var go = h('a', 'btn btn--ghost btn--block', 'Buka Tukar Voucher'); go.href = '#voucher';
      add(how, go, h('p', 'muted hl-note', 'Kode voucher hanya berlaku untuk akun ini dan sekali pakai. Jangan bagikan ke siapa pun. Bayar hanya ke tujuan yang diberikan admin resmi lewat nomor WhatsApp di atas.'));
      add(holder, how);

      if (d.status === 'waiting') {
        add(holder, btn('Batalkan Deposit', 'btn--danger-ghost btn--sm', function () {
          B().siteRpc('cancel_wa_deposit', { p_code: d.code }).then(function () { ok('Deposit dibatalkan', ''); refresh(); }).catch(function (e) { err(e, 'Gagal membatalkan'); });
        }));
      }
      var back = h('a', 'btn btn--ghost btn--sm', 'Kembali ke Deposit'); back.href = '#' + route;
      add(holder, back);
    }

    function drawQris(d, wa, cfg) {
      cfg = cfg || {};
      var openPay = d.status === 'waiting' || d.status === 'expired';
      if (openPay) {
        var qc = h('section', 'card hl-card dep-qris');
        add(qc, h('h3', null, 'Bayar dengan QRIS'));
        if (cfg.image) {
          var im = h('img', 'dep-qris__img'); im.src = /^https:/.test(cfg.image) ? cfg.image : '/' + String(cfg.image).replace(/^\/+/, ''); im.alt = 'QRIS pembayaran'; im.loading = 'lazy';
          im.style.cssText = 'display:block;width:100%;max-width:340px;min-height:120px;margin:8px auto;border-radius:12px';
          im.addEventListener('error', function () { im.replaceWith(h('p', 'muted', 'Gambar QRIS gagal dimuat. Muat ulang halaman atau hubungi admin lewat WhatsApp.')); });
          add(qc, im);
        } else add(qc, h('p', 'muted', 'QRIS belum dipasang admin. Hubungi admin lewat WhatsApp.'));
        if (cfg.name) add(qc, h('p', 'muted hl-note', 'Nama yang tampil saat scan: ' + cfg.name + '. Itu rekening penerima pembayaran BoostAja.ID.'));
        add(qc, h('p', null, 'Scan dengan e-wallet atau m-banking, lalu bayar tepat ' + rp(d.total) + '. Nominal harus sama persis agar admin bisa mencocokkan.'));
        add(holder, qc);
        var note = input('text', 60, 'Nama pengirim atau e-wallet (opsional)'); note.setAttribute('aria-label', 'Nama pengirim');
        var file = h('input'); file.type = 'file'; file.accept = 'image/*'; file.setAttribute('aria-label', 'Bukti transfer');
        var prev = h('img'); prev.alt = 'Pratinjau bukti transfer'; prev.hidden = true; prev.style.cssText = 'max-width:220px;max-height:260px;border-radius:10px;margin-top:8px';
        var proof = null;
        file.addEventListener('change', function () {
          proof = null; prev.hidden = true;
          var f = file.files && file.files[0]; if (!f) return;
          if (!/^image\//.test(f.type)) { err({ message: 'Pilih file gambar (foto atau screenshot).' }, 'Bukti tidak valid'); file.value = ''; return; }
          var url = URL.createObjectURL(f), im = new Image();
          im.onload = function () {
            var sc = Math.min(1, 1100 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(im.width * sc)); cv.height = Math.max(1, Math.round(im.height * sc));
            var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
            var q = 0.72, out = cv.toDataURL('image/jpeg', q);
            while (out.length > 420000 && q > 0.3) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
            URL.revokeObjectURL(url);
            if (out.length > 440000) { err({ message: 'Gambar terlalu besar. Coba screenshot bukti transfer.' }, 'Bukti terlalu besar'); file.value = ''; return; }
            proof = out; prev.src = out; prev.hidden = false;
          };
          im.onerror = function () { URL.revokeObjectURL(url); err({ message: 'Gambar tidak bisa dibaca. Coba file lain.' }, 'Bukti tidak valid'); file.value = ''; };
          im.src = url;
        });
        var claim = btn('Saya sudah bayar', 'btn--primary btn--block btn--lg', function () {
          if (!proof) { err({ message: 'Unggah foto atau screenshot bukti transfer dulu.' }, 'Bukti transfer wajib'); return; }
          claim.disabled = true;
          B().siteRpc('claim_qris_paid', { p_code: d.code, p_note: note.value.trim() || null, p_proof: proof }).then(function () { ok('Terkirim', 'Admin akan mengecek pembayaranmu.'); state.d = null; refresh(); })
            .catch(function (e) { claim.disabled = false; err(e, 'Gagal mengirim'); });
        });
        var fc = h('div', 'card hl-card');
        add(fc, h('h3', null, 'Kirim Bukti Transfer'), h('p', 'muted hl-note', 'Setelah membayar, unggah bukti transfer lalu tekan tombol di bawah. Pengecekan oleh admin biasanya 0-2 jam.'),
          field('Bukti transfer (wajib)', file, 'qris-proof', 'Foto atau screenshot dari e-wallet atau m-banking. Pastikan nominal dan waktunya terlihat.'), prev,
          field('Nama pengirim', note, 'qris-note', 'Opsional. Membantu admin menemukan pembayaranmu.'), claim);
        add(holder, fc);
      } else if (d.status === 'paid_claimed') {
        var pc = h('section', 'card hl-card');
        add(pc, h('h3', null, 'Pembayaran sedang dicek'), h('p', null, 'Bukti transfer sudah diterima. Admin mencocokkan pembayaran ' + rp(d.total) + ' dengan mutasi, biasanya 0-2 jam. Saldo ' + rp(d.amount + d.unique_code) + ' masuk setelah dikonfirmasi. Halaman ini diperbarui otomatis.'));
        var a2 = h('a', 'btn btn--ghost btn--block', 'Hubungi Admin via WhatsApp');
        a2.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Deposit QRIS kode ' + d.code + ' sudah dibayar ' + rp(d.total)); a2.target = '_blank'; a2.rel = 'noopener noreferrer';
        add(pc, a2); add(holder, pc);
      } else if (d.status === 'redeemed') {
        add(holder, add(h('section', 'card hl-card'), h('h3', null, 'Deposit berhasil'), h('p', null, 'Saldo ' + rp(d.amount + d.unique_code) + ' sudah masuk ke akunmu.')));
      }
      if (d.status === 'waiting') {
        add(holder, btn('Batalkan Deposit', 'btn--danger-ghost btn--sm', function () {
          B().siteRpc('cancel_wa_deposit', { p_code: d.code }).then(function () { ok('Deposit dibatalkan', ''); state.d = null; refresh(); }).catch(function (e) { err(e, 'Gagal membatalkan'); });
        }));
      }
      var bk = h('a', 'btn btn--ghost btn--sm', 'Kembali ke Deposit'); bk.href = '#' + route; add(holder, bk);
    }

    function refresh() {
      return Promise.all([B().siteRpc('my_wa_deposit', { p_code: code }), waNumber(), B().siteRpc('qris_manual_info').catch(function () { return {}; })]).then(function (r) {
        var d = r[0], st = Date.parse(d.server_time);
        if ((d.method || 'voucher') !== mode) { BA_GO(WA_ROUTE[d.method || 'voucher'] + '/' + code); return; }
        if (isFinite(st)) state.offset = st - Date.now();
        var changed = !state.d || state.d.status !== d.status;
        state.d = d;
        if (changed) { waStop(); draw(d, r[1], r[2]); startPoll(); }
        if (d.status === 'redeemed' && UI().refreshBalance) UI().refreshBalance();
      }).catch(function (e) { clr(holder); err(e, 'Deposit gagal dimuat'); add(holder, empty('Deposit tidak ditemukan', 'Periksa kode deposit atau kembali ke halaman Deposit.')); });
    }
    function startPoll() {
      if (waPoll) clearInterval(waPoll);
      if (state.d && (state.d.status === 'waiting' || state.d.status === 'voucher_ready' || state.d.status === 'paid_claimed')) {
        waPoll = setInterval(function () {
          if (BA_HASH().indexOf('#' + route + '/') !== 0) { waStop(); return; }
          refresh();
        }, 15000);
      }
    }
    busy(holder);
    refresh();
  }


  /* ---------------- BELI NOMOR (OTP) ---------------- */
  var nkPoll = null, nkSeq = 0;
  function nkStop() { if (nkPoll) { clearInterval(nkPoll); nkPoll = null; } nkSeq++; }
  var nkServer = 's2';
  var NK_SRV = { s2: 'sms', s5: 'wa', s6: 'wa', s7: 'f3', s8: 'f3', s10: 'f3', s11: 'f3' };
  function nkFlow() { return NK_SRV[nkServer] || 'sms'; }
  function nkOutTitle() { return 'Stok nomor kosong (server ' + String(nkServer).toUpperCase() + ')'; }
  function nkOutBox(e, tip) {
    var d = empty(nkOutTitle(), tip || 'Server ini sedang kosong atau error. Coba negara, operator, atau aplikasi lain, atau pindah ke server lain.');
    var m = e && e.message ? String(e.message) : ''; var i = m.indexOf('[diagnosa Owner');
    if (i >= 0) add(d, h('p', 'muted nk-hint', m.slice(i)));
    return d;
  }
  function nkCall(body) { if (body && body.server == null) body.server = nkServer; return B().nokosCall(body); }
  var NK_ST = { creating: ['Membuat...', 'info'], pending: ['Menunggu kode', 'warn'], received: ['Kode masuk', 'ok'], finished: ['Selesai', 'ok'], cancelled: ['Dibatalkan', 'err'], expired: ['Kedaluwarsa', 'err'], failed: ['Gagal', 'err'] };
  function copyText(t, label) {
    function done() { ok('Disalin', label || t); }
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, done); return; } } catch (e) { /* lanjut */ }
    var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* abaikan */ } document.body.removeChild(ta); done();
  }
  function renderNokos(v) {
    nkStop();
    clr(v.body);
    var my = nkSeq;
    var wrap = h('div', 'nk'); add(v.body, wrap);
    busy(wrap);
    B().siteRpc('nokos_public').then(function (p) {
      if (my !== nkSeq) return;
      clr(wrap);
      if (!p || !p.enabled) { add(wrap, empty('Beli Nomor belum aktif', 'Fitur ini sedang disiapkan. Silakan cek lagi nanti.')); return; }
      nokosUi(wrap, my);
    }).catch(function (e) { clr(wrap); err(e, 'Gagal memuat'); });
  }
  var NK_COL = ['#d6336c', '#7048e8', '#e8590c', '#1c7ed6', '#0c8599', '#2f9e44', '#c2255c', '#5f3dc4', '#f08c00', '#1971c2'];
  function nkDot(name) {
    var n = String(name || '?'), c = 0; for (var k = 0; k < n.length; k++) c = (c * 31 + n.charCodeAt(k)) % 997;
    var d = h('i', 'nk-dot', n.charAt(0).toUpperCase()); d.style.background = NK_COL[c % NK_COL.length]; return d;
  }
  function nkChip(label, active, fn, dotName) {
    var b = h('button', 'chip nk-chip' + (active ? ' is-active' : '')); b.type = 'button';
    if (dotName !== false) add(b, nkDot(dotName || label));
    add(b, h('span', null, label)); b.addEventListener('click', fn); return b;
  }
  function nkStep(n, title) { var c = h('div', 'card hl-card nk-step'); add(c, h('h4', 'nk-step__t', n + '. ' + title)); return c; }
  function nokosUi(wrap, my) {
    var cur = { app: null, appName: '', country: null, countryName: '', op: 0, prod: null };
    var countries = [];
    var s1 = nkStep(1, 'Pilih aplikasi'), s2 = nkStep(2, 'Pilih negara'), s3 = nkStep(3, 'Pilih operator'), s4 = nkStep(4, 'Pilih harga / stok');
    var srvRow = h('div', 'nk-chips'); nkServer = 's2';
    var s0 = nkStep(0, 'Pilih server'); s0.firstChild.textContent = 'Server'; add(s0, srvRow, h('p', 'muted nk-hint', 'Setiap server punya stok dan harga sendiri. Jika stok kosong, coba server lain. S5 dan S6 mengirim kode OTP lewat WhatsApp (bukan untuk membeli nomor WhatsApp).'));
    function drawServers() {
      clr(srvRow);
      Object.keys(NK_SRV).forEach(function (k) {
        add(srvRow, nkChip(k.toUpperCase(), nkServer === k, function () {
          if (nkServer === k) return; nkServer = k;
          cur.app = null; cur.appName = ''; cur.country = null; cur.countryName = ''; cur.op = 0; cur.prod = null; go.disabled = true; go.textContent = 'Pesan Nomor';
          clr(prods); clr(ops); refreshSteps(); drawServers(); loadCountries(); loadApps();
        }, false));
      });
    }
    var qa = input('search', 40, 'Cari aplikasi (WhatsApp, Telegram, Shopee, ...)'); qa.setAttribute('aria-label', 'Cari aplikasi');
    var qc = input('search', 40, 'Cari negara'); qc.setAttribute('aria-label', 'Cari negara');
    var apps = h('div', 'nk-chips'), cts = h('div', 'nk-chips'), ops = h('div', 'nk-chips'), prods = h('div', 'nk-prods');
    var go = btn('Pesan Nomor', 'btn--primary btn--lg btn--block', null); go.disabled = true;
    var hint = h('p', 'muted nk-hint', 'Kode OTP dikirim ke nomor yang kamu dapat. Kalau tidak ada kode dalam 20 menit, saldo kembali otomatis.');
    add(s1, qa, apps); add(s2, qc, cts); add(s3, ops); add(s4, prods, go, hint);
    var orders = h('div', 'hl-hist');
    add(wrap, s0, s1, s2, s3, s4, h('h4', 'nk-h', 'Pesanan nomor saya'), orders);
    s3.hidden = true; s4.hidden = true;

    function refreshSteps() { var wa = nkFlow() === 'wa'; s2.hidden = wa; s3.hidden = wa || !(cur.app && cur.country); s4.hidden = wa ? !cur.app : s3.hidden; }
    function loadApps() {
      busy(apps, 'Memuat aplikasi...');
      nkCall({ action: 'apps', search: qa.value.trim() }).then(function (r) {
        clr(apps); var list = (r && r.data) || [];
        if (!list.length) { add(apps, qa.value.trim() ? h('p', 'muted', 'Aplikasi tidak ditemukan.') : nkOutBox(null)); return; }
        list.slice(0, 36).forEach(function (a) {
          add(apps, nkChip(a.price ? a.name + ' · ' + rp(a.price) : a.name, cur.app === a.id, function () { cur.app = a.id; cur.appName = a.name; cur.op = 0; cur.prod = null; [].forEach.call(apps.children, function (x) { x.classList.remove('is-active'); }); this.classList.add('is-active'); refreshSteps(); if (nkFlow() === 'f3') { cur.country = null; cur.countryName = ''; clr(prods); clr(ops); loadCountries(); } else if (nkFlow() === 'wa') loadProds(); else loadOps(); }));
        });
      }).catch(function (e) { clr(apps); add(apps, nkOutBox(e)); });
    }
    function drawCountries() {
      clr(cts); var f = qc.value.trim().toLowerCase();
      var list = countries.filter(function (c) { return !f || c.name.toLowerCase().indexOf(f) >= 0; }).slice(0, 30);
      if (!list.length) { add(cts, h('p', 'muted', 'Negara tidak ditemukan.')); return; }
      list.forEach(function (c) {
        var b = nkChip(c.name, cur.country === c.id, function () { cur.country = c.id; cur.countryName = c.name; cur.op = 0; cur.prod = null; refreshSteps(); drawCountries(); loadOps(); }, false);
        if (c.flag) b.insertBefore(h('span', 'nk-flag', c.flag), b.firstChild);
        add(cts, b);
      });
    }
    function loadOps() {
      refreshSteps(); clr(prods); go.disabled = true; cur.prod = null;
      if (!cur.app || !cur.country) return;
      busy(ops, 'Memuat operator...');
      nkCall({ action: 'operators', country_id: cur.country, platform_id: cur.app }).then(function (r) {
        clr(ops);
        add(ops, nkChip('Semua operator', cur.op === 0, function () { cur.op = 0; markOps(this); loadProds(); }, 'S'));
        ((r && r.data) || []).forEach(function (o) { add(ops, nkChip(o.name, cur.op === o.id, function () { cur.op = o.id; markOps(this); loadProds(); })); });
        loadProds();
      }).catch(function () { clr(ops); add(ops, nkChip('Semua operator', true, function () {}, 'S')); loadProds(); });
    }
    function markOps(el) { [].forEach.call(ops.children, function (x) { x.classList.remove('is-active'); }); el.classList.add('is-active'); }
    function loadProds() {
      busy(prods, 'Memuat harga...'); cur.prod = null; go.disabled = true;
      nkCall({ action: 'products', country_id: cur.country, platform_id: cur.app, operator_id: cur.op || undefined }).then(function (r) {
        clr(prods); var list = (r && r.data) || [];
        if (!list.length) { add(prods, empty(nkOutTitle(), 'Belum ada nomor tersedia untuk pilihan ini. Coba operator, negara, atau aplikasi lain, atau pindah ke server lain.')); return; }
        list.forEach(function (p) {
          var row = h('button', 'nk-prod'); row.type = 'button';
          var info = h('div', 'nk-prod__i'); add(info, h('strong', null, p.name || cur.appName), h('span', 'muted', (p.operator || 'Semua operator')));
          add(row, nkDot(p.name || cur.appName), info, h('span', 'muted nk-prod__s', new Intl.NumberFormat('id-ID').format(p.stock) + ' stok'), h('b', 'nk-prod__p', rp(p.price)));
          row.addEventListener('click', function () { cur.prod = p; [].forEach.call(prods.children, function (x) { x.classList.remove('is-active'); }); row.classList.add('is-active'); go.disabled = false; go.textContent = 'Pesan Nomor · ' + rp(p.price); });
          add(prods, row);
        });
      }).catch(function (e) { clr(prods); add(prods, nkOutBox(e)); });
    }
    go.addEventListener('click', function () {
      var p = cur.prod; if (!p) return;
      if (!window.confirm('Beli nomor ' + cur.appName + (cur.countryName && nkFlow() !== 'wa' ? ' (' + cur.countryName + ')' : '') + ' seharga ' + rp(p.price) + '? Saldo dipotong sekarang. Jika tidak ada kode dalam 20 menit, saldo kembali.')) return;
      go.disabled = true;
      nkCall({ action: 'order', country_id: cur.country, platform_id: cur.app, product_id: p.id, carrier: (nkServer === 's11' && cur.op) ? cur.op : undefined, service_name: cur.appName, country_name: nkFlow() === 'wa' ? '' : cur.countryName }).then(function (r) {
        ok('Nomor didapat', r.phone); loadOrders(); if (UI().refreshBalance) UI().refreshBalance();
      }).catch(function (e) { err(e, /OUT_OF_STOCK|ORDER_FAILED/.test(String((e && e.code) || '') + String((e && e.message) || '')) ? nkOutTitle() : 'Pesanan gagal'); loadProds(); }).then(function () { go.disabled = !cur.prod; });
    });
    var qt = null, qt2 = null;
    qa.addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(loadApps, 400); });
    qc.addEventListener('input', function () { clearTimeout(qt2); qt2 = setTimeout(drawCountries, 150); });
    function loadCountries() {
      if (nkFlow() === 'wa') { countries = []; clr(cts); return; }
      if (nkFlow() === 'f3' && !cur.app) { countries = []; clr(cts); add(cts, h('p', 'muted', 'Pilih aplikasi dulu, lalu negara yang tersedia akan muncul.')); return; }
      busy(cts, 'Memuat negara...');
      nkCall({ action: 'countries', service: nkFlow() === 'f3' ? cur.app : undefined }).then(function (r) {
        countries = ((r && r.data) || []).slice().sort(function (a, b) { var ai = /^indonesia$/i.test(a.name) ? 0 : 1, bi = /^indonesia$/i.test(b.name) ? 0 : 1; return ai - bi || a.name.localeCompare(b.name); });
        var idn = countries[0]; if (idn && /^indonesia$/i.test(idn.name)) { cur.country = idn.id; cur.countryName = idn.name; }
        drawCountries();
        if (nkFlow() === 'f3' && cur.app && cur.country) loadOps();
      }).catch(function (e) { clr(cts); add(cts, nkOutBox(e)); });
    }
    drawServers(); loadCountries();
    loadApps();

    /* ----- Daftar pesanan + polling ----- */
    var lastCheck = {}, extra = {};
    function orderCard(o) {
      var c = h('div', 'card hl-card nk-order');
      var st = NK_ST[o.status] || [o.status, 'info'];
      var head = h('div', 'nk-order__h');
      add(head, h('strong', null, o.service + (o.country ? ' · ' + o.country : '')), badge(st[0], st[1]));
      add(c, head);
      if (o.phone) {
        var ph = h('div', 'nk-phone'); add(ph, h('span', 'nk-phone__n', o.phone), btn('Salin nomor', 'btn--ghost btn--sm', function () { copyText(o.phone, o.phone); })); add(c, ph);
      }
      if (o.otp) {
        var ot = h('div', 'nk-otp'); add(ot, h('span', 'muted', 'Kode OTP'), h('strong', 'nk-otp__c', o.otp), btn('Salin kode', 'btn--ghost btn--sm', function () { copyText(o.otp, o.otp); })); add(c, ot);
        if (o.sms) add(c, h('p', 'muted nk-sms', o.sms));
      }
      var meta = h('p', 'muted'); meta.textContent = rp(o.price) + ' · ' + dt(o.created_at); add(c, meta);
      var act = h('div', 'hl-actions');
      if (o.status === 'pending') {
        var left = Math.max(0, Math.round((new Date(o.expires_at).getTime() - Date.now()) / 1000));
        add(c, h('p', 'muted', 'Menunggu kode SMS... sisa waktu ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')));
        add(act, btn('Batalkan & kembalikan saldo', 'btn--ghost btn--sm', function () { nkCall({ action: 'cancel', order_id: o.id }).then(function () { ok('Dibatalkan', 'Saldo dikembalikan.'); loadOrders(); if (UI().refreshBalance) UI().refreshBalance(); }).catch(function (e) { err(e, 'Belum bisa dibatalkan'); }); }));
      }
      if (o.status === 'received') {
        add(act, btn('Kirim ulang kode', 'btn--ghost btn--sm', function () { nkCall({ action: 'resend', order_id: o.id }).then(function () { ok('Diminta', 'Kode baru akan masuk sebentar lagi.'); extra[o.id] = Date.now() + 120000; }).catch(function (e) { err(e, 'Belum bisa kirim ulang'); }); }));
        add(act, btn('Selesai', 'btn--primary btn--sm', function () { nkCall({ action: 'finish', order_id: o.id }).then(function () { loadOrders(); }).catch(function (e) { err(e, 'Gagal'); }); }));
      }
      if (act.firstChild) add(c, act);
      return c;
    }
    function loadOrders(quiet) {
      var m = nkSeq;
      B().siteRpc('nokos_my_orders', { p_limit: 30 }).then(function (rows) {
        if (m !== nkSeq) return;
        clr(orders);
        if (!rows || !rows.length) { add(orders, empty('Belum ada pesanan nomor', 'Nomor yang kamu beli akan tampil di sini.')); return; }
        rows.forEach(function (o) { add(orders, orderCard(o)); });
        window.__nkRows = rows;
      }).catch(function (e) { if (!quiet) { clr(orders); err(e, 'Pesanan gagal dimuat'); } });
    }
    busy(orders);
    loadOrders();
    nkPoll = setInterval(function () {
      if (BA_HASH() !== '#nokos') { nkStop(); return; }
      var rows = window.__nkRows || [], todo = rows.filter(function (o) { return o.status === 'pending' || (extra[o.id] && extra[o.id] > Date.now()); });
      if (!todo.length) { loadOrders(true); return; }
      Promise.all(todo.map(function (o) { return nkCall({ action: 'check', order_id: o.id }).catch(function () { return null; }); })).then(function () { loadOrders(true); if (UI().refreshBalance) UI().refreshBalance(); });
    }, 5000);
  }

  /* ---------------- ADMIN: BELI NOMOR (Owner) ---------------- */
  function renderAdminNokos(v) {
    clr(v.body);
    var cfg = h('div', 'card hl-card'); var list = h('div', 'hl-hist');
    add(v.body, cfg, h('h4', 'nk-h', 'Pesanan terbaru'), list);
    busy(cfg); busy(list);
    function load() {
      B().siteRpc('admin_nokos_get').then(function (d) {
        clr(cfg); clr(list);
        add(cfg, h('h4', null, 'Pengaturan Beli Nomor'), h('p', 'muted', 'Kunci penyedia dipasang di Supabase Edge Function Secrets (NOKOS_API_KEY), bukan di sini. Harga jual = harga penyedia + markup, dibulatkan ke atas.'));
        var en = document.createElement('input'); en.type = 'checkbox'; en.checked = !!d.enabled;
        var lab = h('label', 'hl-check'); add(lab, en, h('span', null, ' Aktifkan fitur Beli Nomor untuk pelanggan'));
        var mk = input('number', 6, '30'); mk.min = 0; mk.max = 500; mk.step = 0.5; mk.value = d.markup_percent;
        var save = btn('Simpan', 'btn--primary', function () {
          save.disabled = true;
          B().siteRpc('admin_nokos_set', { p_enabled: en.checked, p_markup: Number(mk.value) }).then(function () { ok('Tersimpan', en.checked ? 'Beli Nomor aktif.' : 'Beli Nomor nonaktif.'); load(); }).catch(function (e) { err(e, 'Gagal menyimpan'); }).then(function () { save.disabled = false; });
        });
        add(cfg, lab, field('Markup (%)', mk, 'nk-mk', 'Contoh 30 berarti harga penyedia Rp1.000 dijual Rp1.300.'), save);
        var rows = d.orders || [];
        if (!rows.length) { add(list, empty('Belum ada pesanan', 'Pesanan Beli Nomor pelanggan akan tampil di sini.')); return; }
        rows.forEach(function (o) {
          var c = h('div', 'card hl-card nk-order'); var st = NK_ST[o.status] || [o.status, 'info'];
          var head = h('div', 'nk-order__h'); add(head, h('strong', null, o.service_name + ' · ' + o.country_name), badge(st[0], st[1])); add(c, head);
          var profit = (o.cost != null && !o.refunded && (o.status === 'received' || o.status === 'finished')) ? ' · Untung ' + rp(Number(o.price) - Number(o.cost)) : '';
          add(c, h('p', 'muted', (o.customer || 'Pelanggan') + ' · ' + (o.phone || '-') + ' · Bayar ' + rp(o.price) + (o.cost != null ? ' · Modal ' + rp(o.cost) : '') + profit + (o.refunded ? ' · Sudah direfund' : '') + ' · ' + dt(o.created_at)));
          add(list, c);
        });
      }).catch(function (e) { clr(cfg); clr(list); err(e, 'Gagal memuat'); });
    }
    load();
  }

  /* ---------------- ADMIN: DEPOSIT WHATSAPP (Owner) ---------------- */
  var wafilter = '';
  function renderAdminWaDeposits(v) { adminDeposits(v, 'voucher'); }
  function renderAdminQrisDeposits(v) { adminDeposits(v, 'qris'); }
  function adminDeposits(v, mode) {
    waStop();
    clr(v.body);
    var isQ = mode === 'qris', myHash = isQ ? '#admin-qris-deposits' : '#admin-wa-deposits';
    wafilter = '';
    if (isQ) add(v.body, qrisSettingsCard());
    var bar = h('div', 'card hl-card');
    var q = input('search', 40, 'Cari kode deposit, kode voucher, atau nama pelanggan');
    q.setAttribute('aria-label', 'Cari deposit');
    add(bar, q);
    var chips = h('div', 'chip-row chip-row--scroll');
    var CH = isQ ? [['', 'Semua'], ['paid_claimed', 'Perlu dicek'], ['waiting', 'Belum bayar'], ['redeemed', 'Selesai'], ['expired', 'Kedaluwarsa'], ['cancelled', 'Dibatalkan']] : [['', 'Semua'], ['waiting', 'Menunggu'], ['voucher_ready', 'Voucher siap'], ['redeemed', 'Selesai'], ['expired', 'Kedaluwarsa'], ['cancelled', 'Dibatalkan']];
    CH.forEach(function (c) {
      var b = h('button', 'chip' + (wafilter === c[0] ? ' is-active' : ''), c[1]); b.type = 'button'; b.dataset.st = c[0];
      b.addEventListener('click', function () { wafilter = c[0]; [].forEach.call(chips.children, function (x) { x.classList.toggle('is-active', x.dataset.st === wafilter); }); load(); });
      add(chips, b);
    });
    add(bar, chips);
    var list = h('div', 'hl-hist');
    add(v.body, bar, list);
    var seq = 0, tm = null;
    function load(quiet) {
      var my = ++seq;
      if (!quiet) busy(list);
      B().siteRpc('admin_list_wa_deposits', { p_q: q.value.trim() || null, p_status: wafilter || null, p_method: mode }).then(function (rows) {
        if (my !== seq) return;
        clr(list);
        if (!rows || !rows.length) { add(list, empty('Tidak ada deposit', q.value.trim() ? 'Tidak ada yang cocok dengan pencarianmu.' : isQ ? 'Deposit QRIS yang dibuat pelanggan akan tampil di sini.' : 'Deposit via WhatsApp yang dikonfirmasi pelanggan akan tampil di sini.')); return; }
        rows.forEach(function (r) { add(list, waRow(r, load)); });
      }).catch(function (e) { if (my !== seq) return; clr(list); err(e, 'Deposit gagal dimuat'); });
    }
    q.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { load(); }, 300); });
    load();
    waPoll = setInterval(function () {
      if (BA_HASH() !== myHash) { waStop(); return; }
      load(true);
    }, 20000);
  }
  function qrisSettingsCard() {
    var c = h('section', 'card hl-card');
    add(c, h('h3', null, 'Pengaturan QRIS (konfirmasi manual)'), h('p', 'muted hl-note', 'Unggah gambar QRIS statis ke folder assets di GitHub (mis. assets/qris-static.png), tulis path-nya di bawah, lalu nyalakan. Selama mati, pelanggan hanya melihat jalur chat admin.'));
    var img = input('text', 160, 'assets/qris-static.png'), nm = input('text', 40, 'Nama merchant (opsional)');
    var en = h('input'); en.type = 'checkbox'; var lab = h('label', 'nt-sw'); add(lab, h('span', null, 'Aktifkan deposit QRIS manual'), en);
    var save = btn('Simpan', 'btn--primary btn--sm', function () {
      save.disabled = true;
      B().siteRpc('admin_qris_set', { p_enabled: en.checked, p_image: img.value.trim(), p_name: nm.value.trim() })
        .then(function () { ok('Tersimpan', en.checked ? 'Deposit QRIS aktif.' : 'Deposit QRIS nonaktif.'); }).catch(function (e) { err(e, 'Gagal menyimpan'); }).then(function () { save.disabled = false; });
    });
    add(c, field('Path gambar QRIS', img, 'qris-img', 'Berupa assets/nama-file atau alamat https.'), field('Nama merchant', nm, 'qris-name'), lab, save);
    B().siteRpc('qris_manual_info').then(function (x) { if (x) { img.value = x.image || ''; nm.value = x.name || ''; en.checked = x.enabled === true; } }).catch(function () { /* biarkan kosong */ });
    return c;
  }
  function waRow(r, reload) {
    var k = WST[r.status] || [r.status, 'info'];
    var row = h('div', 'card hl-row hl-row--col');
    add(row, add(h('div', 'hl-row__top'), h('strong', null, r.code + ' • ' + rp(r.amount)), badge(k[0], k[1])));
    add(row, h('div', null, 'Pelanggan: ' + r.user_name + (r.username ? ' (@' + r.username + ')' : '') + (r.phone ? ' • ' + r.phone : '')),
      h('div', 'muted', 'Total bayar ' + rp(r.total) + ' (biaya ' + rp(r.fee) + (r.unique_code > 0 ? ', kode unik ' + rp(r.unique_code) : '') + ') • ' + dt(r.created_at)));
    var act = h('div', 'hl-actions');
    if (r.method === 'qris') {
      add(row, h('div', 'muted', 'QRIS • kode unik ' + rp(r.unique_code) + (r.payer_note ? ' • pengirim: ' + r.payer_note : '') + (r.claimed_at ? ' • klaim bayar ' + dt(r.claimed_at) : ' • belum menekan Sudah bayar')));
      if (r.claimed_at) {
        var pimg = h('img'); pimg.alt = 'Bukti transfer'; pimg.hidden = true; pimg.style.cssText = 'display:block;max-width:100%;max-height:520px;margin-top:8px;border-radius:10px';
        add(act, btn('Lihat Bukti', 'btn--ghost btn--sm', function (ev) {
          var b = ev.currentTarget;
          if (pimg.src && !pimg.hidden) { pimg.hidden = true; return; }
          if (pimg.src) { pimg.hidden = false; return; }
          b.disabled = true;
          B().siteRpc('admin_qris_proof', { p_id: r.id }).then(function (x) { if (!x) { err({ message: 'Bukti tidak ada.' }, 'Bukti kosong'); return; } pimg.src = x; pimg.hidden = false; })
            .catch(function (e) { err(e, 'Bukti gagal dimuat'); }).then(function () { b.disabled = false; });
        }));
        add(row, pimg);
      }
      if (r.status === 'redeemed') add(row, h('div', 'dep-wa-vc', 'Saldo ' + rp(r.amount + r.unique_code) + ' sudah dimasukkan'));
      else if (r.status !== 'cancelled') {
        add(act, btn('Konfirmasi & Tambah Saldo', 'btn--primary btn--sm', function (ev) {
          var b = ev.currentTarget, M = UI().Modal;
          var run = function () {
            b.disabled = true;
            B().siteRpc('admin_confirm_qris_deposit', { p_id: r.id }).then(function () { ok('Saldo ditambahkan', rp(r.amount + r.unique_code) + ' untuk ' + r.user_name); reload(); })
              .catch(function (e) { b.disabled = false; err(e, 'Gagal menambah saldo'); });
          };
          if (M && M.confirm) M.confirm({ title: 'Tambah saldo?', message: 'Pastikan uang ' + rp(r.total) + ' dari ' + r.user_name + ' sudah masuk di mutasi. Saldo ' + rp(r.amount + r.unique_code) + ' langsung ditambahkan dan tidak bisa dibatalkan dari sini.', confirmText: 'Tambah Saldo' }).then(function (y) { if (y) run(); });
          else run();
        }), btn('Batalkan', 'btn--danger-ghost btn--sm', function (ev) {
          var b = ev.currentTarget; b.disabled = true;
          B().siteRpc('admin_cancel_qris_deposit', { p_id: r.id }).then(function () { ok('Dibatalkan', r.code); reload(); }).catch(function (e) { b.disabled = false; err(e, 'Gagal membatalkan'); });
        }));
      }
    } else if (r.voucher_code) {
      add(row, h('div', 'dep-wa-vc', 'Kode voucher: ' + r.voucher_code));
      add(act, btn('Salin Voucher', 'btn--primary btn--sm', function () { copyText(r.voucher_code, 'Kode voucher'); }),
        btn('Salin Pesan WA', 'btn--ghost btn--sm', function () {
          copyText('Deposit ' + r.code + ' sudah dicek. Kode voucher kamu: ' + r.voucher_code + '\nBuka menu Tukar Voucher di BoostAja.ID dan masukkan kode ini untuk menambah saldo ' + rp(r.amount + (r.unique_code || 0)) + '.', 'Pesan WA');
        }));
    } else if (r.status !== 'cancelled' && r.method !== 'qris') {
      add(act, btn('Buat Kode Voucher', 'btn--primary btn--sm', function (ev) {
        var b = ev.currentTarget, M = UI().Modal;
        var run = function () {
          b.disabled = true;
          B().siteRpc('admin_issue_wa_deposit_voucher', { p_id: r.id }).then(function (x) { ok('Voucher dibuat', 'Kode: ' + x.voucher_code); reload(); })
            .catch(function (e) { b.disabled = false; err(e, 'Gagal membuat voucher'); });
        };
        if (M && M.confirm) M.confirm({ title: 'Buat kode voucher?', message: 'Pastikan pembayaran ' + rp(r.total) + ' dari ' + r.user_name + ' sudah kamu terima. Voucher senilai ' + rp(r.amount + (r.unique_code || 0)) + ' hanya bisa dipakai akun pelanggan ini.', confirmText: 'Buat Voucher' }).then(function (y) { if (y) run(); });
        else run();
      }));
    }
    if (act.firstChild) add(row, act);
    return row;
  }

  /* ---------------- DAFTAR HALAMAN ---------------- */
  var PAGES = {
    contact: { t: 'Kontak Kami', s: 'Pilih jalur bantuan yang paling nyaman.', r: renderContact },
    terms: { t: 'Ketentuan Layanan', s: 'Aturan penggunaan BoostAja.ID.', r: renderTerms },
    sistem: { t: 'Status Sistem', s: 'Kondisi layanan BoostAja.ID saat ini.', r: renderSistem, refresh: true },
    privacy: { t: 'Kebijakan Privasi', s: 'Cara kami mengelola data pribadimu.', r: renderPrivacy },
    disclaimer: { t: 'Disclaimer Risiko', s: 'Hal yang perlu kamu pahami sebelum memesan.', r: renderDisclaimer },
    docs: { t: 'Dokumentasi API', s: 'Pesan layanan dari program kamu sendiri lewat API.', r: renderDocs },
    referral: { t: 'Referal', s: 'Ajak teman, dapatkan komisi 1% dari pesanan mereka yang selesai.', r: renderReferral },
    playground: { t: 'Digital Service Playground', s: 'Alat digital gratis tanpa login.', r: function (v) { window.BoostAjaPlayground.page(v); }, refresh: false },
    faq: { t: 'Pertanyaan Umum', s: 'Jawaban untuk pertanyaan yang sering muncul.', r: renderFaq },
    status: { t: 'Status Pesanan', s: 'Cek status pesanan tanpa perlu masuk.', r: renderStatus },
    updates: { t: 'Pembaruan Layanan', s: 'Perubahan harga dan status layanan terbaru.', r: renderUpdates, refresh: true },
    monitoring: { t: 'Monitoring Layanan', s: 'Performa layanan dari pesanan 7 hari terakhir.', r: renderMonitoring, refresh: true },
    blog: { t: 'Blog', s: 'Tips dan informasi seputar media sosial.', r: renderBlog },
    tickets: { t: 'Tiket Bantuan', s: 'Hubungi tim kami dan pantau balasannya.', r: renderTickets },
    voucher: { t: 'Tukar Voucher', s: 'Masukkan kode voucher untuk menambah saldo.', r: renderVoucher },
    receipts: { t: 'Receipt Saya', s: 'Semua bukti transaksi kamu. Cari berdasarkan nomor invoice.', r: function (v) { window.BoostAjaReceipt.list(v); }, refresh: false },
    receipt: { t: 'Receipt', s: 'Bukti transaksi resmi BoostAja.ID.', r: function (v) { window.BoostAjaReceipt.detail(v); } },
    'admin-receipts': { t: 'Cari Receipt', s: 'Cari receipt pelanggan sesuai hak akses kamu.', r: function (v) { window.BoostAjaReceipt.admin(v); } },
    achievements: { t: 'Achievements', s: 'Kumpulkan lencana dari aktivitas nyatamu di BoostAja.ID.', r: function (v) { window.BoostAjaAchievements.page(v); }, refresh: false },
    explorer: { t: 'Service Explorer', s: 'Jelajahi seluruh layanan BoostAja.ID.', r: function (v) { window.BoostAjaExplorer.page(v); }, refresh: false },
    'admin-onboarding': { t: 'Kelola Onboarding', s: 'Atur panduan pelanggan (Owner).', r: function (v) { window.BoostAjaOnboarding.admin(v); } },
    'admin-message': { t: 'Pesan ke Pelanggan', s: 'Kabari pelanggan lewat notifikasi memakai template.', r: function (v) { window.BoostAjaNotify.adminMsg(v); } },
    'admin-notify': { t: 'Kelola Notifikasi', s: 'Atur jenis notifikasi dan kirim pengumuman (Owner).', r: function (v) { window.BoostAjaNotify.admin(v); } },
    'admin-achievements': { t: 'Kelola Achievements', s: 'Atur pencapaian pelanggan dan lihat statistiknya (Owner).', r: function (v) { window.BoostAjaAchievements.admin(v); } },
    analytics: { t: 'Analitik Saya', s: 'Ringkasan aktivitas akunmu: pesanan, pengeluaran, dan deposit.', r: function (v) { window.BoostAjaAnalytics.page(v); }, refresh: true },
    level: { t: 'Level Saya', s: 'Makin banyak transaksi, makin tinggi level dan hadiahmu.', r: renderLevel },
    nokos: { t: 'Beli Nomor', s: 'Nomor sementara untuk kode OTP verifikasi aplikasi.', r: renderNokos },
    'admin-nokos': { t: 'Beli Nomor (Admin)', s: 'Atur markup dan lihat pesanan Beli Nomor (Owner).', r: renderAdminNokos, refresh: true },
    'deposit-wa': { t: 'Deposit via Admin', s: 'Isi saldo lewat admin dengan kode voucher.', r: renderDepositWa },
    'deposit-qris': { t: 'Deposit QRIS', s: 'Bayar ke QRIS, kirim bukti transfer, admin menambah saldo.', r: renderDepositQris },
    'admin-wa-deposits': { t: 'Deposit Voucher', s: 'Cari kode deposit atau voucher dan buat kode voucher untuk pelanggan (Owner).', r: renderAdminWaDeposits, refresh: true },
    'admin-qris-deposits': { t: 'Deposit QRIS', s: 'Cek bukti transfer, cocokkan dengan mutasi, lalu tambah saldo pelanggan (Owner).', r: renderAdminQrisDeposits, refresh: true },
    'admin-tickets': { t: 'Tiket Pelanggan', s: 'Balas dan tutup tiket bantuan.', r: renderAdminTickets, refresh: true },
    'admin-vouchers': { t: 'Kelola Voucher', s: 'Buat dan atur voucher saldo (Owner).', r: renderAdminVouchers },
    'admin-ai': { t: 'Pengetahuan AI', s: 'Ajari asisten AI tentang website dan promo kamu (Owner).', r: renderAdminAi },
    'admin-site': { t: 'Pengaturan Situs', s: 'Atur info kontak yang tampil di website (Owner).', r: renderAdminSite },
    'admin-payouts': { t: 'Penarikan Komisi', s: 'Proses permintaan penarikan komisi e-wallet (Owner).', r: renderAdminPayouts },
    'admin-blog': { t: 'Kelola Blog', s: 'Tulis dan terbitkan artikel (Owner).', r: renderAdminBlog }
  };
  function render(name) {
    var v = views[name], p = PAGES[name];
    if (!v || !p) return;
    v.title.textContent = p.t;
    p.r(v);
  }

  function init() {
    var main = document.querySelector('main') || document.body;
    var anchor = document.getElementById('view-notfound');
    Object.keys(PAGES).forEach(function (n) {
      var p = PAGES[n];
      var v = makeView(n, p.t, p.s, p.refresh);
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(v.sec, anchor); else main.appendChild(v.sec);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  /* Daftar metode di halaman Deposit: tampilkan QRIS manual sebagai metode aktif bila Owner menyalakannya. */
  var qrisSyncAt = 0;
  // Pilih metode di halaman Deposit: 'dynamic' (QRIS otomatis) atau 'manual' (QRIS Manual, halaman terpisah setelah nominal diisi)
  function depPick(m, scroll) {
    window.BA_DEP_METHOD = m;
    var man = document.querySelector('#deposit-method-card a[data-qris-manual]');
    var dyn = document.querySelector('#deposit-method-card details.pay button.pay-opt:not([disabled])');
    if (man) { man.setAttribute('aria-checked', m === 'manual' ? 'true' : 'false'); man.classList.toggle('is-on', m === 'manual'); }
    if (dyn) { dyn.setAttribute('aria-checked', m === 'dynamic' ? 'true' : 'false'); dyn.classList.toggle('is-on', m === 'dynamic'); }
    var lab = document.querySelector('#btn-deposit-submit .btn__label'); if (lab) lab.textContent = m === 'manual' ? 'Lanjut ke QRIS Manual' : 'Buat Deposit';
    var hint = document.getElementById('deposit-hint');
    if (hint && !hint.dataset.orig) hint.dataset.orig = hint.textContent;
    if (hint && m !== 'manual' && hint.dataset.orig) hint.textContent = hint.dataset.orig;
    if (hint && m === 'manual') hint.textContent = 'QRIS Manual: setelah menekan tombol, kamu masuk ke halaman pembayaran QRIS Manual. Di sana kode unik dihitung, lalu kirim bukti transfer dan admin menambah saldo.';
    var f = document.getElementById('deposit-form-card');
    if (scroll && f && f.scrollIntoView) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    var i = document.getElementById('deposit-amount');
    if (scroll && i) setTimeout(function () { try { i.focus({ preventScroll: true }); } catch (e) { i.focus(); } }, 350);
  }
  window.BA_DEPPICK = depPick;
  function syncQrisMethod() {
    var hs = (BA_HASH() || '').replace(/^#/, '').split('/')[0];
    var card = document.getElementById('deposit-method-card');
    if (hs !== 'deposit' || !card || Date.now() - qrisSyncAt < 60000) return;
    var u = UI(); if (!(u.loggedIn && u.loggedIn()) || !B().siteRpc) return;
    qrisSyncAt = Date.now();
    B().siteRpc('qris_manual_info').then(function (c) {
      var ds = [].slice.call(card.querySelectorAll('details.pay')), d = null;
      ds.forEach(function (x) { var n = x.querySelector('.pay__name'); if (n && /^\s*QRIS\s*$/.test(n.textContent || '')) d = x; });
      if (!d) return;
      var on = !!(c && c.enabled === true), had = d.querySelector('a[data-qris-manual]');
      var qb = document.getElementById('btn-dep-qris'); if (qb) qb.hidden = !on;
      if (on && !had) {
        d.classList.remove('pay--frozen');
        var bd = d.querySelector('.pay__badge'); if (bd) { bd.textContent = 'Aktif'; bd.classList.remove('pay__badge--off'); }
        var a = h('a', 'pay-opt'); a.setAttribute('tabindex', '0'); a.setAttribute('data-qris-manual', '1'); a.setAttribute('role', 'radio'); a.setAttribute('aria-checked', 'false');
        a.addEventListener('click', function () { depPick('manual', true); });
        a.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); depPick('manual', true); } });
        var tx = h('span', 'pay-opt__txt'); add(tx, h('strong', null, 'QRIS Manual'), h('small', null, 'Bayar ke QRIS, kirim bukti transfer, dicek admin (sekitar 0-2 jam). Biaya penanganan 0,7%.'));
        add(a, h('span', 'pay-opt__dot'), tx);
        var body = d.querySelector('.pay__body'); if (body) body.insertBefore(a, body.firstChild);
        d.open = true;
        if (!document.body.classList.contains('qris-on')) depPick('manual', false);
      } else if (!on && had) { had.remove(); }
      document.body.classList.toggle('qris-manual-on', on);
    }).catch(function () { qrisSyncAt = 0; });
  }
  setInterval(syncQrisMethod, 2000);
  window.addEventListener('hashchange', function () { qrisSyncAt = 0; setTimeout(syncQrisMethod, 400); });

  window.BoostAjaPages = { names: Object.keys(PAGES), enter: render, afterLogin: afterLogin };
})();
