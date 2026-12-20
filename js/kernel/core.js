/* UHS OS kernel core
 * - event bus used by every kernel module and the UI
 * - system clock (timer interrupt drives the scheduler)
 * - interrupt counters (like /proc/interrupts)
 * - system-call table: user code never touches kernel data directly, it calls K.sys(name, ...)
 * - kernel log ring buffer (dmesg) and kernel panic
 */
(function () {
  'use strict';

  const K = (window.K = {
    name: 'UHS OS',
    version: '2.0',
    release: 'uhs-kernel 6.1.0-edu',
    ticks: 0,          // timer interrupts since boot
    tickMs: 400,       // length of one tick in real milliseconds
    bootAt: Date.now(),
    log: [],           // dmesg ring buffer
    syscalls: [],      // recent system calls (for the Task Manager)
    irq: { timer: 0, disk: 0, keyboard: 0, touch: 0 },
    current: 0,        // pid running on the CPU (0 = idle task)
  });

  /* ---------- event bus ---------- */
  const subs = {};
  K.on = (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); return () => K.off(ev, fn); };
  K.off = (ev, fn) => { subs[ev] = (subs[ev] || []).filter(f => f !== fn); };
  K.emit = (ev, data) => {
    for (const fn of (subs[ev] || []).slice()) {
      try { fn(data); } catch (e) { console.error('[' + ev + ']', e); }
    }
  };

  /* ---------- kernel log ---------- */
  K.printk = (msg, level) => {
    const line = { t: K.ticks, msg, level: level || 'info' };
    K.log.push(line);
    if (K.log.length > 400) K.log.shift();
    K.emit('printk', line);
    return line;
  };

  /* ---------- interrupts ---------- */
  K.interrupt = (line, why) => {
    K.irq[line] = (K.irq[line] || 0) + 1;
    if (line !== 'timer') K.emit('irq', { line, why });
  };

  /* ---------- system calls ---------- */
  const table = {};
  K.syscall = (name, fn) => { table[name] = fn; };
  K.syscallNames = () => Object.keys(table).sort();
  K.sys = (name, ...args) => {
    K.syscalls.push({ t: K.ticks, name, pid: K.current });
    if (K.syscalls.length > 200) K.syscalls.shift();
    const fn = table[name];
    if (!fn) throw new Error('ENOSYS: no system call ' + name);
    return fn(...args);
  };

  /* ---------- clock ---------- */
  let timer = null;
  K.tick = () => {
    K.ticks++;
    K.interrupt('timer');
    if (K.Proc) K.Proc.tick();     // timer interrupt -> scheduler
    K.emit('tick', K.ticks);
  };
  K.start = () => { K.stop(); timer = setInterval(K.tick, K.tickMs); };
  K.stop = () => { if (timer) clearInterval(timer); timer = null; };
  K.isRunning = () => timer !== null;
  K.setClock = ms => { K.tickMs = ms; if (timer) K.start(); };

  K.uptime = () => {
    let s = Math.floor((Date.now() - K.bootAt) / 1000);
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    return (h ? h + 'h ' : '') + m + 'm ' + s + 's';
  };

  K.resetCounters = () => {
    K.ticks = 0;
    K.bootAt = Date.now();
    K.log.length = 0;
    K.syscalls.length = 0;
    K.irq = { timer: 0, disk: 0, keyboard: 0, touch: 0 };
    K.current = 0;
  };

  /* ---------- panic ---------- */
  K.panic = msg => {
    K.stop();
    K.printk('Kernel panic - not syncing: ' + msg, 'err');
    K.emit('panic', msg);
  };
})();
