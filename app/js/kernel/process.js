/* UHS OS process manager and live CPU scheduler
 * - Process Control Block (PCB) per process, kept in the process table
 * - states: ready -> running -> waiting (I/O) -> ready ... -> zombie -> reaped by init
 * - one CPU; on every timer tick the scheduler may preempt and dispatch
 * - policies: Round Robin (time quantum), FCFS, SJF (burst predicted by
 *   exponential averaging), Priority (preemptive, with aging against starvation)
 * - OOM killer when memory and swap are both full
 */
(function () {
  'use strict';

  const S = { READY: 'ready', RUN: 'running', WAIT: 'waiting', ZOMBIE: 'zombie' };
  const P = (K.Proc = { S, policy: 'rr', quantum: 3 });
  const POLICIES = { rr: 'Round Robin', fcfs: 'First come, first served', sjf: 'Shortest job first', priority: 'Priority with aging' };
  P.POLICIES = POLICIES;

  P.reset = () => {
    P.table = new Map();
    P.nextPid = 1;
    P.ready = [];        // ready queue (pids)
    P.running = null;    // PCB on the CPU
    P.slice = 0;         // ticks used in the current time slice
    P.window = [];       // pid that ran on each of the last 20 ticks
    P.cpuHist = [];      // smoothed CPU % for the last 60 ticks
    P.switches = 0;
    P.busy = 0;
    P.idle = 0;
    P.fg = null;
  };
  P.reset();

  P.list = () => [...P.table.values()].sort((a, b) => a.pid - b.pid);
  P.get = pid => P.table.get(pid);

  function oomVictim(except) {
    let v = null;
    for (const p of P.table.values()) {
      if (p === except || p.sys || p.state === S.ZOMBIE || !p.pt.length) continue;
      if (!v || p.pt.length > v.pt.length) v = p;
    }
    return v;
  }

  /* fork + exec: create a PCB, give it memory, put it in the ready queue */
  P.spawn = o => {
    const burst = o.burst == null ? Infinity : o.burst;
    const p = {
      pid: P.nextPid++,
      ppid: o.ppid == null ? 1 : o.ppid,
      name: o.name,
      user: o.user || 'user',
      sys: !!o.sys,
      app: o.app || null,
      state: S.READY,
      prio: o.prio == null ? 10 : o.prio,
      burst,
      left: burst,
      io: o.io == null ? 0.5 : o.io,      // chance per tick of starting an I/O request
      wait: o.wait || [2, 5],             // how long an I/O wait (or sleep) lasts, in ticks
      ioLeft: 0,
      cpu: 0,          // total CPU ticks
      cur: 0,          // length of the current CPU burst
      tau: 4,          // predicted next CPU burst (SJF)
      faults: 0,
      pages: o.pages || 1,
      pt: [],          // page table: [{ frame, swap }]
      start: K.ticks,
      lastRun: K.ticks,
      readyAt: K.ticks,
    };
    P.table.set(p.pid, p);

    let need = p.pages;
    while ((need -= K.Mem.alloc(p, need)) > 0) {
      const v = oomVictim(p);
      if (!v) {
        K.Mem.release(p);
        P.table.delete(p.pid);
        K.printk('fork: cannot allocate memory for ' + p.name + ' (ENOMEM)', 'err');
        return null;
      }
      K.printk('Out of memory: killed process ' + v.pid + ' (' + v.name + '), freed ' + K.Mem.mb(v.pt.length) + ' MB', 'warn');
      K.emit('oom', v);
      P.exit(v, 137, 'killed by OOM killer');
    }

    P.ready.push(p.pid);
    K.printk('fork: pid ' + p.pid + ' ' + p.name + ' (' + K.Mem.mb(p.pages) + ' MB)');
    K.emit('proc', { type: 'spawn', p });
    return p;
  };

  /* exit: free memory, become a zombie until init reaps it */
  P.exit = (p, code, why) => {
    if (!p || p.state === S.ZOMBIE) return;
    if (P.running === p) { P.running = null; K.current = 0; }
    P.ready = P.ready.filter(id => id !== p.pid);
    p.state = S.ZOMBIE;
    p.code = code;
    p.why = why || '';
    p.end = K.ticks;
    p.reap = K.ticks + 4;
    K.Mem.release(p);
    K.printk('exit: pid ' + p.pid + ' ' + p.name + ' status ' + code + (why ? ' (' + why + ')' : ''));
    K.emit('proc', { type: 'exit', p });
  };

  P.kill = (pid, sig) => {
    const p = P.table.get(pid);
    if (!p || p.state === S.ZOMBIE) return false;
    if (pid === 1) { K.panic('Attempted to kill init! exitcode=0x00000009'); return true; }
    sig = sig || 'SIGTERM';
    P.exit(p, sig === 'SIGKILL' ? 137 : 143, sig);
    return true;
  };

  P.renice = (pid, prio) => {
    const p = P.table.get(pid);
    if (!p) return false;
    p.prio = Math.max(0, Math.min(19, prio));
    return true;
  };

  /* the app on screen gets interactive behaviour, background apps mostly sleep */
  P.setForeground = pid => {
    const old = P.table.get(P.fg);
    if (old && old.app) { old.io = 0.9; old.wait = [12, 40]; }
    P.fg = pid;
    const p = P.table.get(pid);
    if (p && p.app) { p.io = 0.35; p.wait = [3, 8]; }
  };

  P.cpuPct = pid => (P.window.length ? (P.window.filter(x => x === pid).length / P.window.length) * 100 : 0);
  P.cpuNow = () => (P.cpuHist.length ? P.cpuHist[P.cpuHist.length - 1] : 0);
  P.load = () => P.ready.length + (P.running ? 1 : 0);

  /* ---------- scheduling ---------- */
  // aging: the longer a process waits in the ready queue, the better its chance,
  // so no process starves under Priority or SJF
  const effPrio = p => Math.max(0, p.prio - Math.floor((K.ticks - p.readyAt) / 6));
  const estBurst = p => (p.left !== Infinity ? p.left : p.tau) - (K.ticks - p.readyAt) / 4;

  function pick() {
    if (!P.ready.length) return null;
    let best = 0;
    if (P.policy === 'priority' || P.policy === 'sjf') {
      const key = P.policy === 'priority' ? effPrio : estBurst;
      let bk = Infinity;
      P.ready.forEach((id, i) => {
        const k = key(P.table.get(id));
        if (k < bk) { bk = k; best = i; }
      });
    }
    return P.table.get(P.ready.splice(best, 1)[0]);
  }

  function block(p) {
    // CPU burst ended: update the SJF prediction  tau(n+1) = a * t(n) + (1 - a) * tau(n), a = 0.5
    p.tau = Math.round((0.5 * p.cur + 0.5 * p.tau) * 100) / 100;
    p.cur = 0;
    p.state = S.WAIT;
    p.ioLeft = p.wait[0] + Math.floor(Math.random() * (p.wait[1] - p.wait[0] + 1));
    P.running = null;
  }

  function preempt(p) {
    p.state = S.READY;
    p.readyAt = K.ticks;
    P.ready.push(p.pid);
    P.running = null;
  }

  P.tick = () => {
    const t = K.ticks;

    // reap zombies, finish I/O (I/O completion = disk interrupt)
    for (const p of [...P.table.values()]) {
      if (p.state === S.ZOMBIE) {
        if (t >= p.reap) { P.table.delete(p.pid); K.emit('proc', { type: 'reap', p }); }
      } else if (p.state === S.WAIT && --p.ioLeft <= 0) {
        p.state = S.READY;
        p.readyAt = t;
        P.ready.push(p.pid);
        K.interrupt('disk', 'io-complete');
      }
    }

    // preemption
    const r = P.running;
    if (r) {
      const rrExpired = P.policy === 'rr' && P.slice >= P.quantum && P.ready.length > 0;
      const higher = P.policy === 'priority' && P.ready.some(id => effPrio(P.table.get(id)) < r.prio);
      if (rrExpired || higher) preempt(r);
    }

    // dispatch (context switch)
    if (!P.running) {
      const p = pick();
      if (p) {
        K.Mem.touch(p);
        p.state = S.RUN;
        P.running = p;
        P.slice = 0;
        P.switches++;
      }
    }

    // execute one tick
    const p = P.running;
    K.current = p ? p.pid : 0;
    if (p) {
      p.cpu++;
      p.cur++;
      P.slice++;
      p.lastRun = t;
      P.busy++;
      if (p.left !== Infinity && --p.left <= 0) P.exit(p, 0, 'finished');
      else if (Math.random() < p.io) block(p);
    } else {
      P.idle++;
    }

    P.window.push(p ? p.pid : 0);
    if (P.window.length > 20) P.window.shift();
    const recent = P.window.slice(-6);
    P.cpuHist.push(Math.round((recent.filter(x => x).length / recent.length) * 100));
    if (P.cpuHist.length > 60) P.cpuHist.shift();
  };

  /* ---------- boot: init and system daemons ---------- */
  P.boot = () => {
    // daemons sleep most of the time (long waits), like real system services
    P.spawn({ name: 'init', pages: 1, io: 0.97, prio: 0, sys: true, user: 'root', ppid: 0, wait: [20, 60] });
    const d = (name, pages, io, prio, wait) => P.spawn({ name, pages, io, prio, sys: true, user: 'root', ppid: 1, wait });
    d('kswapd0', 1, 0.95, 2, [16, 50]);
    d('logd', 1, 0.9, 8, [16, 50]);
    d('netd', 1, 0.92, 8, [16, 50]);
    d('compositor', 3, 0.7, 1, [8, 20]);
    d('systemui', 3, 0.85, 4, [12, 40]);
    d('launcher', 2, 0.88, 6, [10, 36]);
  };

  /* ---------- system calls ---------- */
  K.syscall('spawn', o => P.spawn(o));
  K.syscall('exit', (pid, code) => { P.exit(P.table.get(pid), code || 0, 'closed'); return true; });
  K.syscall('kill', (pid, sig) => P.kill(pid, sig));
  K.syscall('renice', (pid, prio) => P.renice(pid, prio));
  K.syscall('getpid', () => K.current);
  K.syscall('sched_setscheduler', (policy, quantum) => {
    if (!POLICIES[policy]) throw new Error('EINVAL: unknown policy ' + policy);
    P.policy = policy;
    if (quantum) P.quantum = Math.max(1, Math.min(10, quantum | 0));
    K.printk('sched: policy ' + POLICIES[policy] + (policy === 'rr' ? ', quantum ' + P.quantum : ''));
    return true;
  });
})();
