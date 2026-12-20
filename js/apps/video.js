/* Video Player (Store app): plays YouTube links in YouTube's own embedded player,
 * and video files from this device. While a video plays, the process does more
 * CPU work (decoding), which shows in Task Manager. */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;
  const ytId = s => {
    s = String(s || '').trim();
    const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : /^[A-Za-z0-9_-]{11}$/.test(s) ? s : null;
  };

  OS.register({
    id: 'video', name: 'Video Player', short: 'Video', proc: 'com.uhs.video', pages: 8, icon: 'video', color: '#d32f2f',
    store: { category: 'Apps', size: 180, version: '2.1', tag: 'Play YouTube links and your own videos',
      desc: 'Paste a YouTube link to watch it in YouTube\'s own embedded player, or open a video file from this device. YouTube needs an internet connection and works when UHS OS is opened from a web address; some viewers block embedded sites. While a video plays, the app\'s process uses more CPU, which you can watch in Task Manager.' },
    mount(ctx) {
      let playing = false, fileUrl = null;
      const recent = OS.store.get('uhsos.video.recent', []);
      ctx.body.innerHTML = '<div class="vd-player"><div class="vd-empty">' + svg('video') + '<p>Paste a YouTube link or open a video file</p></div></div>' +
        '<form class="vd-form" autocomplete="off"><label class="set-search">' + svg('link') + '<input id="vd-url" type="url" inputmode="url" placeholder="Paste a YouTube link" aria-label="YouTube link"></label><button class="btn" type="submit">Play</button></form>' +
        '<div class="row"><label class="btn tonal">' + svg('folder') + 'Open a video file<input type="file" accept="video/*" hidden id="vd-file"></label><button class="btn text" type="button" data-act="stop" hidden>Stop</button></div>' +
        '<p class="lead vd-note">YouTube videos play in YouTube’s own player and need internet. They work when UHS OS is opened from a web address (for example GitHub Pages or a local server); if nothing appears, this viewer blocks embedded sites. <a href="https://www.youtube.com" target="_blank" rel="noopener">Open youtube.com</a></p>' +
        '<p class="lbl">Recent</p><div class="vd-recent"></div>';
      const player = ctx.body.querySelector('.vd-player');
      const setLoad = on => { playing = on; const p = K.Proc.get(ctx.pid); if (p) p.io = on ? 0.12 : 0.35; ctx.body.querySelector('[data-act=stop]').hidden = !on; };

      function renderRecent() {
        const box = ctx.body.querySelector('.vd-recent');
        box.innerHTML = recent.length ? recent.map(r => '<button class="sl" data-yt="' + esc(r.id) + '"><span class="si" style="--c:#d32f2f">' + svg('video') + '</span><span class="tx"><b>' + esc(r.label) + '</b><small>youtube.com · ' + OS.when(r.at) + '</small></span></button>').join('')
          : '<p class="empty">Videos you play appear here</p>';
      }
      function playYt(id, label) {
        stopAll();
        player.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1" title="YouTube video player" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
        const i = recent.findIndex(r => r.id === id);
        if (i >= 0) recent.splice(i, 1);
        recent.unshift({ id, label: label || 'youtu.be/' + id, at: Date.now() });
        recent.length = Math.min(recent.length, 8);
        OS.store.set('uhsos.video.recent', recent);
        renderRecent();
        setLoad(true);
        K.printk('video: streaming ' + id + ' (pid ' + ctx.pid + ')');
      }
      function playFile(f) {
        stopAll();
        fileUrl = URL.createObjectURL(f);
        player.innerHTML = '<video controls autoplay playsinline></video>';
        const v = player.querySelector('video');
        v.src = fileUrl;
        v.addEventListener('play', () => setLoad(true));
        v.addEventListener('pause', () => setLoad(false));
        v.addEventListener('ended', () => setLoad(false));
        K.printk('video: playing local file ' + f.name);
      }
      function stopAll() {
        player.innerHTML = '<div class="vd-empty">' + svg('video') + '<p>Paste a YouTube link or open a video file</p></div>';
        if (fileUrl) { URL.revokeObjectURL(fileUrl); fileUrl = null; }
        setLoad(false);
      }

      ctx.body.querySelector('.vd-form').addEventListener('submit', e => {
        e.preventDefault();
        const v = ctx.body.querySelector('#vd-url').value;
        const id = ytId(v);
        if (!id) { OS.toast('That is not a YouTube video link', 'warn'); return; }
        if (!K.net()) { OS.toast('No internet connection. Turn on Wi-Fi.', 'wifiOff'); return; }
        playYt(id, v.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40));
      });
      ctx.body.addEventListener('change', e => { if (e.target.id === 'vd-file' && e.target.files[0]) { playFile(e.target.files[0]); e.target.value = ''; } });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-yt],[data-act]');
        if (!t) return;
        if (t.dataset.yt) { if (!K.net()) { OS.toast('No internet connection', 'wifiOff'); return; } const r = recent.find(x => x.id === t.dataset.yt); playYt(t.dataset.yt, r && r.label); }
        else if (t.dataset.act === 'stop') stopAll();
      });

      renderRecent();
      return {
        onResume() { if (playing) setLoad(true); },
        unmount: stopAll,
      };
    },
  });
})();
