// UHS OS kernel tests: checks the kernel against textbook answers.
// Run from the UHS OS folder:  node tests/kernel.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..', 'app'));
const store = {};
const ctx = { console, Math, Date, JSON, setInterval: () => 0, clearInterval: () => {}, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } } };
ctx.window = ctx;
vm.createContext(ctx);
['core', 'memory', 'process', 'scheduler', 'fs', 'pm', 'sync', 'deadlock', 'disk'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, 'js/kernel', f + '.js'), 'utf8'), ctx, { filename: f + '.js' }));
const K = ctx.K;
let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};

// page replacement (Silberschatz reference string)
const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
eq('FIFO 3 frames = 15 faults', K.Mem.replace(refs, 3, 'FIFO').faults, 15);
eq('LRU 3 frames = 12 faults', K.Mem.replace(refs, 3, 'LRU').faults, 12);
eq('OPT 3 frames = 9 faults', K.Mem.replace(refs, 3, 'OPT').faults, 9);
const bel = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
eq("Belady FIFO 3 frames = 9", K.Mem.replace(bel, 3, 'FIFO').faults, 9);
eq("Belady FIFO 4 frames = 10", K.Mem.replace(bel, 4, 'FIFO').faults, 10);
eq('Clock 3 frames (14)', K.Mem.replace(refs, 3, 'CLOCK').faults, 14);

// CPU scheduling
const ps = [{ id: 'P1', at: 0, bt: 8 }, { id: 'P2', at: 1, bt: 4 }, { id: 'P3', at: 2, bt: 9 }, { id: 'P4', at: 3, bt: 5 }];
eq('FCFS avg WT 8.75', K.Sched.simulate(ps, 'FCFS').avg.wt, 8.75);
eq('SJF avg WT 7.75', K.Sched.simulate(ps, 'SJF').avg.wt, 7.75);
eq('SRTF avg WT 6.5', K.Sched.simulate(ps, 'SRTF').avg.wt, 6.5);
const rr = [{ id: 'P1', at: 0, bt: 24 }, { id: 'P2', at: 0, bt: 3 }, { id: 'P3', at: 0, bt: 3 }];
eq('RR q=4 avg WT 17/3', +K.Sched.simulate(rr, 'RR', 4).avg.wt.toFixed(4), +(17 / 3).toFixed(4));
const pr = [{ id: 'P1', at: 0, bt: 10, pr: 3 }, { id: 'P2', at: 0, bt: 1, pr: 1 }, { id: 'P3', at: 0, bt: 2, pr: 4 }, { id: 'P4', at: 0, bt: 1, pr: 5 }, { id: 'P5', at: 0, bt: 5, pr: 2 }];
eq('Priority avg WT 8.2', K.Sched.simulate(pr, 'PRIO').avg.wt, 8.2);
eq('Idle gap handled', K.Sched.simulate([{ id: 'P1', at: 2, bt: 3 }], 'FCFS').gantt.map(g => [g.id, g.s, g.e]), [[null, 0, 2], ['P1', 2, 5]]);

// disk scheduling (head 53, 200 cylinders)
const q = [98, 183, 37, 122, 14, 124, 65, 67];
eq('FCFS 640', K.Disk.run(53, q, 'FCFS', 200, 'up').total, 640);
eq('SSTF 236', K.Disk.run(53, q, 'SSTF', 200, 'up').total, 236);
eq('SCAN down 236', K.Disk.run(53, q, 'SCAN', 200, 'down').total, 236);
eq('SCAN up 331', K.Disk.run(53, q, 'SCAN', 200, 'up').total, 331);
eq('C-SCAN up 382', K.Disk.run(53, q, 'C-SCAN', 200, 'up').total, 382);
eq('LOOK up 299', K.Disk.run(53, q, 'LOOK', 200, 'up').total, 299);
eq('C-LOOK up 322', K.Disk.run(53, q, 'C-LOOK', 200, 'up').total, 322);

