/* Calendar: month view with events. Events are kept in a plain text file,
 * /home/user/Documents/calendar.txt, one per line: "YYYY-MM-DD HH:MM title".
 * Every change goes through the read and write system calls, so the file can
 * also be opened in Files, Notes or the Terminal (cat ~/Documents/calendar.txt). */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;
  const FILE = '/home/user/Documents/calendar.txt';
  const two = n => String(n).padStart(2, '0');
  const key = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  function load() {
    let text = '';
    try { text = K.sys('read', FILE); } catch (e) { return []; }
    return text.split('\n').map(l => l.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d|all-day) (.+)$/)).filter(Boolean).map(m => ({ day: m[1], time: m[2], title: m[3] }));
  }
  function save(list) {
    list.sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
    K.sys('write', FILE, list.map(e => e.day + ' ' + e.time + ' ' + e.title.replace(/\n/g, ' ')).join('\n') + (list.length ? '\n' : ''));
  }

  OS.register({
    id: 'calendar', name: 'Calendar', proc: 'com.uhs.calendar', pages: 2, icon: 'calendar', color: '#1a73e8',
    mount(ctx) {
      const today = new Date();
      let month = new Date(today.getFullYear(), today.getMonth(), 1), sel = key(today), events = load();
      ctx.bar.innerHTML = '<button class="icb" data-act="today" aria-label="Go to today">' + svg('calendar') + '</button>';

      function render() {
        events = load();
        const y = month.getFullYear(), m = month.getMonth();
        const first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
        const has = new Set(events.map(e => e.day));
        let cells = '';
        for (let i = 0; i < first; i++) cells += '<span></span>';
        for (let d = 1; d <= days; d++) {
          const k = y + '-' + two(m + 1) + '-' + two(d);
          cells += '<button data-day="' + k + '" class="' + (k === key(today) ? 'today ' : '') + (k === sel ? 'on ' : '') + (has.has(k) ? 'ev' : '') + '" aria-label="' + d + (has.has(k) ? ', has events' : '') + '">' + d + '</button>';
        }
        const dayList = events.filter(e => e.day === sel);
        const upcoming = events.filter(e => e.day >= key(today)).slice(0, 5);
        const selDate = new Date(sel + 'T00:00');
        ctx.body.innerHTML = '<div class="cal"><div class="cal-head"><button class="icb" data-mv="-1" aria-label="Previous month">' + svg('back') + '</button><b>' +
          month.toLocaleDateString([], { month: 'long', year: 'numeric' }) + '</b><button class="icb flip" data-mv="1" aria-label="Next month">' + svg('back') + '</button></div>' +
          '<div class="cal-grid">' + DAYS.map(d => '<i>' + d + '</i>').join('') + cells + '</div></div>' +
          '<div class="row sp cal-sel"><b>' + selDate.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + '</b><button class="btn sm" data-act="add">' + svg('plus') + 'Event</button></div>' +
          (dayList.length ? '<div class="sgroup">' + dayList.map(e => row(e, false)).join('') + '</div>' : '<p class="empty">No events on this day</p>') +
          '<p class="lbl">Upcoming</p>' + (upcoming.length ? '<div class="sgroup">' + upcoming.map(e => row(e, true)).join('') + '</div>' : '<p class="empty">Nothing planned</p>') +
          '<p class="lead">Saved in ' + FILE.replace(K.FS.HOME, '~') + ' (' + events.length + ' event' + (events.length === 1 ? '' : 's') + ').</p>';
      }
      const row = (e, showDay) => '<div class="sl" style="cursor:default"><span class="si" style="--c:#1a73e8">' + svg('calendar') + '</span><span class="tx"><b>' + esc(e.title) + '</b><small>' +
        (showDay ? new Date(e.day + 'T00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' : '') + (e.time === 'all-day' ? 'All day' : e.time) + '</small></span>' +
        '<button class="icb" data-del="' + esc(e.day + ' ' + e.time + ' ' + e.title) + '" aria-label="Delete ' + esc(e.title) + '">' + svg('trash') + '</button></div>';

      ctx.win.addEventListener('click', async e => {
        const t = e.target.closest('[data-day],[data-mv],[data-act],[data-del]');
        if (!t) return;
        const d = t.dataset;
        if (d.day) { sel = d.day; render(); }
        else if (d.mv) { month = new Date(month.getFullYear(), month.getMonth() + +d.mv, 1); render(); }
        else if (d.act === 'today') { month = new Date(today.getFullYear(), today.getMonth(), 1); sel = key(today); render(); }
        else if (d.act === 'add') {
          const title = await OS.prompt('New event', '', new Date(sel + 'T00:00').toDateString());
          if (!title || !title.trim()) return;
          let time = await OS.prompt('Time (HH:MM, or leave empty for all day)', '', '24-hour time, for example 14:30');
          if (time == null) return;
          time = time.trim();
          if (time && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)) { OS.toast('Use a time like 09:00 or 14:30', 'calendar'); return; }
          if (time.length === 4) time = '0' + time;
          try { const list = load(); list.push({ day: sel, time: time || 'all-day', title: title.trim().slice(0, 60) }); save(list); OS.toast('Event saved', 'calendar'); }
          catch (er) { OS.toast(er.message.replace(/^E[A-Z]+: /, ''), 'warn'); }
          render();
        } else if (d.del) {
          const list = load().filter(x => x.day + ' ' + x.time + ' ' + x.title !== d.del);
          try { save(list); OS.toast('Event deleted', 'trash'); } catch (er) { OS.toast(er.message, 'warn'); }
          render();
        }
      });
      render();
      return { onResume: render };
    },
  });
})();
