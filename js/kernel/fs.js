/* UHS OS file system (uhsfs)
 * - inode table: every file and directory is an inode (type, owner, mode, times, blocks)
 * - hierarchical directories, absolute and relative paths, . and ..
 * - virtual disk of 1024 blocks x 64 bytes, free-space bitmap, indexed allocation
 * - permissions rwxrwxrwx (owner / group / others); root bypasses them
 * - /proc is a virtual file system generated from kernel state
 * - stored in the browser (localStorage) so files survive a reboot
 */
(function () {
  'use strict';

  const BLOCK = 512, NBLOCKS = 16384, KEY = 'uhsos.fs.v1';   // 16384 x 512 B = 8 MB virtual disk
  const F = (K.FS = { BLOCK, NBLOCKS, user: 'user', HOME: '/home/user' });

  let ino = {};          // inode number -> inode
  let map = [];          // block -> owning inode number (0 = free)
  let next = 1;

  const err = (code, msg) => { const e = new Error(code + ': ' + msg); e.code = code; return e; };
  const now = () => Date.now();

  /* ---------- block allocation ---------- */
  function setBlocks(n, count) {
    n.blocks.forEach(b => { map[b] = 0; });
    const got = [];
    for (let b = 0; b < NBLOCKS && got.length < count; b++) if (!map[b]) got.push(b);
    if (got.length < count) {
      n.blocks.forEach(b => { map[b] = n.ino; });
      throw err('ENOSPC', 'no space left on device');
    }
    got.forEach(b => { map[b] = n.ino; });
    n.blocks = got;
  }
  const blocksFor = data => Math.ceil(data.length / BLOCK);

  function mk(type, name, parent, owner, mode) {
    const n = { ino: next++, type, name, parent, owner, mode, ctime: now(), mtime: now(), blocks: [] };
    if (type === 'dir') n.kids = {}; else n.data = '';
    ino[n.ino] = n;
    try { if (type === 'dir') setBlocks(n, 1); } catch (e) { delete ino[n.ino]; throw e; }
    if (parent) { ino[parent].kids[name] = n.ino; ino[parent].mtime = now(); }
    return n;
  }

  function free(n) {
    if (n.type === 'dir') Object.values(n.kids).forEach(k => free(ino[k]));
    n.blocks.forEach(b => { map[b] = 0; });
    delete ino[n.ino];
  }

  /* ---------- paths ---------- */
  F.resolve = (path, cwd) => {
    path = String(path || '');
    if (!path) return cwd || '/';
    if (path === '~' || path.startsWith('~/')) path = F.HOME + path.slice(1);
    const parts = (path.startsWith('/') ? path : (cwd || '/') + '/' + path).split('/');
    const out = [];
    for (const s of parts) {
      if (!s || s === '.') continue;
      if (s === '..') out.pop(); else out.push(s);
    }
    return '/' + out.join('/');
  };
  const dirname = p => p.slice(0, p.lastIndexOf('/')) || '/';
  const basename = p => p.slice(p.lastIndexOf('/') + 1);
  F.dirname = dirname;
  F.basename = basename;

  function lookup(abs) {
    let n = ino[1];
    for (const s of abs.split('/').filter(Boolean)) {
      if (!n || n.type !== 'dir' || !(s in n.kids)) return null;
      n = ino[n.kids[s]];
    }
    return n || null;
  }
  F.pathOf = num => {
    const parts = [];
    let n = ino[num];
    while (n && n.parent) { parts.unshift(n.name); n = ino[n.parent]; }
    return '/' + parts.join('/');
  };

  /* ---------- protection ---------- */
  const can = (n, bit) => {
    if (F.user === 'root') return true;
    const off = n.owner === F.user ? 0 : 6;
    return n.mode[off + bit] !== '-';
  };
  const need = (n, bit, path) => {
    if (!can(n, bit)) throw err('EACCES', 'permission denied: ' + path);
  };

  /* ---------- /proc ---------- */
  const isProc = abs => abs === '/proc' || abs.startsWith('/proc/');
  const procFiles = {
    cpuinfo: () => 'processor\t: 0\nmodel name\t: UHS virtual CPU\ntimer\t\t: ' + K.tickMs + ' ms per tick\nscheduler\t: ' + K.Proc.POLICIES[K.Proc.policy] + '\n',
    meminfo: () => {
      const M = K.Mem;
      return 'MemTotal:   ' + M.mb(M.FRAMES) + ' MB\nMemFree:    ' + M.mb(M.freeFrames()) + ' MB\nSwapTotal:  ' + M.mb(M.SWAP) +
        ' MB\nSwapFree:   ' + M.mb(M.SWAP - M.usedSwap()) + ' MB\nPageSize:   ' + M.FRAME_MB + ' MB\nPageFaults: ' + M.faults + '\n';
    },
    uptime: () => K.uptime() + ' (' + K.ticks + ' ticks)\n',
    version: () => K.name + ' ' + K.version + ' (' + K.release + ')\n',
    interrupts: () => Object.keys(K.irq).map(k => k.padEnd(10) + K.irq[k]).join('\n') + '\n',
    loadavg: () => K.Proc.load() + ' running+ready, ' + K.Proc.table.size + ' processes\n',
  };
  function procText(name) {
    if (procFiles[name]) return procFiles[name]();
    const p = K.Proc.get(+name);
    if (!p) return null;
    return 'Name:\t' + p.name + '\nPid:\t' + p.pid + '\nPPid:\t' + p.ppid + '\nState:\t' + p.state + '\nUid:\t' + p.user +
      '\nPrio:\t' + p.prio + '\nCpu:\t' + p.cpu + ' ticks\nVmRSS:\t' + K.Mem.mb(p.pt.filter(e => e.frame >= 0).length) +
      ' MB\nVmSwap:\t' + K.Mem.mb(p.pt.filter(e => e.swap >= 0).length) + ' MB\nFaults:\t' + p.faults + '\n';
  }
  function procStat(abs) {
    if (abs === '/proc') return { ino: 0, type: 'dir', name: 'proc', path: '/proc', size: 0, mode: 'r-xr-xr-x', owner: 'root', mtime: now(), ctime: K.bootAt, blocks: [], virtual: true };
    const name = abs.slice(6);
    if (name.includes('/')) return null;
    const text = procText(name);
    if (text == null) return null;
    return { ino: 0, type: 'file', name, path: abs, size: text.length, mode: 'r--r--r--', owner: 'root', mtime: now(), ctime: K.bootAt, blocks: [], virtual: true };
  }

  /* ---------- public API (absolute paths) ---------- */
  const info = n => ({
    ino: n.ino, type: n.type, name: n.name || '/', path: F.pathOf(n.ino),
    size: n.type === 'file' ? n.data.length : Object.keys(n.kids).length,
    mode: n.mode, owner: n.owner, ctime: n.ctime, mtime: n.mtime, blocks: n.blocks.slice(),
  });

  F.stat = abs => {
    if (isProc(abs)) return procStat(abs);
    const n = lookup(abs);
    return n ? info(n) : null;
  };

  F.ls = abs => {
    if (abs === '/proc') {
      return Object.keys(procFiles).concat(K.Proc.list().map(p => String(p.pid))).map(n => procStat('/proc/' + n));
    }
    const n = lookup(abs);
    if (!n) throw err('ENOENT', 'no such file or directory: ' + abs);
    if (n.type !== 'dir') return [info(n)];
    need(n, 0, abs);
    const list = Object.values(n.kids).map(k => info(ino[k]));
    if (abs === '/') list.push(procStat('/proc'));
    return list.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1));
  };

  F.read = abs => {
    if (isProc(abs)) {
      const t = procText(abs.slice(6));
      if (t == null) throw err('ENOENT', 'no such file: ' + abs);
      return t;
    }
    const n = lookup(abs);
    if (!n) throw err('ENOENT', 'no such file or directory: ' + abs);
    if (n.type === 'dir') throw err('EISDIR', 'is a directory: ' + abs);
    need(n, 0, abs);
    return n.data;
  };

  F.write = (abs, data, append) => {
    if (isProc(abs)) throw err('EACCES', '/proc is read-only');
    data = String(data == null ? '' : data);
    let n = lookup(abs);
    if (n && n.type === 'dir') throw err('EISDIR', 'is a directory: ' + abs);
    const existed = !!n;
    if (!n) {
      const parent = lookup(dirname(abs));
      if (!parent || parent.type !== 'dir') throw err('ENOENT', 'no such directory: ' + dirname(abs));
      need(parent, 1, dirname(abs));
      if (!basename(abs)) throw err('EINVAL', 'invalid file name');
      n = mk('file', basename(abs), parent.ino, F.user, 'rw-r--r--');
    } else need(n, 1, abs);
    const text = append ? n.data + data : data;
    const old = { data: n.data, blocks: n.blocks.slice(), mtime: n.mtime };
    try { setBlocks(n, blocksFor(text)); }
    catch (e) { if (!existed) { delete ino[n.parent].kids[n.name]; free(n); } throw e; }
    n.data = text;
    n.mtime = now();
    try { save(true); }
    catch (e) {
      // the browser's storage is full: undo the write so memory and disk stay consistent
      if (existed) {
        n.blocks.forEach(b => { map[b] = 0; });
        old.blocks.forEach(b => { map[b] = n.ino; });
        Object.assign(n, old);
      } else { delete ino[n.parent].kids[n.name]; free(n); }
      save();
      throw err('ENOSPC', 'device storage is full (browser storage quota)');
    }
    return n.blocks.length;
  };

  F.mkdir = (abs, parents) => {
    if (isProc(abs)) throw err('EACCES', '/proc is read-only');
    if (lookup(abs)) { if (parents) return; throw err('EEXIST', 'already exists: ' + abs); }
    const pp = dirname(abs);
    let parent = lookup(pp);
    if (!parent) {
      if (!parents) throw err('ENOENT', 'no such directory: ' + pp);
      F.mkdir(pp, true);
      parent = lookup(pp);
    }
    if (parent.type !== 'dir') throw err('ENOTDIR', 'not a directory: ' + pp);
    need(parent, 1, pp);
    mk('dir', basename(abs), parent.ino, F.user, 'rwxr-xr-x');
    save();
  };

  F.rm = (abs, recursive) => {
    if (isProc(abs)) throw err('EACCES', '/proc is read-only');
    const n = lookup(abs);
    if (!n) throw err('ENOENT', 'no such file or directory: ' + abs);
    if (n.ino === 1) throw err('EPERM', 'refusing to remove /');
    if (n.type === 'dir' && Object.keys(n.kids).length && !recursive) throw err('ENOTEMPTY', 'directory not empty: ' + abs);
    const parent = ino[n.parent];
    need(parent, 1, dirname(abs));
    delete parent.kids[n.name];
    parent.mtime = now();
    free(n);
    save();
  };

  F.rename = (from, to) => {
    if (isProc(from) || isProc(to)) throw err('EACCES', '/proc is read-only');
    const n = lookup(from);
    if (!n) throw err('ENOENT', 'no such file or directory: ' + from);
    let target = lookup(to);
    if (target && target.type === 'dir') { to = (to === '/' ? '' : to) + '/' + n.name; target = lookup(to); }
    if (target) throw err('EEXIST', 'already exists: ' + to);
    const np = lookup(dirname(to));
    if (!np || np.type !== 'dir') throw err('ENOENT', 'no such directory: ' + dirname(to));
    if (to === from || to.startsWith(from + '/')) throw err('EINVAL', 'cannot move a directory into itself');
    need(ino[n.parent], 1, dirname(from));
    need(np, 1, dirname(to));
    delete ino[n.parent].kids[n.name];
    n.name = basename(to);
    n.parent = np.ino;
    np.kids[n.name] = n.ino;
    n.mtime = now();
    save();
  };

  F.chmod = (abs, mode) => {
    const n = lookup(abs);
    if (!n) throw err('ENOENT', 'no such file or directory: ' + abs);
    if (F.user !== 'root' && n.owner !== F.user) throw err('EPERM', 'operation not permitted: ' + abs);
    if (/^[0-7]{3}$/.test(mode)) mode = mode.split('').map(d => (d & 4 ? 'r' : '-') + (d & 2 ? 'w' : '-') + (d & 1 ? 'x' : '-')).join('');
    if (!/^[r-][w-][x-][r-][w-][x-][r-][w-][x-]$/.test(mode)) throw err('EINVAL', 'invalid mode ' + mode);
    n.mode = mode;
    save();
  };

  F.df = () => {
    const used = map.filter(Boolean).length;
    return { total: NBLOCKS, used, free: NBLOCKS - used, block: BLOCK, files: Object.keys(ino).length };
  };
  F.blockMap = () => map.slice();

  /* ---------- storage ---------- */
  function save(strict) {
    K.emit('fs');
    try { localStorage.setItem(KEY, JSON.stringify(F.export())); }
    catch (e) {
      // quota exceeded on a write is reported; no storage at all means "keep files in memory"
      if (strict && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014)) throw e;
    }
  }
  F.export = () => ({ v: 1, block: BLOCK, next, ino });

  function rebuild(data) {
    ino = data.ino;
    next = data.next;
    map = new Array(NBLOCKS).fill(0);
    if (data.block === BLOCK) Object.values(ino).forEach(n => n.blocks.forEach(b => { if (b < NBLOCKS) map[b] = n.ino; }));
    else {
      // disk saved with another block size: allocate every inode again
      Object.values(ino).forEach(n => { n.blocks = []; });
      Object.values(ino).sort((a, b) => a.ino - b.ino).forEach(n => setBlocks(n, n.type === 'dir' ? 1 : blocksFor(n.data)));
    }
  }

  // folders every version of the OS expects (created as root)
  function ensureDirs() {
    const user = F.user;
    F.user = 'root';
    const dir = (path, owner, mode) => { if (!lookup(path)) mk('dir', basename(path), lookup(dirname(path)).ino, owner, mode); };
    try {
      dir('/data', 'root', 'rwx------');
      dir('/data/app', 'root', 'rwx------');
      dir('/data/system', 'root', 'rwx------');
      if (lookup('/home/user')) { dir('/home/user/Pictures', 'user', 'rwxr-xr-x'); dir('/home/user/Videos', 'user', 'rwxr-xr-x'); }
    } finally { F.user = user; }
  }

  F.mount = data => {
    if (!data) { try { data = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('asteros.fs.v1') || 'null'); } catch (e) { data = null; } }
    if (data && data.v === 1 && data.ino && data.ino[1]) { rebuild(JSON.parse(JSON.stringify(data))); ensureDirs(); save(); }
    else F.format();
    return F.df();
  };

  F.format = () => {
    ino = {};
    map = new Array(NBLOCKS).fill(0);
    next = 1;
    const user = F.user;
    F.user = 'root';
    const root = mk('dir', '', null, 'root', 'rwxr-xr-x');
    const dir = (path, owner, mode) => mk('dir', basename(path), lookup(dirname(path)).ino, owner || 'root', mode || 'rwxr-xr-x');
    const file = (path, text, owner, mode) => {
      const n = mk('file', basename(path), lookup(dirname(path)).ino, owner || 'root', mode || 'rw-r--r--');
      n.data = text;
      setBlocks(n, blocksFor(text));
    };
    void root;
    dir('/bin', 'root', 'rwxr-xr-x');
    (K.binNames || []).forEach(c => file('/bin/' + c, '#!builtin ' + c + '\n', 'root', 'rwxr-xr-x'));
    dir('/etc');
    file('/etc/hostname', 'uhs\n');
    file('/etc/os-release', 'NAME="UHS OS"\nVERSION="' + K.version + '"\nKERNEL="' + K.release + '"\n');
    file('/etc/motd', 'Welcome to UHS OS. Type "help" to see the commands.\n');
    file('/etc/passwd', 'root:x:0:0:root:/root:/bin/sh\nuser:x:1000:1000:user:/home/user:/bin/sh\n');
    dir('/home');
    dir('/home/user', 'user');
    ['Documents', 'Downloads', 'Pictures', 'Music'].forEach(d => dir('/home/user/' + d, 'user'));
    file('/home/user/Documents/welcome.txt',
      'Welcome to UHS OS!\n\nEvery app on this phone runs as a process on a small simulated kernel.\n' +
      'Open Task Manager to watch the scheduler, memory and interrupts live.\n' +
      'This note is a real file: it has an inode and uses blocks on the virtual disk.\n', 'user');
    file('/home/user/Documents/os-notes.txt',
      'Process states: ready, running, waiting, zombie.\nScheduling: FCFS, SJF, SRTF, Priority, Round Robin.\n' +
      'Memory: paging, swapping, page replacement (FIFO, LRU, Optimal, Clock).\n' +
      'Deadlock: mutual exclusion, hold and wait, no preemption, circular wait.\n', 'user');
    dir('/tmp', 'root', 'rwxrwxrwx');
    dir('/var');
    dir('/var/log');
    F.user = user;
    ensureDirs();
    save();
    return F.df();
  };

  /* ---------- system calls ---------- */
  K.syscall('stat', abs => F.stat(abs));
  K.syscall('readdir', abs => F.ls(abs));
  K.syscall('read', abs => F.read(abs));
  K.syscall('write', (abs, data, append) => F.write(abs, data, append));
  K.syscall('mkdir', (abs, parents) => F.mkdir(abs, parents));
  K.syscall('unlink', (abs, recursive) => F.rm(abs, recursive));
  K.syscall('rename', (a, b) => F.rename(a, b));
  K.syscall('chmod', (abs, mode) => F.chmod(abs, mode));
})();