// Banker's algorithm
const alloc = [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]], max = [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]];
const s = K.Banker.safety([3, 3, 2], max, alloc);
eq('Banker safe', s.safe, true);
eq('Banker sequence P1 P3 P4 P0 P2', s.seq, [1, 3, 4, 0, 2]);
eq('Request P1 (1,0,2) granted', K.Banker.request(1, [1, 0, 2], [3, 3, 2], max, alloc).ok, true);
eq('Request P4 (3,3,0) after that waits', K.Banker.request(4, [3, 3, 0], [2, 3, 0], max, [[0, 1, 0], [3, 0, 2], [3, 0, 2], [2, 1, 1], [0, 0, 2]]).ok, false);
eq('Unsafe state detected', K.Banker.safety([1, 1, 0], max, alloc).safe, false);

// file system
K.FS.mount();
eq('home exists', K.FS.stat('/home/user').type, 'dir');
K.FS.write('/home/user/a.txt', 'x'.repeat(1300));
eq('1300 bytes = 3 blocks of 512', K.FS.stat('/home/user/a.txt').blocks.length, 3);
eq('RAM is 4 GB', K.Mem.mb(K.Mem.FRAMES), 4096);
eq('/data is private to root', (() => { try { K.FS.ls('/data'); return 'readable'; } catch (e) { return e.code; } })(), 'EACCES');
const before = K.FS.df().used;
K.FS.rm('/home/user/a.txt');
eq('blocks freed on delete', K.FS.df().used, before - 3);
let denied = '';
try { K.FS.write('/etc/hostname', 'hack'); } catch (e) { denied = e.code; }
eq('user cannot write /etc', denied, 'EACCES');
K.FS.user = 'root'; K.FS.write('/etc/test', 'ok'); K.FS.user = 'user';
eq('root can write /etc', K.FS.read('/etc/test'), 'ok');
K.FS.mkdir('/home/user/x/y/z', true);
K.FS.rename('/home/user/x', '/home/user/Documents');
eq('move dir into dir', !!K.FS.stat('/home/user/Documents/x/y/z'), true);
eq('resolve ..', K.FS.resolve('../../etc/./hostname', '/home/user'), '/etc/hostname');
eq('chmod octal', (K.FS.chmod('/home/user/Documents/welcome.txt', '600'), K.FS.stat('/home/user/Documents/welcome.txt').mode), 'rw-------');
const saved = JSON.parse(store['uhsos.fs.v1']);
eq('persisted to storage', !!saved.ino[1], true);

