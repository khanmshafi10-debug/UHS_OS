/* UHS OS system UI ("systemui" + "launcher")
 * boot animation, power off, always-on display, lock screen (fingerprint + PIN),
 * home screen, app drawer, window manager, recent apps, quick settings,
 * notifications, gesture navigation, dialogs and the status bar.
 * Apps call OS.register({ id, name, proc, pages, icon, color, mount(ctx) }) and each
 * opened app becomes a process created by the spawn system call.
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = UI.ICONS;
  const svg = name => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  const OS = (window.OS = { apps: {}, order: [], wins: new Map(), fg: null, notes: [], esc, svg, icons: ICONS, busy: false });
  const scr = $('screen');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vibrate = ms => {
    try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); } catch (e) { /* not allowed */ }
  };

  /* ---------- storage + settings ---------- */
  const store = {
    get(k, d) {
      try {
        let v = localStorage.getItem(k);
        if (v == null) v = localStorage.getItem(k.replace(/^uhsos\./, 'asteros.'));
        return v ? JSON.parse(v) : d;
      } catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
  };
  OS.store = store;
  const DEFAULTS = {
    theme: 'system', wall: 'lagoon', themed: false, nav: 'gesture', bright: 90, timeout: 300,
    policy: 'rr', quantum: 3, clock: 400, saver: false, dnd: false, battery: 87, charging: false,
    wifi: true, bt: false, airplane: false, torch: false, pinHash: '', dev: false, devCpu: false, name: 'UHS Phone',
    swap: 64, wallImg: '', wallTheme: 'teal', wallInk: '#ffffff',
  };
  OS.settings = Object.assign({}, DEFAULTS, store.get('uhsos.settings', {}));
  OS.saveSettings = () => { store.set('uhsos.settings', OS.settings); K.emit('settings'); };

  OS.pidColor = pid => 'hsl(' + ((pid * 67) % 360) + ' 55% 45%)';
  OS.bytes = n => (n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB');
  const two = n => String(n).padStart(2, '0');
  OS.clock = d => (d.getHours() % 12 || 12) + ':' + two(d.getMinutes());
  OS.when = ts => {
    const d = new Date(ts), n = new Date();
    return d.toDateString() === n.toDateString() ? OS.clock(d) + (d.getHours() < 12 ? ' am' : ' pm') : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  };

  /* ---------- modes ---------- */
  let mode = 'off', bootTimer = 0, pendingLaunch = null, lastActive = Date.now();
  const setMode = m => { mode = m; scr.dataset.mode = m; if (m !== 'app') scr.classList.remove('immersive'); renderStatus(); };
  OS.mode = () => mode;
  const isUp = () => ['home', 'drawer', 'app', 'recents'].includes(mode);

  /* ---------- theme (Material You from the wallpaper) ---------- */
  let wallShown = '';
  const customWallData = () => { try { return OS.settings.wallImg ? K.FS.read(OS.settings.wallImg) : ''; } catch (e) { return ''; } };
  OS.wall = () => {
    const s = OS.settings;
    if (s.wall === 'custom') {
      const dark = s.wallInk !== '#ffffff';
      return { id: 'custom:' + s.wallImg, name: 'Your photo', theme: s.wallTheme || 'teal', ink: s.wallInk, clockH: s.wallInk, clockM: s.wallInk, custom: true, dark };
    }
    return UI.WALLS.find(w => w.id === s.wall) || UI.WALLS[0];
  };
  // "Set as wallpaper": pick the Material You theme nearest to the photo's average colour
  OS.setWallpaperImage = (path, dataUrl) => new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 24; c.height = 40;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, 24, 40);
      const px = g.getImageData(0, 0, 24, 40).data;
      let r = 0, gg = 0, b = 0, top = 0, n = 0, tn = 0;
      for (let i = 0; i < px.length; i += 4) {
        r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++;
        if (i < px.length * 0.3) { top += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; tn++; }
      }
      r /= n; gg /= n; b /= n;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      let h = 0;
      if (mx !== mn) h = mx === r ? ((gg - b) / (mx - mn)) * 60 : mx === gg ? (2 + (b - r) / (mx - mn)) * 60 : (4 + (r - gg) / (mx - mn)) * 60;
      h = (h + 360) % 360;
      const theme = h >= 65 && h < 150 ? 'green' : h >= 150 && h < 200 ? 'teal' : h >= 200 && h < 290 ? 'blue' : 'coral';
      Object.assign(OS.settings, { wall: 'custom', wallImg: path, wallTheme: theme, wallInk: top / tn > 150 ? '#1b1b1b' : '#ffffff' });
      OS.saveSettings();
      OS.applyTheme();
      resolve(theme);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
  OS.applyTheme = () => {
    const s = OS.settings;
    let dark;
    if (s.theme === 'system') {
      const t = document.documentElement.getAttribute('data-theme');
      dark = t === 'dark' || t === 'light' ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    } else dark = s.theme === 'dark';
    const w = OS.wall();
    const pal = UI.THEMES[w.theme][dark ? 'dark' : 'light'];
    scr.dataset.scheme = dark ? 'dark' : 'light';
    Object.keys(pal).forEach(k => { if (k !== 'page' && k !== 'page-acc') scr.style.setProperty('--' + k, pal[k]); });
    scr.style.setProperty('--wall-ink', w.ink);
    scr.style.setProperty('--clock-h', w.clockH);
    scr.style.setProperty('--clock-m', w.clockM);
    const night = UI.THEMES[w.theme].dark;
    document.documentElement.style.setProperty('--page', night.page);
    document.documentElement.style.setProperty('--page-acc', night['page-acc']);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = night.page;
    if (wallShown !== w.id) {
      if (w.custom) {
        const data = customWallData();
        if (data) { $('wall').innerHTML = '<img alt="" src="' + esc(data) + '">'; wallShown = w.id; }
        else if (K.FS.stat('/')) { OS.settings.wall = 'lagoon'; OS.saveSettings(); OS.applyTheme(); return; }   // photo was deleted
        else $('wall').innerHTML = UI.WALLS[0].svg('wp');   // disk not mounted yet: show the default until boot
      } else { $('wall').innerHTML = w.svg('wp'); wallShown = w.id; }
    }
    scr.classList.toggle('themed', !!s.themed);
    scr.dataset.nav = s.nav === 'buttons' ? 'buttons' : 'gesture';
    $('dim').style.opacity = (((100 - s.bright) / 100) * 0.7).toFixed(2);
    if (shadeOpen) renderShade();
    renderStatus();
  };
  new MutationObserver(() => OS.applyTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => OS.applyTheme()); } catch (e) { /* old browser */ }

  /* ---------- status bar ---------- */
  function renderStatus() {
    const s = OS.settings, pct = Math.round(s.battery);
    let r = '';
    if (s.dnd) r += svg('dnd');
    if (s.bt) r += svg('bluetooth');
    if (s.airplane) r += svg('airplane');
    else { if (s.wifi) r += svg('wifi'); r += svg('signal'); }
    r += '<span class="sb-bat' + (pct < 15 && !s.charging ? ' low' : '') + (s.charging ? ' chg' : '') + '">' + (s.charging ? svg('bolt') : '') +
      '<span class="bt"><i style="width:' + pct + '%"></i></span><span>' + pct + '%</span></span>';
    $('sbIcons').innerHTML = r;
    const unseen = [];
    OS.notes.forEach(n => { if (!n.seen && !unseen.includes(n.icon) && unseen.length < 3) unseen.push(n.icon); });
    $('sbNotes').innerHTML = mode === 'lock' ? '' : unseen.map(svg).join('');
    $('sbCpu').innerHTML = s.devCpu ? K.Proc.cpuHist.slice(-8).map(v => '<i style="height:' + Math.max(2, (v / 100) * 12) + 'px"></i>').join('') : '';
    document.querySelector('.cam').style.boxShadow = s.torch ? '0 0 0 2px #fff, 0 0 18px 6px rgba(255,255,230,.8)' : '';
  }

  /* ---------- apps + home ---------- */
  OS.register = def => {
    OS.apps[def.id] = def;
    OS.order.push(def.id);
    if (def.store) K.PM.register(Object.assign({ id: def.id, pkg: def.proc, name: def.name, icon: def.icon, color: def.color }, def.store));
  };
  OS.installed = id => K.PM.isInstalled(id);
  K.net = () => OS.settings.wifi && !OS.settings.airplane;
  const iconHtml = def => '<span class="ic" style="--c:' + def.color + '">' + svg(def.icon) + '</span>';
  OS.iconHtml = iconHtml;
  const DOCK = ['store', 'camera', 'files', 'terminal'];
  const GRID = ['taskmgr', 'schedlab', 'memlab', 'sync', 'deadlock', 'disk', 'notes', 'clock', 'settings', 'photos', 'calc'];
  const appBtn = id => {
    const d = OS.apps[id];
    return d && OS.installed(id) ? '<button class="app-ic" data-launch="' + id + '" aria-label="' + esc(d.name) + '">' + iconHtml(d) + '<span>' + esc(d.short || d.name) + '</span></button>' : '';
  };

  OS.renderHome = () => {
    const extra = K.FS.stat('/') ? K.PM.installed().slice(-1) : [];   // the newest installed app gets the last home slot
    $('grid').innerHTML = GRID.concat(extra).map(appBtn).join('');
    $('dock').innerHTML = DOCK.map(appBtn).join('');
    $('hsLogo').innerHTML = UI.logo(34, 'hsLg');
    $('hsApps').innerHTML = svg('apps');
    $('drSearchIcon').innerHTML = svg('search');
    $('brandLogo').innerHTML = UI.logo(64, 'brLg');
    $('shSettings').innerHTML = svg('settings');
    $('shPower').innerHTML = svg('power');
    $('brIcon').innerHTML = svg('brightness');
    $('lkFp').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS.fingerprint + '</svg>';
    $('aodFp').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS.fingerprint + '</svg>';
    $('lkTorch').innerHTML = svg('flashlight');
    $('lkDnd').innerHTML = svg('dnd');
    renderDrawer('');
  };

  function renderSysw() {
    const P = K.Proc, M = K.Mem, cpu = Math.round(P.cpuNow()), C = 2 * Math.PI * 26;
    $('sysw').innerHTML = '<span class="ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--surf-highest)" stroke-width="7"/>' +
      '<circle cx="32" cy="32" r="26" fill="none" stroke="var(--primary)" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + ((C * cpu) / 100).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg><b>' + cpu + '%</b></span>' +
      '<span class="rw"><span>Processes</span><b>' + P.table.size + '</b></span>' +
      '<span><span class="rw"><span>Memory</span><b>' + M.mb(M.usedFrames()) + ' MB</b></span><span class="bar2"><i style="width:' + ((M.usedFrames() / M.FRAMES) * 100).toFixed(1) + '%"></i></span></span>';
  }

  /* ---------- clock (every second) ---------- */
  function updateClock() {
    const d = new Date(), s = OS.settings;
    const h = String(d.getHours() % 12 || 12), m = two(d.getMinutes());
    $('sbTime').textContent = h + ':' + m;
    $('lkH').textContent = two(h);
    $('lkM').textContent = m;
    $('hH').textContent = two(h);
    $('hM').textContent = m;
    $('aodClock').textContent = h + ':' + m;
    const long = d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
    $('lkDate').textContent = long;
    $('aodDate').textContent = long;
    $('hDate').textContent = d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    $('hGlance').innerHTML = svg(s.charging ? 'bolt' : 'battery') + Math.round(s.battery) + '%' + ' · ' + (s.airplane ? 'Airplane mode' : s.wifi ? 'UHS-WiFi' : 'Offline');
    if (shadeOpen) { $('shTime').textContent = h + ':' + m; }
    if (OS.settings.timeout > 0 && ['home', 'drawer', 'app', 'recents', 'lock'].includes(mode) && !dlgOpen && Date.now() - lastActive > OS.settings.timeout * 1000) OS.screenOff();
    if (mode === 'lock' && $('lock').classList.contains('pin') && lockoutUntil) renderBouncer();
  }
  OS.startClock = () => { updateClock(); setInterval(updateClock, 1000); };

  /* ---------- app drawer + search ---------- */
  function findFiles(q) {
    const out = [];
    const walk = (p, depth) => {
      if (depth > 6 || out.length >= 8) return;
      let list;
      try { list = K.FS.ls(p); } catch (e) { return; }
      for (const x of list) {
        if (x.virtual) continue;
        if (x.name.toLowerCase().includes(q)) out.push(x);
        if (x.type === 'dir') walk(x.path, depth + 1);
        if (out.length >= 8) return;
      }
    };
    walk(K.FS.HOME, 0);
    if (out.length < 8) walk('/etc', 0);
    return out;
  }
  function renderDrawer(q) {
    q = (q || '').trim().toLowerCase();
    const apps = Object.values(OS.apps).filter(a => OS.installed(a.id) && (!q || a.name.toLowerCase().includes(q) || (a.short || '').toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
    let html = (q ? '<div class="dr-sec">Apps</div>' : '') + (apps.length ? '<div class="grid">' + apps.map(a => appBtn(a.id)).join('') + '</div>' : '<p class="empty">No apps match</p>');
    if (q) {
      const files = K.FS.stat('/') ? findFiles(q) : [];
      html += '<div class="dr-sec">Files</div>' + (files.length ? files.map(f => '<button class="dr-file" data-file="' + esc(f.path) + '" data-type="' + f.type + '"><span class="fic ' + f.type + '">' +
        svg(f.type === 'dir' ? 'folder' : 'file') + '</span><span>' + esc(f.name) + '<small>' + esc(f.path) + '</small></span></button>').join('') : '<p class="empty">No files match</p>');
    }
    $('drBody').innerHTML = html;
  }
  function openDrawer(focusSearch) {
    if (mode !== 'home') return;
    $('drQ').value = '';
    renderDrawer('');
    setMode('drawer');
    if (focusSearch) setTimeout(() => $('drQ').focus({ preventScroll: true }), 260);
  }
  function closeDrawer() { $('drQ').blur(); setMode('home'); }

  /* ---------- window manager ---------- */
  const launcherPid = () => { for (const p of K.Proc.table.values()) if (p.name === 'launcher') return p.pid; return 1; };

  OS.launch = (id, args, fromEl) => {
    const def = OS.apps[id];
    if (!def) return;
    if (mode !== 'boot' && mode !== 'off' && !OS.installed(id)) { OS.toast(def.name + ' is not installed. Get it from Store.', 'bag'); return; }
    if (mode === 'boot' || mode === 'off' || mode === 'panic') { pendingLaunch = { id, args }; return; }
    if (mode === 'aod' || mode === 'lock') { pendingLaunch = { id, args }; if (mode === 'aod') lock(); requestUnlock(); return; }
    closeShade();
    let w = OS.wins.get(id);
    if (!w) {
      const p = K.sys('spawn', { name: def.proc, app: id, pages: def.pages || 2, io: 0.35, prio: 5, ppid: launcherPid() });
      if (!p) { OS.toast('Not enough memory to open ' + def.name, 'memory'); return; }
      const el = document.createElement('section');
      el.className = 'win';
      el.setAttribute('aria-label', def.name);
      el.innerHTML = '<header class="appbar"><button class="icb nb" hidden aria-label="Navigate up">' + svg('back') + '</button><span class="ttl">' + esc(def.name) +
        '</span><span class="acts"></span></header><div class="body"></div>';
      $('apps').append(el);
      const body = el.querySelector('.body'), bar = el.querySelector('.appbar'), nb = el.querySelector('.nb');
      body.addEventListener('scroll', () => bar.classList.toggle('lifted', body.scrollTop > 4), { passive: true });
      nb.addEventListener('click', () => OS.back());
      w = { id, def, el, p, inst: {}, used: Date.now() };
      OS.wins.set(id, w);
      const ctx = {
        id, pid: p.pid, win: el, body, bar: el.querySelector('.acts'), args: args || {},
        title: t => { el.querySelector('.ttl').textContent = t; },
        back: show => { nb.hidden = !show; bar.classList.toggle('nav', !!show); },
      };
      try { w.inst = def.mount(ctx) || {}; }
      catch (e) { console.error(e); OS.toast(def.name + ' crashed: ' + e.message, 'warn'); K.sys('kill', p.pid, 'SIGSEGV'); return; }
      if (!reduce) {
        el.insertAdjacentHTML('beforeend', '<div class="splash">' + iconHtml(def) + '</div>');
        const sp = el.lastElementChild;
        setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 300); }, 380);
      }
    } else if (args && w.inst.onArgs) w.inst.onArgs(args);
    focus(w, fromEl);
  };

  function animateOpen(el, fromEl) {
    if (reduce || !el.animate) return;
    const box = $('apps').getBoundingClientRect();
    if (fromEl && fromEl.getBoundingClientRect) {
      const r = fromEl.getBoundingClientRect();
      if (r.width) {
        el.animate([
          { clipPath: 'inset(' + (r.top - box.top) + 'px ' + (box.right - r.right) + 'px ' + (box.bottom - r.bottom) + 'px ' + (r.left - box.left) + 'px round ' + r.width / 2 + 'px)' },
          { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
        ], { duration: 400, easing: 'cubic-bezier(.2,0,0,1)' });
        return;
      }
    }
    el.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,0,0,1)' });
  }
  function animateClose(el, toEl, done) {
    if (reduce || !el.animate) { done(); return; }
    const box = $('apps').getBoundingClientRect();
    const r = toEl && toEl.getBoundingClientRect ? toEl.getBoundingClientRect() : null;
    const a = r && r.width
      ? el.animate([{ clipPath: 'inset(0px 0px 0px 0px round 32px)' },
        { clipPath: 'inset(' + (r.top - box.top) + 'px ' + (box.right - r.right) + 'px ' + (box.bottom - r.bottom) + 'px ' + (r.left - box.left) + 'px round ' + r.width / 2 + 'px)', opacity: 0.4 }],
      { duration: 320, easing: 'cubic-bezier(.3,0,.8,.15)' })
      : el.animate([{ transform: 'none' }, { transform: 'scale(.9)', opacity: 0 }], { duration: 220 });
    a.onfinish = done;
    a.oncancel = done;
  }

  function focus(w, fromEl) {
    const prev = OS.fg;
    if (prev && prev !== w) { prev.el.classList.remove('on'); if (prev.inst.onPause) prev.inst.onPause(); }
    OS.fg = w;
    w.used = Date.now();
    w.el.style.transform = '';
    w.el.style.borderRadius = '';
    scr.classList.toggle('immersive', !!w.def.immersive);
    setMode('app');
    w.el.classList.add('on');
    K.Proc.setForeground(w.p.pid);
    if (w.inst.onResume) w.inst.onResume();
    if (w.inst.onTick) w.inst.onTick();
    animateOpen(w.el, fromEl);
  }

  OS.home = () => {
    closeShade();
    if (!isUp()) return;
    if (mode === 'drawer') { closeDrawer(); return; }
    const w = OS.fg;
    OS.fg = null;
    K.Proc.setForeground(launcherPid());
    setMode('home');
    renderSysw();
    if (w) {
      if (w.inst.onPause) w.inst.onPause();
      const icon = document.querySelector('#home [data-launch="' + w.id + '"] .ic');
      animateClose(w.el, icon, () => { if (OS.fg !== w) { w.el.classList.remove('on'); w.el.style.transform = ''; w.el.style.borderRadius = ''; } });
    }
  };

  OS.back = () => {
    if (dlgOpen) { closeDialog(dlgKind === 'confirm' ? false : null); return; }
    if (shadeOpen) { closeShade(); return; }
    if (mode === 'lock' && $('lock').classList.contains('pin')) { hideBouncer(); return; }
    if (mode === 'drawer') { closeDrawer(); return; }
    if (mode === 'recents') { if (OS.fg) focus(OS.fg); else OS.home(); return; }
    if (mode === 'app' && OS.fg) {
      if (OS.fg.inst.onBack && OS.fg.inst.onBack()) return;
      OS.home();
    }
  };

  /* ---------- recent apps (live snapshots) ---------- */
  OS.recents = () => {
    if (!isUp()) return;
    if (mode === 'recents') { OS.back(); return; }
    closeShade();
    setMode('recents');
    renderRecents();
  };
  function renderRecents() {
    const list = $('rcList');
    const ws = [...OS.wins.values()].sort((a, b) => b.used - a.used);
    $('rcClear').hidden = !ws.length;
    if (!ws.length) { list.innerHTML = '<p class="rc-empty">No recent items</p>'; return; }
    const box = $('apps').getBoundingClientRect();
    const W = box.width, H = box.height;
    list.innerHTML = ws.map(w => '<div class="rc-card" data-rc="' + w.id + '"><div class="rc-top">' + iconHtml(w.def) + esc(w.def.name) +
      '</div><div class="rc-shot" style="--ar:' + (W / H).toFixed(4) + '" role="button" tabindex="0" aria-label="Open ' + esc(w.def.name) + '"><div class="rc-clone" style="width:' + W + 'px;height:' + H + 'px"></div></div></div>').join('');
    list.querySelectorAll('.rc-card').forEach(card => {
      const w = OS.wins.get(card.dataset.rc);
      const host = card.querySelector('.rc-clone');
      const c = w.el.cloneNode(true);
      c.classList.add('on');
      c.removeAttribute('style');
      c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      c.querySelectorAll('.splash').forEach(n => n.remove());
      host.appendChild(c);
      host.setAttribute('aria-hidden', 'true');
      host.inert = true;
      host.style.transform = 'scale(' + (card.querySelector('.rc-shot').clientWidth / W) + ')';
      const ob = w.el.querySelector('.body'), cb = c.querySelector('.body');
      if (ob && cb) cb.scrollTop = ob.scrollTop;
    });
    list.scrollLeft = 0;
  }
  function closeCard(card) {
    const w = OS.wins.get(card.dataset.rc);
    card.style.transform = 'translateY(-120%)';
    card.style.opacity = '0';
    setTimeout(() => { if (w) K.sys('exit', w.p.pid); if (mode === 'recents') renderRecents(); }, 200);
  }

  K.on('proc', e => {
    if (e.type !== 'exit' || !e.p.app) return;
    const w = OS.wins.get(e.p.app);
    if (!w || w.p.pid !== e.p.pid) return;
    try { if (w.inst.unmount) w.inst.unmount(); } catch (er) { console.error(er); }
    w.el.remove();
    OS.wins.delete(e.p.app);
    if (OS.fg === w) {
      OS.fg = null;
      if (mode === 'app') { setMode('home'); K.Proc.setForeground(launcherPid()); renderSysw(); }
    }
    if (e.p.why !== 'closed') OS.toast(w.def.name + ' was stopped (' + e.p.why + ')', 'warn');
  });

  function closeAllWindows() {
    for (const w of OS.wins.values()) {
      try { if (w.inst.unmount) w.inst.unmount(); } catch (e) { console.error(e); }
      w.el.remove();
    }
    OS.wins.clear();
    OS.fg = null;
  }

  /* ---------- toasts + notifications ---------- */
  OS.toast = (msg, icon) => {
    const box = $('toasts');
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = (icon ? svg(icon) : '') + '<span></span>';
    t.lastChild.textContent = msg;
    box.append(t);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => t.remove(), 2800);
  };

  let noteSeq = 0, hunTimer = 0;
  const noteHtml = n => '<div class="ntf" data-note="' + n.id + '"><span class="ic" style="--c:' + n.color + '">' + svg(n.icon) + '</span><b>' + esc(n.title) +
    '<time>' + OS.when(n.at) + '</time></b><p>' + esc(n.body) + '</p></div>';
  OS.notify = (title, body, icon, color) => {
    const n = { id: ++noteSeq, title, body, icon: icon || 'bell', color: color || '#5f6368', at: Date.now(), seen: shadeOpen };
    OS.notes.unshift(n);
    if (OS.notes.length > 30) OS.notes.pop();
    renderStatus();
    if (shadeOpen) renderShade();
    else if (!OS.settings.dnd && isUp()) {
      $('hun').innerHTML = noteHtml(n);
      $('hun').classList.add('on');
      clearTimeout(hunTimer);
      hunTimer = setTimeout(() => $('hun').classList.remove('on'), 3800);
    }
    if (mode === 'lock') renderLock();
    if (mode === 'aod') renderAod();
  };
  K.on('oom', v => OS.notify('Low memory', 'Killed ' + v.name + ' (PID ' + v.pid + ') to free ' + K.Mem.mb(v.pt.length) + ' MB', 'memory', '#e8710a'));
  K.on('proc', e => {
    if (e.type === 'exit' && e.p.why === 'finished' && !e.p.name.startsWith('pm-')) OS.notify('Job finished', e.p.name + ' (PID ' + e.p.pid + ') used ' + e.p.cpu + ' CPU ticks', 'monitor', '#00897b');
  });

  /* ---------- packages: launcher updates + notifications ---------- */
  K.on('pm', e => {
    const def = OS.apps[e.id];
    if (['installed', 'removed', 'reset'].includes(e.type)) {
      OS.renderHome();
      if (e.type !== 'installed') {
        // stop apps whose package is gone
        [...OS.wins.values()].forEach(w => { if (!OS.installed(w.id)) K.sys('kill', w.p.pid, 'SIGKILL'); });
      }
    }
    if (e.type === 'removing') { const w = OS.wins.get(e.id); if (w) K.sys('exit', w.p.pid); }
    if (e.type === 'installed' && def) OS.notify(def.name + ' installed', 'Open it from Store or from your apps', 'download', def.color);
    if (e.type === 'failed' && def) OS.notify("Couldn't install " + def.name, e.error, 'warn', '#ba1a1a');
  });

  /* ---------- runtime permissions (Android-style dialog) ---------- */
  const PERM_TEXT = { camera: ['camera', 'take pictures and record video'] };
  OS.requestPermission = async (appId, perm) => {
    const cur = K.sys('perm_check', appId, perm);
    const w = OS.wins.get(appId);
    if (cur === 'granted' || (w && w.once && w.once.includes(perm))) return true;
    if (cur === 'denied') return false;
    const def = OS.apps[appId], t = PERM_TEXT[perm] || [perm, 'use ' + perm];
    const k = await openDialog('menu', '<div class="dlg perm" role="dialog" aria-modal="true" aria-label="Permission request"><div class="dic">' + svg(t[0]) + '</div><h2>Allow <b>' + esc(def.name) + '</b> to ' + t[1] + '?</h2>' +
      '<div class="pbtns"><button data-m="allow">While using the app</button><button data-m="once">Only this time</button><button data-m="deny">Don’t allow</button></div></div>');
    if (k === 'allow') { K.sys('perm_set', appId, perm, 'granted'); return true; }
    if (k === 'once') { if (w) (w.once = w.once || []).push(perm); K.printk('pm: ' + appId + ' granted ' + perm + ' for this session'); return true; }
    if (k === 'deny') K.sys('perm_set', appId, perm, 'denied');
    return false;
  };

  /* ---------- quick settings ---------- */
  let shadeOpen = false;
  const POLICY_CYCLE = ['rr', 'fcfs', 'sjf', 'priority'];
  OS.toggle = k => {
    const s = OS.settings;
    s[k] = !s[k];
    if (k === 'airplane') K.printk('net: airplane mode ' + (s.airplane ? 'on, radios off' : 'off'));
    if (k === 'saver') { OS.saveSettings(); OS.applyClock(); return; }
    OS.saveSettings();
    renderStatus();
    if (shadeOpen) renderShade();
    if (mode === 'lock') renderLock();
  };
  const TILES = [
    { icon: () => (OS.settings.wifi && !OS.settings.airplane ? 'wifi' : 'wifiOff'), t: 'Internet', on: () => OS.settings.wifi && !OS.settings.airplane,
      sub: () => (OS.settings.airplane ? 'Airplane mode' : OS.settings.wifi ? 'UHS-WiFi' : 'Off'), act: () => OS.toggle('wifi') },
    { icon: () => 'bluetooth', t: 'Bluetooth', on: () => OS.settings.bt, sub: () => (OS.settings.bt ? 'On' : 'Off'), act: () => OS.toggle('bt') },
    { icon: () => 'flashlight', t: 'Flashlight', on: () => OS.settings.torch, sub: () => (OS.settings.torch ? 'On' : 'Off'), act: () => OS.toggle('torch') },
    { icon: () => 'airplane', t: 'Airplane mode', on: () => OS.settings.airplane, sub: () => (OS.settings.airplane ? 'On' : 'Off'), act: () => OS.toggle('airplane') },
    { icon: () => 'moon', t: 'Dark theme', on: () => scr.dataset.scheme === 'dark', sub: () => (OS.settings.theme === 'system' ? 'System' : scr.dataset.scheme === 'dark' ? 'On' : 'Off'),
      act: () => { OS.settings.theme = scr.dataset.scheme === 'dark' ? 'light' : 'dark'; OS.saveSettings(); OS.applyTheme(); } },
    { icon: () => 'saver', t: 'Battery saver', on: () => OS.settings.saver, sub: () => (OS.settings.saver ? 'Clock at half speed' : 'Off'), act: () => OS.toggle('saver') },
    { icon: () => 'dnd', t: 'Do not disturb', on: () => OS.settings.dnd, sub: () => (OS.settings.dnd ? 'On' : 'Off'), act: () => OS.toggle('dnd') },
    { icon: () => 'cpu', t: 'CPU scheduler', on: () => false, sub: () => K.Proc.POLICIES[K.Proc.policy],
      act: () => OS.setPolicy(POLICY_CYCLE[(POLICY_CYCLE.indexOf(K.Proc.policy) + 1) % POLICY_CYCLE.length]) },
  ];
  function renderShade() {
    const d = new Date();
    $('shTime').textContent = OS.clock(d);
    $('shDate').textContent = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
    const br = $('shBright');
    br.value = OS.settings.bright;
    br.style.setProperty('--v', ((OS.settings.bright - 15) / 85) * 100 + '%');
    $('qs').innerHTML = TILES.map((t, i) => '<button class="tile' + (t.on() ? ' on' : '') + '" data-tile="' + i + '" aria-pressed="' + t.on() + '"><span class="ti">' + svg(t.icon()) +
      '</span><span><b>' + t.t + '</b><small>' + esc(t.sub()) + '</small></span></button>').join('');
    $('shNotes').innerHTML = OS.notes.length
      ? '<div class="nh"><span>Notifications</span><button class="btn text sm" id="shClear" style="color:#fff">Clear all</button></div>' + OS.notes.map(noteHtml).join('')
      : '<p class="empty">No notifications</p>';
  }
  function openShade() {
    if (!isUp() && mode !== 'lock') return;
    shadeOpen = true;
    OS.notes.forEach(n => { n.seen = true; });
    $('hun').classList.remove('on');
    renderShade();
    $('shade').classList.add('on');
    renderStatus();
  }
  function closeShade() { if (!shadeOpen) return; shadeOpen = false; $('shade').classList.remove('on'); }
  OS.closeShade = closeShade;

  /* ---------- dialogs ---------- */
  let dlgResolve = null, dlgOpen = false, dlgKind = 'confirm';
  function closeDialog(v) {
    if (!dlgOpen && !dlgResolve) return;
    const L = $('dlg');
    L.className = 'dlg-layer';
    L.innerHTML = '';
    dlgOpen = false;
    const r = dlgResolve;
    dlgResolve = null;
    if (r) r(v);
  }
  function openDialog(kind, html, sheet) {
    if (dlgResolve) closeDialog(dlgKind === 'confirm' ? false : null);
    dlgKind = kind;
    dlgOpen = true;
    const L = $('dlg');
    L.className = 'dlg-layer on' + (sheet ? ' sheet' : '');
    L.innerHTML = html;
    return new Promise(res => { dlgResolve = res; });
  }
  OS.dialog = o => {
    const kind = o.input != null ? 'input' : 'confirm';
    const p = openDialog(kind, '<div class="dlg" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '">' + (o.icon ? '<div class="dic">' + svg(o.icon) + '</div>' : '') +
      '<h2>' + esc(o.title) + '</h2>' + (o.text ? '<p class="msg">' + esc(o.text) + '</p>' : '') + (o.html || '') +
      (o.input != null ? '<input class="in" id="dlgIn" autocomplete="off" spellcheck="false" type="' + (o.type || 'text') + '"' + (o.inputmode ? ' inputmode="' + o.inputmode + '"' : '') + ' aria-label="' + esc(o.title) + '">' : '') +
      '<div class="dlg-btns">' + (o.cancel === false ? '' : '<button class="btn text" data-d="no">' + esc(o.cancelText || 'Cancel') + '</button>') +
      '<button class="btn ' + (o.danger ? 'text" style="color:var(--bad)' : 'text') + '" data-d="ok">' + esc(o.ok || 'OK') + '</button></div></div>');
    const inp = $('dlgIn');
    if (inp) {
      inp.value = o.input;
      setTimeout(() => { inp.focus(); inp.select(); }, 30);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); closeDialog(inp.value); } });
    } else $('dlg').querySelector('[data-d=ok]').focus();
    return p;
  };
  OS.prompt = (title, value, text, opts) => OS.dialog(Object.assign({ title, text, input: value || '' }, opts || {}));
  OS.confirm = (title, text, ok, danger, icon) => OS.dialog({ title, text, ok, danger, icon }).then(v => v === true);
  OS.alert = (title, html) => OS.dialog({ title, html, cancel: false });
  OS.menu = (title, items) => openDialog('menu', '<div class="dlg" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><h2>' + esc(title) + '</h2>' +
    items.map(it => '<button class="menu-item' + (it.bad ? ' bad' : '') + '" data-m="' + it.k + '">' + (it.icon ? svg(it.icon) : '') + esc(it.t) + '</button>').join('') + '</div>', true);
  OS.powerMenu = async () => {
    closeShade();
    const k = await openDialog('menu', '<div class="dlg" role="dialog" aria-modal="true" aria-label="Power menu"><div class="pmenu">' +
      [['off', 'power', 'Power off'], ['restart', 'restart', 'Restart'], ['lock', 'lock', 'Lock']].map(b => '<button data-m="' + b[0] + '"><span>' + svg(b[1]) + '</span>' + b[2] + '</button>').join('') + '</div></div>');
    if (k === 'off') OS.shutdown();
    else if (k === 'restart') OS.reboot();
    else if (k === 'lock') OS.screenOff();
  };

  $('dlg').addEventListener('click', e => {
    const L = $('dlg');
    if (e.target === L) { closeDialog(dlgKind === 'confirm' ? false : null); return; }
    const b = e.target.closest('[data-d],[data-m]');
    if (!b) return;
    if (b.dataset.m) closeDialog(b.dataset.m);
    else if (b.dataset.d === 'ok') closeDialog(dlgKind === 'input' ? $('dlgIn').value : true);
    else closeDialog(dlgKind === 'confirm' ? false : null);
  });

  /* ---------- clock speed, policy ---------- */
  OS.applyClock = () => {
    K.setClock(OS.settings.clock * (OS.settings.saver ? 2 : 1));
    K.printk('timer: ' + K.tickMs + ' ms per tick' + (OS.settings.saver ? ' (battery saver)' : ''));
    renderStatus();
    if (shadeOpen) renderShade();
  };
  OS.setPolicy = (policy, quantum) => {
    K.sys('sched_setscheduler', policy, quantum);
    OS.settings.policy = policy;
    OS.settings.quantum = K.Proc.quantum;
    OS.saveSettings();
    if (shadeOpen) renderShade();
  };

  /* ---------- battery (power management) ---------- */
  let lowWarned = false;
  function battery() {
    const s = OS.settings;
    const screenOff = mode === 'aod' || mode === 'off';
    if (s.charging) {
      s.battery = Math.min(100, s.battery + 0.08);
      if (s.battery >= 100) { s.charging = false; OS.notify('Battery full', 'Charger disconnected', 'battery', '#2e7d32'); }
    } else {
      s.battery = Math.max(1, s.battery - (0.004 * K.Proc.cpuNow()) / 100 - (screenOff ? 0.0003 : 0.001) - (s.torch ? 0.002 : 0));
      if (s.battery < 15 && !lowWarned) { lowWarned = true; OS.notify('Battery low', Math.round(s.battery) + '% left. Turn on Battery saver to slow the clock.', 'battery', '#ba1a1a'); }
      if (s.battery <= 5) { s.charging = true; lowWarned = false; OS.notify('Charging', 'Charger connected', 'bolt', '#2e7d32'); }
    }
    if (K.ticks % 25 === 0) store.set('uhsos.settings', s);
  }

  /* ---------- boot, shutdown, reboot ---------- */
  let pinRequired = true;
  OS.boot = () => {
    clearTimeout(bootTimer);
    closeAllWindows();
    closeShade();
    closeDialog(null);
    hideBouncer();
    setMode('boot');
    $('bootLogo').innerHTML = UI.logo(92, 'btLg' + Date.now());
    const logEl = $('bootLog');
    logEl.textContent = '';
    K.stop();
    K.resetCounters();
    K.Mem.configure(OS.settings.swap);
    K.Mem.reset();
    K.Proc.reset();
    K.Proc.policy = OS.settings.policy;
    K.Proc.quantum = OS.settings.quantum;
    K.tickMs = OS.settings.clock * (OS.settings.saver ? 2 : 1);
    pinRequired = true;
    const t0 = performance.now();
    const off = K.on('printk', l => {
      const d = document.createElement('div');
      d.className = l.level === 'warn' ? 'w' : l.level === 'err' ? 'e' : '';
      d.textContent = '[' + ((performance.now() - t0) / 1000).toFixed(4).padStart(9) + '] ' + l.msg;
      logEl.append(d);
      while (logEl.children.length > 12) logEl.firstChild.remove();
    });
    const M = K.Mem;
    const steps = [
      () => K.printk('UHS Boot 2.0: verified boot OK, loading kernel'),
      () => K.printk('Booting ' + K.release + ' on UHS virtual CPU (1 core)'),
      () => K.printk('Memory: ' + M.FRAMES + ' frames x ' + M.FRAME_MB + ' MB = ' + M.mb(M.FRAMES) / 1024 + ' GB RAM, memory extension (swap) ' + (M.SWAP ? M.mb(M.SWAP) / 1024 + ' GB' : 'off')),
      () => K.printk('timer: IRQ 0 every ' + K.tickMs + ' ms'),
      () => {
        const df = K.FS.mount(OS.bootData && OS.bootData.fs);
        OS.bootData = null;
        K.printk('VFS: mounted root (uhsfs), ' + df.used + '/' + df.total + ' blocks in use');
        const pk = K.PM.installed();
        K.printk('pm: ' + Object.values(OS.apps).filter(a => !a.store).length + ' system and ' + pk.length + ' downloaded packages');
        OS.renderHome();
        OS.applyTheme();
      },
      () => K.printk('procfs: mounted on /proc'),
      () => K.printk('syscalls: ' + K.syscallNames().length + ' system calls in the table'),
      () => K.printk('sched: ' + K.Proc.POLICIES[K.Proc.policy] + (K.Proc.policy === 'rr' ? ', quantum ' + K.Proc.quantum + ' ticks' : '')),
      () => K.Proc.boot(),
      () => { K.start(); K.printk('init: boot completed, starting systemui'); },
    ];
    let i = 0;
    const next = () => {
      if (i < steps.length) { steps[i++](); bootTimer = setTimeout(next, 170); return; }
      off();
      bootTimer = setTimeout(() => { lock(); }, 700);
    };
    bootTimer = setTimeout(next, 500);
  };

  OS.shutdown = then => {
    clearTimeout(bootTimer);
    closeShade();
    closeDialog(null);
    hideBouncer();
    const names = K.Proc.list().filter(p => p.pid !== 1).reverse().map(p => p.name + ' (' + p.pid + ')');
    closeAllWindows();
    setMode('off');
    $('offHint').hidden = true;
    const out = $('offLog');
    out.textContent = '';
    const df = K.FS.df();
    const lines = [then ? 'Restarting...' : 'Shutting down...', 'Stopping user interface', 'Sending SIGTERM to all processes']
      .concat(names.slice(0, 8).map(n => '  stopped ' + n))
      .concat(['Syncing file system: ' + df.used + ' blocks on disk', 'Unmounting /proc', 'Unmounting / (uhsfs)', then ? 'reboot: Restarting system' : 'reboot: Power down']);
    K.stop();
    K.printk('shutdown: ' + (then ? 'restart' : 'power off'));
    let i = 0;
    const tick = () => {
      if (i < lines.length) { out.textContent += lines[i++] + '\n'; bootTimer = setTimeout(tick, 110); return; }
      K.Proc.reset();
      K.Mem.reset();
      bootTimer = setTimeout(() => {
        out.textContent = '';
        if (then) then();
        else $('offHint').hidden = false;
      }, 500);
    };
    tick();
  };
  OS.reboot = () => OS.shutdown(() => OS.boot());

  /* ---------- lock screen, fingerprint, PIN ---------- */
  OS.hashPin = pin => {
    let h = 2166136261;
    const s = 'uhs-os/' + pin;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16);
  };
  function renderLock() {
    const s = OS.settings;
    $('lkTorch').classList.toggle('on', !!s.torch);
    $('lkDnd').classList.toggle('on', !!s.dnd);
    $('lkNotes').innerHTML = OS.notes.slice(0, 3).map(n => '<div><span class="ic" style="--c:' + n.color + '">' + svg(n.icon) + '</span><span><b>' + esc(n.title) + '</b> · ' + esc(n.body) + '</span></div>').join('');
    $('lkHint').textContent = s.pinHash ? (pinRequired ? 'PIN required after restart' : 'Swipe up or touch and hold') : 'Swipe up to open';
  }
  function lock() {
    hideBouncer();
    $('hun').classList.remove('on');
    setMode('lock');
    renderLock();
    try { $('lock').focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  function unlock() {
    if (mode !== 'lock') return;
    hideBouncer();
    vibrate(12);
    if (OS.fg) focus(OS.fg);
    else { setMode('home'); K.Proc.setForeground(launcherPid()); renderSysw(); }
    if (pendingLaunch) { const p = pendingLaunch; pendingLaunch = null; OS.launch(p.id, p.args); }
  }
  function requestUnlock() {
    if (mode !== 'lock') return;
    if (OS.settings.pinHash) showBouncer(); else unlock();
  }
  OS.lock = lock;
  OS.unlock = requestUnlock;

  let pinBuf = '', attempts = 0, lockoutUntil = 0, bnMsg = '';
  function showBouncer() {
    pinBuf = '';
    bnMsg = pinRequired ? 'Your PIN is required after a restart' : '';
    $('lock').classList.add('pin');
    $('bnLock').innerHTML = svg('lock');
    $('bnKeys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(k =>
      '<button data-pin="' + k + '" class="' + (k === 'del' ? 'fn' : k === 'ok' ? 'ok' : '') + '" aria-label="' + (k === 'del' ? 'Delete' : k === 'ok' ? 'Enter' : k) + '">' + (k === 'del' ? svg('backspace') : k === 'ok' ? svg('check') : k) + '</button>').join('');
    renderBouncer();
  }
  function hideBouncer() { $('lock').classList.remove('pin'); pinBuf = ''; }
  function renderBouncer() {
    const locked = Date.now() < lockoutUntil;
    if (!locked && lockoutUntil) { lockoutUntil = 0; bnMsg = ''; }
    $('bnDots').innerHTML = pinBuf.split('').map(() => '<i></i>').join('');
    $('bnMsg').textContent = locked ? 'Too many attempts. Try again in ' + Math.ceil((lockoutUntil - Date.now()) / 1000) + ' s' : bnMsg;
    $('bnMsg').style.color = pinRequired && !locked && bnMsg && bnMsg.startsWith('Your') ? 'var(--on-surface-v)' : '';
    $('bnKeys').querySelectorAll('button').forEach(b => { b.disabled = locked; });
  }
  function pinKey(k) {
    if (Date.now() < lockoutUntil) return;
    if (k === 'del') pinBuf = pinBuf.slice(0, -1);
    else if (k === 'ok') { checkPin(); return; }
    else if (pinBuf.length < 12) pinBuf += k;
    bnMsg = '';
    renderBouncer();
  }
  function checkPin() {
    if (!pinBuf) return;
    if (OS.hashPin(pinBuf) === OS.settings.pinHash) {
      attempts = 0;
      pinRequired = false;
      K.printk('keyguard: unlocked with PIN');
      unlock();
      return;
    }
    attempts++;
    pinBuf = '';
    bnMsg = 'Wrong PIN';
    vibrate([30, 40, 30]);
    const dots = $('bnDots');
    dots.classList.remove('bad');
    void dots.offsetWidth;
    dots.classList.add('bad');
    if (attempts >= 5) { attempts = 0; lockoutUntil = Date.now() + 30000; K.printk('keyguard: 5 wrong PINs, input locked for 30 s', 'warn'); }
    renderBouncer();
  }
  OS.setPin = pin => {
    OS.settings.pinHash = pin ? OS.hashPin(pin) : '';
    pinRequired = false;
    OS.saveSettings();
    K.printk('keyguard: screen lock ' + (pin ? 'set to PIN' : 'removed'));
  };
  OS.checkPin = pin => OS.hashPin(pin) === OS.settings.pinHash;

  let fpTimer = 0;
  const fp = $('lkFp');
  fp.addEventListener('pointerdown', e => {
    e.stopPropagation();
    fp.classList.remove('ok', 'bad');
    void fp.offsetWidth;
    fp.classList.add('press');
    clearTimeout(fpTimer);
    fpTimer = setTimeout(() => {
      fp.classList.remove('press');
      if (OS.settings.pinHash && pinRequired) {
        fp.classList.add('bad');
        vibrate([30, 40, 30]);
        $('lkHint').textContent = 'PIN required after restart';
        setTimeout(showBouncer, 450);
        return;
      }
      fp.classList.add('ok');
      K.printk('keyguard: fingerprint matched');
      setTimeout(() => { fp.classList.remove('ok'); unlock(); }, 260);
    }, 600);
  });
  const fpCancel = () => {
    if (!fp.classList.contains('press')) return;
    clearTimeout(fpTimer);
    fp.classList.remove('press');
    $('lkHint').textContent = 'Touch and hold to unlock';
  };
  fp.addEventListener('pointerup', fpCancel);
  fp.addEventListener('pointerleave', fpCancel);
  fp.addEventListener('click', e => e.stopPropagation());

  let ly0 = null;
  $('lock').addEventListener('pointerdown', e => { if (!e.target.closest('button, .bouncer')) ly0 = e.clientY; });
  $('lock').addEventListener('pointerup', e => {
    if (ly0 == null) return;
    const dy = ly0 - e.clientY;
    ly0 = null;
    if (dy > 40 || Math.abs(dy) < 10) requestUnlock();
  });
  $('lock').addEventListener('keydown', e => {
    if ($('lock').classList.contains('pin')) {
      if (/^[0-9]$/.test(e.key)) pinKey(e.key);
      else if (e.key === 'Backspace') pinKey('del');
      else if (e.key === 'Enter') pinKey('ok');
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); requestUnlock(); }
  });
  $('bnKeys').addEventListener('click', e => { const b = e.target.closest('[data-pin]'); if (b) pinKey(b.dataset.pin); });
  $('lkTorch').addEventListener('click', e => { e.stopPropagation(); OS.toggle('torch'); });
  $('lkDnd').addEventListener('click', e => { e.stopPropagation(); OS.toggle('dnd'); });

  /* ---------- screen off / always-on display / power button ---------- */
  function renderAod() {
    const icons = [];
    OS.notes.forEach(n => { if (!icons.includes(n.icon) && icons.length < 4) icons.push(n.icon); });
    $('aodNotes').innerHTML = icons.map(svg).join('');
  }
  OS.screenOff = () => {
    if (!isUp() && mode !== 'lock') return;
    closeShade();
    closeDialog(null);
    hideBouncer();
    setMode('aod');
    renderAod();
    K.printk('display: screen off (always-on display)');
  };
  OS.power = () => {
    lastActive = Date.now();
    if (mode === 'off') { if (!$('offHint').hidden) OS.boot(); }
    else if (mode === 'aod') lock();
    else if (mode === 'boot' || mode === 'panic') return;
    else OS.screenOff();
  };
  $('hwPower').addEventListener('click', () => OS.power());
  $('aod').addEventListener('click', () => { if (mode === 'aod') lock(); });
  $('off').addEventListener('click', () => { if (mode === 'off' && !$('offHint').hidden) OS.boot(); });

  /* ---------- kernel panic ---------- */
  K.on('panic', msg => {
    closeShade();
    closeDialog(null);
    const P = K.Proc, M = K.Mem;
    $('panic').innerHTML = '<b>Kernel panic - not syncing: ' + esc(msg) + '</b>\n\nCPU: 0  PID: ' + K.current + '  ticks: ' + K.ticks + '  uptime: ' + K.uptime() +
      '\nprocesses: ' + P.table.size + '  RAM used: ' + M.mb(M.usedFrames()) + ' MB  swap used: ' + M.mb(M.usedSwap()) + ' MB' +
      '\n\nCall trace:\n  panic+0x0\n  do_exit+0x5a\n  sys_kill+0x1c\n  syscall_trap+0x10\n\ninit (pid 1) is the parent of every process; without it\norphans cannot be reaped and the system cannot continue.\n\n---[ end Kernel panic ]---\nRebooting in 4 seconds...';
    setMode('panic');
    clearTimeout(bootTimer);
    bootTimer = setTimeout(() => { closeAllWindows(); OS.boot(); }, 4000);
  });

  /* ---------- per-tick UI ---------- */
  K.on('tick', () => {
    battery();
    renderStatus();
    if (OS.busy) return;
    if (mode === 'home') renderSysw();
    else if (mode === 'app' && OS.fg && OS.fg.inst.onTick) {
      try { OS.fg.inst.onTick(); } catch (e) { console.error(e); }
    }
  });

  /* ---------- gestures ---------- */
  let g = null;
  function suppressClick() {
    const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
    addEventListener('click', stop, true);
    setTimeout(() => removeEventListener('click', stop, true), 350);
  }
  function resetWin(el) { if (el) { el.style.transform = ''; el.style.borderRadius = ''; } }

  scr.addEventListener('pointerdown', e => {
    lastActive = Date.now();
    K.interrupt('touch', 'screen');
    OS.busy = true;
    if (e.button !== 0) return;
    const r = scr.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top, t = e.target;
    let kind = null;
    if (dlgOpen) kind = null;
    else if (t.closest('#gbar')) kind = 'nav';
    else if (shadeOpen) kind = t.closest('input') ? null : 'shade';
    else if (y < 36 && (isUp() || mode === 'lock') && !$('lock').classList.contains('pin')) kind = 'pull';
    else if (scr.dataset.nav === 'gesture' && (x < 20 || x > r.width - 20) && (mode === 'app' || mode === 'drawer')) kind = 'back';
    else if (mode === 'home' && !t.closest('input')) kind = 'home';
    else if (mode === 'drawer' && $('drBody').scrollTop <= 0 && !t.closest('input')) kind = 'drawer';
    else if (mode === 'recents' && t.closest('.rc-card')) kind = 'card';
    if (!kind) return;
    g = { kind, x0: x, y0: y, px: x, py: y, t0: performance.now(), last: performance.now(), id: e.pointerId, moved: false, dx: 0, dy: 0, r, card: t.closest('.rc-card'), sl: $('rcList').scrollLeft };
  }, true);

  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const x = e.clientX - g.r.left, y = e.clientY - g.r.top, now = performance.now();
    g.dx = x - g.x0;
    g.dy = y - g.y0;
    if (Math.abs(x - g.px) + Math.abs(y - g.py) > 2) g.last = now;
    g.px = x;
    g.py = y;
    if (!g.moved && Math.hypot(g.dx, g.dy) > 10) { g.moved = true; suppressClick(); }
    if (!g.moved) return;
    if (g.kind === 'nav') {
      const w = mode === 'app' && OS.fg ? OS.fg.el : null;
      const up = Math.max(0, -g.dy);
      if (w) { w.style.transform = 'translate(' + (g.dx * 0.25).toFixed(1) + 'px,' + (-up * 0.3).toFixed(1) + 'px) scale(' + (1 - Math.min(up, 320) / 1000).toFixed(3) + ')'; w.style.borderRadius = Math.min(up / 3, 34) + 'px'; }
    } else if (g.kind === 'back') {
      const left = g.x0 < 40, d = left ? g.dx : -g.dx, a = $('backArrow');
      a.classList.toggle('r', !left);
      a.style.top = y + 'px';
      a.style.width = Math.max(0, Math.min(d, 110)) * 0.6 + 'px';
      a.classList.toggle('on', d > 70);
    } else if (g.kind === 'pull') { if (g.dy > 30) { openShade(); g = null; } }
    else if (g.kind === 'home') { if (g.dy < -50 && Math.abs(g.dy) > Math.abs(g.dx)) { openDrawer(false); g = null; } else if (g.dy > 50 && Math.abs(g.dy) > Math.abs(g.dx)) { openShade(); g = null; } }
    else if (g.kind === 'drawer') { if (g.dy > 70) { closeDrawer(); g = null; } }
    else if (g.kind === 'shade') { if (g.dy < -60) { closeShade(); g = null; } }
    else if (g.kind === 'card') {
      if (Math.abs(g.dy) > Math.abs(g.dx) && g.dy < 0) { g.card.style.transform = 'translateY(' + g.dy + 'px)'; g.card.style.opacity = String(1 + g.dy / 400); }
      else if (e.pointerType === 'mouse') $('rcList').scrollLeft = g.sl - g.dx;
    }
  });

  const endGesture = e => {
    OS.busy = false;
    if (!g || (e && e.pointerId !== g.id)) return;
    const G = g;
    g = null;
    if (G.kind === 'nav') {
      const w = mode === 'app' && OS.fg ? OS.fg.el : null;
      const held = performance.now() - G.last > 220;
      resetWin(w);
      if (!G.moved) OS.home();
      else if (-G.dy > 40 && Math.abs(G.dx) < -G.dy) { if (held && -G.dy > 60) OS.recents(); else OS.home(); }
      else if (Math.abs(G.dx) > 80) quickSwitch();
    } else if (G.kind === 'back') {
      const d = G.x0 < 40 ? G.dx : -G.dx, a = $('backArrow');
      a.style.width = '0';
      a.classList.remove('on');
      if (d > 70) OS.back();
    } else if (G.kind === 'card' && G.card) {
      if (G.dy < -110 && Math.abs(G.dy) > Math.abs(G.dx)) closeCard(G.card);
      else { G.card.style.transform = ''; G.card.style.opacity = ''; }
    }
  };
  addEventListener('pointerup', endGesture);
  addEventListener('pointercancel', e => { if (g && g.kind === 'nav') resetWin(OS.fg && OS.fg.el); endGesture(e); });

  function quickSwitch() {
    const ws = [...OS.wins.values()].sort((a, b) => b.used - a.used);
    const target = mode === 'app' ? ws[1] : ws[0];
    if (target) focus(target);
  }

  addEventListener('keydown', e => {
    lastActive = Date.now();
    K.interrupt('keyboard', e.key);
    if (e.key === 'Escape') { e.preventDefault(); if (mode === 'aod') lock(); else OS.back(); }
  }, true);

  /* ---------- clicks ---------- */
  $('navbar').addEventListener('click', e => {
    const b = e.target.closest('[data-nav]');
    if (!b) return;
    if (b.dataset.nav === 'back') OS.back();
    else if (b.dataset.nav === 'home') OS.home();
    else OS.recents();
  });
  $('gbar').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); OS.home(); } });
  $('home').addEventListener('click', e => {
    const b = e.target.closest('[data-launch]');
    if (b) OS.launch(b.dataset.launch, null, b.querySelector('.ic'));
    else if (e.target.closest('#sysw')) OS.launch('taskmgr', null, $('sysw'));
    else if (e.target.closest('#hsearch')) openDrawer(true);
  });
  $('drawer').addEventListener('click', e => {
    const b = e.target.closest('[data-launch],[data-file]');
    if (!b) return;
    if (b.dataset.launch) OS.launch(b.dataset.launch, null, b.querySelector('.ic'));
    else if (b.dataset.type === 'dir') OS.launch('files', { path: b.dataset.file });
    else OS.launch('notes', { path: b.dataset.file });
  });
  $('drQ').addEventListener('input', e => renderDrawer(e.target.value));
  $('drQ').addEventListener('keydown', e => {
    if (e.key === 'Enter') { const first = $('drBody').querySelector('[data-launch],[data-file]'); if (first) first.click(); }
  });
  $('status').addEventListener('click', () => { if (shadeOpen) closeShade(); else openShade(); });
  $('shade').addEventListener('click', e => {
    const t = e.target.closest('[data-tile]');
    if (t) { TILES[+t.dataset.tile].act(); if (shadeOpen) renderShade(); return; }
    if (e.target.id === 'shClear') { OS.notes = []; renderShade(); renderStatus(); return; }
    const n = e.target.closest('[data-note]');
    if (n) { OS.notes = OS.notes.filter(x => x.id !== +n.dataset.note); renderShade(); return; }
    if (e.target.closest('#shSettings')) { closeShade(); if (mode === 'lock') { pendingLaunch = { id: 'settings' }; requestUnlock(); } else OS.launch('settings'); return; }
    if (e.target.closest('#shPower')) { OS.powerMenu(); return; }
    if (e.target === $('shade') || e.target.id === 'shNotes') closeShade();
  });
  $('shBright').addEventListener('input', e => {
    OS.settings.bright = +e.target.value;
    e.target.style.setProperty('--v', ((OS.settings.bright - 15) / 85) * 100 + '%');
    $('dim').style.opacity = (((100 - OS.settings.bright) / 100) * 0.7).toFixed(2);
  });
  $('shBright').addEventListener('change', () => OS.saveSettings());
  $('hun').addEventListener('click', () => { $('hun').classList.remove('on'); openShade(); });
  $('recents').addEventListener('click', e => {
    if (e.target.id === 'rcClear') { [...OS.wins.values()].forEach(w => K.sys('exit', w.p.pid)); OS.home(); return; }
    const shot = e.target.closest('.rc-shot');
    if (shot) { const w = OS.wins.get(shot.closest('.rc-card').dataset.rc); if (w) focus(w, shot); return; }
    if (e.target === $('recents') || e.target === $('rcList')) OS.home();
  });
  $('recents').addEventListener('keydown', e => {
    const shot = e.target.closest('.rc-shot');
    if (shot && e.key === 'Enter') { const w = OS.wins.get(shot.closest('.rc-card').dataset.rc); if (w) focus(w); }
  });
  document.querySelector('.intro').addEventListener('click', e => {
    const b = e.target.closest('[data-open]');
    if (b) OS.launch(b.dataset.open);
  });

  // installed app (PWA): the phone's own back button goes to OS.back()
  try {
    if (matchMedia('(display-mode: standalone)').matches) {
      history.pushState({ os: 1 }, '');
      addEventListener('popstate', () => { OS.back(); history.pushState({ os: 1 }, ''); });
    }
  } catch (e) { /* not available */ }
})();
