/* Settings: Android-style settings with sub-pages.
 * Network, Bluetooth, Apps (force stop), Notifications, Battery (usage by process),
 * Storage, Display, Wallpaper & style (Material You), Security (PIN screen lock),
 * System (navigation mode, restart), Developer options (kernel scheduler) and About phone. */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;

  OS.register({
    id: 'settings', name: 'Settings', proc: 'com.uhs.settings', pages: 2, icon: 'settings', color: '#5f6368',
    mount(ctx) {
      const S = OS.settings;
      let stack = [], page = 'main', q = '', appSel = null, taps = 0;

      const PAGES = {
        main: 'Settings', net: 'Network & internet', devices: 'Connected devices', apps: 'Apps', app: 'App info', notif: 'Notifications', battery: 'Battery',
        storage: 'Storage', memory: 'Memory', display: 'Display', style: 'Wallpaper & style', security: 'Security & privacy', system: 'System', dev: 'Developer options', about: 'About phone',
      };
      const storageUse = () => {
        let sys = 0, user = 0;
        const walk = p => {
          let list;
          try { list = K.FS.ls(p); } catch (e) { return; }
          list.forEach(x => {
            if (x.virtual) return;
            if (x.path.startsWith(K.FS.HOME)) user += x.blocks.length; else sys += x.blocks.length;
            if (x.type === 'dir') walk(x.path);
          });
        };
        const prev = K.FS.user;
        K.FS.user = 'root';
        try { walk('/'); } finally { K.FS.user = prev; }
        return { sys: sys + 1, user, total: K.FS.NBLOCKS };
      };
      const MAIN = [
        { p: 'net', icon: 'wifi', c: '#1a73e8', t: 'Network & internet', s: () => (S.airplane ? 'Airplane mode is on' : S.wifi ? 'Wi-Fi, UHS-WiFi' : 'Wi-Fi off'), k: 'wifi airplane internet' },
        { p: 'devices', icon: 'devices', c: '#00897b', t: 'Connected devices', s: () => 'Bluetooth ' + (S.bt ? 'on' : 'off'), k: 'bluetooth pair' },
        { p: 'apps', icon: 'apps', c: '#e8710a', t: 'Apps', s: () => OS.wins.size + ' running, ' + Object.keys(OS.apps).length + ' installed', k: 'force stop process' },
        { p: 'notif', icon: 'bell', c: '#c5221f', t: 'Notifications', s: () => (S.dnd ? 'Do not disturb is on' : OS.notes.length + ' in history'), k: 'do not disturb dnd history' },
        { p: 'battery', icon: 'battery', c: '#2e7d32', t: 'Battery', s: () => Math.round(S.battery) + '%' + (S.charging ? ', charging' : S.saver ? ', Battery saver on' : ''), k: 'saver power usage' },
        { p: 'storage', icon: 'storage', c: '#8430ce', t: 'Storage', s: () => Math.round((K.FS.df().used / K.FS.NBLOCKS) * 100) + '% used', k: 'disk files erase blocks' },
        { p: 'memory', icon: 'memory', c: '#0b8043', t: 'Memory', s: () => K.Mem.mb(K.Mem.usedFrames()) + ' MB of ' + K.Mem.mb(K.Mem.FRAMES) + ' MB RAM used' + (K.Mem.SWAP ? ', ' + K.Mem.mb(K.Mem.SWAP) + ' MB extension' : ''), k: 'ram swap extension virtual memory paging' },
        { p: 'display', icon: 'brightness', c: '#f29900', t: 'Display', s: () => 'Dark theme, brightness, screen timeout', k: 'dark light theme brightness timeout sleep' },
        { p: 'style', icon: 'palette', c: '#d01884', t: 'Wallpaper & style', s: () => OS.wall().name + (S.themed ? ', themed icons' : ''), k: 'wallpaper colours colors icons material you' },
        { p: 'security', icon: 'shield', c: '#1967d2', t: 'Security & privacy', s: () => 'Screen lock: ' + (S.pinHash ? 'PIN' : 'none'), k: 'pin lock password fingerprint' },
        { p: 'system', icon: 'info', c: '#5f6368', t: 'System', s: () => (S.nav === 'buttons' ? '3-button navigation' : 'Gesture navigation') + ', restart', k: 'gestures navigation restart reset developer' },
        { p: 'about', icon: 'phone', c: '#3c4043', t: 'About phone', s: () => S.name, k: 'build version kernel device name' },
      ];

      const si = (icon, c) => '<span class="si" style="--c:' + c + '">' + svg(icon) + '</span>';
      const tx = (t, s) => '<span class="tx"><b>' + esc(t) + '</b>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</span>';
      const go = (p, icon, c, t, s) => '<button class="sl" data-go="' + p + '">' + (icon ? si(icon, c) : '') + tx(t, s) + '</button>';
      const tog = (key, icon, c, t, s, on) => '<label class="sl">' + (icon ? si(icon, c) : '') + tx(t, s) + '<input type="checkbox" class="toggle" id="st-' + key + '" data-tog="' + key + '"' + (on ? ' checked' : '') + '></label>';
      const radio = (name, val, t, s, on) => '<label class="sl">' + tx(t, s) + '<input type="radio" class="radio" name="st-' + name + '" id="st-' + name + '-' + val + '" data-set="' + name + '" value="' + val + '"' + (on ? ' checked' : '') + '></label>';
      const btnRow = (act, icon, c, t, s) => '<button class="sl" data-act="' + act + '">' + (icon ? si(icon, c) : '') + tx(t, s) + '</button>';
      const group = html => '<div class="sgroup">' + html + '</div>';
      const info = (t, v) => '<div class="sl" style="cursor:default">' + tx(t, v) + '</div>';

      const R = {
        main() {
          const list = MAIN.filter(m => !q || (m.t + ' ' + m.s() + ' ' + m.k).toLowerCase().includes(q.toLowerCase()));
          return '<label class="set-search">' + svg('search') + '<input id="st-q" type="search" placeholder="Search settings" autocomplete="off" aria-label="Search settings"></label>' +
            (list.length ? list.map(m => go(m.p, m.icon, m.c, m.t, m.s())).join('') : '<p class="empty">No settings match</p>');
        },
        net() {
          return group(tog('wifi', 'wifi', '#1a73e8', 'Wi-Fi', S.airplane ? 'Off while airplane mode is on' : S.wifi ? 'Connected to UHS-WiFi' : 'Off', S.wifi && !S.airplane) +
            tog('airplane', 'airplane', '#5f6368', 'Airplane mode', 'Turns off all radios', S.airplane)) +
            '<p class="lead">Networking is handled by the netd system service (it appears in Task Manager).</p>';
        },
        devices() {
          return group(tog('bt', 'bluetooth', '#1a73e8', 'Bluetooth', S.bt ? 'Visible as "' + S.name + '"' : 'Off', S.bt) + btnRow('pair', 'plus', '#00897b', 'Pair new device', S.bt ? 'Search for nearby devices' : 'Turn on Bluetooth first'));
        },
        apps() {
          return '<p class="lead">Every app runs as its own process. Force stop sends SIGKILL to it.</p>' + group(Object.values(OS.apps).sort((a, b) => a.name.localeCompare(b.name)).map(a => {
            const w = OS.wins.get(a.id);
            const p = w && K.Proc.get(w.p.pid);
            return '<button class="sl" data-app="' + a.id + '">' + OS.iconHtml(a).replace('class="ic"', 'class="ic" style="--c:' + a.color + ';width:40px;height:40px"') + tx(a.name, p ? 'Running, PID ' + p.pid + ', ' + K.Mem.mb(p.pt.length) + ' MB' : 'Not running') + '</button>';
          }).join(''));
        },
        app() {
          const a = OS.apps[appSel];
          if (!a) return '';
          const w = OS.wins.get(a.id), p = w && K.Proc.get(w.p.pid);
          return '<div class="hero">' + OS.iconHtml(a).replace('class="ic"', 'class="ic" style="--c:' + a.color + ';width:72px;height:72px;margin:0 auto"') + '<h2 style="font-weight:400;margin:12px 0 2px">' + esc(a.name) + '</h2><p class="lead" style="margin:0">' + (p ? 'Running' : 'Not running') + '</p></div>' +
            '<div class="row" style="justify-content:center;margin-bottom:14px"><button class="btn tonal" data-act="open">Open</button><button class="btn out" data-act="stop"' + (p ? '' : ' disabled') + '>Force stop</button></div>' +
            group(info('Package', a.proc) + info('Process', p ? 'PID ' + p.pid + ', ' + p.state + ', priority ' + p.prio : 'none') +
              info('Memory', p ? K.Mem.mb(p.pt.length) + ' MB (' + p.pt.length + ' pages, ' + p.pt.filter(e => e.swap >= 0).length + ' in swap)' : K.Mem.mb(a.pages || 2) + ' MB when running') +
              info('CPU time', p ? p.cpu + ' ticks' : '0'));
        },
        notif() {
          return group(tog('dnd', 'dnd', '#c5221f', 'Do not disturb', 'Hide heads-up notifications', S.dnd)) +
            '<p class="lbl">Notification history</p>' + (OS.notes.length ? group(OS.notes.slice(0, 12).map(n => '<div class="sl" style="cursor:default">' + si(n.icon, n.color) + tx(n.title, n.body) + '<span class="tr2">' + OS.when(n.at) + '</span></div>').join('')) +
            '<button class="btn tonal" data-act="clearnotes">Clear history</button>' : '<p class="empty">No notifications yet</p>');
        },
        battery() {
          const P = K.Proc;
          const perTick = 0.001 + (0.004 * Math.max(5, P.cpuNow())) / 100;
          const hours = S.battery / (perTick * (1000 / K.tickMs) * 3600);
          const procs = P.list().filter(p => p.cpu > 0).sort((a, b) => b.cpu - a.cpu).slice(0, 8);
          const total = procs.reduce((s, p) => s + p.cpu, 0) || 1;
          return '<div class="hero"><div class="big">' + Math.round(S.battery) + '%</div><p class="lead" style="margin:4px 0 0">' + (S.charging ? 'Charging' : 'About ' + (hours >= 1 ? Math.round(hours) + ' h' : Math.round(hours * 60) + ' min') + ' left at this CPU load') + '</p></div>' +
            group(tog('saver', 'saver', '#2e7d32', 'Battery saver', 'Halves the timer frequency so the CPU wakes up less often', S.saver)) +
            '<p class="lbl">Battery use by process since boot</p><div class="bars">' + procs.map(p => '<div class="bar"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.name.replace('com.uhs.', '')) + '</span><span class="tr"><i style="width:' + ((p.cpu / total) * 100).toFixed(1) + '%"></i></span><b>' + Math.round((p.cpu / total) * 100) + '%</b></div>').join('') + '</div>';
        },
        storage() {
          const u = storageUse(), free = u.total - u.sys - u.user, B = K.FS.BLOCK;
          return '<div class="hero"><div class="big">' + Math.round(((u.sys + u.user) / u.total) * 100) + '%</div><p class="lead" style="margin:4px 0 0">' + OS.bytes((u.sys + u.user) * B) + ' of ' + OS.bytes(u.total * B) + ' used</p></div>' +
            '<div class="bigbar"><i style="width:' + (u.sys / u.total) * 100 + '%;background:var(--tertiary)"></i><i style="width:' + (u.user / u.total) * 100 + '%;background:var(--primary)"></i></div>' +
            '<div class="legend"><span><i style="background:var(--tertiary)"></i>System: ' + u.sys + ' blocks</span><span><i style="background:var(--primary)"></i>Your files: ' + u.user + ' blocks</span><span><i style="background:var(--surf-highest)"></i>Free: ' + free + ' blocks (' + OS.bytes(free * B) + ')</span></div>' +
            '<div class="row" style="margin-top:16px"><button class="btn tonal" data-act="files">Open Files</button><button class="btn out" data-act="format">Erase all files</button></div>';
        },
        memory() {
          const M = K.Mem, used = M.usedFrames(), pend = S.swap !== M.SWAP;
          return '<div class="hero"><div class="big">' + Math.round((used / M.FRAMES) * 100) + '%</div><p class="lead" style="margin:4px 0 0">' + M.mb(used) + ' MB of ' + M.mb(M.FRAMES) + ' MB RAM in use</p></div>' +
            '<div class="bigbar"><i style="width:' + (used / M.FRAMES) * 100 + '%;background:var(--primary)"></i></div>' +
            '<div class="legend"><span><i style="background:var(--primary)"></i>RAM: ' + used + ' of ' + M.FRAMES + ' frames (' + M.FRAME_MB + ' MB each)</span><span><i style="background:var(--tertiary)"></i>Swap: ' + M.usedSwap() + ' of ' + M.SWAP + ' slots in use</span><span><i style="background:var(--surf-highest)"></i>Page faults ' + M.faults + ', swap-ins ' + M.swapIns + ', swap-outs ' + M.swapOuts + '</span></div>' +
            '<p class="lbl">Memory extension (swap)</p>' + group([[0, 'Off', 'Only the 4 GB of RAM'], [32, '1 GB', '32 swap slots on storage'], [64, '2 GB', '64 swap slots (default)'], [128, '4 GB', '128 swap slots: 8 GB in total']].map(([v, t, s2]) => radio('swap', v, t, s2, S.swap === v)).join('')) +
            (pend ? '<div class="card"><h3>Restart to apply</h3><p class="lead" style="margin:0 0 12px">The swap area is set up when the kernel boots. Now: ' + M.mb(M.SWAP) + ' MB, after restart: ' + M.mb(S.swap) + ' MB.</p><button class="btn" data-act="restart">Restart now</button></div>' : '') +
            '<p class="lead">When RAM is full, kswapd moves pages of the least recently run process to the swap area on storage, and the page comes back (a page fault) when that process runs again. With the extension off, a full RAM means the out-of-memory killer stops a process instead.</p>' +
            '<div class="row"><button class="btn tonal" data-act="memlab">Open Memory lab</button></div>';
        },
        display() {
          return '<p class="lbl">Dark theme</p>' + group(radio('theme', 'system', 'System default', '', S.theme === 'system') + radio('theme', 'light', 'Light', '', S.theme === 'light') + radio('theme', 'dark', 'Dark', '', S.theme === 'dark')) +
            '<p class="lbl">Brightness</p><label class="bright" style="margin:6px 0 4px"><span>' + svg('brightness') + '</span><input type="range" id="st-bright" min="15" max="100" value="' + S.bright + '" style="--v:' + ((S.bright - 15) / 85) * 100 + '%" aria-label="Brightness"></label>' +
            '<p class="lbl">Screen timeout</p>' + group([[30, '30 seconds'], [60, '1 minute'], [300, '5 minutes'], [600, '10 minutes'], [0, 'Never']].map(([v, t]) => radio('timeout', v, t, '', S.timeout === v)).join(''));
        },
        style() {
          return '<p class="lead">Each wallpaper brings its own Material You colours: the whole system, every app and the quick settings change with it.</p><div class="walls">' +
            UI.WALLS.map(w => { const th = UI.THEMES[w.theme].light; return '<button class="wcard' + (S.wall === w.id ? ' on' : '') + '" data-wall="' + w.id + '" aria-pressed="' + (S.wall === w.id) + '"><span class="wp">' + w.svg('th' + w.id) + '</span><span>' + w.name + '</span><span class="swatch"><i style="background:' + th.primary + '"></i><i style="background:' + th['primary-c'] + '"></i><i style="background:' + th.tertiary + '"></i></span></button>'; }).join('') + '</div>' +
            group(tog('themed', 'palette', '#d01884', 'Themed icons', 'App icons follow the wallpaper colours', S.themed));
        },
        security() {
          return '<p class="lbl">Screen lock</p>' + group(radio('lock', 'none', 'None', 'Swipe up to unlock', !S.pinHash) + radio('lock', 'pin', 'PIN', S.pinHash ? 'A PIN is set' : '4 to 12 digits', !!S.pinHash)) +
            (S.pinHash ? group(btnRow('changepin', 'lock', '#1967d2', 'Change PIN', '')) : '') +
            '<div class="card"><h3>How the lock works</h3><p class="lead" style="margin:0">After a restart the PIN is always required. After that, touching and holding the fingerprint sensor also unlocks. Five wrong PINs lock input for 30 seconds, which slows down guessing. Only a hash of the PIN is stored (this is a teaching demo, not real encryption).</p></div>';
        },
        system() {
          return '<p class="lbl">Navigation mode</p>' + group(radio('nav', 'gesture', 'Gesture navigation', 'Swipe up for home, swipe in from an edge for back', S.nav !== 'buttons') + radio('nav', 'buttons', '3-button navigation', 'Back, home and recent apps buttons', S.nav === 'buttons')) +
            (S.dev ? group(go('dev', 'code', '#3c4043', 'Developer options', 'Kernel scheduler, timer, CPU overlay')) : '') +
            group(btnRow('restart', 'restart', '#1a73e8', 'Restart', 'Shut down every process and boot again') + btnRow('poweroff', 'power', '#5f6368', 'Power off', 'Run the shutdown sequence') + btnRow('reset', 'reset', '#c5221f', 'Reset settings', 'Restore every setting to its default'));
        },
        dev() {
          const P = K.Proc;
          return '<p class="lead">These settings change the running kernel. Watch the effect in Task Manager.</p><p class="lbl">CPU scheduling policy</p>' +
            group(Object.keys(P.POLICIES).map(k => radio('policy', k, P.POLICIES[k], { rr: 'Each process gets a time quantum, then the next one runs', fcfs: 'Runs each process until it waits for I/O', sjf: 'Shortest predicted burst first, with aging', priority: 'Lowest number first, with aging' }[k], P.policy === k)).join('')) +
            (P.policy === 'rr' ? '<div class="card row sp"><span>Time quantum</span><span class="row"><button class="icb" data-q="-1" aria-label="Shorter quantum">' + svg('back') + '</button><b>' + P.quantum + ' ticks</b><button class="icb" data-q="1" aria-label="Longer quantum" style="transform:scaleX(-1)">' + svg('back') + '</button></span></div>' : '') +
            '<p class="lbl">Timer interrupt</p>' + group([[200, 'Fast', '200 ms per tick'], [400, 'Normal', '400 ms per tick'], [800, 'Slow', '800 ms per tick']].map(([v, t, s]) => radio('clock', v, t, s, S.clock === v)).join('')) +
            group(tog('devCpu', 'monitor', '#00897b', 'Show CPU usage', 'Live CPU bars in the status bar', S.devCpu) + btnRow('panic', 'warn', '#c5221f', 'Kernel panic demo', 'Kill init (PID 1); the phone restarts, files are kept') + btnRow('devoff', 'x', '#5f6368', 'Turn off developer options', ''));
        },
        about() {
          const M = K.Mem, df = K.FS.df();
          return '<div class="hero">' + UI.logo(72, 'abLg') + '<h2 style="font-weight:400;margin:10px 0 0">' + esc(S.name) + '</h2></div>' +
            group(btnRow('rename', 'edit', '#3c4043', 'Device name', S.name) + info('Model', 'UHS virtual phone') + info('Android-style OS', K.name + ' ' + K.version) + info('Kernel version', K.release) +
              info('Processor', 'UHS virtual CPU, 1 core, ' + K.tickMs + ' ms timer') + info('RAM', M.mb(M.FRAMES) + ' MB (' + M.FRAMES + ' frames of ' + M.FRAME_MB + ' MB) + ' + M.mb(M.SWAP) + ' MB swap') +
              info('Storage', df.total + ' blocks of ' + df.block + ' B') + info('System calls', K.syscallNames().length + ' (' + K.syscallNames().join(', ') + ')') + info('Up time', K.uptime()) +
              '<button class="sl" data-act="build">' + tx('Build number', 'UHS.' + K.version + '.240' + K.syscallNames().length + '.edu') + '</button>');
        },
      };

      function render() {
        ctx.title(PAGES[page]);
        ctx.back(page !== 'main');
        ctx.body.innerHTML = R[page]();
        const qi = ctx.body.querySelector('#st-q');
        if (qi) qi.value = q;
      }
      function nav(p) { stack.push(page); page = p; render(); ctx.body.scrollTop = 0; }

      async function pinFlow(change) {
        if (S.pinHash) {
          const cur = await OS.prompt('Enter your current PIN', '', '', { type: 'password', inputmode: 'numeric' });
          if (cur == null) return false;
          if (!OS.checkPin(cur)) { OS.toast('Wrong PIN', 'lock'); return false; }
          if (!change) { OS.setPin(null); OS.toast('Screen lock removed', 'lock'); return true; }
        }
        const p1 = await OS.prompt('Choose a PIN', '', 'At least 4 digits', { type: 'password', inputmode: 'numeric' });
        if (p1 == null) return false;
        if (!/^\d{4,12}$/.test(p1)) { OS.toast('Use 4 to 12 digits', 'lock'); return false; }
        const p2 = await OS.prompt('Confirm your PIN', '', '', { type: 'password', inputmode: 'numeric' });
        if (p2 !== p1) { if (p2 != null) OS.toast('PINs did not match', 'lock'); return false; }
        OS.setPin(p1);
        OS.toast('PIN set. Lock the phone with the power button to try it.', 'lock');
        return true;
      }

      ctx.body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'st-q') { q = t.value; const pos = t.selectionStart; render(); const n = ctx.body.querySelector('#st-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) { /* ignore */ } }
        else if (t.id === 'st-bright') {
          S.bright = +t.value;
          t.style.setProperty('--v', ((S.bright - 15) / 85) * 100 + '%');
          OS.applyTheme();
        }
      });
      ctx.body.addEventListener('change', async e => {
        const t = e.target;
        if (t.id === 'st-bright') { OS.saveSettings(); return; }
        if (t.dataset.tog) {
          const k = t.dataset.tog;
          if (k === 'wifi' && S.airplane) { OS.toggle('airplane'); if (!S.wifi) OS.toggle('wifi'); }
          else if (k === 'themed') { S.themed = t.checked; OS.saveSettings(); OS.applyTheme(); }
          else if (k === 'devCpu') { S.devCpu = t.checked; OS.saveSettings(); }
          else OS.toggle(k);
          render();
          return;
        }
        if (t.dataset.set) {
          const k = t.dataset.set, v = t.value;
          if (k === 'theme') { S.theme = v; OS.saveSettings(); OS.applyTheme(); }
          else if (k === 'timeout') { S.timeout = +v; OS.saveSettings(); }
          else if (k === 'swap') { S.swap = +v; OS.saveSettings(); OS.toast(S.swap === K.Mem.SWAP ? 'Memory extension unchanged' : 'Restart the phone to apply the new memory extension', 'memory'); }
          else if (k === 'nav') { S.nav = v; OS.saveSettings(); OS.applyTheme(); OS.toast(v === 'buttons' ? 'Back, home and recent apps buttons are at the bottom' : 'Swipe up from the bar for home', 'phone'); }
          else if (k === 'policy') { OS.setPolicy(v); OS.toast('Scheduler: ' + K.Proc.POLICIES[v], 'cpu'); }
          else if (k === 'clock') { S.clock = +v; OS.saveSettings(); OS.applyClock(); }
          else if (k === 'lock') {
            const ok = v === 'pin' ? (S.pinHash ? true : await pinFlow(false)) : (S.pinHash ? await pinFlow(false) : true);
            if (!ok) { render(); return; }
          }
          render();
        }
      });
      ctx.body.addEventListener('click', async e => {
        const t = e.target.closest('[data-go],[data-app],[data-act],[data-wall],[data-q]');
        if (!t) return;
        const d = t.dataset;
        if (d.go) nav(d.go);
        else if (d.app) { appSel = d.app; nav('app'); }
        else if (d.wall) { S.wall = d.wall; OS.saveSettings(); OS.applyTheme(); render(); }
        else if (d.q) { OS.setPolicy('rr', K.Proc.quantum + +d.q); render(); }
        else if (d.act === 'pair') OS.toast(S.bt ? 'Searching... no devices nearby' : 'Turn on Bluetooth first', 'bluetooth');
        else if (d.act === 'open') OS.launch(appSel);
        else if (d.act === 'stop') {
          const w = OS.wins.get(appSel);
          if (w && await OS.confirm('Force stop?', 'If you force stop an app, it may misbehave. Its process gets SIGKILL.', 'OK', true, 'warn')) { K.sys('kill', w.p.pid, 'SIGKILL'); setTimeout(render, 50); }
        } else if (d.act === 'clearnotes') { OS.notes = []; render(); }
        else if (d.act === 'files') OS.launch('files');
        else if (d.act === 'memlab') OS.launch('memlab');
        else if (d.act === 'format') {
          if (await OS.confirm('Erase all files?', 'The file system is formatted and the default folders come back. This cannot be undone.', 'Erase', true, 'storage')) { K.FS.format(); OS.toast('Storage erased', 'storage'); render(); }
        } else if (d.act === 'changepin') await pinFlow(true);
        else if (d.act === 'restart') OS.reboot();
        else if (d.act === 'poweroff') OS.shutdown();
        else if (d.act === 'reset') {
          if (await OS.confirm('Reset all settings?', 'Theme, wallpaper, network, lock and kernel settings go back to their defaults. Files are kept.', 'Reset', true, 'reset')) {
            Object.assign(S, { theme: 'system', wall: 'lagoon', themed: false, nav: 'gesture', bright: 90, timeout: 300, policy: 'rr', quantum: 3, clock: 400, saver: false, dnd: false, wifi: true, bt: false, airplane: false, torch: false, pinHash: '', dev: false, devCpu: false, swap: 64 });
            OS.saveSettings(); OS.applyTheme(); OS.applyClock(); OS.setPolicy('rr', 3);
            stack = []; page = 'main'; render();
          }
        } else if (d.act === 'panic') {
          if (await OS.confirm('Crash the kernel?', 'This kills init (PID 1). The kernel panics and the phone restarts. Your files are kept.', 'Kill init', true, 'warn')) K.sys('kill', 1, 'SIGKILL');
        } else if (d.act === 'devoff') { S.dev = false; OS.saveSettings(); OS.back(); }
        else if (d.act === 'rename') {
          const n = await OS.prompt('Device name', S.name);
          if (n && n.trim()) { S.name = n.trim().slice(0, 30); OS.saveSettings(); render(); }
        } else if (d.act === 'build') {
          if (S.dev) { OS.toast('No need, you are already a developer.', 'code'); return; }
          taps++;
          if (taps >= 7) { S.dev = true; OS.saveSettings(); OS.toast('You are now a developer!', 'code'); }
          else if (taps >= 3) OS.toast('You are now ' + (7 - taps) + ' step' + (7 - taps === 1 ? '' : 's') + ' away from being a developer.', 'code');
        }
      });

      render();
      return {
        onBack() { if (stack.length) { page = stack.pop(); render(); return true; } return false; },
        onResume() { render(); },
        onArgs(a) { if (a.page && R[a.page]) { stack = page === 'main' ? ['main'] : [page]; page = a.page; render(); } },
      };
    },
  });
})();
