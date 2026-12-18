/* Semua video situs: sembunyikan tombol unduh dan blokir menu klik-kanan/tekan-lama pada video. */
(function () {
  'use strict';
  function lock(v) {
    v.setAttribute('controlslist', 'nodownload noremoteplayback');
    v.setAttribute('disablepictureinpicture', '');
    v.setAttribute('disableremoteplayback', '');
  }
  document.querySelectorAll('video').forEach(lock);
  document.addEventListener('contextmenu', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('video, .dep-video__box, .tutorial__frame')) e.preventDefault();
  });
})();

/* Video tutorial deposit: sumber dimuat hanya saat tombol putar ditekan (hemat kuota). */
(function () {
  'use strict';
  var box = document.getElementById('dep-video-box');
  var vid = document.getElementById('dep-video');
  var btn = document.getElementById('dep-video-play');
  if (!box || !vid || !btn) return;
  var BASE = 'assets/video/tutorial-deposit-';
  function portrait() {
    try { return window.matchMedia('(max-width: 720px), (orientation: portrait)').matches; } catch (e) { return false; }
  }
  var shape = portrait() ? '9x16' : '16x9';
  function apply() {
    vid.poster = BASE + shape + '.jpg';
    box.classList.toggle('is-portrait', shape === '9x16');
  }
  apply();
  btn.addEventListener('click', function () {
    if (!vid.getAttribute('src')) {
      vid.src = BASE + shape + '.mp4';
      vid.load();
    }
    box.classList.add('is-playing');
    var p = vid.play();
    if (p && p.catch) p.catch(function () { box.classList.remove('is-playing'); });
  });
  vid.addEventListener('pause', function () { if (vid.ended) box.classList.remove('is-playing'); });
  vid.addEventListener('ended', function () { box.classList.remove('is-playing'); });
  var card = document.getElementById('dep-video-card');
  if (card) card.addEventListener('toggle', function () { if (!card.open && !vid.paused) vid.pause(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && !vid.paused) vid.pause(); });
  window.addEventListener('hashchange', function () { if (!vid.paused) vid.pause(); });
})();