// processes, scheduler, memory
K.Proc.boot();
eq('7 boot processes', K.Proc.table.size, 7);
for (let i = 0; i < 200; i++) K.tick();
eq('all daemons alive after 200 ticks', K.Proc.table.size, 7);
const idlePct = Math.round((K.Proc.idle / (K.Proc.idle + K.Proc.busy)) * 100);
console.log('     (idle system: CPU idle ' + idlePct + '% of the time)');
eq('idle system leaves the CPU mostly free', idlePct > 50, true);
const job = K.Proc.spawn({ name: 'job', burst: 10, io: 0, pages: 2 });
for (let i = 0; i < 200 && K.Proc.get(job.pid) && K.Proc.get(job.pid).state !== 'zombie'; i++) K.tick();
eq('job finishes and becomes zombie', K.Proc.get(job.pid).state, 'zombie');
for (let i = 0; i < 6; i++) K.tick();
eq('zombie reaped by init', K.Proc.get(job.pid), undefined);
const hogs = [];
for (let i = 0; i < 5; i++) hogs.push(K.Proc.spawn({ name: 'hog' + i, pages: 40, io: 0.5 }));
eq('swap used when RAM full', K.Mem.usedSwap() > 0, true);
eq('OOM killer kept system alive', K.Proc.get(1).state !== 'zombie', true);
let framesOk = true;
K.Mem.frames.forEach((f, i) => { if (f) { const p = K.Proc.get(f.pid); if (!p || p.pt[f.page].frame !== i) framesOk = false; } });
K.Mem.swap.forEach((f, i) => { if (f) { const p = K.Proc.get(f.pid); if (!p || p.pt[f.page].swap !== i) framesOk = false; } });
eq('frame table and page tables agree', framesOk, true);
for (let i = 0; i < 300; i++) K.tick();
framesOk = true;
K.Mem.frames.forEach((f, i) => { if (f) { const p = K.Proc.get(f.pid); if (!p || p.pt[f.page].frame !== i) framesOk = false; } });
eq('still consistent after 300 ticks of paging', framesOk, true);
['rr', 'fcfs', 'sjf', 'priority'].forEach(pol => {
  K.sys('sched_setscheduler', pol, 3);
  const j = K.Proc.spawn({ name: 'j-' + pol, burst: 15, io: 0.05, pages: 1 });
  for (let i = 0; i < 600 && K.Proc.get(j.pid) && K.Proc.get(j.pid).state !== 'zombie'; i++) K.tick();
  eq('job completes under ' + pol, !K.Proc.get(j.pid) || K.Proc.get(j.pid).state === 'zombie', true);
});
// package manager: download is a process, install writes /data/app, uninstall frees blocks
hogs.forEach(h => { if (K.Proc.get(h.pid) && K.Proc.get(h.pid).state !== 'zombie') K.Proc.kill(h.pid, 'SIGKILL'); });
K.sys('sched_setscheduler', 'rr', 3);
K.PM.register({ id: 'demo', pkg: 'com.uhs.demo', name: 'Demo', size: 40, version: '1.0', perms: ['camera'] });
eq('store app starts uninstalled', K.PM.isInstalled('demo'), false);
eq('system apps count as installed', K.PM.isInstalled('settings'), true);
const usedBefore = K.FS.df().used;
const pmDl = K.PM.install('demo');
eq('download runs as a kernel process', !!K.Proc.get(pmDl.pid) && K.Proc.get(pmDl.pid).name, 'pm-download demo');
for (let i = 0; i < 400 && K.PM.downloads.demo; i++) K.tick();
eq('package installed after download', K.PM.isInstalled('demo'), true);
eq('package file uses ' + Math.ceil(40 * 1024 / 512) + ' blocks', K.FS.df().used - usedBefore >= 80, true);
K.PM.setPerm('demo', 'camera', 'granted');
eq('permission stored', K.PM.perm('demo', 'camera'), 'granted');
K.PM.uninstall('demo');
eq('uninstall frees the package blocks (list files stay)', K.FS.df().used <= usedBefore + 2, true);
eq('uninstall clears permissions', K.PM.perm('demo', 'camera'), null);
K.net = () => false;
eq('install needs network', (() => { try { K.PM.install('demo'); return 'ok'; } catch (e) { return e.code; } })(), 'ENETUNREACH');
K.net = () => true;
eq('system apps cannot be uninstalled', (() => { try { K.PM.uninstall('settings'); return 'ok'; } catch (e) { return e.code; } })(), 'EPERM');

let panicked = false;
K.on('panic', () => { panicked = true; });
K.Proc.kill(1);
eq('killing init panics', panicked, true);

// semaphores never break their invariants
const pc = K.Sync.ProducerConsumer(5, 2, 2);
let inv = true;
for (let i = 0; i < 3000; i++) {
  pc.step();
  const filled = pc.buffer.filter(v => v != null).length;
  if (pc.sem.empty < 0 || pc.sem.full < 0 || pc.sem.mutex > 1 || pc.sem.empty + pc.sem.full > 5 || filled > 5) inv = false;
}
eq('producer-consumer invariants hold for 3000 steps', inv, true);
eq('items flow through the buffer', pc.consumed > 100, true);
const naive = K.Sync.Philosophers(5, false);
naive.allGrab();
eq('naive philosophers deadlock when all grab', naive.deadlock, true);
const safe = K.Sync.Philosophers(5, true);
safe.allGrab();
let dl = safe.deadlock;
for (let i = 0; i < 5000 && !dl; i++) { safe.step(); dl = safe.deadlock; }
eq('ordered philosophers never deadlock (5000 steps)', dl, false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
