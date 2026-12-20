/* Terminal: a small Unix-like shell. Every command works through system calls
 * (K.sys) into the kernel. Supports pipes (|), output redirection (> and >>),
 * quotes, $VARIABLES, history, Tab completion and sudo. */
(function () {
  'use strict';
  const F = K.FS;
  const CMDS = {};
  const def = (name, usage, help, fn) => { CMDS[name] = { usage, help, fn }; };
  const pad = (s, n) => String(s).padEnd(n);
  const lpad = (s, n) => String(s).padStart(n);
  const fail = msg => { throw new Error(msg); };

  function flags(args, allowed) {
    const f = {}, rest = [];
    for (const a of args) {
      if (/^-[a-zA-Z]+$/.test(a) && a.slice(1).split('').every(c => allowed.includes(c))) a.slice(1).split('').forEach(c => { f[c] = true; });
      else rest.push(a);
    }
    return { f, rest };
  }
  const textOf = (io, file) => (file ? K.sys('read', F.resolve(file, io.sh.cwd)) : io.stdin || '');
  const linesOf = t => { const l = t.split('\n'); if (l.length && l[l.length - 1] === '') l.pop(); return l; };
  const mdate = ts => { const d = new Date(ts); return d.toLocaleDateString('en', { month: 'short', day: '2-digit' }) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  /* ---------- files ---------- */
  def('ls', 'ls [-l] [path...]', 'list a directory', io => {
    const { f, rest } = flags(io.args, 'la');
    const targets = rest.length ? rest : ['.'];
    targets.forEach((t, i) => {
      const abs = F.resolve(t, io.sh.cwd);
      const list = K.sys('readdir', abs);
      if (targets.length > 1) { if (i) io.out(''); io.out(t + ':'); }
      if (f.l) {
        io.out('total ' + list.reduce((s, x) => s + x.blocks.length, 0) + ' blocks');
        list.forEach(x => io.out((x.type === 'dir' ? 'd' : '-') + x.mode + ' ' + pad(x.owner, 5) + ' ' + lpad(x.type === 'dir' ? x.size : x.size, 5) + ' ' + mdate(x.mtime) + ' ' + x.name + (x.type === 'dir' ? '/' : '')));
      } else if (list.length) {
        const names = list.map(x => x.name + (x.type === 'dir' ? '/' : ''));
        if (io.piped) names.forEach(n => io.out(n)); else io.out(names.join('  '));   // one per line into a pipe, like real ls
      }
    });
  });
  def('cd', 'cd [dir]', 'change the working directory', io => {
    const abs = F.resolve(io.args[0] || '~', io.sh.cwd);
    const s = K.sys('stat', abs);
    if (!s) fail('no such file or directory: ' + (io.args[0] || '~'));
    if (s.type !== 'dir') fail('not a directory: ' + io.args[0]);
    K.sys('readdir', abs);
    io.sh.cwd = abs;
  });
  def('pwd', 'pwd', 'print the working directory', io => io.out(io.sh.cwd));
  def('mkdir', 'mkdir [-p] dir...', 'make directories', io => {
    const { f, rest } = flags(io.args, 'p');
    if (!rest.length) fail('missing operand');
    rest.forEach(d => K.sys('mkdir', F.resolve(d, io.sh.cwd), !!f.p));
  });
  def('touch', 'touch file...', 'create empty files or update times', io => {
    if (!io.args.length) fail('missing file operand');
    io.args.forEach(a => { const p = F.resolve(a, io.sh.cwd); const s = K.sys('stat', p); K.sys('write', p, s && s.type === 'file' ? K.sys('read', p) : ''); });
  });
  def('cat', 'cat [file...]', 'print files (or standard input)', io => {
    if (!io.args.length) { io.out((io.stdin || '').replace(/\n$/, '')); return; }
    io.args.forEach(a => io.out(K.sys('read', F.resolve(a, io.sh.cwd)).replace(/\n$/, '')));
  });
  def('echo', 'echo [text...]', 'print text', io => io.out(io.args.join(' ')));
  def('rm', 'rm [-r] path...', 'remove files (-r: directories too)', io => {
    const { f, rest } = flags(io.args, 'rf');
    if (!rest.length) fail('missing operand');
    rest.forEach(a => {
      const p = F.resolve(a, io.sh.cwd);
      const s = K.sys('stat', p);
      if (!s) { if (!f.f) fail('cannot remove ' + a + ': no such file or directory'); return; }
      if (s.type === 'dir' && !f.r) fail('cannot remove ' + a + ': is a directory (use rm -r)');
      K.sys('unlink', p, !!f.r);
    });
  });
  def('rmdir', 'rmdir dir...', 'remove empty directories', io => io.args.forEach(a => {
    const p = F.resolve(a, io.sh.cwd), s = K.sys('stat', p);
    if (s && s.type !== 'dir') fail('not a directory: ' + a);
    K.sys('unlink', p, false);
  }));
  def('mv', 'mv source dest', 'move or rename', io => {
    if (io.args.length < 2) fail('missing destination');
    K.sys('rename', F.resolve(io.args[0], io.sh.cwd), F.resolve(io.args[1], io.sh.cwd));
  });
  def('cp', 'cp source dest', 'copy a file', io => {
    if (io.args.length < 2) fail('missing destination');
    const src = F.resolve(io.args[0], io.sh.cwd);
    let dst = F.resolve(io.args[1], io.sh.cwd);
    const ds = K.sys('stat', dst);
    if (ds && ds.type === 'dir') dst = (dst === '/' ? '' : dst) + '/' + F.basename(src);
    K.sys('write', dst, K.sys('read', src));
  });
  def('chmod', 'chmod mode file', 'change permissions (644 or rw-r--r--)', io => {
    if (io.args.length < 2) fail('usage: chmod mode file');
    K.sys('chmod', F.resolve(io.args[1], io.sh.cwd), io.args[0]);
  });
  def('stat', 'stat path', 'show an inode', io => {
    const s = K.sys('stat', F.resolve(io.args[0] || '.', io.sh.cwd));
    if (!s) fail('cannot stat ' + io.args[0] + ': no such file or directory');
    io.out('  File: ' + s.path + '\n  Type: ' + (s.type === 'dir' ? 'directory' : 'regular file') + (s.virtual ? ' (virtual)' : '') + '\n Inode: ' + s.ino +
      '\n  Size: ' + s.size + (s.type === 'dir' ? ' entries' : ' bytes') + '\nBlocks: ' + (s.blocks.join(' ') || '-') + '\nAccess: ' + (s.type === 'dir' ? 'd' : '-') + s.mode + '  Owner: ' + s.owner +
      '\nModify: ' + new Date(s.mtime).toLocaleString());
  });
  def('tree', 'tree [dir]', 'show a directory tree', io => {
    const root = F.resolve(io.args[0] || '.', io.sh.cwd);
    io.out(root);
    let dirs = 0, files = 0;
    const walk = (abs, prefix, depth) => {
      if (depth > 6 || abs === '/proc') return;
      const list = K.sys('readdir', abs);
      list.forEach((x, i) => {
        const last = i === list.length - 1;
        io.out(prefix + (last ? '└── ' : '├── ') + x.name + (x.type === 'dir' ? '/' : ''));
        if (x.type === 'dir') { dirs++; walk(x.path, prefix + (last ? '    ' : '│   '), depth + 1); } else files++;
      });
    };
    walk(root, '', 0);
    io.out('\n' + dirs + ' directories, ' + files + ' files');
  });
  def('df', 'df', 'disk usage', io => {
    const d = F.df();
    io.out('Filesystem  Blocks  Used  Free  Use%  Mounted on\nuhsfs     ' + lpad(d.total, 6) + lpad(d.used, 6) + lpad(d.free, 6) + lpad(Math.round((d.used / d.total) * 100) + '%', 6) + '  /\nprocfs           0     0     0     -  /proc');
  });

  /* ---------- processes ---------- */
  def('ps', 'ps', 'list processes', io => {
    io.out('  PID  PPID USER  STATE     PRI  CPU  MEM(MB) NAME');
    K.Proc.list().forEach(p => io.out(lpad(p.pid, 5) + lpad(p.ppid, 6) + ' ' + pad(p.user, 5) + ' ' + pad(p.state, 9) + lpad(p.prio, 4) + lpad(p.cpu, 5) + lpad(K.Mem.mb(p.pt.length), 9) + ' ' + p.name));
  });
  def('top', 'top', 'snapshot of the busiest processes', io => {
    const P = K.Proc, M = K.Mem;
    io.out('up ' + K.uptime() + ', ' + P.table.size + ' tasks, load ' + P.load() + ', scheduler ' + P.POLICIES[P.policy]);
    io.out('CPU ' + Math.round(P.cpuNow()) + '%  Mem ' + M.mb(M.usedFrames()) + '/' + M.mb(M.FRAMES) + ' MB  Swap ' + M.mb(M.usedSwap()) + '/' + M.mb(M.SWAP) + ' MB  faults ' + M.faults);
    io.out('\n  PID STATE     CPU%  MEM(MB) NAME');
    P.list().sort((a, b) => P.cpuPct(b.pid) - P.cpuPct(a.pid) || b.cpu - a.cpu).slice(0, 10)
      .forEach(p => io.out(lpad(p.pid, 5) + ' ' + pad(p.state, 9) + lpad(Math.round(P.cpuPct(p.pid)), 5) + lpad(M.mb(p.pt.length), 9) + ' ' + p.name));
  });
  def('kill', 'kill [-9] pid...', 'send SIGTERM (or SIGKILL with -9)', io => {
    const nine = io.args[0] === '-9' || io.args[0] === '-KILL';
    const pids = io.args.filter(a => !a.startsWith('-'));
    if (!pids.length) fail('usage: kill [-9] pid');
    pids.forEach(a => {
      const p = K.Proc.get(+a);
      if (!p || p.state === 'zombie') fail('(' + a + ') - no such process');
      if (p.user === 'root' && F.user !== 'root') fail('(' + a + ') - operation not permitted (try sudo)');
      K.sys('kill', p.pid, nine ? 'SIGKILL' : 'SIGTERM');
    });
  });
  def('renice', 'renice priority pid', 'change a process priority (0-19)', io => {
    const [prio, pid] = io.args.map(Number);
    const p = K.Proc.get(pid);
    if (!p) fail('no such process ' + io.args[1]);
    if (prio < p.prio && F.user !== 'root') fail('permission denied: only root can raise priority (try sudo)');
    K.sys('renice', pid, prio);
    io.out(pid + ': priority ' + p.prio);
  });
  def('run', 'run [name] [burst] [MB]', 'start a CPU-bound job', io => {
    const name = io.args[0] || 'job', burst = Math.max(1, +io.args[1] || 30), pages = Math.max(1, Math.round((+io.args[2] || 64) / K.Mem.FRAME_MB));
    const p = K.sys('spawn', { name, burst, pages, io: 0.08, prio: 10, ppid: io.sh.pid });
    if (!p) fail('cannot allocate memory');
    io.out('[' + p.pid + '] ' + name + ' started: ' + burst + ' ticks of CPU work, ' + K.Mem.mb(pages) + ' MB');
  });
  def('free', 'free', 'memory usage in MB', io => {
    const M = K.Mem;
    io.out('        total   used   free\nMem:  ' + lpad(M.mb(M.FRAMES), 7) + lpad(M.mb(M.usedFrames()), 7) + lpad(M.mb(M.freeFrames()), 7) +
      '\nSwap: ' + lpad(M.mb(M.SWAP), 7) + lpad(M.mb(M.usedSwap()), 7) + lpad(M.mb(M.SWAP - M.usedSwap()), 7));
  });
  def('sched', 'sched [rr|fcfs|sjf|priority] [quantum]', 'show or set the CPU scheduler', io => {
    if (io.args[0]) {
      if (!K.Proc.POLICIES[io.args[0]]) fail('unknown policy ' + io.args[0] + ' (rr, fcfs, sjf, priority)');
      OS.setPolicy(io.args[0], +io.args[1] || undefined);
    }
    io.out('policy: ' + K.Proc.POLICIES[K.Proc.policy] + (K.Proc.policy === 'rr' ? ', quantum ' + K.Proc.quantum + ' ticks' : '') + '; context switches: ' + K.Proc.switches);
  });
  def('uptime', 'uptime', 'how long the system has run', io => io.out('up ' + K.uptime() + ' (' + K.ticks + ' ticks), ' + K.Proc.table.size + ' processes, load ' + K.Proc.load()));
  def('dmesg', 'dmesg [-n N]', 'kernel log', io => {
    const n = io.args[0] === '-n' ? +io.args[1] || 20 : 20;
    K.log.slice(-n).forEach(l => io.out('[' + lpad(l.t, 6) + '] ' + l.msg));
  });
  def('syscalls', 'syscalls', 'list the system-call table', io => io.out(K.syscallNames().join('  ')));

  /* ---------- system ---------- */
  def('uname', 'uname [-a]', 'system information', io => io.out(io.args[0] === '-a' ? K.name + ' uhs ' + K.release + ' #1 SMP ' + K.version + ' uhsv1 UHS' : K.name));
  def('whoami', 'whoami', 'current user', io => io.out(F.user));
  def('hostname', 'hostname', 'machine name', io => io.out(K.sys('read', '/etc/hostname').trim()));
  def('date', 'date', 'current date and time', io => io.out(new Date().toString()));
  def('history', 'history', 'commands typed in this session', io => io.sh.history.forEach((h, i) => io.out(lpad(i + 1, 4) + '  ' + h)));
  def('clear', 'clear', 'clear the screen', io => { io.sh.clear = true; });
  def('open', 'open app', 'open an app (' + 'files, notes, taskmgr, ...)', io => {
    const id = io.args[0];
    if (!OS.apps[id]) fail('unknown app: ' + (id || '') + '\napps: ' + OS.order.join(', '));
    setTimeout(() => OS.launch(id), 0);
  });
  def('reboot', 'reboot', 'restart the kernel', () => { setTimeout(OS.reboot, 300); });
  def('exit', 'exit', 'close the terminal', io => { setTimeout(() => K.sys('exit', io.sh.pid), 0); });
  def('sudo', 'sudo command', 'run a command as root', () => fail('usage: sudo command'));
  def('man', 'man command', 'help for one command', io => {
    const c = CMDS[io.args[0]];
    if (!c) fail('no manual entry for ' + (io.args[0] || ''));
    io.out(c.usage + '\n    ' + c.help);
  });
  def('help', 'help', 'list commands', io => {
    io.out('UHS OS shell. Pipes: ls | grep txt   Redirect: echo hi > note.txt   Root: sudo kill 3');
    Object.keys(CMDS).sort().forEach(k => io.out(pad(CMDS[k].usage, 34) + CMDS[k].help));
  });
  def('neofetch', 'neofetch', 'system summary', io => {
    const M = K.Mem, P = K.Proc, d = F.df();
    const art = ['       ✦       ', '      ███      ', '  ███████████  ', '      ███      ', '       ✦       ', '               ', '               ', '               '];
    const info = [F.user + '@uhs', '-------------', 'OS: ' + K.name + ' ' + K.version, 'Kernel: ' + K.release, 'Uptime: ' + K.uptime(),
      'Processes: ' + P.table.size, 'Scheduler: ' + P.POLICIES[P.policy], 'Memory: ' + M.mb(M.usedFrames()) + ' / ' + M.mb(M.FRAMES) + ' MB', 'Disk: ' + d.used + ' / ' + d.total + ' blocks'];
    info.forEach((l, i) => io.out((art[i] || '               ') + '  ' + l));
  });

  /* ---------- text filters (for pipes) ---------- */
  def('grep', 'grep [-i] [-v] [-c] pattern [file]', 'lines matching a pattern', io => {
    const { f, rest } = flags(io.args, 'ivc');
    if (!rest.length) fail('usage: grep pattern [file]');
    const pat = f.i ? rest[0].toLowerCase() : rest[0];
    const hits = linesOf(textOf(io, rest[1])).filter(l => (f.i ? l.toLowerCase() : l).includes(pat) !== !!f.v);
    if (f.c) io.out(String(hits.length)); else hits.forEach(l => io.out(l));
  });
  def('wc', 'wc [-l|-w|-c] [file]', 'count lines, words, characters', io => {
    const { f, rest } = flags(io.args, 'lwc');
    const t = textOf(io, rest[0]);
    const l = linesOf(t).length, w = t.split(/\s+/).filter(Boolean).length, c = t.length;
    io.out(f.l ? String(l) : f.w ? String(w) : f.c ? String(c) : lpad(l, 4) + lpad(w, 6) + lpad(c, 7));
  });
  def('sort', 'sort [-r] [-n] [file]', 'sort lines', io => {
    const { f, rest } = flags(io.args, 'rn');
    const l = linesOf(textOf(io, rest[0])).sort((a, b) => (f.n ? parseFloat(a) - parseFloat(b) : a.localeCompare(b)));
    (f.r ? l.reverse() : l).forEach(x => io.out(x));
  });
  def('head', 'head [-n N] [file]', 'first lines', io => {
    const n = io.args[0] === '-n' ? +io.args[1] || 10 : 10;
    linesOf(textOf(io, io.args[0] === '-n' ? io.args[2] : io.args[0])).slice(0, n).forEach(x => io.out(x));
  });
  def('tail', 'tail [-n N] [file]', 'last lines', io => {
    const n = io.args[0] === '-n' ? +io.args[1] || 10 : 10;
    linesOf(textOf(io, io.args[0] === '-n' ? io.args[2] : io.args[0])).slice(-n).forEach(x => io.out(x));
  });

  /* ---------- OS-concept helpers ---------- */
  def('pagesim', 'pagesim FIFO|LRU|OPT|CLOCK frames refs...', 'page-replacement simulation', io => {
    const [alg, n, ...refs] = io.args;
    if (!alg || !n || !refs.length) fail('example: pagesim LRU 3 7 0 1 2 0 3 0 4 2 3');
    const r = K.Mem.replace(refs.map(Number), Math.max(1, +n), alg.toUpperCase());
    r.steps.forEach(s => io.out('ref ' + lpad(s.ref, 2) + '  [' + Array.from({ length: +n }, (_, i) => (s.frames[i] === undefined ? '-' : s.frames[i])).join(' ') + ']  ' + (s.hit ? 'hit' : 'FAULT' + (s.victim != null ? ' (evict ' + s.victim + ')' : ''))));
    io.out('faults: ' + r.faults + ', hits: ' + r.hits + ', hit ratio ' + Math.round((r.hits / refs.length) * 100) + '%');
  });
  def('banker', 'banker', "run Banker's safety check on the textbook state", io => {
    const alloc = [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]], max = [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]];
    const r = K.Banker.safety([3, 3, 2], max, alloc);
    r.steps.forEach(s => io.out('P' + s.i + ' need [' + s.need + '] <= work [' + s.before + '] -> finishes, work = [' + s.after + ']'));
    io.out(r.safe ? 'SAFE. Sequence: ' + r.seq.map(i => 'P' + i).join(' -> ') : 'UNSAFE');
  });
  def('pm', 'pm list|available|install|uninstall|info|perms [app]', 'package manager: install and remove apps', io => {
    const PM = K.PM, [cmd, id] = io.args;
    const need = () => { if (!id) fail('usage: pm ' + cmd + ' app'); if (!PM.catalog[id]) fail('pm: unknown package ' + id + ' (try: pm available)'); return PM.catalog[id]; };
    if (!cmd || cmd === 'list') {
      const sys = Object.values(OS.apps).filter(a => !a.store);
      sys.forEach(a => io.out('package:' + pad(a.proc, 22) + ' system'));
      K.sys('pm_list').forEach(x => io.out('package:' + pad(PM.catalog[x].pkg, 22) + ' installed  ' + PM.catalog[x].size + ' KB'));
    } else if (cmd === 'available') {
      Object.values(PM.catalog).forEach(m => io.out(pad(m.id, 10) + pad(m.category, 7) + lpad(m.size + ' KB', 7) + '  ' + (PM.downloads[m.id] ? 'downloading' : OS.installed(m.id) ? 'installed' : 'not installed') + '  ' + m.name));
    } else if (cmd === 'install') {
      const m = need(), d = K.sys('pm_install', id);
      io.out('Downloading ' + m.pkg + ' (' + m.size + ' KB) in process pm-download, PID ' + d.pid + '. Watch it with: ps');
    } else if (cmd === 'uninstall') {
      const m = need();
      K.sys('pm_uninstall', id);
      io.out('Success: removed ' + m.pkg + ', freed ' + PM.blocksFor(id) + ' blocks');
    } else if (cmd === 'info') {
      const m = need();
      io.out('package: ' + m.pkg + '\nname:    ' + m.name + '\nversion: ' + m.version + '\nsize:    ' + m.size + ' KB (' + PM.blocksFor(id) + ' blocks)\nstatus:  ' + (OS.installed(id) ? 'installed, /data/app/' + id + '.apk' : 'not installed') + '\nperms:   ' + ((m.perms || []).join(', ') || 'none'));
    } else if (cmd === 'perms') {
      const m = need();
      if (!(m.perms || []).length) io.out(m.name + ' asks for no permissions');
      (m.perms || []).forEach(p => io.out(pad(p, 12) + (K.sys('perm_check', id, p) || 'not asked yet')));
    } else fail('pm: unknown command ' + cmd + ' (list, available, install, uninstall, info, perms)');
  });

  K.binNames = Object.keys(CMDS).filter(c => !['cd', 'help', 'history', 'clear', 'exit', 'sudo'].includes(c));

  /* ---------- parser ---------- */
  function tokenize(line, env) {
    const toks = [];
    let cur = '', has = false, q = null;
    const push = () => { if (has) toks.push({ v: cur }); cur = ''; has = false; };
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === q) q = null;
        else if (ch === '$' && q === '"') { const m = line.slice(i + 1).match(/^\w+/); if (m) { cur += env[m[0]] || ''; i += m[0].length; } else cur += ch; }
        else cur += ch;
      } else if (ch === '"' || ch === "'") { q = ch; has = true; }
      else if (/\s/.test(ch)) push();
      else if (ch === '|') { push(); toks.push({ op: '|' }); }
      else if (ch === '>') { push(); if (line[i + 1] === '>') { toks.push({ op: '>>' }); i++; } else toks.push({ op: '>' }); }
      else if (ch === '$') { const m = line.slice(i + 1).match(/^\w+/); if (m) { cur += env[m[0]] || ''; i += m[0].length; has = true; } else { cur += ch; has = true; } }
      else { cur += ch; has = true; }
    }
    if (q) throw new Error('syntax error: unclosed quote');
    push();
    return toks;
  }

  function execOne(argv, stdin, sh, piped) {
    if (argv[0] === 'sudo') {
      if (argv.length < 2) fail('usage: sudo command');
      const prev = F.user;
      F.user = 'root';
      try { return execOne(argv.slice(1), stdin, sh, piped); } finally { F.user = prev; }
    }
    const c = CMDS[argv[0]];
    if (!c) fail(argv[0] + ': command not found (type help)');
    const out = [];
    try { c.fn({ args: argv.slice(1), stdin, out: s => out.push(s), sh, piped }); }
    catch (e) { e.message = argv[0] + ': ' + e.message; throw e; }
    return out.join('\n');
  }

  function runLine(line, sh) {
    sh.env.PWD = sh.cwd;
    const toks = tokenize(line, sh.env);
    const cmds = [[]];
    let redir = null;
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.op === '|') cmds.push([]);
      else if (t.op) {
        const next = toks[i + 1];
        if (!next || next.op) fail('syntax error near unexpected token');
        redir = { file: next.v, append: t.op === '>>' };
        i++;
      } else cmds[cmds.length - 1].push(t.v);
    }
    if (cmds.some(c => !c.length)) { if (cmds.length > 1 || redir) fail('syntax error near "|"'); return ''; }
    let data = null;
    cmds.forEach((argv, i) => { data = execOne(argv, data, sh, i < cmds.length - 1 || !!redir); });
    if (redir) {
      const prev = F.user;
      if (cmds[0][0] === 'sudo') F.user = 'root';
      try { K.sys('write', F.resolve(redir.file, sh.cwd), data + (data ? '\n' : ''), redir.append); } finally { F.user = prev; }
      return '';
    }
    return data;
  }

  /* ---------- app ---------- */
  OS.register({
    id: 'terminal', name: 'Terminal', proc: 'com.uhs.terminal', pages: 2, icon: 'terminal', color: '#202124',
    mount(ctx) {
      const sh = { cwd: F.HOME, history: [], pid: ctx.pid, env: { USER: 'user', HOME: F.HOME, HOSTNAME: 'uhs', SHELL: '/bin/sh' }, clear: false };
      let hIdx = 0;
      ctx.body.classList.add('term-wrap');
      ctx.body.innerHTML = '<div class="term"><div class="tout"></div><form class="inl" autocomplete="off"><span class="pr"></span><input id="tm-in" type="text" aria-label="Command" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"></form></div>';
      const term = ctx.body.querySelector('.term');
      const outEl = ctx.body.querySelector('.tout');
      const prEl = ctx.body.querySelector('.pr');
      const inp = ctx.body.querySelector('#tm-in');
      const prompt = () => (F.user) + '@uhs:' + (sh.cwd === F.HOME ? '~' : sh.cwd.startsWith(F.HOME + '/') ? '~' + sh.cwd.slice(F.HOME.length) : sh.cwd) + '$';
      const line = (text, cls) => {
        const d = document.createElement('div');
        d.className = 'ln' + (cls ? ' ' + cls : '');
        d.textContent = text;
        outEl.append(d);
        while (outEl.children.length > 400) outEl.firstChild.remove();
      };
      const scroll = () => { term.scrollTop = term.scrollHeight; };
      const setPrompt = () => { prEl.textContent = prompt(); };

      let motd = '';
      try { motd = K.sys('read', '/etc/motd').trim(); } catch (e) { motd = 'Welcome to UHS OS.'; }
      line(K.name + ' ' + K.version + ' (' + K.release + ')  tty1', 'dim');
      line(motd, 'hi');
      line('Try: ls -l | neofetch | ps | run job 40 | top | free | cat /proc/meminfo | sudo kill 3', 'dim');
      setPrompt();

      function submit(text) {
        const d = document.createElement('div');
        d.className = 'ln';
        d.innerHTML = '<span class="pr"></span> ';
        d.firstChild.textContent = prompt();
        d.append(document.createTextNode(text));
        outEl.append(d);
        if (text.trim()) { sh.history.push(text); if (sh.history.length > 100) sh.history.shift(); }
        hIdx = sh.history.length;
        try {
          const res = runLine(text, sh);
          if (sh.clear) { outEl.innerHTML = ''; sh.clear = false; }
          else if (res) res.split('\n').forEach(l => line(l));
        } catch (e) { line(e.message, 'er'); }
        setPrompt();
        scroll();
      }

      function complete() {
        const v = inp.value;
        const m = v.match(/(\S*)$/);
        const word = m[1];
        const first = !v.slice(0, v.length - word.length).trim() || /\|\s*$/.test(v.slice(0, v.length - word.length)) || /^sudo\s+$/.test(v.slice(0, v.length - word.length));
        let options;
        if (first) options = Object.keys(CMDS).filter(c => c.startsWith(word)).map(c => c + ' ');
        else {
          const slash = word.lastIndexOf('/');
          const dirPart = slash >= 0 ? word.slice(0, slash + 1) : '';
          const base = word.slice(slash + 1);
          try {
            options = K.FS.ls(F.resolve(dirPart || '.', sh.cwd)).filter(x => x.name.startsWith(base)).map(x => dirPart + x.name + (x.type === 'dir' ? '/' : ' '));
          } catch (e) { options = []; }
        }
        if (!options.length) return;
        if (options.length === 1) { inp.value = v.slice(0, v.length - word.length) + options[0]; return; }
        let common = options[0];
        options.forEach(o => { while (!o.startsWith(common)) common = common.slice(0, -1); });
        if (common.length > word.length) inp.value = v.slice(0, v.length - word.length) + common;
        else { line(prompt() + ' ' + v, 'dim'); line(options.map(o => o.trim()).join('  ')); scroll(); }
      }

      ctx.body.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const t = inp.value; inp.value = ''; submit(t); });
      inp.addEventListener('keydown', e => {
        if (e.key === 'ArrowUp') { e.preventDefault(); if (hIdx > 0) inp.value = sh.history[--hIdx]; }
        else if (e.key === 'ArrowDown') { e.preventDefault(); if (hIdx < sh.history.length - 1) inp.value = sh.history[++hIdx]; else { hIdx = sh.history.length; inp.value = ''; } }
        else if (e.key === 'Tab') { e.preventDefault(); complete(); }
        else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); outEl.innerHTML = ''; }
        else if (e.key === 'c' && e.ctrlKey && !window.getSelection().toString()) { e.preventDefault(); line(prompt() + ' ' + inp.value + '^C', 'dim'); inp.value = ''; scroll(); }
      });
      term.addEventListener('click', () => { if (!window.getSelection().toString()) inp.focus({ preventScroll: true }); });

      return {
        onResume() { setPrompt(); setTimeout(() => inp.focus({ preventScroll: true }), 60); scroll(); },
      };
    },
  });
})();
