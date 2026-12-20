/* Notes: a text editor whose notes are real files in /home/user/Documents.
 * Saving goes through the write system call, which allocates disk blocks. */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;

  OS.register({
    id: 'notes', name: 'Notes', proc: 'com.uhs.notes', pages: 2, icon: 'note', color: '#f9ab00',
    mount(ctx) {
      const F = K.FS;
      const DIR = F.HOME + '/Documents';
      let view = 'list', path = null, dirty = false, ro = false;

      function writable(s) {
        if (!s || s.virtual) return false;
        if (F.user === 'root') return true;
        return s.owner === F.user ? s.mode[1] === 'w' : s.mode[7] === 'w';
      }

      function list() {
        view = 'list';
        ctx.title('Notes');
        ctx.back(false);
        ctx.bar.innerHTML = '';
        let items = [];
        try { items = K.sys('readdir', DIR).filter(i => i.type === 'file'); } catch (e) { OS.toast(e.message); }
        ctx.body.innerHTML = '<p class="lead">Notes are files in ' + esc(DIR) + '. Open any file from Files to edit it here.</p><div class="list">' +
          (items.length ? items.map(i => {
            let first = '';
            try { first = K.FS.read(i.path).split('\n').find(l => l.trim()) || ''; } catch (e) { first = ''; }
            return '<button class="li" data-path="' + esc(i.path) + '"><span class="fic file">' + svg('note') + '</span><span class="tx"><b>' + esc(i.name) + '</b><small>' +
              esc(first.slice(0, 60) || 'Empty') + '</small></span><small class="lead" style="margin:0">' + OS.when(i.mtime) + '</small></button>';
          }).join('') : '<p class="empty">No notes yet</p>') + '</div>' +
          '<button class="fab" data-new aria-label="New note">' + svg('plus') + '</button>';
      }

      function status(msg) { const s = ctx.body.querySelector('.st'); if (s) s.textContent = msg; }

      function edit(p, isNew) {
        view = 'edit';
        path = p;
        dirty = false;
        let text = '', s = null;
        if (!isNew) {
          try { text = K.sys('read', p); s = K.sys('stat', p); }
          catch (e) { OS.toast(e.message); list(); return; }
        }
        ro = !isNew && !writable(s);
        ctx.back(true);
        ctx.title(ro ? 'Read only' : isNew ? 'New note' : 'Edit note');
        ctx.bar.innerHTML = ro ? '' : '<button class="icb" data-save aria-label="Save">' + svg('check') + '</button><button class="icb" data-del aria-label="Delete">' + svg('trash') + '</button>';
        ctx.body.innerHTML = '<div class="ed"><input class="in" id="nt-name" aria-label="File name" autocomplete="off" spellcheck="false"' + (ro ? ' readonly' : '') + '>' +
          '<textarea class="in" id="nt-body" aria-label="Note text"' + (ro ? ' readonly' : '') + ' placeholder="Start typing"></textarea><div class="st"></div></div>';
        ctx.body.querySelector('#nt-name').value = F.basename(p);
        ctx.body.querySelector('#nt-body').value = text;
        status(ro ? 'You do not have write permission for this file (' + (s ? s.owner + ', ' + s.mode : 'virtual') + ').' :
          isNew ? 'Not saved yet' : 'Inode ' + s.ino + ' · ' + s.blocks.length + ' blocks · saved ' + OS.when(s.mtime));
        if (!ro) ctx.body.querySelector('#nt-body').focus();
      }

      function save(quiet) {
        if (view !== 'edit' || ro) return true;
        const name = ctx.body.querySelector('#nt-name').value.trim();
        const text = ctx.body.querySelector('#nt-body').value;
        if (!name || name.includes('/')) { OS.toast('Enter a file name without "/"'); return false; }
        const target = F.dirname(path) === '/' ? '/' + name : F.dirname(path) + '/' + name;
        try {
          if (target !== path && F.stat(path)) K.sys('rename', path, target);
          path = target;
          const blocks = K.sys('write', path, text);
          const s = K.sys('stat', path);
          dirty = false;
          ctx.title('Edit note');
          status('Saved · inode ' + s.ino + ' · ' + blocks + ' block' + (blocks === 1 ? '' : 's') + ' (' + OS.bytes(text.length) + ')');
          if (!quiet) OS.toast('Saved ' + name);
          return true;
        } catch (e) { OS.toast(e.message); return false; }
      }

      ctx.bar.addEventListener('click', async e => {
        if (e.target.closest('[data-save]')) save();
        else if (e.target.closest('[data-del]')) {
          if (!F.stat(path)) { list(); return; }
          if (await OS.confirm('Delete ' + F.basename(path) + '?', 'The file and its blocks will be freed.', 'Delete', true)) {
            try { K.sys('unlink', path); OS.toast('Deleted'); } catch (er) { OS.toast(er.message); }
            list();
          }
        }
      });
      ctx.body.addEventListener('click', e => {
        const b = e.target.closest('[data-path],[data-new]');
        if (!b) return;
        if (b.dataset.path) edit(b.dataset.path);
        else {
          let n = 1;
          while (F.stat(DIR + '/note-' + n + '.txt')) n++;
          edit(DIR + '/note-' + n + '.txt', true);
        }
      });
      ctx.body.addEventListener('input', () => { if (view === 'edit' && !dirty) { dirty = true; status('Edited · not saved'); } });
      ctx.body.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } });

      if (ctx.args && ctx.args.path) edit(ctx.args.path); else list();
      return {
        onArgs(a) { if (a.path) { if (dirty) save(true); edit(a.path); } },
        onBack() { if (view === 'edit') { if (dirty && !save(true)) return true; list(); return true; } return false; },
        onPause() { if (dirty) save(true); },
        unmount() { if (dirty) save(true); },
      };
    },
  });
})();
