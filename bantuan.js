/* BoostAja.ID - Pusat Bantuan: kiri = Asisten AI (menjawab pertanyaan umum), kanan = Human Support (WhatsApp / Instagram / Telegram).
   Jawaban AI dibuat oleh Edge Function "support-ai" (kunci rahasia hanya di server). Semua teks dipasang dengan textContent. */
(function () {
  'use strict';
  var B = function () { return window.BoostAjaBackend || {}; };
  var L = function () { return window.BoostAjaLang; };
  var tr = function (s) { return L() ? L().t(s) : s; };
  var lang = function () { return L() ? L().get() : 'id'; };
  var KEY = 'ba_ai_chat';
  var mode = '', disc, root, listEl, inputEl, sendBtn, chipsEl, humanEl, tabs = {}, panels = {}, msgs = [], pending = false, contacts = null;

  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function load() { try { var v = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.slice(-20) : []; } catch (e) { return []; } }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-20))); } catch (e) { /* abaikan */ } }
  function clean(t) { return String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[*]\s+/gm, '- ').trim(); }

  var CHIPS = ['Cara memesan', 'Cara deposit', 'Apa itu refill?', 'Cara kerja referal'];
  var CHIP_Q = { 'Cara memesan': 'Bagaimana cara memesan layanan?', 'Cara deposit': 'Bagaimana cara deposit saldo?', 'Apa itu refill?': 'Apa itu refill dan kapan bisa diklaim?', 'Cara kerja referal': 'Bagaimana cara kerja referal dan komisinya?' };

  function bubble(role, text, extra) {
    var row = h('div', 'sp-msg sp-msg--' + role);
    var b = h('div', 'sp-bubble'); b.textContent = text; row.appendChild(b);
    if (extra) row.appendChild(extra);
    listEl.appendChild(row);
    listEl.scrollTop = listEl.scrollHeight;
    return row;
  }
  function handoffBtn() {
    var b = h('button', 'sp-handoff', tr('Hubungi Admin'));
    b.type = 'button';
    b.addEventListener('click', function () { show('human'); });
    return b;
  }
  function renderAll() {
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
    bubble('bot', mode === 'auto'
      ? tr('Halo! Saya asisten otomatis BoostAja.ID. Saya menjawab dari panduan website (pemesanan, deposit, refill, referal, API). Untuk masalah akun atau pesanan tertentu, pilih tab Hubungi Admin.')
      : tr('Halo! Saya asisten AI BoostAja.ID. Saya sudah mempelajari cara kerja website ini, jadi tanyakan saja seputar pemesanan, deposit, refill, referal, atau API. Untuk masalah akun atau pesanan tertentu, pilih tab Hubungi Admin.'));
    msgs.forEach(function (m) { bubble(m.role === 'user' ? 'me' : 'bot', m.content, m.human ? handoffBtn() : null); });
    chipsEl.hidden = msgs.length > 0;
  }
  function typing() {
    var row = h('div', 'sp-msg sp-msg--bot sp-typing'); var b = h('div', 'sp-bubble');
    b.innerHTML = '<i></i><i></i><i></i>'; row.appendChild(b); listEl.appendChild(row); listEl.scrollTop = listEl.scrollHeight; return row;
  }
  function ask(text) {
    text = String(text || '').trim().slice(0, 500);
    if (!text || pending) return;
    if (!B().supportAi) { bubble('bot', tr('Asisten AI belum aktif sekarang. Silakan hubungi admin.'), handoffBtn()); return; }
    msgs.push({ role: 'user', content: text }); save();
    bubble('me', text); chipsEl.hidden = true;
    inputEl.value = ''; pending = true; sendBtn.disabled = true;
    var t = typing();
    var payload = msgs.map(function (m) { return { role: m.role, content: m.content }; });
    B().supportAi(payload, lang()).then(function (r) {
      var reply = clean(r.reply);
      msgs.push({ role: 'assistant', content: reply, human: !!r.human }); save();
      t.remove(); bubble('bot', reply, r.human ? handoffBtn() : null);
    }).catch(function (e) {
      t.remove();
      var m = e && e.code === 'AI_NOT_CONFIGURED' ? tr('Asisten AI belum aktif sekarang. Silakan hubungi admin.') : ((e && e.message) || tr('Asisten AI tidak dapat menjawab saat ini.'));
      msgs.pop(); save();
      bubble('bot', m, handoffBtn());
    }).then(function () { pending = false; sendBtn.disabled = false; inputEl.focus(); });
  }

  function link(cls, label, href, icon) {
    var a = h('a', 'sp-link ' + cls); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.appendChild(h('span', 'sp-link__ic', icon)); a.appendChild(h('span', null, label)); return a;
  }
  function renderHuman() {
    while (humanEl.firstChild) humanEl.removeChild(humanEl.firstChild);
    var c = contacts || {};
    var card = h('div', 'sp-card');
    card.appendChild(h('div', 'sp-card__ic', '☎'));
    card.appendChild(h('h4', null, tr('Layanan Human Support')));
    card.appendChild(h('p', null, tr('Untuk masalah akun, pesanan tertentu, deposit belum masuk, refill, atau refund. Pilih saluran yang paling nyaman untuk Anda. Siapkan Order ID agar lebih cepat dibantu.')));
    var n = 0;
    if (c.contact_whatsapp) { card.appendChild(link('sp-link--wa', tr('Chat via WhatsApp'), 'https://wa.me/' + encodeURIComponent(c.contact_whatsapp), 'W')); n++; }
    if (c.contact_instagram) { card.appendChild(link('sp-link--ig', tr('Chat via Instagram'), 'https://ig.me/m/' + encodeURIComponent(c.contact_instagram), 'IG')); n++; }
    if (c.contact_telegram) { card.appendChild(link('sp-link--tg', tr('Chat via Telegram'), 'https://t.me/' + encodeURIComponent(c.contact_telegram), 'TG')); n++; }
    if (!n) card.appendChild(h('p', 'sp-note', contacts ? tr('Kontak admin belum diatur. Gunakan Tiket Bantuan.') : tr('Memuat...')));
    humanEl.appendChild(card);
    var t = h('a', 'sp-ticket', tr('Atau buat Tiket Bantuan')); t.href = '#tickets'; t.addEventListener('click', close);
    humanEl.appendChild(t);
  }
  function loadContacts() {
    if (contacts || !B().siteSettings) return;
    B().siteSettings().then(function (c) { contacts = c || {}; renderHuman(); }).catch(function () { contacts = {}; renderHuman(); });
  }

  function show(which) {
    ['ai', 'human'].forEach(function (k) {
      var on = k === which;
      tabs[k].classList.toggle('is-active', on); tabs[k].setAttribute('aria-selected', on ? 'true' : 'false');
      panels[k].hidden = !on;
    });
    if (which === 'human') { renderHuman(); loadContacts(); } else setTimeout(function () { try { inputEl.focus(); } catch (e) { /* abaikan */ } }, 50);
  }
  function open(tab) {
    build();
    root.hidden = false; document.body.classList.add('sp-open');
    requestAnimationFrame(function () { root.classList.add('is-open'); });
    show(tab === 'human' ? 'human' : 'ai');
  }
  function close() {
    if (!root) return;
    root.classList.remove('is-open'); document.body.classList.remove('sp-open');
    setTimeout(function () { if (!root.classList.contains('is-open')) root.hidden = true; }, 220);
  }

  function build() {
    if (root) return;
    msgs = load();
    root = h('div', 'sp'); root.hidden = true; root.id = 'support';
    var back = h('div', 'sp__backdrop'); back.addEventListener('click', close);
    var sheet = h('div', 'sp__sheet'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', tr('Pusat Bantuan'));
    var head = h('div', 'sp__head');
    head.appendChild(h('span', 'sp__logo', 'B'));
    var ti = h('div', 'sp__title'); ti.appendChild(h('b', null, 'BoostAja.ID')); ti.appendChild(h('small', null, tr('Pusat Bantuan'))); head.appendChild(ti);
    var x = h('button', 'sp__x', '×'); x.type = 'button'; x.setAttribute('aria-label', tr('Tutup')); x.addEventListener('click', close); head.appendChild(x);
    var tb = h('div', 'sp__tabs'); tb.setAttribute('role', 'tablist');
    [['ai', 'Asisten AI'], ['human', 'Hubungi Admin']].forEach(function (t) {
      var b = h('button', 'sp__tab', tr(t[1])); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(t[0]); }); tabs[t[0]] = b; tb.appendChild(b);
    });
    // panel AI
    var pa = h('div', 'sp__panel sp__panel--ai'); panels.ai = pa;
    listEl = h('div', 'sp__list'); listEl.setAttribute('aria-live', 'polite');
    chipsEl = h('div', 'sp__chips');
    CHIPS.forEach(function (c) { var b = h('button', 'sp__chip', tr(c)); b.type = 'button'; b.addEventListener('click', function () { ask(CHIP_Q[c]); }); chipsEl.appendChild(b); });
    var form = h('form', 'sp__form');
    inputEl = h('input'); inputEl.type = 'text'; inputEl.maxLength = 500; inputEl.autocomplete = 'off'; inputEl.placeholder = tr('Tulis pertanyaan Anda...');
    sendBtn = h('button', 'sp__send', '➤'); sendBtn.type = 'submit'; sendBtn.setAttribute('aria-label', tr('Kirim'));
    form.appendChild(inputEl); form.appendChild(sendBtn);
    form.addEventListener('submit', function (e) { e.preventDefault(); ask(inputEl.value); });
    disc = h('p', 'sp__disc', tr('Jawaban AI bisa keliru. Jangan kirim password, OTP, atau API key.'));
    pa.appendChild(listEl); pa.appendChild(chipsEl); pa.appendChild(form); pa.appendChild(disc);
    // panel human
    var ph = h('div', 'sp__panel sp__panel--human'); panels.human = ph; humanEl = h('div', 'sp__human'); ph.appendChild(humanEl);
    sheet.appendChild(head); sheet.appendChild(tb); sheet.appendChild(pa); sheet.appendChild(ph);
    root.appendChild(back); root.appendChild(sheet); document.body.appendChild(root);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root && !root.hidden) close(); });
    window.addEventListener('ba:lang', function () { if (root) { renderAll(); renderHuman(); relabel(); } });
    renderAll();
    if (B().supportMode) B().supportMode().then(function (m) { mode = m; if (!msgs.length) renderAll(); disc.textContent = tr(m === 'auto' ? 'Jawaban otomatis dari panduan website. Jangan kirim password, OTP, atau API key.' : 'Jawaban AI bisa keliru. Jangan kirim password, OTP, atau API key.'); });
  }
  function relabel() {
    var map = { ai: 'Asisten AI', human: 'Hubungi Admin' };
    Object.keys(map).forEach(function (k) { tabs[k].textContent = tr(map[k]); });
    inputEl.placeholder = tr('Tulis pertanyaan Anda...');
  }

  window.BoostAjaSupport = { open: open, close: close };
})();
