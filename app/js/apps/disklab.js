/* Disk lab: FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK disk-arm scheduling,
 * with the head path drawn across the cylinders and total seek distance compared. */
(function () {
  'use strict';
  const nums = s => String(s).split(/[\s,]+/).filter(Boolean).map(Number).filter(n => Number.isFinite(n));

  OS.register({
    id: 'disk', name: 'Disk lab', short: 'Disk', proc: 'com.uhs.disklab', pages: 2, icon: 'album', color: '#0097a7',
    mount(ctx) {
      const st = Object.assign({ head: 53, reqs: '98 183 37 122 14 124 65 67', size: 200, dir: 'up', algo: 'SSTF' }, OS.store.get('uhsos.disklab', {}));
      const save = () => OS.store.set('uhsos.disklab', st);
      const ALG = K.Disk.ALGOS;

      ctx.body.innerHTML = '<p class="lead">The disk arm must visit every requested cylinder. Pick an algorithm to see the order it serves them and how far the head travels.</p>' +
        '<label class="field">Request queue (cylinders)<input class="in" id="dk-reqs" inputmode="numeric" autocomplete="off"></label>' +
        '<div class="fields"><label class="field">Head starts at<input class="in num" type="number" min="0" id="dk-head"></label><label class="field">Cylinders<input class="in num" type="number" min="10" max="10000" id="dk-size"></label></div>' +
        '<div class="seg">' + ALG.map(a => '<button data-algo="' + a + '">' + a + '</button>').join('') + '</div>' +
        '<div class="seg"><button data-dir="up">Head moving up</button><button data-dir="down">Head moving down</button></div><div class="dk-out"></div>';
      ctx.body.querySelector('#dk-reqs').value = st.reqs;
      ctx.body.querySelector('#dk-head').value = st.head;
      ctx.body.querySelector('#dk-size').value = st.size;
      const out = ctx.body.querySelector('.dk-out');

      function draw(svgEl, order, size) {
        const w = svgEl.clientWidth || 320, padX = 16, top = 26, rowH = 26;
        const h = top + (order.length - 1) * rowH + 18;
        svgEl.style.height = h + 'px';
        svgEl.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        const x = c => padX + (c / (size - 1)) * (w - padX * 2);
        const pts = order.map((c, i) => [x(c), top + i * rowH]);
        let g = '<line x1="' + padX + '" x2="' + (w - padX) + '" y1="12" y2="12" stroke="var(--line)" stroke-width="2"/>' +
          [0, Math.round((size - 1) / 2), size - 1].map(c => '<text x="' + x(c) + '" y="9" font-size="11" text-anchor="middle" fill="var(--muted)">' + c + '</text>').join('');
        g += '<polyline points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1]).join(' ') + '" fill="none" stroke="var(--teal)" stroke-width="2.5" stroke-linejoin="round"/>';
        pts.forEach((p, i) => {
          const right = p[0] < w / 2;
          g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1] + '" r="' + (i ? 5 : 7) + '" fill="' + (i ? 'var(--accent)' : 'var(--ink)') + '"/>' +
            '<text x="' + (p[0] + (right ? 10 : -10)).toFixed(1) + '" y="' + (p[1] + 4) + '" font-size="12" font-weight="600" text-anchor="' + (right ? 'start' : 'end') + '" fill="var(--ink)">' + order[i] + '</text>';
        });
        svgEl.innerHTML = g;
      }

      function compute() {
        ctx.body.querySelectorAll('[data-algo]').forEach(b => b.classList.toggle('on', b.dataset.algo === st.algo));
        ctx.body.querySelectorAll('[data-dir]').forEach(b => b.classList.toggle('on', b.dataset.dir === st.dir));
        const size = Math.max(10, Math.min(10000, st.size | 0));
        const head = Math.max(0, Math.min(size - 1, st.head | 0));
        const reqs = nums(st.reqs).filter(r => r >= 0 && r < size).slice(0, 30);
        if (!reqs.length) { out.innerHTML = '<p class="note bad">Enter cylinder numbers between 0 and ' + (size - 1) + '.</p>'; return; }
        const r = K.Disk.run(head, reqs, st.algo, size, st.dir);
        const all = ALG.map(a => ({ a, v: K.Disk.run(head, reqs, a, size, st.dir).total }));
        const best = Math.min(...all.map(x => x.v)), max = Math.max(...all.map(x => x.v), 1);
        out.innerHTML = '<div class="kgrid"><div><b>' + r.total + '</b><span>cylinders of head movement</span></div><div><b>' + (r.total / reqs.length).toFixed(1) + '</b><span>average seek per request</span></div></div>' +
          '<div class="card"><h3>' + st.algo + ' <small>head path, top to bottom</small></h3><svg class="dchart" role="img" aria-label="Disk head movement"></svg>' +
          '<p class="lead" style="margin-bottom:0">Order: ' + r.order.join(' → ') + '</p></div>' +
          '<div class="card"><h3>All algorithms <small>total head movement, lower is better</small></h3><div class="bars">' +
          all.map(x => '<div class="bar' + (x.v === best ? ' best' : '') + '"><span>' + x.a + '</span><span class="tr"><i style="width:' + (x.v / max) * 100 + '%"></i></span><b>' + x.v + '</b></div>').join('') +
          '</div><p class="lead">SCAN and C-SCAN run to the edge of the disk before turning; LOOK and C-LOOK turn at the last request. C-SCAN and C-LOOK count the return sweep.</p></div>';
        draw(out.querySelector('.dchart'), r.order, size);
        save();
      }

      ctx.body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'dk-reqs') st.reqs = t.value;
        else if (t.id === 'dk-head') st.head = +t.value || 0;
        else if (t.id === 'dk-size') st.size = +t.value || 200;
        else return;
        compute();
      });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-algo],[data-dir]');
        if (!t) return;
        if (t.dataset.algo) st.algo = t.dataset.algo; else st.dir = t.dataset.dir;
        compute();
      });

      compute();
      return { onResume: compute };
    },
  });
})();
