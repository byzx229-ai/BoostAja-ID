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
  var SRC = '/assets/video/tutorial-deposit-v2.mp4';
  var POSTER = '/assets/video/tutorial-deposit-v2.jpg';
  function apply() {
    vid.poster = POSTER;
    box.classList.remove('is-portrait');
  }
  apply();
  btn.addEventListener('click', function () {
    if (!vid.getAttribute('src')) {
      vid.src = SRC;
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
