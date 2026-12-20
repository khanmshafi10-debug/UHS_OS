/* Coil (Store game): a snake-style game. Steer the coil to eat seeds; it grows
 * and speeds up; hitting a wall or itself ends the round.
 * OS link: the game only runs while its window is in the foreground. When it goes
 * to the background (home, recents, another app) it pauses at once, like an
 * Android activity in onPause(), and its process goes back to mostly waiting,
 * so it stops using CPU. While playing, the process is CPU-bound (lower I/O share). */
(function () {
  'use strict';
  const N = 16;   // grid size
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };

  OS.register({
    id: 'coil', name: 'Coil', proc: 'com.uhs.coil', pages: 3, icon: 'game', color: '#00897b',
    store: { category: 'Games', size: 48, version: '1.0', tag: 'A snake-style arcade game',
      desc: 'Steer the coil around the board to eat seeds. Each seed makes it longer and a little faster. Swipe on the board, use the arrow buttons or the arrow keys. The game pauses by itself when you leave it, so it never uses CPU in the background. Your best score is kept.' },
    mount(ctx) {
      let body, dir, next, seed, score, state = 'ready', timer = 0, speed;
      let best = OS.store.get('uhsos.coil.best', 0);
      ctx.body.innerHTML = '<div class="gm"><div class="gm-score"><span>Score <b id="co-s">0</b></span><span>Best <b id="co-b">' + best + '</b></span></div>' +
        '<div class="gm-board"><canvas width="512" height="512" aria-label="Game board"></canvas><div class="gm-over" id="co-o"></div></div>' +
        '<div class="gm-pad" aria-label="Arrow buttons">' + ['up', 'left', 'down', 'right'].map(k => '<button data-d="' + k + '" class="d-' + k + '" aria-label="' + k + '">' + OS.svg('back') + '</button>').join('') + '</div></div>';
      const cv = ctx.body.querySelector('canvas'), g = cv.getContext('2d'), over = ctx.body.querySelector('#co-o');
      const css = n => getComputedStyle(ctx.win).getPropertyValue(n).trim() || '#00897b';
      const setCpu = on => { const p = K.Proc.get(ctx.pid); if (p) p.io = on ? 0.1 : 0.35; };

      function reset() {
        body = [[7, 8], [6, 8], [5, 8]];
        dir = next = 'right';
        score = 0;
        speed = 170;
        place();
        draw();
      }
      function place() {
        do seed = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)];
        while (body.some(b => b[0] === seed[0] && b[1] === seed[1]));
      }
      function draw() {
        const c = cv.width / N, prim = css('--primary'), surf = css('--surf-c'), alt = css('--surf-high');
        g.fillStyle = surf;
        g.fillRect(0, 0, cv.width, cv.height);
        g.fillStyle = alt;
        for (let y = 0; y < N; y++) for (let x = (y % 2); x < N; x += 2) g.fillRect(x * c, y * c, c, c);
        g.fillStyle = css('--tertiary');
        g.beginPath();
        g.arc(seed[0] * c + c / 2, seed[1] * c + c / 2, c * 0.32, 0, Math.PI * 2);
        g.fill();
        body.forEach((b, i) => {
          g.fillStyle = prim;
          g.globalAlpha = 1 - (i / body.length) * 0.45;
          const r = i === 0 ? c * 0.48 : c * 0.4;
          g.beginPath();
          g.arc(b[0] * c + c / 2, b[1] * c + c / 2, r, 0, Math.PI * 2);
          g.fill();
        });
        g.globalAlpha = 1;
        const [hx, hy] = body[0], [dx, dy] = DIRS[dir];
        g.fillStyle = css('--on-primary');
        [[-dy, dx], [dy, -dx]].forEach(([ox, oy]) => { g.beginPath(); g.arc(hx * c + c / 2 + (dx * 0.15 + ox * 0.2) * c, hy * c + c / 2 + (dy * 0.15 + oy * 0.2) * c, c * 0.08, 0, Math.PI * 2); g.fill(); });
        ctx.body.querySelector('#co-s').textContent = score;
      }
      function step() {
        dir = next;
        const [dx, dy] = DIRS[dir], h = [body[0][0] + dx, body[0][1] + dy];
        const eat = h[0] === seed[0] && h[1] === seed[1];
        const hit = h[0] < 0 || h[1] < 0 || h[0] >= N || h[1] >= N || body.slice(0, eat ? body.length : -1).some(b => b[0] === h[0] && b[1] === h[1]);
        if (hit) return end();
        body.unshift(h);
        if (eat) { score++; speed = Math.max(70, speed - 5); place(); } else body.pop();
        draw();
        timer = setTimeout(step, speed);
      }
      function show(html) { over.innerHTML = html; over.hidden = !html; }
      function play() {
        if (state === 'over' || state === 'ready') reset();
        state = 'play';
        show('');
        setCpu(true);
        clearTimeout(timer);
        timer = setTimeout(step, speed);
      }
      function pause(why) {
        if (state !== 'play') return;
        clearTimeout(timer);
        state = 'paused';
        setCpu(false);
        show('<b>Paused</b><p>' + (why || 'Tap to continue') + '</p><button class="btn" data-act="play">Continue</button>');
      }
      function end() {
        clearTimeout(timer);
        state = 'over';
        setCpu(false);
        if (score > best) { best = score; OS.store.set('uhsos.coil.best', best); ctx.body.querySelector('#co-b').textContent = best; }
        show('<b>Game over</b><p>Score ' + score + (score && score === best ? ' · new best!' : '') + '</p><button class="btn" data-act="play">Play again</button>');
      }
      function turn(d) {
        if (state === 'ready' || state === 'over') return;
        if (state === 'paused') { play(); }
        const [ax, ay] = DIRS[d], [bx, by] = DIRS[dir];
        if (ax + bx === 0 && ay + by === 0) return;   // no reversing into yourself
        next = d;
      }

      let sx = 0, sy = 0;
      cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
      cv.addEventListener('pointerup', e => {
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) { if (state !== 'play') play(); return; }
        turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-d],[data-act]');
        if (!t) return;
        if (t.dataset.act === 'play') play();
        else { if (state === 'ready' || state === 'over') play(); turn(t.dataset.d); }
      });
      const onKey = e => {
        if (!OS.fg || OS.fg.id !== 'coil' || e.target.closest('input,textarea')) return;
        const k = KEYS[e.key];
        if (k) { e.preventDefault(); if (state !== 'play' && state !== 'paused') play(); turn(k); }
        else if (e.key === ' ' || e.key === 'p') { e.preventDefault(); state === 'play' ? pause() : play(); }
      };
      addEventListener('keydown', onKey);

      reset();
      show('<b>Coil</b><p>Swipe, tap the arrows or use the arrow keys.<br>Eat the seeds, avoid the walls and your own tail.</p><button class="btn" data-act="play">Play</button>');
      return {
        onPause() { pause('Paused because the app went to the background'); },
        onResume() { draw(); },
        unmount() { clearTimeout(timer); removeEventListener('keydown', onKey); },
      };
    },
  });
})();
