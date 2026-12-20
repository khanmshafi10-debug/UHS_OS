/* UHS OS package manager (like Android's PackageManager + pm tool)
 * - catalog of installable packages; system apps are always installed
 * - install: a kernel process "pm-download" downloads the package (scheduled like any
 *   other process), then the package is written to /data/app/<id>.apk and added to
 *   /data/system/packages.list; needs network and enough free disk blocks
 * - uninstall: deletes the package file and frees its blocks
 * - runtime permissions (granted / denied) in /data/system/permissions.list
 */
(function () {
  'use strict';

  const PM = (K.PM = { catalog: {}, downloads: {} });
  const F = K.FS;
  const LIST = '/data/system/packages.list', PERMS = '/data/system/permissions.list';
  K.net = K.net || (() => true);   // replaced by the system UI (Wi-Fi / airplane mode)

  const asRoot = fn => { const u = F.user; F.user = 'root'; try { return fn(); } finally { F.user = u; } };
  const lines = p => { try { return asRoot(() => F.read(p)).split('\n').filter(Boolean); } catch (e) { return []; } };
  const fail = (code, msg) => { const e = new Error(code + ': ' + msg); e.code = code; return e; };

  PM.register = meta => { PM.catalog[meta.id] = meta; };
  PM.installed = () => lines(LIST).filter(id => PM.catalog[id]);
  PM.isInstalled = id => !PM.catalog[id] || PM.installed().includes(id);
  PM.blocksFor = id => Math.ceil((PM.catalog[id].size * 1024) / F.BLOCK);
  PM.progress = id => {
    const d = PM.downloads[id];
    if (!d) return null;
    const p = K.Proc.get(d.pid);
    return p ? (d.burst - Math.max(0, p.left)) / d.burst : 1;
  };

  PM.install = id => {
    const m = PM.catalog[id];
    if (!m) throw fail('ENOENT', 'no package ' + id);
    if (PM.isInstalled(id)) throw fail('EEXIST', m.name + ' is already installed');
    if (PM.downloads[id]) return PM.downloads[id];
    if (!K.net()) throw fail('ENETUNREACH', 'no internet connection (turn on Wi-Fi)');
    if (F.df().free < PM.blocksFor(id) + 8) throw fail('ENOSPC', 'not enough storage for ' + m.name);
    const p = K.Proc.spawn({ name: 'pm-download ' + id, burst: Math.max(6, Math.round(m.size / 15)), io: 0.3, pages: 2, prio: 9, user: 'root' });
    if (!p) throw fail('ENOMEM', 'cannot start the download');
    const d = { id, pid: p.pid, burst: p.burst };
    PM.downloads[id] = d;
    K.printk('pm: downloading ' + m.pkg + ' (' + m.size + ' KB) in pid ' + p.pid);
    K.emit('pm', { type: 'download', id });
    return d;
  };

  function finish(id) {
    const m = PM.catalog[id];
    K.emit('pm', { type: 'installing', id });
    try {
      asRoot(() => {
        const manifest = JSON.stringify({ package: m.pkg, name: m.name, version: m.version, permissions: m.perms || [] }) + '\n';
        const size = m.size * 1024, unit = 'UHSPKG-' + m.pkg + '-';
        F.write('/data/app/' + id + '.apk', manifest + unit.repeat(Math.ceil(size / unit.length)).slice(0, Math.max(0, size - manifest.length)));
        const list = PM.installed().filter(x => x !== id).concat(id);
        F.write(LIST, list.join('\n') + '\n');
      });
      delete PM.downloads[id];
      K.printk('pm: installed ' + m.pkg + ' (' + PM.blocksFor(id) + ' blocks in /data/app)');
      K.emit('pm', { type: 'installed', id });
    } catch (e) {
      delete PM.downloads[id];
      try { asRoot(() => F.rm('/data/app/' + id + '.apk')); } catch (er) { /* nothing written */ }
      K.printk('pm: install of ' + m.pkg + ' failed: ' + e.message, 'warn');
      K.emit('pm', { type: 'failed', id, error: e.message });
    }
  }

  K.on('proc', e => {
    if (e.type !== 'exit') return;
    const d = Object.values(PM.downloads).find(x => x.pid === e.p.pid);
    if (!d) return;
    if (e.p.why === 'finished') finish(d.id);
    else {
      delete PM.downloads[d.id];
      K.emit('pm', { type: 'failed', id: d.id, error: 'download stopped (' + e.p.why + ')' });
    }
  });
  // the network went away: running downloads fail
  K.on('tick', () => {
    if (K.net()) return;
    Object.values(PM.downloads).forEach(d => { const p = K.Proc.get(d.pid); if (p) K.Proc.exit(p, 1, 'network lost'); });
  });

  PM.uninstall = id => {
    const m = PM.catalog[id];
    if (!m) throw fail('EPERM', 'system apps cannot be uninstalled');
    if (!PM.isInstalled(id)) throw fail('ENOENT', m.name + ' is not installed');
    K.emit('pm', { type: 'removing', id });
    asRoot(() => {
      try { F.rm('/data/app/' + id + '.apk'); } catch (e) { /* already gone */ }
      F.write(LIST, PM.installed().filter(x => x !== id).join('\n') + '\n');
      F.write(PERMS, lines(PERMS).filter(l => !l.startsWith(id + ' ')).join('\n') + '\n');
    });
    K.printk('pm: removed ' + m.pkg + ', freed ' + PM.blocksFor(id) + ' blocks');
    K.emit('pm', { type: 'removed', id });
  };

  /* runtime permissions */
  PM.perm = (id, perm) => { const l = lines(PERMS).find(x => x.startsWith(id + ' ' + perm + ' ')); return l ? l.split(' ')[2] : null; };
  PM.setPerm = (id, perm, value) => {
    const keep = lines(PERMS).filter(x => !x.startsWith(id + ' ' + perm + ' '));
    if (value) keep.push(id + ' ' + perm + ' ' + value);
    asRoot(() => F.write(PERMS, keep.join('\n') + '\n'));
    K.printk('pm: ' + id + ' permission ' + perm + ' ' + (value || 'reset'));
    K.emit('pm', { type: 'perm', id });
  };

  K.syscall('pm_install', id => PM.install(id));
  K.syscall('pm_uninstall', id => PM.uninstall(id));
  K.syscall('pm_list', () => PM.installed());
  K.syscall('perm_check', (id, perm) => PM.perm(id, perm));
  K.syscall('perm_set', (id, perm, value) => PM.setPerm(id, perm, value));
})();
