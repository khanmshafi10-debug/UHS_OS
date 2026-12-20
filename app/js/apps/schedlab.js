/* Scheduler lab: FCFS, SJF, SRTF, Priority, preemptive Priority and Round Robin
 * with a Gantt chart, per-process times, averages and a comparison of all algorithms. */
(function () {
  'use strict';
  const esc = OS.esc;
  const COLORS = ['#e2462a', '#0e7c86', '#2f5be0', '#b4690e', '#7048e8', '#1b8a5a', '#c2255c', '#495057'];
  const EXAMPLE = [{ at: 0, bt: 8, pr: 3 }, { at: 1, bt: 4, pr: 1 }, { at: 2, bt: 9, pr: 4 }, { at: 3, bt: 5, pr: 2 }];
  const fmt = n => (Math.round(n * 100) / 100).toString();

  OS.register({
    id: 'schedlab', name: 'Scheduler lab', short: 'Scheduler', proc: 'com.uhs.schedlab', pages: 3, icon: 'timeline', color: '#3949ab',
    mount(ctx) {
      const st = OS.store.get('uhsos.schedlab', null) || { procs: EXAMPLE.map(p => Object.assign({}, p)), algo: 'RR', q: 2 };
      const save = () => OS.store.set('uhsos.schedlab', st);
      const A = K.Sched.ALGOS;

      ctx.body.innerHTML =
        '<p class="lead">Enter each process\'s arrival time, CPU burst and priority (lower number = higher priority). Results update as you type.</p>' +
        '<div class="prc h"><span>Process</span><span>Arrival</span><span>Burst</span><span>Priority</span><span></span></div>' +
        '<div class="sl-rows"></div>' +
        '<div class="row"><button class="btn tonal sm" data-act="add">Add process</button><button class="btn tonal sm" data-act="example">Textbook example</button><button class="btn tonal sm" data-act="random">Random</button></div>' +
        '<p class="lbl">Algorithm</p><div class="seg sl-algos">' + Object.keys(A).map(k => '<button data-algo="' + k + '">' + ({ FCFS: 'FCFS', SJF: 'SJF', SRTF: 'SRTF', PRIO: 'Priority', PPRIO: 'Priority (preemptive)', RR: 'Round Robin' })[k] + '</button>').join('') + '</div>' +
        '<label class="field sl-q" style="max-width:160px;margin-top:8px">Time quantum<input class="in num" type="number" min="1" max="20" id="sl-q"></label>' +
        '<div class="sl-out"></div>';

      const rowsEl = ctx.body.querySelector('.sl-rows');
      const out = ctx.body.querySelector('.sl-out');
      const qIn = ctx.body.querySelector('#sl-q');

      function renderRows() {
        rowsEl.innerHTML = st.procs.map((p, i) =>
          '<div class="prc"><span class="pid"><i style="background:' + COLORS[i % COLORS.length] + '"></i>P' + (i + 1) + '</span>' +
          ['at', 'bt', 'pr'].map(k => '<input class="in num" type="number" min="' + (k === 'bt' ? 1 : 0) + '" max="99" id="sl-' + k + '-' + i + '" data-i="' + i + '" data-k="' + k + '" value="' + p[k] + '" aria-label="P' + (i + 1) + ' ' + k + '">').join('') +
          '<button class="icb" data-del="' + i + '" aria-label="Remove P' + (i + 1) + '"' + (st.procs.length < 2 ? ' disabled' : '') + '>' + OS.svg('x') + '</button></div>').join('');
      }

      function compute() {
        ctx.body.querySelectorAll('[data-algo]').forEach(b => b.classList.toggle('on', b.dataset.algo === st.algo));
        ctx.body.querySelector('.sl-q').style.display = st.algo === 'RR' ? '' : 'none';
        qIn.value = st.q;
        const input = st.procs.map((p, i) => ({ id: 'P' + (i + 1), at: p.at, bt: p.bt, pr: p.pr }));
        const r = K.Sched.simulate(input, st.algo, st.q);
        const color = id => COLORS[(parseInt(id.slice(1), 10) - 1) % COLORS.length];
        const avail = Math.max(240, out.clientWidth - 30);
        const U = Math.max(22, Math.floor(avail / Math.max(1, r.end)));
        const marks = [];
        r.gantt.forEach(s => marks.push(s.s));
        if (r.gantt.length) marks.push(r.end);
        const usePr = st.algo === 'PRIO' || st.algo === 'PPRIO';
        const cmp = Object.keys(A).map(k => ({ k, v: K.Sched.simulate(input, k, st.q).avg.wt }));
        const best = Math.min(...cmp.map(c => c.v));
        const max = Math.max(...cmp.map(c => c.v), 0.01);
        out.innerHTML =
          '<div class="card"><h3>Gantt chart <small>' + esc(A[st.algo]) + (st.algo === 'RR' ? ', q = ' + st.q : '') + '</small></h3><div class="scroll"><div style="width:' + (r.end * U) + 'px">' +
          '<div class="gantt">' + r.gantt.map(s => '<div class="gseg' + (s.id ? '' : ' idle') + '" style="width:' + ((s.e - s.s) * U) + 'px;' + (s.id ? 'background:' + color(s.id) : '') + '" title="' + (s.id || 'idle') + ' ' + s.s + '–' + s.e + '">' + (s.id || (s.e - s.s > 1 ? 'idle' : '')) + '</div>').join('') + '</div>' +
          '<div class="gtime">' + marks.map(m => '<span style="left:' + (m * U) + 'px">' + m + '</span>').join('') + '</div></div></div></div>' +
          '<div class="kgrid"><div><b>' + fmt(r.avg.wt) + '</b><span>Average waiting time</span></div><div><b>' + fmt(r.avg.tat) + '</b><span>Average turnaround</span></div>' +
          '<div><b>' + fmt(r.avg.rt) + '</b><span>Average response</span></div><div><b>' + Math.round(r.util * 100) + '%</b><span>CPU utilization</span></div></div>' +
          '<div class="scroll"><table class="t"><thead><tr><th>Process</th><th class="num">AT</th><th class="num">BT</th>' + (usePr ? '<th class="num">Pri</th>' : '') +
          '<th class="num">CT</th><th class="num">TAT</th><th class="num">WT</th><th class="num">RT</th></tr></thead><tbody>' +
          r.rows.map(x => '<tr><td>' + x.id + '</td><td class="num">' + x.at + '</td><td class="num">' + x.bt + '</td>' + (usePr ? '<td class="num">' + x.pr + '</td>' : '') +
            '<td class="num">' + x.ct + '</td><td class="num">' + x.tat + '</td><td class="num">' + x.wt + '</td><td class="num">' + x.rt + '</td></tr>').join('') +
          '</tbody></table></div><p class="lead">CT completion, TAT = CT − AT, WT = TAT − BT, RT = first run − AT. Throughput: ' + fmt(r.throughput) + ' processes per time unit.</p>' +
          '<div class="card"><h3>All algorithms <small>average waiting time, lower is better</small></h3><div class="bars">' +
          cmp.map(c => '<div class="bar' + (c.v === best ? ' best' : '') + '"><span>' + ({ FCFS: 'FCFS', SJF: 'SJF', SRTF: 'SRTF', PRIO: 'Priority', PPRIO: 'Priority (P)', RR: 'RR q=' + st.q })[c.k] +
            '</span><span class="tr"><i style="width:' + Math.max(2, (c.v / max) * 100) + '%"></i></span><b>' + fmt(c.v) + '</b></div>').join('') + '</div></div>';
        save();
      }

      ctx.body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'sl-q') { st.q = Math.max(1, Math.min(20, +t.value || 1)); compute(); return; }
        if (t.dataset.k) {
          const v = Math.max(t.dataset.k === 'bt' ? 1 : 0, Math.min(99, +t.value || 0));
          st.procs[+t.dataset.i][t.dataset.k] = v;
          compute();
        }
      });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-act],[data-algo],[data-del]');
        if (!t) return;
        if (t.dataset.algo) st.algo = t.dataset.algo;
        else if (t.dataset.del) { st.procs.splice(+t.dataset.del, 1); renderRows(); }
        else if (t.dataset.act === 'add') {
          if (st.procs.length >= 8) { OS.toast('Up to 8 processes'); return; }
          const last = st.procs[st.procs.length - 1];
          st.procs.push({ at: last ? last.at + 1 : 0, bt: 3, pr: 2 });
          renderRows();
        } else if (t.dataset.act === 'example') { st.procs = EXAMPLE.map(p => Object.assign({}, p)); renderRows(); }
        else if (t.dataset.act === 'random') {
          const n = 4 + Math.floor(Math.random() * 3);
          st.procs = Array.from({ length: n }, () => ({ at: Math.floor(Math.random() * 7), bt: 1 + Math.floor(Math.random() * 9), pr: 1 + Math.floor(Math.random() * 5) }));
          renderRows();
        }
        compute();
      });

      renderRows();
      compute();
      return { onResume: compute };
    },
  });
})();
