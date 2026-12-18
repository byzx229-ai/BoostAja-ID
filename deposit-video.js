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
  document.addEventListener('visibilitychange', function () { if (document.hidden && !vid.paused) vid.pause(); });
  window.addEventListener('hashchange', function () { if (!vid.paused) vid.pause(); });
})();
