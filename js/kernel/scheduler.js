/* CPU scheduling algorithms (teaching version, used by the Scheduler lab)
 * Input:  [{ id, at (arrival), bt (burst), pr (priority, lower = higher) }]
 * Output: Gantt chart, completion / turnaround / waiting / response times, averages
 */
(function () {
  'use strict';

  const ALGOS = {
    FCFS: 'First come, first served',
    SJF: 'Shortest job first',
    SRTF: 'Shortest remaining time',
    PRIO: 'Priority (non-preemptive)',
    PPRIO: 'Priority (preemptive)',
    RR: 'Round Robin',
  };

  function addSeg(g, id, s, e) {
    const last = g[g.length - 1];
    if (last && last.id === id && last.e === s) last.e = e;
    else g.push({ id, s, e });
  }

  function roundRobin(ps, q, g) {
    const order = ps.slice().sort((a, b) => a.at - b.at || a.i - b.i);
    const queue = [];
    let t = 0, k = 0, done = 0;
    const admit = () => { while (k < order.length && order[k].at <= t) queue.push(order[k++]); };
    admit();
    while (done < ps.length) {
      if (!queue.length) {
        const nt = order[k].at;
        addSeg(g, null, t, nt);
        t = nt;
        admit();
        continue;
      }
      const p = queue.shift();
      if (p.first == null) p.first = t;
      const run = Math.min(q, p.rem);
      addSeg(g, p.id, t, t + run);
      t += run;
      p.rem -= run;
      admit();                       // arrivals during the slice go before the preempted process
      if (p.rem > 0) queue.push(p);
      else { p.ct = t; done++; }
    }
  }

  function stepwise(ps, algo, g) {
    const preemptive = algo === 'SRTF' || algo === 'PPRIO';
    const key = {
      FCFS: p => [p.at, p.i],
      SJF: p => [p.bt, p.at, p.i],
      SRTF: p => [p.rem, p.at, p.i],
      PRIO: p => [p.pr, p.at, p.i],
      PPRIO: p => [p.pr, p.at, p.i],
    }[algo];
    const less = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
    let t = 0, done = 0, cur = null;
    while (done < ps.length && t < 5000) {
      const avail = ps.filter(p => p.at <= t && p.rem > 0);
      if (!avail.length) { addSeg(g, null, t, t + 1); t++; continue; }
      if (preemptive || !cur) cur = avail.reduce((b, p) => (less(p, b) ? p : b));
      if (cur.first == null) cur.first = t;
      addSeg(g, cur.id, t, t + 1);
      cur.rem--;
      t++;
      if (cur.rem === 0) { cur.ct = t; done++; cur = null; }
    }
  }

  function simulate(input, algo, quantum) {
    const ps = input.map((p, i) => ({ id: p.id, at: +p.at || 0, bt: Math.max(1, +p.bt || 1), pr: +p.pr || 0, i, rem: Math.max(1, +p.bt || 1), first: null, ct: 0 }));
    const g = [];
    if (!ps.length) return { gantt: g, rows: [], avg: { tat: 0, wt: 0, rt: 0 }, end: 0 };
    if (algo === 'RR') roundRobin(ps, Math.max(1, quantum | 0), g);
    else stepwise(ps, algo, g);
    const rows = ps.map(p => {
      const tat = p.ct - p.at;
      return { id: p.id, at: p.at, bt: p.bt, pr: p.pr, ct: p.ct, tat, wt: tat - p.bt, rt: p.first - p.at };
    });
    const avg = k => rows.reduce((s, r) => s + r[k], 0) / rows.length;
    const end = g.length ? g[g.length - 1].e : 0;
    const busy = g.filter(s => s.id).reduce((s, x) => s + x.e - x.s, 0);
    return { gantt: g, rows, avg: { tat: avg('tat'), wt: avg('wt'), rt: avg('rt') }, end, util: end ? busy / end : 0, throughput: end ? rows.length / end : 0 };
  }

  K.Sched = { ALGOS, simulate };
})();
