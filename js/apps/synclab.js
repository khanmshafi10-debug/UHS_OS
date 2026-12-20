/* Sync lab: semaphores in action.
 * Producer-consumer with a bounded buffer, and the dining philosophers with a
 * deadlock-prone and a deadlock-free fork order. Steps run on the kernel clock. */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;

  OS.register({
    id: 'sync', name: 'Sync lab', short: 'Sync', proc: 'com.uhs.synclab', pages: 3, icon: 'traffic', color: '#8430ce',
    mount(ctx) {
      let tab = 'pc', playing = true, speed = 1, ordered = false;
      let pc = K.Sync.ProducerConsumer(5, 2, 2);
      let dp = K.Sync.Philosophers(5, ordered);

      ctx.body.innerHTML = '<div class="tabs"><button data-tab="pc" class="on">Bounded buffer</button><button data-tab="dp">Philosophers</button></div>' +
        '<div class="row"><button class="btn sm" data-act="play"></button><button class="btn tonal sm" data-act="step">Step</button><button class="btn tonal sm" data-act="reset">Reset</button>' +
        '<span class="seg" style="margin:0">' + [1, 2, 4].map(s => '<button data-speed="' + s + '">' + s + '×</button>').join('') + '</span></div><div class="syv"></div>';
      const view = ctx.body.querySelector('.syv');

      function controls() {
        ctx.body.querySelector('[data-act=play]').textContent = playing ? 'Pause' : 'Play';
        ctx.body.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === speed));
        ctx.body.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      }

      function rPC() {
        const s = pc;
        const agent = a => {
          const code = K.Sync.PC_CODE[a.kind];
          const state = a.blocked ? 'blocked on ' + a.blocked : s.last === a.id ? 'running' : 'ready';
          return '<div class="agent' + (a.blocked ? ' blocked' : '') + (s.last === a.id ? ' last' : '') + '"><header><b>' + a.id + ' · ' + a.kind + '</b><span class="chip ' + (a.blocked ? 'waiting' : s.last === a.id ? 'running' : 'ready') + '">' + state + '</span></header><ol>' +
            code.map((c, i) => '<li' + (i === a.pc ? ' class="pc"' : '') + '>' + esc(c) + '</li>').join('') + '</ol></div>';
        };
        view.innerHTML = '<p class="lead">Two producers and two consumers share a buffer of 5 slots. <code>empty</code> counts free slots, <code>full</code> counts filled slots and <code>mutex</code> lets one process touch the buffer at a time. A process that calls wait() on a zero semaphore is blocked until someone calls signal().</p>' +
          '<div class="card"><h3>Buffer <small>produced ' + s.produced + ' · consumed ' + s.consumed + '</small></h3><div class="buf">' +
          s.buffer.map(v => '<div class="' + (v != null ? 'full' : '') + '">' + (v != null ? v : '') + '</div>').join('') + '</div><div class="ptrs">' +
          s.buffer.map((_, i) => '<span>' + (i === s.in ? 'in' : '') + (i === s.in && i === s.out ? ' · ' : '') + (i === s.out ? 'out' : '') + '</span>').join('') + '</div></div>' +
          '<div class="sems">' + ['empty', 'full', 'mutex'].map(k => '<div><b>' + s.sem[k] + '</b><span>' + k + (s.queue[k].length ? ' · waiting: ' + s.queue[k].map(a => a.id).join(', ') : '') + '</span></div>').join('') + '</div>' +
          '<div class="agents">' + s.agents.map(agent).join('') + '</div><div class="log">' + s.log.map(l => '<div>' + esc(l) + '</div>').join('') + '</div>';
      }

      function rDP() {
        const s = dp, n = s.n, cx = 150, cy = 150;
        const pos = (i, r) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
        const col = { thinking: 'var(--surf3)', hungry: 'var(--warn)', eating: 'var(--ok)', waiting: 'var(--bad)' };
        let g = '<circle cx="150" cy="150" r="72" fill="var(--surf2)" stroke="var(--line)" stroke-width="2"/>';
        for (let f = 0; f < n; f++) {
          const owner = s.forks[f];
          let [x, y] = pos(f + 0.5, 58);
          if (owner != null) { const [px, py] = pos(owner, 70); x = (x + px) / 2; y = (y + py) / 2; }
          const [x2, y2] = [x + (cx - x) * 0.22, y + (cy - y) * 0.22];
          g += '<line x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + (owner != null ? 'var(--accent)' : 'var(--muted)') + '" stroke-width="5" stroke-linecap="round"/>' +
            '<text x="' + ((x + x2) / 2 + 9).toFixed(1) + '" y="' + ((y + y2) / 2 + 4).toFixed(1) + '" font-size="11" fill="var(--muted)">f' + f + '</text>';
        }
        s.phil.forEach((p, i) => {
          const [x, y] = pos(i, 112);
          const st = s.state(p);
          g += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="26" fill="' + col[st] + '" stroke="' + (s.last === i ? 'var(--ink)' : 'none') + '" stroke-width="3"/>' +
            '<text x="' + x.toFixed(1) + '" y="' + (y - 2).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + (st === 'thinking' ? 'var(--ink)' : '#fff') + '">P' + i + '</text>' +
            '<text x="' + x.toFixed(1) + '" y="' + (y + 13).toFixed(1) + '" text-anchor="middle" font-size="10" fill="' + (st === 'thinking' ? 'var(--muted)' : '#fff') + '">' + st + '</text>';
        });
        view.innerHTML = '<p class="lead">Five philosophers share five forks; each needs both neighbouring forks to eat. If all of them pick up their left fork first, nobody can get a second fork: circular wait, a deadlock. Taking the lower-numbered fork first breaks the cycle.</p>' +
          '<div class="seg"><button data-order="0"' + (!ordered ? ' class="on"' : '') + '>Left fork first (can deadlock)</button><button data-order="1"' + (ordered ? ' class="on"' : '') + '>Lower fork first (safe)</button></div>' +
          (s.deadlock ? '<p class="note bad"><b>Deadlock.</b> Every philosopher holds one fork and waits for the next one. All four conditions hold: mutual exclusion, hold and wait, no preemption, circular wait. Press Reset.</p>' : '') +
          '<div class="dp card"><svg viewBox="0 0 300 300" role="img" aria-label="Dining philosophers table">' + g + '</svg></div>' +
          '<div class="row"><button class="btn tonal sm" data-act="grab">Everyone grabs a fork at once</button></div>' +
          '<div class="kgrid">' + s.phil.map(p => '<div><b>' + p.meals + '</b><span>meals eaten by P' + p.id + '</span></div>').join('') + '</div>' +
          '<div class="log">' + s.log.map(l => '<div>' + esc(l) + '</div>').join('') + '</div>';
      }

      const render = () => { controls(); tab === 'pc' ? rPC() : rDP(); };
      const step = () => { for (let i = 0; i < speed; i++) (tab === 'pc' ? pc : dp).step(); if (tab === 'dp' && dp.deadlock) playing = false; };

      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-tab],[data-act],[data-speed],[data-order]');
        if (!t) return;
        if (t.dataset.tab) { tab = t.dataset.tab; playing = !(tab === 'dp' && dp.deadlock); }
        else if (t.dataset.speed) speed = +t.dataset.speed;
        else if (t.dataset.order) { ordered = t.dataset.order === '1'; dp = K.Sync.Philosophers(5, ordered); playing = true; }
        else if (t.dataset.act === 'play') playing = !playing;
        else if (t.dataset.act === 'step') { playing = false; (tab === 'pc' ? pc : dp).step(); }
        else if (t.dataset.act === 'reset') { if (tab === 'pc') pc = K.Sync.ProducerConsumer(5, 2, 2); else dp = K.Sync.Philosophers(5, ordered); playing = true; }
        else if (t.dataset.act === 'grab') { dp.allGrab(); if (dp.deadlock) playing = false; }
        render();
      });

      render();
      return { onTick() { if (playing) step(); render(); } };
    },
  });
})();
