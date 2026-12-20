/* Sketch (Store app): draw with a finger, mouse or pen on a canvas.
 * Pen colours and sizes, eraser, undo, clear. "Save" writes a JPEG file to
 * /home/user/Pictures through the write system call, so the drawing shows in
 * Photos and in Files, and uses disk blocks like any other file. */
(function () {
  'use strict';
  const svg = OS.svg;
  const COLORS = ['#202124', '#d93025', '#f29900', '#188038', '#1a73e8', '#a142f4', '#e8710a', '#ffffff'];
  const SIZES = [3, 7, 14];

  OS.register({
    id: 'sketch', name: 'Sketch', proc: 'com.uhs.sketch', pages: 4, icon: 'brush', color: '#c2185b',
    store: { category: 'Apps', size: 64, version: '1.2', tag: 'Draw and save pictures',
      desc: 'Draw with your finger, a mouse or a pen. Pick a colour and a pen size, use the eraser, undo strokes, and save the drawing as a picture in /home/user/Pictures. Saved drawings open in Photos and can be set as the wallpaper.' },
    mount(ctx) {
      let color = COLORS[0], size = SIZES[1], erase = false, drawing = null, dirty = false;
      const undo = [];
      ctx.bar.innerHTML = '<button class="icb" data-act="undo" aria-label="Undo">' + svg('undo') + '</button><button class="icb" data-act="clear" aria-label="Clear">' + svg('trash') + '</button>';
      ctx.body.innerHTML = '<div class="sk"><div class="sk-pad"><canvas aria-label="Drawing canvas"></canvas></div>' +
        '<div class="sk-tools" role="toolbar" aria-label="Pen"><div class="sk-colors">' + COLORS.map((c, i) => '<button class="sk-c' + (i ? '' : ' on') + '" data-c="' + c + '" style="--c:' + c + '" aria-label="Colour ' + c + '"></button>').join('') + '</div>' +
        '<div class="row sk-row"><div class="seg">' + SIZES.map((s, i) => '<button data-s="' + s + '"' + (i === 1 ? ' class="on"' : '') + ' aria-label="Pen size ' + s + '"><i style="width:' + (s + 3) + 'px;height:' + (s + 3) + 'px"></i></button>').join('') + '</div>' +
        '<button class="btn tonal sm" data-act="erase" aria-pressed="false">Eraser</button><span class="grow"></span><button class="btn sm" data-act="save">' + svg('check') + 'Save</button></div></div></div>';
      const cv = ctx.body.querySelector('canvas'), pad = ctx.body.querySelector('.sk-pad');
      const g = cv.getContext('2d');

      function fit() {
        const r = pad.getBoundingClientRect();
        if (!r.width) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const old = cv.width ? g.getImageData(0, 0, cv.width, cv.height) : null;
        const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
        if (w === cv.width && h === cv.height) return;
        cv.width = w;
        cv.height = h;
        g.fillStyle = '#fff';
        g.fillRect(0, 0, w, h);
        if (old) g.putImageData(old, 0, 0);
      }
      const pos = e => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
      const snapshot = () => { undo.push(g.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 20) undo.shift(); };

      cv.addEventListener('pointerdown', e => {
        e.preventDefault();
        cv.setPointerCapture(e.pointerId);
        snapshot();
        const [x, y] = pos(e), k = cv.width / cv.getBoundingClientRect().width;
        g.strokeStyle = g.fillStyle = erase ? '#fff' : color;
        g.lineWidth = (erase ? size * 3 : size) * k;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        g.arc(x, y, g.lineWidth / 2, 0, Math.PI * 2);
        g.fill();
        drawing = [x, y];
        dirty = true;
      });
      cv.addEventListener('pointermove', e => {
        if (!drawing) return;
        const [x, y] = pos(e);
        g.beginPath();
        g.moveTo(drawing[0], drawing[1]);
        g.lineTo(x, y);
        g.stroke();
        drawing = [x, y];
      });
      const end = () => { drawing = null; };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);

      ctx.win.addEventListener('click', async e => {
        const t = e.target.closest('[data-c],[data-s],[data-act]');
        if (!t) return;
        const d = t.dataset;
        if (d.c) {
          color = d.c;
          erase = false;
          ctx.body.querySelectorAll('.sk-c').forEach(b => b.classList.toggle('on', b === t));
          ctx.body.querySelector('[data-act=erase]').setAttribute('aria-pressed', 'false');
        } else if (d.s) {
          size = +d.s;
          ctx.body.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', b === t));
        } else if (d.act === 'erase') {
          erase = !erase;
          t.setAttribute('aria-pressed', String(erase));
        } else if (d.act === 'undo') {
          if (undo.length) g.putImageData(undo.pop(), 0, 0);
          else OS.toast('Nothing to undo', 'undo');
        } else if (d.act === 'clear') {
          if (!dirty || await OS.confirm('Clear the drawing?', 'You can undo this.', 'Clear', true, 'trash')) { snapshot(); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); dirty = false; }
        } else if (d.act === 'save') {
          try {
            const out = OS.resizeToCanvas(cv, 900);
            const path = OS.savePhoto(out, 'SKETCH');
            dirty = false;
            OS.toast('Saved to ' + path.replace(K.FS.HOME, '~'), 'image');
          } catch (er) { OS.toast(er.message.replace(/^E[A-Z]+: /, ''), 'warn'); }
        }
      });

      const ro = new ResizeObserver(fit);
      ro.observe(pad);
      requestAnimationFrame(fit);
      return {
        onResume: fit,
        async onBack() {
          if (!dirty) return false;
          const ok = await OS.confirm('Leave without saving?', 'Your drawing stays open in Recents until the app is closed.', 'Leave', false, 'brush');
          if (ok) { dirty = false; OS.back(); }
          return true;
        },
        unmount() { ro.disconnect(); },
      };
    },
  });
})();
