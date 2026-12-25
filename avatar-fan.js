/* BoostAja.ID - avatar-fan.js
   Pilihan avatar dengan animasi "fan-out": klik avatar aktif di halaman Profil, pilihan lain mengembang dari avatar itu.
   Penyimpanan: localStorage per pengguna (belum ada kolom avatar di server). Tanpa dependensi.
   Alur: script.js memanggil BoostAjaAvatar.setUser(id) dan BoostAjaAvatar.paint(idSpan, gender); modul ini mengecat semua avatar yang tampil. */
(function () {
  'use strict';
  var EASE = 'cubic-bezier(.2, .8, .2, 1)';
  var LIST = [
    { id: 'initial', name: 'Inisial', src: '' },
    { id: 'male', name: 'Laki-laki', src: '/assets/avatar-male.png' },
    { id: 'female', name: 'Perempuan', src: '/assets/avatar-female.png' },
    { id: 'roket', name: 'Roket', src: '/assets/avatars/roket.svg' },
    { id: 'planet', name: 'Planet', src: '/assets/avatars/planet.svg' },
    { id: 'daun', name: 'Daun', src: '/assets/avatars/daun.svg' },
    { id: 'petir', name: 'Petir', src: '/assets/avatars/petir.svg' },
    { id: 'keranjang', name: 'Keranjang', src: '/assets/avatars/keranjang.svg' },
    { id: 'bintang', name: 'Bintang', src: '/assets/avatars/bintang.svg' }
  ];
  var BOX_IDS = ['avatar-initial', 'profile-initial', 'pm-initial'];   // inisial yang dibungkus .avatar
  var uid = '', gender = '', pop = null, trigger = null, openState = false, token = 0;
  var failed = {};                                                        // src yang gagal dimuat -> pakai inisial

  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function key() { return 'ba_avatar:' + (uid || 'tamu'); }
  function read() { try { return localStorage.getItem(key()) || ''; } catch (e) { return ''; } }
  function write(v) { try { localStorage.setItem(key(), v); } catch (e) { /* penyimpanan penuh/diblokir: pilihan berlaku sampai halaman ditutup */ memo = v; } }
  var memo = '';
  function find(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }
  function genderSrc(g) { return g === 'male' ? '/assets/avatar-male.png' : g === 'female' ? '/assets/avatar-female.png' : ''; }

  /* avatar aktif: pilihan tersimpan, kalau tidak ada ikut jenis kelamin (perilaku lama) */
  function active() {
    var id = read() || memo, it = id ? find(id) : null;
    if (it) return { id: it.id, name: it.name, src: it.src };
    var gs = genderSrc(gender);
    return { id: gender === 'male' || gender === 'female' ? gender : 'initial', name: gs ? (gender === 'male' ? 'Laki-laki' : 'Perempuan') : 'Inisial', src: gs };
  }

  function paintBox(box, src) {
    if (!box) return;
    var img = box.querySelector('img.avatar__img');
    if (src && !failed[src]) {
      if (!img) { img = document.createElement('img'); img.className = 'avatar__img'; img.alt = ''; img.decoding = 'async'; box.appendChild(img); img.addEventListener('error', function () { failed[img.getAttribute('src')] = true; paintAll(); }); }   // src saat ini, bukan yang pertama dipasang
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      box.classList.add('avatar--photo');
    } else { if (img) img.remove(); box.classList.remove('avatar--photo'); }
  }
  function paintAll() {
    var a = active(), boxes = [];
    BOX_IDS.forEach(function (id) { var s = document.getElementById(id); if (s && s.parentElement) boxes.push(s.parentElement); });
    var extra = document.querySelectorAll('.ap-acct__av'); for (var i = 0; i < extra.length; i++) boxes.push(extra[i]);
    boxes.forEach(function (b) { paintBox(b, a.src); });
    if (trigger) trigger.setAttribute('aria-label', 'Ganti avatar. Avatar aktif: ' + a.name);
    if (pop) { var rs = pop.querySelectorAll('[role="radio"]'); for (var j = 0; j < rs.length; j++) { var on = rs[j].getAttribute('data-id') === a.id; rs[j].setAttribute('aria-checked', on ? 'true' : 'false'); rs[j].tabIndex = on ? 0 : -1; } }
  }

  /* ---------- Fan-out ---------- */
  function build() {
    var head = document.querySelector('#view-profile .profile-head, .profile-head'); if (!head) return;
    var av = head.querySelector('.avatar'); if (!av || av.getAttribute('data-avf')) return;
    if (pop && pop.parentNode) { pop.parentNode.removeChild(pop); openState = false; }   // sisa popup dari render sebelumnya
    av.setAttribute('data-avf', '1');
    var wrap = document.createElement('div'); wrap.className = 'avf'; av.parentNode.insertBefore(wrap, av); wrap.appendChild(av);
    trigger = av; av.setAttribute('role', 'button'); av.tabIndex = 0; av.setAttribute('aria-haspopup', 'true'); av.setAttribute('aria-expanded', 'false'); av.classList.add('avf__btn');
    var edit = document.createElement('span'); edit.className = 'avf__edit'; edit.setAttribute('aria-hidden', 'true'); edit.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'; wrap.appendChild(edit);
    pop = document.createElement('div'); pop.className = 'avf__pop'; pop.hidden = true; pop.setAttribute('role', 'radiogroup'); pop.setAttribute('aria-label', 'Pilih avatar'); document.body.appendChild(pop);
    LIST.forEach(function (it) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'avf__opt'; b.setAttribute('role', 'radio'); b.setAttribute('data-id', it.id); b.setAttribute('aria-label', it.name); b.title = it.name;
      var face = document.createElement('span'); face.className = 'avf__face';
      var ini = document.createElement('span'); ini.className = 'avf__ini'; ini.textContent = ((document.getElementById('profile-initial') || {}).textContent || '?').trim().charAt(0) || '?'; face.appendChild(ini);
      if (it.src) { var im = document.createElement('img'); im.alt = ''; im.width = 48; im.height = 48; im.loading = 'lazy'; im.src = it.src; im.addEventListener('error', function () { im.remove(); }); face.appendChild(im); }   // gagal dimuat -> tampil inisial
      var nm = document.createElement('span'); nm.className = 'avf__nm'; nm.textContent = it.name;
      b.appendChild(face); b.appendChild(nm); pop.appendChild(b);
      b.addEventListener('click', function () { choose(it.id); });
    });
    av.addEventListener('click', function (e) { e.preventDefault(); toggle(); });
    av.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && !openState) { e.preventDefault(); toggle(); }
    });
    pop.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(pop.querySelectorAll('[role="radio"]')), i = items.indexOf(document.activeElement), n = items.length;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % n].focus(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + n) % n].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[n - 1].focus(); }
      else if (e.key === 'Tab') { close(false); }
    });
    paintAll();
  }
  function lift(on) {
    var el = trigger.closest('.card');
    while (el && el !== document.body && !(el.matches && el.matches('.view, .main, main'))) { el.classList.toggle('avf-open', on); el = el.parentElement; }
  }
  // popup dipasang di <body> (posisi fixed) agar tidak tertutup kartu lain / terpotong pembungkus
  function place() {
    if (!pop || !trigger) return;
    pop.classList.remove('avf__pop--up');
    var tb = trigger.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    var left = Math.max(8, Math.min(tb.left, vw - pw - 8)), top = tb.bottom + 12;
    if (top + ph > vh - 96 && tb.top - 12 - ph > 8) { top = tb.top - 12 - ph; pop.classList.add('avf__pop--up'); }
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    pop.style.transformOrigin = Math.max(0, tb.left + tb.width / 2 - left) + 'px ' + (pop.classList.contains('avf__pop--up') ? '100%' : '0');
  }
  function toggle() { openState ? close(true) : open(); }
  function open() {
    if (!pop || openState) return; openState = true; token++;
    pop.hidden = false; trigger.setAttribute('aria-expanded', 'true');
    place();
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    var opts = pop.querySelectorAll('.avf__opt'), a = trigger.getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2;
    if (!reduced() && pop.animate) {
      Array.prototype.forEach.call(opts, function (o, i) {
        var r = o.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
        try { o.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.25) rotate(-50deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 28, easing: 'cubic-bezier(.3, 1.35, .5, 1)', fill: 'backwards' }); } catch (e) { /* tanpa animasi */ }
      });
      try { pop.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE }); } catch (e) { /* abaikan */ }
    }
    var sel = pop.querySelector('[aria-checked="true"]') || opts[0]; if (sel) setTimeout(function () { try { sel.focus({ preventScroll: true }); } catch (e) { sel.focus(); } }, 30);
    setTimeout(function () { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', esc, true); }, 0);
  }
  function close(refocus) {
    if (!pop || !openState) return; openState = false; var my = ++token;
    document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', esc, true);
    trigger.setAttribute('aria-expanded', 'false');
    var done = function () { if (my === token) { pop.hidden = true; window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); } };
    if (!reduced() && pop.animate) { try { var an = pop.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 160, easing: EASE, fill: 'forwards' }); an.onfinish = function () { an.cancel(); done(); }; setTimeout(done, 260); } catch (e) { done(); } } else done();
    if (refocus) trigger.focus();
  }
  function outside(e) { if (pop && !pop.contains(e.target) && !trigger.contains(e.target)) close(false); }
  function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); close(true); } }
  function choose(id) {
    var it = find(id); if (!it) return;
    write(it.id); paintAll(); announce('Avatar diganti ke ' + it.name);
    try { document.dispatchEvent(new CustomEvent('ba-avatar', { detail: { id: it.id } })); } catch (e) { /* abaikan */ }
    close(true);
  }
  function announce(t) { var l = document.getElementById('avf-live'); if (!l) { l = document.createElement('div'); l.id = 'avf-live'; l.className = 'sr-only'; l.setAttribute('role', 'status'); l.setAttribute('aria-live', 'polite'); l.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'; document.body.appendChild(l); } l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }

  window.BoostAjaAvatar = {
    list: LIST,
    setUser: function (id) { var n = id == null ? '' : String(id); if (n !== uid) { uid = n; paintAll(); } },
    paint: function (spanId, g) { gender = g || ''; build(); paintAll(); },
    current: active, choose: choose
  };
  function init() { build(); paintAll(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
