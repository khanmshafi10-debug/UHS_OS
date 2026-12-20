/* Store: browse, download, install and uninstall apps.
 * Talks to the package manager through system calls (pm_install, pm_uninstall).
 * A download is a kernel process (pm-download), so it shows in Task Manager and
 * gets slower when the CPU is busy; it needs Wi-Fi and enough free disk blocks. */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;

  OS.register({
    id: 'store', name: 'Store', proc: 'com.uhs.store', pages: 4, icon: 'bag', color: '#2e7d32',
    mount(ctx) {
      let tab = 'apps', view = 'home', sel = null, q = '';
      const PM = K.PM;
      const cat = () => Object.values(PM.catalog);
      const big = (m, px) => OS.iconHtml(OS.apps[m.id]).replace('class="ic"', 'class="ic" style="--c:' + m.color + ';width:' + px + 'px;height:' + px + 'px"');

      function action(m, wide) {
        const p = PM.progress(m.id);
        if (p != null) return '<div class="st-prog' + (wide ? ' wide' : '') + '"><span style="width:' + Math.round(p * 100) + '%"></span><b>' + Math.round(p * 100) + '%</b></div>';
        if (OS.installed(m.id)) return '<button class="btn ' + (wide ? '' : 'tonal ') + 'sm" data-open="' + m.id + '">Open</button>';
        return '<button class="btn sm" data-install="' + m.id + '">Install</button>';
      }
      const row = m => '<div class="st-row"><button class="st-main" data-detail="' + m.id + '">' + big(m, 52) + '<span class="tx"><b>' + esc(m.name) + '</b><small>' + esc(m.category) + ' · ' + m.size + ' KB' +
        (OS.installed(m.id) ? ' · Installed' : '') + '</small></span></button>' + action(m) + '</div>';

      function home() {
        ctx.title('Store');
        ctx.back(false);
        const list = cat().filter(m => (tab === 'lib' ? OS.installed(m.id) : m.category === (tab === 'games' ? 'Games' : 'Apps') || q) && (!q || (m.name + ' ' + m.desc).toLowerCase().includes(q.toLowerCase())));
        const feat = PM.catalog.video;
        const sys = Object.values(OS.apps).filter(a => !a.store).sort((a, b) => a.name.localeCompare(b.name));
        return '<label class="set-search">' + svg('search') + '<input id="st-q" type="search" placeholder="Search apps & games" autocomplete="off" aria-label="Search apps and games"></label>' +
          (K.net() ? '' : '<p class="note bad">You are offline. Turn on Wi-Fi in Quick settings to download apps.</p>') +
          '<div class="tabs"><button data-tab="apps"' + (tab === 'apps' ? ' class="on"' : '') + '>Apps</button><button data-tab="games"' + (tab === 'games' ? ' class="on"' : '') + '>Games</button><button data-tab="lib"' + (tab === 'lib' ? ' class="on"' : '') + '>Installed</button></div>' +
          (tab === 'apps' && !q && feat ? '<button class="st-feat" data-detail="video"><span class="st-ft"><small>Featured</small><b>' + esc(feat.name) + '</b><span>' + esc(feat.tag) + '</span></span>' + big(feat, 72) + '</button>' : '') +
          (list.length ? list.map(row).join('') : '<p class="empty">' + (tab === 'lib' ? 'No downloaded apps yet' : 'Nothing matches') + '</p>') +
          (tab === 'lib' ? '<p class="lbl">Pre-installed system apps</p>' + sys.map(a => '<div class="st-row"><span class="st-main">' + big(Object.assign({ id: a.id }, a), 44) + '<span class="tx"><b>' + esc(a.name) + '</b><small>System app · cannot be uninstalled</small></span></span></div>').join('') : '');
      }

      function detail() {
        const m = PM.catalog[sel];
        ctx.title('');
        ctx.back(true);
        const inst = OS.installed(m.id), p = PM.progress(m.id);
        return '<div class="st-head">' + big(m, 84) + '<div><h2>' + esc(m.name) + '</h2><p>UHS OS · ' + esc(m.category) + '</p></div></div>' +
          '<div class="st-stats"><div><b>' + m.size + ' KB</b><span>Download</span></div><div><b>' + PM.blocksFor(m.id) + '</b><span>Disk blocks</span></div><div><b>' + m.version + '</b><span>Version</span></div><div><b>' + K.Mem.mb(OS.apps[m.id].pages || 2) + ' MB</b><span>RAM</span></div></div>' +
          (p != null ? '<p class="lead">Downloading in process <b>pm-download ' + m.id + '</b> (PID ' + PM.downloads[m.id].pid + ')… ' + Math.round(m.size * p) + ' of ' + m.size + ' KB</p>' + action(m, true)
            : inst ? '<div class="row st-btns"><button class="btn out" data-uninstall="' + m.id + '">Uninstall</button><button class="btn" data-open="' + m.id + '">Open</button></div>'
              : '<button class="btn full" data-install="' + m.id + '">Install</button>') +
          '<p class="lbl">About this app</p><p>' + esc(m.desc) + '</p>' +
          '<p class="lbl">Permissions</p>' + (m.perms && m.perms.length ? '<ul class="st-perms">' + m.perms.map(x => '<li>' + svg(x) + 'Asks for the ' + x + ' when you first use it</li>').join('') + '</ul>' : '<p class="lead">No special permissions.</p>') +
          '<p class="lbl">What happens when you install</p><p class="lead">The package manager starts a download process that the scheduler runs like any other, checks that ' + PM.blocksFor(m.id) +
          ' free blocks are available, writes /data/app/' + m.id + '.apk and adds the app to /data/system/packages.list. Uninstall deletes the file and frees the blocks.</p>';
      }

      function render() {
        const keep = ctx.body.scrollTop;
        ctx.body.innerHTML = view === 'detail' ? detail() : home();
        const qi = ctx.body.querySelector('#st-q');
        if (qi) qi.value = q;
        ctx.body.scrollTop = keep;
      }

      function install(id) {
        try { K.sys('pm_install', id); OS.toast('Downloading ' + PM.catalog[id].name, 'download'); }
        catch (e) { OS.toast(e.message.replace(/^E[A-Z]+: /, ''), 'warn'); }
        render();
      }

      ctx.body.addEventListener('input', e => {
        if (e.target.id !== 'st-q') return;
        q = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const n = ctx.body.querySelector('#st-q');
        n.focus();
        try { n.setSelectionRange(pos, pos); } catch (er) { /* ignore */ }
      });
      ctx.body.addEventListener('click', async e => {
        const t = e.target.closest('[data-tab],[data-detail],[data-install],[data-open],[data-uninstall]');
        if (!t) return;
        const d = t.dataset;
        if (d.tab) { tab = d.tab; render(); }
        else if (d.detail) { sel = d.detail; view = 'detail'; render(); ctx.body.scrollTop = 0; }
        else if (d.install) install(d.install);
        else if (d.open) OS.launch(d.open);
        else if (d.uninstall) {
          const m = PM.catalog[d.uninstall];
          if (await OS.confirm('Uninstall ' + m.name + '?', 'The app and its package file (' + PM.blocksFor(m.id) + ' blocks) will be removed.', 'Uninstall', true, 'trash')) {
            try { K.sys('pm_uninstall', m.id); OS.toast(m.name + ' uninstalled', 'trash'); } catch (er) { OS.toast(er.message, 'warn'); }
            render();
          }
        }
      });
      const off = K.on('pm', () => { if (OS.fg && OS.fg.id === 'store') render(); });

      render();
      return {
        onTick() { if (Object.keys(PM.downloads).length) render(); },
        onResume: render,
        onBack() { if (view === 'detail') { view = 'home'; render(); return true; } return false; },
        onArgs(a) { if (a.app && PM.catalog[a.app]) { sel = a.app; view = 'detail'; render(); } },
        unmount: off,
      };
    },
  });
})();
