/* Task Manager: live view of the process table, PCBs, page tables, CPU and memory
 * use, interrupts and system calls. Lets you start jobs, kill processes and change priority. */
(function () {
  'use strict';
  const esc = OS.esc;

  /* shared helpers (also used by the Memory lab) */
  function frameGrid(cells, swap) {
    return '<div class="fgrid' + (swap ? ' swap' : '') + '">' + cells.map((c, i) => c
      ? '<i style="background:' + OS.pidColor(c.pid) + '" title="' + (swap ? 'Swap slot ' : 'Frame ') + i + ': PID ' + c.pid + ' page ' + c.page + '">' + c.pid + '</i>'
      : '<i title="' + (swap ? 'Swap slot ' : 'Frame ') + i + ': free"></i>').join('') + '</div>';
  }
  function drawSpark(el, data) {
    const w = el.clientWidth || 300, h = 90;
    el.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    const n = 60, step = w / (n - 1);
    const pts = data.map((v, i) => [(n - data.length + i) * step, h - 4 - (v / 100) * (h - 8)]);
    const line = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    const area = pts.length ? 'M' + pts[0][0].toFixed(1) + ',' + h + ' L' + line.replace(/ /g, ' L') + ' L' + pts[pts.length - 1][0].toFixed(1) + ',' + h + 'Z' : '';
    el.innerHTML = '<line x1="0" x2="' + w + '" y1="' + (h / 2) + '" y2="' + (h / 2) + '" stroke="var(--line)" stroke-dasharray="4 4"/>' +
      '<path d="' + area + '" fill="var(--accent)" opacity=".15"/><polyline points="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>';
  }
  OS.frameGrid = frameGrid;
  OS.drawSpark = drawSpark;

  OS.register({
    id: 'taskmgr', name: 'Task Manager', short: 'Tasks', proc: 'com.uhs.taskmgr', pages: 3, icon: 'monitor', color: '#00897b',
    mount(ctx) {
      let tab = 'proc', sel = null, jobs = 1;
      ctx.body.innerHTML = '<div class="tabs" role="tablist"><button data-tab="proc" class="on">Processes</button><button data-tab="perf">Performance</button><button data-tab="irq">Interrupts</button></div><div class="tmv"></div>';
      const view = ctx.body.querySelector('.tmv');
      const P = K.Proc, M = K.Mem;

      function pcb(p) {
        const ptes = p.pt.map((e, i) => '<span class="pte' + (e.frame >= 0 ? '' : ' out') + '">' + i + '→' + (e.frame >= 0 ? 'F' + e.frame : 'swap ' + e.swap) + '</span>').join('');
        return '<div class="card"><h3>' + esc(p.name) + ' <small>process control block</small></h3><dl class="kv">' +
          '<dt>PID / parent</dt><dd>' + p.pid + ' / ' + p.ppid + '</dd>' +
          '<dt>Owner</dt><dd>' + p.user + (p.sys ? ' (system)' : '') + '</dd>' +
          '<dt>State</dt><dd><span class="chip ' + p.state + '">' + p.state + '</span></dd>' +
          '<dt>Priority</dt><dd>' + p.prio + ' (0 is highest)</dd>' +
          '<dt>CPU time</dt><dd>' + p.cpu + ' ticks</dd>' +
          '<dt>Burst left</dt><dd>' + (p.left === Infinity ? 'interactive' : p.left + ' ticks') + '</dd>' +
          '<dt>Predicted burst τ</dt><dd>' + p.tau + ' ticks</dd>' +
          '<dt>Page faults</dt><dd>' + p.faults + '</dd></dl>' +
          '<p class="lbl">Page table: page → frame or swap slot</p><div class="ptes">' + (ptes || '<span class="lead">no pages</span>') + '</div>' +
          (p.state === 'zombie' ? '<p class="note">Exited with status ' + p.code + '. Waiting for init to reap it.</p>' :
          '<div class="row" style="margin-top:12px"><button class="btn tonal sm" data-act="up">Raise priority</button><button class="btn tonal sm" data-act="down">Lower priority</button>' +
          '<button class="btn warn sm" data-act="term">End task</button><button class="btn bad sm" data-act="kill">Force kill</button></div>') + '</div>';
      }

      function rProc() {
        const cpu = Math.round(P.cpuNow());
        const sp = sel != null ? P.get(sel) : null;
        if (!sp) sel = null;
        view.innerHTML = '<div class="stats"><div><b>' + cpu + '%</b><span>CPU</span></div><div><b>' + M.mb(M.usedFrames()) + '</b><span>MB RAM used</span></div><div><b>' + P.table.size + '</b><span>processes</span></div></div>' +
          '<div class="row"><button class="btn tonal sm" data-act="job">Run CPU job</button><button class="btn tonal sm" data-act="hog">Start memory hog</button></div>' +
          '<p class="lead">Scheduler: ' + P.POLICIES[P.policy] + (P.policy === 'rr' ? ', quantum ' + P.quantum : '') + '. Tap a process to see its PCB.</p>' +
          (sp ? pcb(sp) : '') +
          '<div class="plist"><div class="phead"><span>Process</span><span>State</span><span class="num">CPU</span><span class="num">Memory</span></div>' +
          P.list().map(p => '<button class="prow' + (sel === p.pid ? ' sel' : '') + '" data-pid="' + p.pid + '"><span class="pn"><b>' + esc(p.name) + '</b><small>PID ' + p.pid + ' · prio ' + p.prio + '</small></span>' +
            '<span><span class="chip ' + p.state + '">' + p.state + '</span></span><span class="num">' + Math.round(P.cpuPct(p.pid)) + '%</span><span class="num">' + M.mb(p.pt.length) + ' MB</span></button>').join('') + '</div>';
      }

      function rPerf() {
        view.innerHTML = '<div class="card"><h3>CPU <small>' + Math.round(P.cpuNow()) + '% now · load ' + P.load() + '</small></h3><svg class="spark" role="img" aria-label="CPU use over the last 60 ticks"></svg></div>' +
          '<div class="card"><h3>Memory <small>' + M.mb(M.usedFrames()) + ' of ' + M.mb(M.FRAMES) + ' MB, ' + M.FRAMES + ' frames</small></h3>' + frameGrid(M.frames) +
          '<p class="lbl">Swap · ' + M.mb(M.usedSwap()) + ' of ' + M.mb(M.SWAP) + ' MB</p>' + frameGrid(M.swap, true) + '</div>' +
          '<div class="kgrid">' + [['Context switches', P.switches], ['Page faults', M.faults], ['Swapped in / out', M.swapIns + ' / ' + M.swapOuts],
            ['Busy / idle ticks', P.busy + ' / ' + P.idle], ['Uptime', K.uptime()], ['Timer', K.tickMs + ' ms per tick']]
            .map(([a, b]) => '<div><b>' + b + '</b><span>' + a + '</span></div>').join('') + '</div>';
        drawSpark(view.querySelector('.spark'), P.cpuHist);
      }

      function rIrq() {
        const lines = [['0', 'timer', 'Clock tick, runs the scheduler'], ['14', 'disk', 'I/O done, page in/out'], ['1', 'keyboard', 'Key press'], ['12', 'touch', 'Screen touch']];
        view.innerHTML = '<p class="lead">Every tick the timer interrupt runs the scheduler. Finished I/O and paging raise disk interrupts; your taps and key presses raise their own.</p>' +
          '<div class="scroll"><table class="t"><thead><tr><th>IRQ</th><th>Device</th><th class="num">Count</th><th>Raised by</th></tr></thead><tbody>' +
          lines.map(l => '<tr><td>' + l[0] + '</td><td>' + l[1] + '</td><td class="num">' + (K.irq[l[1]] || 0) + '</td><td>' + l[2] + '</td></tr>').join('') + '</tbody></table></div>' +
          '<p class="lbl">Latest system calls</p><div class="scroll"><table class="t"><thead><tr><th class="num">Tick</th><th class="num">PID</th><th>Call</th></tr></thead><tbody>' +
          K.syscalls.slice(-12).reverse().map(s => '<tr><td class="num">' + s.t + '</td><td class="num">' + s.pid + '</td><td><code>' + esc(s.name) + '()</code></td></tr>').join('') +
          '</tbody></table></div><p class="lbl">Kernel log (dmesg)</p><div class="log mono">' +
          K.log.slice(-8).reverse().map(l => '<div>[' + l.t + '] ' + esc(l.msg) + '</div>').join('') + '</div>';
      }

      const render = () => (tab === 'proc' ? rProc() : tab === 'perf' ? rPerf() : rIrq());

      async function act(a) {
        if (a === 'job') {
          const p = K.sys('spawn', { name: 'job-' + jobs++, burst: 25 + Math.floor(Math.random() * 25), io: 0.08, pages: 2, prio: 10 });
          OS.toast(p ? 'Started ' + p.name + ' (PID ' + p.pid + ', ' + p.burst + ' ticks of CPU work)' : 'Out of memory');
        } else if (a === 'hog') {
          const p = K.sys('spawn', { name: 'memhog', pages: 20, io: 0.6, prio: 12 });
          OS.toast(p ? 'memhog took ' + K.Mem.mb(20) + ' MB (PID ' + p.pid + ')' : 'Out of memory');
        } else if (sel != null) {
          const p = P.get(sel);
          if (!p) return;
          if (a === 'up' || a === 'down') K.sys('renice', p.pid, p.prio + (a === 'up' ? -1 : 1));
          else {
            if (p.sys) {
              const ok = await OS.confirm('Stop ' + p.name + '?', p.pid === 1 ? 'init is PID 1, the parent of every process. Killing it crashes the kernel.' : 'This is a system process owned by root.', p.pid === 1 ? 'Kill init' : 'Stop it', true);
              if (!ok) return;
            }
            K.sys('kill', p.pid, a === 'kill' ? 'SIGKILL' : 'SIGTERM');
            if (!P.get(sel) || P.get(sel).state === 'zombie') OS.toast('Sent ' + (a === 'kill' ? 'SIGKILL' : 'SIGTERM') + ' to PID ' + p.pid);
          }
        }
        render();
      }

      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-tab],[data-pid],[data-act]');
        if (!t) return;
        if (t.dataset.tab) {
          tab = t.dataset.tab;
          ctx.body.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b === t));
          render();
        } else if (t.dataset.pid) {
          const id = +t.dataset.pid;
          sel = sel === id ? null : id;
          render();
          ctx.body.scrollTop = 0;
        } else act(t.dataset.act);
      });

      render();
      return {
        onTick: render,
        onBack() { if (sel != null) { sel = null; render(); return true; } return false; },
        onArgs(a) { if (a.tab) { tab = a.tab; render(); } },
      };
    },
  });
})();
