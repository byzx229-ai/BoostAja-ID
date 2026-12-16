/* BoostAja.ID - Interactive Digital Receipt
   Receipt dibuat dari catatan transaksi ASLI di database (orders, wallet_transactions, deposits).
   Browser hanya MENAMPILKAN: nominal, status, dan data lain selalu datang dari RPC server
   (my_receipts, get_receipt, admin_search_receipts) yang membatasi akses lewat auth.uid() dan hak akses staf.
   Tidak ada satu pun fungsi di sini yang menulis data, mengubah saldo, atau mengubah status transaksi.
   Semua teks dari server dipasang dengan textContent (bukan HTML). */
(function () {
  'use strict';

  var UI = function () { return window.BoostAjaUI || {}; };
  var B = function () { return window.BoostAjaBackend || {}; };
  var LOGO = 'assets/logo-mark.png?v=2';

  /* ---------- Pembantu DOM ---------- */
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function clr(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function sub() { return (location.hash || '').replace(/^#/, '').split('/').slice(1).join('/').split('?')[0]; }
  function rp(n) { return 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0)); }
  function num(n) { return new Intl.NumberFormat('id-ID').format(Number(n) || 0); }
  function when(v, withZone) {
    var d = new Date(v);
    if (!v || isNaN(d)) return '-';
    var s = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    return s.replace(/\./g, ':') + (withZone === false ? '' : ' WIB');
  }
  function toast(kind, t, m) { var u = UI(); if (u.Toast && u.Toast[kind]) u.Toast[kind](t, m); }
  function svgIcon(id, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'icon' + (cls ? ' ' + cls : ''));
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  function btn(label, cls, icon) {
    var b = h('button', 'btn ' + (cls || 'btn--ghost') + ' btn--sm');
    b.type = 'button';
    if (icon) add(b, svgIcon(icon));
    add(b, h('span', null, label));
    return b;
  }

  /* ---------- Status ---------- */
  var ST = {
    completed: ['Berhasil', 'ok'], partial: ['Partial', 'warn'], processing: ['Diproses', 'info'],
    in_progress: ['In Progress', 'info'], pending: ['Menunggu', 'warn']
  };
  function statusInfo(rc) {
    var s = ST[rc.status] || [String(rc.status || '-'), 'info'];
    if (rc.kind === 'order' && rc.status === 'completed') return ['Selesai', 'ok'];
    return s;
  }
  var KIND_LABEL = { order: 'Order Receipt', deposit: 'Deposit Receipt' };

  /* ---------- Isi receipt (dipakai layar dan PDF) ---------- */
  function heroOf(rc) {
    var d = rc.detail || {};
    if (rc.kind === 'order') return { label: 'Total Pembayaran', value: rp(rc.amount) };
    if (d.total_paid != null) return { label: 'Total Pembayaran', value: rp(rc.amount) };
    return { label: 'Saldo Masuk', value: rp(rc.amount) };
  }
  function mainRows(rc) {
    var d = rc.detail || {}, c = rc.customer || {}, st = statusInfo(rc), rows = [];
    rows.push(['Nomor Invoice', rc.invoice, { copy: true, mono: true }]);
    rows.push(['Tanggal & Waktu', when(rc.created_at)]);
    if (rc.kind === 'order') {
      rows.push(['Jenis Transaksi', 'Pemesanan Layanan']);
      rows.push(['Layanan', d.service || rc.title]);
      rows.push(['Jumlah', num(d.quantity) + ' unit']);
      rows.push(['Metode Pembayaran', d.payment_method || 'Saldo BoostAja']);
      if (Number(d.refunded) > 0) rows.push(['Dikembalikan', rp(d.refunded)]);
    } else {
      rows.push(['Jenis Transaksi', 'Deposit Saldo']);
      rows.push(['Sumber', rc.title]);
      rows.push(['Metode Pembayaran', d.payment_method || '-']);
      if (d.deposit_code) rows.push(['Kode Deposit', d.deposit_code, { mono: true }]);
      rows.push(['Nominal Deposit', rp(d.credited)]);
      if (Number(d.fee) > 0) rows.push(['Biaya Penanganan', rp(d.fee)]);
      rows.push(['Saldo Masuk', rp(d.credited)]);
    }
    rows.push(['Pelanggan', c.name || '-']);
    rows.push(['Username', c.username ? '@' + c.username : '-']);
    rows.push(['Status', st[0], { status: st[1] }]);
    return rows;
  }
  function detailRows(rc) {
    var d = rc.detail || {}, rows = [];
    rows.push(['ID transaksi', String(rc.ref).split(':')[1] || '-', { mono: true }]);
    rows.push(['Tipe sumber', rc.kind === 'order' ? 'Pesanan (orders)' : 'Mutasi saldo (wallet_transactions)']);
    if (rc.kind === 'order') {
      if (d.order_code) rows.push(['Kode pesanan', d.order_code, { mono: true }]);
      if (d.platform) rows.push(['Platform', String(d.platform)]);
      rows.push(['Target', d.target || '-', { wrap: true }]);
      rows.push(['Harga per 1.000', rp(d.unit_price_1000)]);
      if (d.completed_at) rows.push(['Selesai pada', when(d.completed_at)]);
    } else if (d.note) {
      rows.push(['Keterangan', d.note]);
    }
    return rows;
  }
  function shortText(rc) {
    var hero = heroOf(rc), st = statusInfo(rc);
    return 'Receipt BoostAja.ID\n' + (KIND_LABEL[rc.kind] || 'Receipt') + ' - ' + rc.title + '\nInvoice: ' + rc.invoice +
      '\n' + hero.label + ': ' + hero.value + '\nStatus: ' + st[0] + '\nTanggal: ' + when(rc.created_at);
  }

  /* ---------- Salin & bagikan ---------- */
  function copyText(text, okMsg) {
    function legacy() {
      var t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:-100px;opacity:0';
      document.body.appendChild(t); t.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      document.body.removeChild(t);
      return done;
    }
    var p = (navigator.clipboard && navigator.clipboard.writeText) ? navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); }) : Promise.resolve(legacy());
    return p.then(function (okk) {
      if (okk) toast('success', 'Tersalin', okMsg || 'Berhasil disalin.');
      else toast('error', 'Gagal menyalin', 'Salin manual dari layar.');
      return okk;
    });
  }
  function shareReceipt(rc) {
    var text = shortText(rc);
    return pdfBlob(rc).then(function (blob) {
      var file = null;
      try { file = new File([blob], fileName(rc), { type: 'application/pdf' }); } catch (e) { file = null; }
      if (navigator.share && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], title: 'Receipt ' + rc.invoice, text: text });
      }
      if (navigator.share) return navigator.share({ title: 'Receipt ' + rc.invoice, text: text });
      return copyText(text, 'Ringkasan receipt disalin. Tempel di aplikasi yang kamu mau.');
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return null;
      return copyText(text, 'Ringkasan receipt disalin. Tempel di aplikasi yang kamu mau.');
    });
  }

  /* ---------- PDF (dibuat langsung di browser, tanpa pustaka luar) ---------- */
  var HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
    278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556,
    333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  function ascii(s) {
    s = String(s == null ? '' : s);
    try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { /* abaikan */ }
    return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/•/g, '-')
      .replace(/[^\x20-\x7e]/g, '?');
  }
  function tw(s, size, bold) {
    var w = 0;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i) - 32; w += (HELV[c] != null ? HELV[c] : 556); }
    return w * size / 1000 * (bold ? 1.06 : 1);
  }
  function wrap(s, size, bold, maxW) {
    var out = [], words = ascii(s).split(/\s+/), line = '';
    function push() { if (line) out.push(line); line = ''; }
    words.forEach(function (w) {
      while (tw(w, size, bold) > maxW) {
        var cut = w.length;
        while (cut > 1 && tw(w.slice(0, cut), size, bold) > maxW) cut--;
        if (line) push();
        out.push(w.slice(0, cut)); w = w.slice(cut);
      }
      var test = line ? line + ' ' + w : w;
      if (tw(test, size, bold) <= maxW) line = test; else { push(); line = w; }
    });
    push();
    return out.length ? out : [''];
  }
  function esc(s) { return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function hex(c) { return [1, 3, 5].map(function (i) { return (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3); }).join(' '); }
  function fileName(rc) { return 'Receipt-' + String(rc.invoice).replace(/[^A-Za-z0-9-]/g, '') + '.pdf'; }

  function logoJpeg() {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = 128; c.height = 128;
          var g = c.getContext('2d'); g.drawImage(img, 0, 0, 128, 128);
          var url = c.toDataURL('image/jpeg', 0.92), bin = atob(url.split(',')[1]), u = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          resolve({ bytes: u, w: 128, h: 128 });
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = LOGO;
    });
  }

  function buildPdf(rc, logo) {
    var W = 420, M = 30, ops = [];
    var C = { dark: '#01341C', blue: '#0D854D', orange: '#964734', ink: '#173A2A', mute: '#6B7690', line: '#C9D1E3', ok: '#16A34A', okBg: '#E7F7EE', warn: '#C2670A', warnBg: '#FFF1E0', info: '#246BFD', infoBg: '#E8F0FF', foot: '#F3F5FA' };
    var y = 0; // posisi dari atas
    var heroI = heroOf(rc), st = statusInfo(rc), rows = mainRows(rc).concat(detailRows(rc).filter(function (r) { return r[0] === 'Target' || r[0] === 'ID transaksi'; }));
    // Hitung tinggi
    var body = [];
    rows.forEach(function (r) {
      var big = r[2] && r[2].mono ? 8.5 : 9.5;
      var lines = wrap(String(r[1]), big, true, 215);
      body.push({ k: r[0], lines: lines, size: big, st: r[2] && r[2].status });
    });
    var bodyH = body.reduce(function (a, b) { return a + Math.max(1, b.lines.length) * 12.5 + 9; }, 0);
    var H = 112 + 118 + bodyH + 96;

    function fill(x, top, w, hh, col) { ops.push(hex(col) + ' rg ' + x.toFixed(2) + ' ' + (H - top - hh).toFixed(2) + ' ' + w.toFixed(2) + ' ' + hh.toFixed(2) + ' re f'); }
    function rr(x, top, w, hh, r, col) {
      var k = 0.5523 * r, X = x, Y = H - top - hh;
      ops.push(hex(col) + ' rg ' + (X + r) + ' ' + Y + ' m ' + (X + w - r) + ' ' + Y + ' l ' + (X + w - r + k) + ' ' + Y + ' ' + (X + w) + ' ' + (Y + r - k) + ' ' + (X + w) + ' ' + (Y + r) + ' c ' +
        (X + w) + ' ' + (Y + hh - r) + ' l ' + (X + w) + ' ' + (Y + hh - r + k) + ' ' + (X + w - r + k) + ' ' + (Y + hh) + ' ' + (X + w - r) + ' ' + (Y + hh) + ' c ' +
        (X + r) + ' ' + (Y + hh) + ' l ' + (X + r - k) + ' ' + (Y + hh) + ' ' + X + ' ' + (Y + hh - r + k) + ' ' + X + ' ' + (Y + hh - r) + ' c ' +
        X + ' ' + (Y + r) + ' l ' + X + ' ' + (Y + r - k) + ' ' + (X + r - k) + ' ' + Y + ' ' + (X + r) + ' ' + Y + ' c f');
    }
    function text(s, x, top, size, bold, col, align) {
      s = ascii(s);
      var w = tw(s, size, bold);
      if (align === 'right') x = x - w; else if (align === 'center') x = x - w / 2;
      ops.push('BT ' + hex(col) + ' rg /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + x.toFixed(2) + ' ' + (H - top).toFixed(2) + ' Td (' + esc(s) + ') Tj ET');
    }
    function dashed(top) { ops.push('q ' + hex(C.line).replace(/ /g, ' ') + ' RG 0.8 w [3 3] 0 d ' + M + ' ' + (H - top).toFixed(2) + ' m ' + (W - M) + ' ' + (H - top).toFixed(2) + ' l S Q'); }

    // Header gelap
    fill(0, 0, W, 112, C.dark);
    fill(0, 108, W, 4, C.blue);
    if (logo) ops.push('q 46 0 0 46 ' + M + ' ' + (H - 24 - 46) + ' cm /Im1 Do Q');
    text('BoostAja.ID', M + 58, 44, 19, true, '#FFFFFF');
    text('Bukti Transaksi Digital', M + 58, 60, 9.5, false, '#B0E4CC');
    text((KIND_LABEL[rc.kind] || 'RECEIPT').toUpperCase(), W - M, 44, 9.5, true, C.orange, 'right');
    text('Interactive Digital Receipt', W - M, 60, 8.5, false, '#B0E4CC', 'right');
    // Hero
    y = 112 + 30;
    text(heroI.label, W / 2, y, 9.5, false, C.mute, 'center');
    text(heroI.value, W / 2, y + 30, 28, true, C.blue, 'center');
    var pillW = tw(ascii(st[0]), 9.5, true) + 28, pc = st[1] === 'ok' ? [C.ok, C.okBg] : st[1] === 'warn' ? [C.warn, C.warnBg] : [C.info, C.infoBg];
    rr(W / 2 - pillW / 2, y + 44, pillW, 20, 10, pc[1]);
    text(st[0], W / 2, y + 58, 9.5, true, pc[0], 'center');
    y = 112 + 118 - 14;
    dashed(y); y += 20;
    // Baris
    body.forEach(function (r) {
      text(r.k, M, y, 9, false, C.mute);
      r.lines.forEach(function (ln, i) {
        text(ln, W - M, y + i * 12.5, r.size, true, r.st ? (r.st === 'ok' ? C.ok : r.st === 'warn' ? C.warn : C.info) : C.ink, 'right');
      });
      y += Math.max(1, r.lines.length) * 12.5 + 9;
    });
    dashed(y - 2);
    // Footer
    rr(M, y + 12, W - 2 * M, 52, 8, C.foot);
    wrap('Receipt ini dibuat otomatis dari catatan transaksi asli di sistem BoostAja.ID dan sah tanpa tanda tangan. Simpan nomor invoice untuk bantuan.', 8, false, W - 2 * M - 24).forEach(function (ln, i) {
      text(ln, M + 12, y + 30 + i * 11, 8, false, C.mute);
    });
    text('Dicetak ' + when(new Date().toISOString()), W / 2, y + 84, 7.5, false, C.mute, 'center');

    // Rangkai berkas PDF
    var enc = new TextEncoder(), parts = [], offs = [], pos = 0;
    function put(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; }
    function obj(n, body2) { offs[n] = pos; put(n + ' 0 obj\n'); put(body2); put('\nendobj\n'); }
    var content = ops.join('\n');
    put('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H.toFixed(2) + '] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>' + (logo ? ' /XObject << /Im1 7 0 R >>' : '') + ' >> /Contents 6 0 R >>');
    obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    obj(6, '<< /Length ' + enc.encode(content).length + ' >>\nstream\n' + content + '\nendstream');
    var total = 6;
    if (logo) {
      total = 7; offs[7] = pos;
      put('7 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + logo.w + ' /Height ' + logo.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + logo.bytes.length + ' >>\nstream\n');
      put(logo.bytes); put('\nendstream\nendobj\n');
    }
    var xref = pos;
    put('xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n');
    for (var i = 1; i <= total; i++) put(('0000000000' + offs[i]).slice(-10) + ' 00000 n \n');
    put('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R /Info << /Title (' + esc(ascii('Receipt ' + rc.invoice)) + ') /Producer (BoostAja.ID) >> >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function pdfBlob(rc) { return logoJpeg().then(function (logo) { return buildPdf(rc, logo); }); }
  function downloadPdf(rc) {
    return pdfBlob(rc).then(function (blob) {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = fileName(rc); a.rel = 'noopener';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('success', 'Receipt diunduh', fileName(rc));
    }).catch(function () { toast('error', 'Gagal membuat PDF', 'Coba lagi.'); });
  }

  /* ---------- Tampilan: daftar ---------- */
  var PAGE = 20;
  function rowEl(it, admin) {
    var a = h('a', 'rc-row'); a.href = '#receipt/' + it.ref; a.setAttribute('data-receipt-ref', it.ref);
    var ic = h('span', 'rc-row__icon rc-row__icon--' + it.kind);
    add(ic, svgIcon(it.kind === 'order' ? 'i-cart' : 'i-wallet'));
    var st = statusInfo(it);
    var main = h('span', 'rc-row__main');
    add(main, h('strong', 'rc-row__title', it.title), h('span', 'rc-row__inv', it.invoice));
    var meta = when(it.created_at);
    if (admin && (it.customer || it.username)) meta = (it.username ? '@' + it.username : it.customer) + ' - ' + meta;
    add(main, h('span', 'rc-row__meta', meta));
    var side = h('span', 'rc-row__side');
    add(side, h('strong', 'rc-row__amt', rp(it.amount)), h('span', 'rc-pill rc-pill--' + st[1], st[0]));
    add(a, ic, main, side);
    return a;
  }

  function listPage(v, admin) {
    clr(v.body);
    v.sub.textContent = admin ? 'Cari receipt pelanggan berdasarkan nomor invoice, username, atau nama.' : 'Semua bukti transaksi kamu. Cari berdasarkan nomor invoice.';
    var state = { q: '', kind: 'all', offset: 0, total: 0, busy: false, token: 0 };
    var bar = h('div', 'rc-toolbar');
    var wrapS = h('div', 'search'); add(wrapS, svgIcon('i-search'));
    var inp = document.createElement('input');
    inp.type = 'search'; inp.maxLength = 64; inp.autocomplete = 'off'; inp.id = admin ? 'rc-admin-search' : 'rc-search';
    inp.placeholder = admin ? 'Cari invoice, username, atau nama...' : 'Cari nomor invoice, mis. INV-ORD-2612...';
    inp.setAttribute('aria-label', 'Cari receipt');
    add(wrapS, inp); add(bar, wrapS);
    add(v.body, bar);
    var chips = h('div', 'rc-chips');
    [['all', 'Semua'], ['order', 'Pesanan'], ['deposit', 'Deposit']].forEach(function (c) {
      var b = h('button', 'rc-chip' + (c[0] === 'all' ? ' is-on' : ''), c[1]); b.type = 'button'; b.dataset.kind = c[0];
      b.addEventListener('click', function () {
        state.kind = c[0];
        Array.prototype.forEach.call(chips.children, function (x) { x.classList.toggle('is-on', x === b); });
        load(true);
      });
      add(chips, b);
    });
    if (!admin) add(v.body, chips);
    var list = h('div', 'rc-list'); add(v.body, list);
    var empty = h('div', 'rc-empty'); empty.hidden = true; add(v.body, empty);
    var more = btn('Muat lebih banyak', 'btn--ghost', null); more.hidden = true; more.classList.add('rc-more'); add(v.body, more);

    function setEmpty(title, text) {
      clr(empty); add(empty, svgIcon('i-file', 'icon--xl'), h('h4', null, title), h('p', null, text)); empty.hidden = false;
    }
    function load(reset) {
      if (state.busy && !reset) return;
      var my = ++state.token;
      if (reset) { state.offset = 0; clr(list); }
      state.busy = true; empty.hidden = true; more.hidden = true;
      if (reset) add(list, h('div', 'rc-skel'), h('div', 'rc-skel'), h('div', 'rc-skel'));
      var call = admin
        ? B().siteRpc('admin_search_receipts', { p_q: state.q || null, p_limit: PAGE, p_offset: state.offset })
        : B().siteRpc('my_receipts', { p_q: state.q || null, p_kind: state.kind === 'all' ? null : state.kind, p_limit: PAGE, p_offset: state.offset });
      call.then(function (res) {
        if (my !== state.token) return;
        if (reset) clr(list);
        var items = (res && res.items) || [];
        state.total = Number(res && res.total) || 0;
        items.forEach(function (it) { add(list, rowEl(it, admin)); });
        state.offset += items.length;
        more.hidden = state.offset >= state.total;
        if (!list.children.length) {
          if (state.q) setEmpty('Receipt tidak ditemukan', 'Tidak ada nomor invoice yang cocok dengan "' + state.q + '".');
          else setEmpty('Belum ada receipt', admin ? 'Belum ada transaksi yang bisa ditampilkan.' : 'Receipt muncul otomatis setelah kamu memesan layanan atau mengisi saldo.');
        }
      }).catch(function (e) {
        if (my !== state.token) return;
        if (reset) clr(list);
        setEmpty('Receipt belum bisa dimuat', (e && e.message) || 'Coba lagi sebentar.');
      }).then(function () { if (my === state.token) state.busy = false; });
    }
    var timer = null;
    inp.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = inp.value.trim(); load(true); }, 350);
    });
    more.addEventListener('click', function () { load(false); });
    load(true);
  }

  /* ---------- Tampilan: satu receipt ---------- */
  function receiptCard(rc) {
    var st = statusInfo(rc), hero = heroOf(rc);
    var card = h('article', 'rc-card'); card.setAttribute('aria-label', 'Receipt ' + rc.invoice);
    var head = h('div', 'rc-card__head');
    var logo = document.createElement('img'); logo.src = LOGO; logo.alt = ''; logo.width = 44; logo.height = 44; logo.className = 'rc-card__logo';
    var brand = h('div', 'rc-card__brand');
    add(brand, h('strong', null, 'BoostAja.ID'), h('span', null, 'Bukti Transaksi Digital'));
    add(head, logo, brand, h('span', 'rc-card__kind', KIND_LABEL[rc.kind] || 'Receipt'));
    var amt = h('div', 'rc-card__amount');
    add(amt, h('span', 'rc-card__amt-label', hero.label), h('strong', 'rc-card__amt', hero.value));
    var pill = h('span', 'rc-pill rc-pill--' + st[1] + ' rc-pill--lg');
    if (st[1] === 'ok') add(pill, svgIcon('i-check'));
    add(pill, h('span', null, st[0])); add(amt, pill);
    var sep = h('div', 'rc-sep'); sep.setAttribute('aria-hidden', 'true');
    var dl = h('dl', 'rc-rows');
    mainRows(rc).forEach(function (r) {
      var row = h('div', 'rc-r'); var dd = h('dd', r[2] && r[2].mono ? 'is-mono' : null);
      if (r[2] && r[2].status) { dd.appendChild(h('span', 'rc-pill rc-pill--' + r[2].status, r[1])); } else dd.textContent = r[1];
      if (r[2] && r[2].copy) {
        var cp = h('button', 'rc-copy'); cp.type = 'button'; cp.setAttribute('aria-label', 'Salin nomor invoice'); cp.dataset.action = 'copy-invoice';
        add(cp, svgIcon('i-copy'));
        cp.addEventListener('click', function () { copyText(rc.invoice, 'Nomor invoice ' + rc.invoice + ' disalin.'); });
        add(dd, cp);
      }
      add(row, h('dt', null, r[0]), dd); add(dl, row);
    });
    var foot = h('p', 'rc-card__foot', 'Data diambil langsung dari catatan transaksi BoostAja.ID dan tidak bisa diubah dari perangkat ini.');
    add(card, head, amt, sep, dl, foot);
    return card;
  }

  function detailPage(v) {
    clr(v.body);
    var ref = decodeURIComponent(sub());
    v.sub.textContent = 'Bukti transaksi resmi BoostAja.ID.';
    var holder = h('div'); add(v.body, holder); add(holder, h('div', 'rc-skel rc-skel--tall'));
    B().siteRpc('get_receipt', { p_ref: ref }).then(function (rc) {
      clr(holder);
      if (!rc || !rc.invoice) throw new Error('Receipt tidak ditemukan.');
      var wrap2 = h('div', 'rc-wrap');
      add(wrap2, receiptCard(rc));
      var acts = h('div', 'rc-actions');
      var bPdf = btn('Unduh PDF', 'btn--primary', 'i-file'); bPdf.dataset.action = 'receipt-pdf';
      var bShare = btn('Bagikan', 'btn--ghost', 'i-link'); bShare.dataset.action = 'receipt-share';
      var bCopy = btn('Salin Invoice', 'btn--ghost', 'i-copy'); bCopy.dataset.action = 'receipt-copy';
      var bDet = btn('Lihat Detail', 'btn--ghost', 'i-info'); bDet.dataset.action = 'receipt-detail'; bDet.setAttribute('aria-expanded', 'false');
      add(acts, bPdf, bShare, bCopy, bDet);
      var panel = h('div', 'rc-detail'); panel.hidden = true; panel.id = 'rc-detail';
      var dl = h('dl', 'rc-rows');
      detailRows(rc).forEach(function (r) {
        var row = h('div', 'rc-r'); add(row, h('dt', null, r[0]), h('dd', (r[2] && r[2].mono ? 'is-mono ' : '') + (r[2] && r[2].wrap ? 'is-wrap' : ''), r[1])); add(dl, row);
      });
      var go = h('a', 'btn btn--ghost btn--sm', rc.kind === 'order' ? 'Buka Riwayat Pesanan' : 'Buka Riwayat Transaksi'); go.href = rc.kind === 'order' ? '#orders' : '#transactions';
      add(panel, h('h4', null, 'Detail transaksi'), dl, go);
      bPdf.addEventListener('click', function () { bPdf.disabled = true; downloadPdf(rc).then(function () { bPdf.disabled = false; }); });
      bShare.addEventListener('click', function () { bShare.disabled = true; shareReceipt(rc).then(function () { bShare.disabled = false; }, function () { bShare.disabled = false; }); });
      bCopy.addEventListener('click', function () { copyText(rc.invoice, 'Nomor invoice ' + rc.invoice + ' disalin.'); });
      bDet.addEventListener('click', function () { panel.hidden = !panel.hidden; bDet.setAttribute('aria-expanded', String(!panel.hidden)); });
      var back = h('a', 'rc-back', 'Kembali ke daftar receipt'); back.href = '#receipts';
      add(wrap2, acts, panel, back);
      add(holder, wrap2);
    }).catch(function (e) {
      clr(holder);
      var box = h('div', 'rc-empty');
      add(box, svgIcon('i-file', 'icon--xl'), h('h4', null, 'Receipt tidak tersedia'),
        h('p', null, (e && e.message && e.message !== 'DB_ERROR') ? e.message : 'Receipt ini tidak ditemukan atau bukan milik akun kamu. Pesanan yang dibatalkan tidak memiliki receipt.'));
      var back = h('a', 'btn btn--primary btn--sm', 'Lihat Semua Receipt'); back.href = '#receipts'; add(box, back);
      add(holder, box);
    });
  }

  window.BoostAjaReceipt = {
    list: function (v) { listPage(v, false); },
    admin: function (v) { listPage(v, true); },
    detail: detailPage,
    // dipakai pengujian
    _pdf: pdfBlob, _short: shortText
  };
})();
