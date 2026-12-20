/* Photos: gallery of the image files in /home/user/Pictures (from Camera and Sketch).
 * View, see file details (inode, blocks), delete, or set a photo as the wallpaper
 * (UHS OS then picks the Material You colours from the photo). */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;
  const DIR = '/home/user/Pictures';

  OS.register({
    id: 'photos', name: 'Photos', proc: 'com.uhs.photos', pages: 4, icon: 'image', color: '#f4511e',
    mount(ctx) {
      let open = null;
      const list = () => { try { return K.sys('readdir', DIR).filter(f => f.type === 'file' && /\.(jpe?g|png)$/i.test(f.name)).sort((a, b) => b.mtime - a.mtime); } catch (e) { return []; } };
      const read = p => { try { return K.FS.read(p); } catch (e) { return ''; } };

      function grid() {
        open = null;
        ctx.title('Photos');
        ctx.back(false);
        ctx.bar.innerHTML = '<button class="icb" data-act="add" aria-label="Add a photo">' + svg('addphoto') + '</button>';
        const items = list();
        ctx.body.innerHTML = items.length
          ? '<p class="lead">' + items.length + ' photo' + (items.length === 1 ? '' : 's') + ' in ' + DIR + '</p><div class="ph-grid">' +
            items.map(f => '<button class="ph" data-p="' + esc(f.path) + '" aria-label="' + esc(f.name) + '"><img alt="" loading="lazy" src="' + esc(read(f.path)) + '"></button>').join('') + '</div>'
          : '<div class="ph-empty">' + svg('image') + '<h3>No photos yet</h3><p class="lead">Take one with Camera, draw one in Sketch, or add a picture from this device.</p><div class="row" style="justify-content:center"><button class="btn" data-act="camera">Open Camera</button><button class="btn tonal" data-act="add">Add a picture</button></div></div>';
        ctx.body.insertAdjacentHTML('beforeend', '<input type="file" accept="image/*" hidden id="ph-file">');
      }

      function view(path) {
        const s = K.sys('stat', path);
        if (!s) { grid(); return; }
        open = path;
        ctx.title(s.name);
        ctx.back(true);
        ctx.bar.innerHTML = '<button class="icb" data-act="wall" aria-label="Set as wallpaper">' + svg('palette') + '</button><button class="icb" data-act="info" aria-label="Details">' + svg('info') + '</button><button class="icb" data-act="del" aria-label="Delete">' + svg('trash') + '</button>';
        ctx.body.innerHTML = '<div class="ph-view"><img alt="' + esc(s.name) + '" src="' + esc(read(path)) + '"></div>';
      }

      ctx.bar.addEventListener('click', async e => {
        const t = e.target.closest('[data-act]');
        if (!t) return;
        const a = t.dataset.act;
        if (a === 'add') { const f = ctx.body.querySelector('#ph-file'); if (f) f.click(); }
        else if (a === 'info') {
          const s = K.sys('stat', open);
          OS.alert(s.name, '<dl class="kv"><dt>Path</dt><dd>' + esc(s.path) + '</dd><dt>Size</dt><dd>' + OS.bytes(s.size) + '</dd><dt>Inode</dt><dd>' + s.ino + '</dd><dt>Disk blocks</dt><dd>' + s.blocks.length + '</dd><dt>Taken</dt><dd>' + new Date(s.ctime).toLocaleString() + '</dd></dl>');
        } else if (a === 'del') {
          if (await OS.confirm('Delete this photo?', 'Its ' + K.sys('stat', open).blocks.length + ' disk blocks will be freed.', 'Delete', true, 'trash')) {
            try { K.sys('unlink', open); OS.toast('Photo deleted', 'trash'); } catch (er) { OS.toast(er.message, 'warn'); }
            grid();
          }
        } else if (a === 'wall') {
          const theme = await OS.setWallpaperImage(open, read(open));
          OS.toast(theme ? 'Wallpaper set. Colours: ' + theme : 'Could not use this picture', 'palette');
        }
      });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-p],[data-act]');
        if (!t) return;
        if (t.dataset.p) view(t.dataset.p);
        else if (t.dataset.act === 'camera') OS.launch('camera');
        else if (t.dataset.act === 'add') ctx.body.querySelector('#ph-file').click();
      });
      ctx.body.addEventListener('change', e => {
        if (e.target.id !== 'ph-file') return;
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const url = URL.createObjectURL(f), img = new Image();
        img.onload = () => {
          try { OS.savePhoto(OS.resizeToCanvas(img, 720), 'IMG'); OS.toast('Added to Photos', 'image'); } catch (er) { OS.toast(er.message.replace(/^E[A-Z]+: /, ''), 'warn'); }
          URL.revokeObjectURL(url);
          grid();
        };
        img.src = url;
      });

      grid();
      return {
        onResume() { if (!open) grid(); },
        onBack() { if (open) { grid(); return true; } return false; },
      };
    },
  });
})();
