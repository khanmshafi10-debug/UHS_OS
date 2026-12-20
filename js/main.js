/* UHS OS start-up: draw the home screen, apply the theme, then boot the kernel. */
(function () {
  'use strict';
  OS.renderHome();
  OS.applyTheme();
  OS.startClock();

  // keep files and settings when the page is reloaded with a new version (the PIN hash stays in this browser only)
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) {
    hot.snapshot(() => {
      const settings = Object.assign({}, OS.settings);
      delete settings.pinHash;
      return { fs: K.FS.export(), settings };
    });
  }

  const start = data => {
    if (data && data.settings) Object.assign(OS.settings, data.settings, { pinHash: OS.settings.pinHash });
    OS.bootData = data && data.fs && data.fs.ino && data.fs.ino[1] ? data : null;
    OS.applyTheme();
    OS.boot();
  };
  if (hot && hot.ready) hot.ready(start);
  else start((hot && hot.data) || {});

  // offline support and "Add to Home screen" when served over http(s)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* not allowed here */ }
  }
})();
