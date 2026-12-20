/* Camera: uses the device's real camera (getUserMedia) after an Android-style
 * runtime permission. Photos are saved as JPEG files in /home/user/Pictures.
 * The camera is released whenever the app goes to the background (resource management).
 * If the browser has no camera access, "Choose photo" uses the system picker instead. */
(function () {
  'use strict';
  const svg = OS.svg;
  const FILTERS = { Normal: 'none', Mono: 'grayscale(1) contrast(1.1)', Warm: 'sepia(.35) saturate(1.3)', Vivid: 'saturate(1.7) contrast(1.08)', Cool: 'hue-rotate(-12deg) saturate(1.2) brightness(1.05)' };
  const DIR = '/home/user/Pictures';
  const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); };

  // save an image (canvas) as a JPEG file; shared with Sketch and the photo picker
  OS.savePhoto = (canvas, prefix) => {
    const path = DIR + '/' + (prefix || 'IMG') + '_' + stamp() + '.jpg';
    const data = canvas.toDataURL('image/jpeg', 0.72);
    const blocks = K.sys('write', path, data);
    K.printk('camera: saved ' + path + ' (' + blocks + ' blocks)');
    return path;
  };
  OS.resizeToCanvas = (src, max, filter, mirror) => {
    const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
    const s = Math.min(1, max / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * s);
    c.height = Math.round(h0 * s);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    if (filter && filter !== 'none') g.filter = filter;
    if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };

  OS.register({
    id: 'camera', name: 'Camera', proc: 'com.uhs.camera', pages: 6, icon: 'camera', color: '#263238', immersive: true,
    mount(ctx) {
      let stream = null, facing = 'environment', filter = 'Normal', timer = 0, busy = false, alive = true;
      ctx.win.classList.add('immersive-win');
      ctx.body.innerHTML = '<div class="camx">' +
        '<div class="cam-top"><button class="icb" data-act="timer" aria-label="Self-timer">' + svg('timer') + '<span class="cam-badge" hidden></span></button><span class="grow"></span><button class="icb" data-act="close" aria-label="Close camera">' + svg('x') + '</button></div>' +
        '<div class="cam-view"><video playsinline muted autoplay></video><div class="cam-msg" hidden></div><div class="cam-count" hidden></div><div class="cam-flash"></div></div>' +
        '<div class="cam-filters">' + Object.keys(FILTERS).map(f => '<button data-f="' + f + '"' + (f === filter ? ' class="on"' : '') + '>' + f + '</button>').join('') + '</div>' +
        '<div class="cam-bar"><button class="cam-thumb" data-act="gallery" aria-label="Open Photos"></button><button class="shutter" data-act="shoot" aria-label="Take photo"></button><button class="icb cam-flip" data-act="flip" aria-label="Switch camera">' + svg('flip') + '</button></div>' +
        '<input type="file" accept="image/*" capture="environment" hidden id="cam-file"></div>';
      const $ = s => ctx.body.querySelector(s);
      const video = $('video'), msg = $('.cam-msg');

      function thumb() {
        try {
          const list = K.FS.ls(DIR).filter(f => f.type === 'file' && /\.(jpe?g|png)$/i.test(f.name)).sort((a, b) => b.mtime - a.mtime);
          const t = $('.cam-thumb');
          t.innerHTML = list.length ? '<img alt="" src="' + OS.esc(K.FS.read(list[0].path)) + '">' : svg('image');
        } catch (e) { /* no pictures yet */ }
      }
      function showMsg(text, picker) {
        msg.hidden = false;
        msg.innerHTML = '<div>' + svg('camera') + '<p></p>' + (picker ? '<button class="btn" data-act="pick">' + svg('addphoto') + 'Choose a photo</button>' : '') + '</div>';
        msg.querySelector('p').textContent = text;
        video.style.visibility = 'hidden';
      }
      function stop() {
        if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; K.printk('camera: released by pid ' + ctx.pid); }
      }
      async function start() {
        if (!alive || stream || OS.fg !== OS.wins.get('camera')) return;
        const ok = await OS.requestPermission('camera', 'camera');
        if (!alive) return;
        if (!ok) {
          msg.hidden = false;
          msg.innerHTML = '<div>' + svg('lock') + '<p>Camera permission is denied for this app.</p><button class="btn" data-act="perm">Open app settings</button></div>';
          video.style.visibility = 'hidden';
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { showMsg('This browser cannot open the camera here. Open UHS OS from its folder or a web address to use your camera, or choose a photo.', true); return; }
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
          if (!alive || OS.fg !== OS.wins.get('camera')) { stop(); return; }
          video.srcObject = stream;
          video.style.visibility = 'visible';
          video.classList.toggle('mirror', facing === 'user');
          msg.hidden = true;
          K.printk('camera: opened (' + facing + ') by pid ' + ctx.pid);
        } catch (e) {
          const why = e.name === 'NotAllowedError' ? 'The browser or this viewer blocked the camera.' : e.name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera is not available (' + e.name + ').';
          showMsg(why + ' You can still choose a photo, or open UHS OS from its folder or a web address.', true);
        }
      }
      function flash() { const f = $('.cam-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
      function shootNow() {
        if (!stream || !video.videoWidth) return;
        try {
          OS.savePhoto(OS.resizeToCanvas(video, 720, FILTERS[filter], facing === 'user'));
          flash();
          thumb();
        } catch (e) { OS.toast(e.message.replace(/^E[A-Z]+: /, ''), 'warn'); }
      }
      async function shoot() {
        if (busy || !stream) return;
        if (!timer) { shootNow(); return; }
        busy = true;
        const c = $('.cam-count');
        for (let n = timer; n > 0 && alive; n--) { c.hidden = false; c.textContent = n; await new Promise(r => setTimeout(r, 1000)); }
        c.hidden = true;
        busy = false;
        shootNow();
      }

      $('#cam-file').addEventListener('change', e => {
        const f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!f) return;
        const url = URL.createObjectURL(f), img = new Image();
        img.onload = () => {
          try { OS.savePhoto(OS.resizeToCanvas(img, 720, FILTERS[filter], false)); thumb(); OS.toast('Saved to Photos', 'image'); }
          catch (er) { OS.toast(er.message.replace(/^E[A-Z]+: /, ''), 'warn'); }
          URL.revokeObjectURL(url);
        };
        img.src = url;
      });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-act],[data-f]');
        if (!t) return;
        if (t.dataset.f) { filter = t.dataset.f; video.style.filter = FILTERS[filter]; ctx.body.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', b === t)); return; }
        const a = t.dataset.act;
        if (a === 'shoot') { if (stream) shoot(); else $('#cam-file').click(); }
        else if (a === 'pick') $('#cam-file').click();
        else if (a === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; stop(); start(); }
        else if (a === 'timer') { timer = timer === 0 ? 3 : timer === 3 ? 10 : 0; const b = $('.cam-badge'); b.hidden = !timer; b.textContent = timer + 's'; }
        else if (a === 'gallery') OS.launch('photos');
        else if (a === 'close') OS.home();
        else if (a === 'perm') OS.launch('settings', { page: 'app', app: 'camera' });
      });

      thumb();
      return {
        onResume() { thumb(); setTimeout(start, 60); },
        onPause: stop,
        unmount() { alive = false; stop(); },
      };
    },
  });
})();
