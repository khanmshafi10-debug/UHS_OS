/* UHS OS website: start the live phone only when asked (it boots a whole OS). */
(function () {
  'use strict';
  var start = document.getElementById('liveStart');
  if (!start) return;
  start.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'app/';
    f.title = 'UHS OS running live';
    f.setAttribute('allow', 'camera; autoplay; fullscreen');
    start.replaceWith(f);
    f.addEventListener('load', function () { try { f.contentWindow.focus(); } catch (e) { /* other origin */ } });
  });
})();
