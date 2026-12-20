/* Clock: analog + digital clock, timer and stopwatch.
 * The timer keeps counting while the app is in the background: the kernel's timer
 * interrupt (every tick) checks it and posts a notification when it ends. */
(function () {
  'use strict';
  const svg = OS.svg;
  const fmt = ms => {
    const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0');
  };
  const fmtSw = ms => {
    const cs = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000) % 60, m = Math.floor(ms / 60000);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  };

  OS.register({
    id: 'clock', name: 'Clock', proc: 'com.uhs.clock', pages: 1, icon: 'clock', color: '#c2185b',
    mount(ctx) {
      let tab = 'clock', raf = 0;
      const timer = { total: 5 * 60000, left: 5 * 60000, end: 0, running: false };
      const sw = { start: 0, acc: 0, running: false, laps: [] };

      ctx.win.querySelector('.body').insertAdjacentHTML('afterend', '<nav class="bnav">' +
        [['clock', 'clock', 'Clock'], ['timer', 'timer', 'Timer'], ['sw', 'flag', 'Stopwatch']].map(b => '<button data-tab="' + b[0] + '"><span>' + svg(b[1]) + '</span>' + b[2] + '</button>').join('') + '</nav>');
      const navEl = ctx.win.querySelector('.bnav');

      function face(d) {
        const h = d.getHours() % 12, m = d.getMinutes(), s = d.getSeconds();
        const hand = (deg, len, w, c) => '<line x1="100" y1="100" x2="' + (100 + len * Math.sin((deg * Math.PI) / 180)).toFixed(1) + '" y2="' + (100 - len * Math.cos((deg * Math.PI) / 180)).toFixed(1) + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round"/>';
        let ticks = '';
        for (let i = 0; i < 12; i++) { const a = (i * 30 * Math.PI) / 180; ticks += '<circle cx="' + (100 + 78 * Math.sin(a)).toFixed(1) + '" cy="' + (100 - 78 * Math.cos(a)).toFixed(1) + '" r="' + (i % 3 ? 2.5 : 4.5) + '" fill="var(--on-surface-v)"/>'; }
        return '<svg class="face" viewBox="0 0 200 200" role="img" aria-label="Analog clock"><circle cx="100" cy="100" r="96" fill="var(--primary-c)"/>' + ticks +
          hand(h * 30 + m / 2, 46, 9, 'var(--on-primary-c)') + hand(m * 6 + s / 10, 66, 6, 'var(--primary)') + hand(s * 6, 72, 2.5, 'var(--tertiary)') + '<circle cx="100" cy="100" r="6" fill="var(--on-primary-c)"/></svg>';
      }

      function rClock() {
        const d = new Date();
        ctx.body.innerHTML = '<div class="clk">' + face(d) + '<div class="dig">' + OS.clock(d) + '<span style="font-size:22px;color:var(--on-surface-v)"> ' + (d.getHours() < 12 ? 'AM' : 'PM') + '</span></div><div class="dt">' +
          d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '</div><p class="lead">Uptime ' + K.uptime() + ' · ' + K.ticks + ' timer interrupts since boot</p></div>';
      }
      function timerLeft() { return timer.running ? timer.end - Date.now() : timer.left; }
      function rTimer() {
        const left = timerLeft(), C = 2 * Math.PI * 90, frac = timer.total ? Math.max(0, left) / timer.total : 0;
        ctx.body.innerHTML = '<div class="tm-ring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="90" fill="none" stroke="var(--surf-highest)" stroke-width="10"/><circle cx="100" cy="100" r="90" fill="none" stroke="var(--primary)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' +
          (C * frac).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg><b id="ck-left">' + fmt(left) + '</b></div>' +
          '<div class="seg" style="justify-content:center">' + [1, 3, 5, 10, 25].map(m => '<button data-set="' + m + '"' + (timer.total === m * 60000 ? ' class="on"' : '') + (timer.running ? ' disabled' : '') + '>' + m + ' min</button>').join('') + '</div>' +
          '<div class="cbtns"><button class="btn" data-t="toggle">' + (timer.running ? 'Pause' : left < timer.total && left > 0 ? 'Resume' : 'Start') + '</button><button class="btn tonal" data-t="reset">Reset</button></div>' +
          '<p class="lead" style="text-align:center">The timer keeps running when you leave the app. The kernel checks it on every timer interrupt.</p>';
      }
      function rSw() {
        const now = sw.running ? sw.acc + Date.now() - sw.start : sw.acc;
        ctx.body.innerHTML = '<div class="clk"><div class="dig" id="ck-sw" style="font-size:60px">' + fmtSw(now) + '</div></div><div class="cbtns"><button class="btn" data-s="toggle">' + (sw.running ? 'Stop' : now ? 'Resume' : 'Start') +
          '</button><button class="btn tonal" data-s="' + (sw.running ? 'lap' : 'reset') + '"' + (!now ? ' disabled' : '') + '>' + (sw.running ? 'Lap' : 'Reset') + '</button></div><div class="laps">' +
          sw.laps.map((l, i) => '<div><span>Lap ' + (sw.laps.length - i) + '</span><span>' + fmtSw(l) + '</span></div>').join('') + '</div>';
      }
      const render = () => {
        navEl.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
        if (tab === 'clock') rClock(); else if (tab === 'timer') rTimer(); else rSw();
      };
      // smooth stopwatch / timer digits while on screen
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (OS.fg !== OS.wins.get('clock') || OS.mode() !== 'app') return;
        if (tab === 'sw' && sw.running) { const el = ctx.body.querySelector('#ck-sw'); if (el) el.textContent = fmtSw(sw.acc + Date.now() - sw.start); }
        if (tab === 'timer' && timer.running) { const el = ctx.body.querySelector('#ck-left'); if (el) el.textContent = fmt(timerLeft()); }
      };
      raf = requestAnimationFrame(loop);

      // background check on the kernel clock (timer interrupt)
      const offTick = K.on('tick', () => {
        if (timer.running && Date.now() >= timer.end) {
          timer.running = false;
          timer.left = timer.total;
          K.printk('alarm: timer expired for pid ' + ctx.pid);
          OS.notify('Timer', 'Time is up (' + fmt(timer.total) + ')', 'timer', '#c2185b');
          if (tab === 'timer' && OS.fg === OS.wins.get('clock')) rTimer();
        }
      });

      navEl.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; render(); } });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-set],[data-t],[data-s]');
        if (!t) return;
        const d = t.dataset;
        if (d.set) { timer.total = timer.left = +d.set * 60000; }
        else if (d.t === 'toggle') {
          if (timer.running) { timer.left = timer.end - Date.now(); timer.running = false; }
          else { if (timer.left <= 0) timer.left = timer.total; timer.end = Date.now() + timer.left; timer.running = true; }
        } else if (d.t === 'reset') { timer.running = false; timer.left = timer.total; }
        else if (d.s === 'toggle') {
          if (sw.running) { sw.acc += Date.now() - sw.start; sw.running = false; }
          else { sw.start = Date.now(); sw.running = true; }
        } else if (d.s === 'lap') sw.laps.unshift(sw.acc + Date.now() - sw.start);
        else if (d.s === 'reset') { sw.acc = 0; sw.laps = []; }
        render();
      });

      render();
      return {
        onTick() { if (tab === 'clock') rClock(); else if (tab === 'timer' && !timer.running) { /* static */ } },
        unmount() { cancelAnimationFrame(raf); offTick(); },
      };
    },
  });
})();
