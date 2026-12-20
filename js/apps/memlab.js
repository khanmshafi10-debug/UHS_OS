/* Memory lab: live RAM and swap of the running kernel, page-replacement
 * algorithms (FIFO, LRU, Optimal, Clock) and contiguous allocation (first/best/worst/next fit). */
(function () {
  'use strict';
  const esc = OS.esc;
  const ALG = { FIFO: 'FIFO', LRU: 'LRU', OPT: 'Optimal', CLOCK: 'Clock' };
  const FIT = { first: 'First fit', best: 'Best fit', worst: 'Worst fit', next: 'Next fit' };
  const nums = s => String(s).split(/[\s,]+/).filter(Boolean).map(Number).filter(n => Number.isFinite(n));

  OS.register({
    id: 'memlab', name: 'Memory lab', short: 'Memory', proc: 'com.uhs.memlab', pages: 3, icon: 'memory', color: '#e8710a',
    mount(ctx) {
      const st = Object.assign({ tab: 'live', refs: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1', n: 3, algo: 'LRU', holes: '100 500 200 300 600', reqs: '212 417 112 426', fit: 'first' },
        OS.store.get('uhsos.memlab', {}));
      const save = () => OS.store.set('uhsos.memlab', st);
      ctx.body.innerHTML = '<div class="tabs"><button data-tab="live">Live RAM</button><button data-tab="page">Paging</button><button data-tab="fit">Allocation</button></div><div class="mlv"></div>';
      const view = ctx.body.querySelector('.mlv');
      const M = K.Mem, P = K.Proc;

      /* ----- live ----- */
      function rLive() {
        const procs = P.list().filter(p => p.pt.length);
        view.innerHTML = '<p class="lead">' + M.FRAMES + ' frames of ' + M.FRAME_MB + ' MB. Each square is a frame, labelled with the PID that owns it. When RAM fills up, kswapd moves the least recently run pages to swap; they come back on a page fault.</p>' +
          '<div class="stats"><div><b>' + M.freeFrames() + '</b><span>free frames</span></div><div><b>' + M.faults + '</b><span>page faults</span></div><div><b>' + M.swapOuts + '</b><span>pages swapped out</span></div></div>' +
          '<div class="card"><h3>RAM <small>' + M.mb(M.usedFrames()) + ' / ' + M.mb(M.FRAMES) + ' MB</small></h3>' + OS.frameGrid(M.frames) +
          '<p class="lbl">Swap <span style="font-weight:400">' + M.mb(M.usedSwap()) + ' / ' + M.mb(M.SWAP) + ' MB</span></p>' + OS.frameGrid(M.swap, true) + '</div>' +
          '<div class="row"><button class="btn tonal sm" data-act="hog">Start memory hog (640 MB)</button><button class="btn tonal sm" data-act="free">Stop memory hogs</button></div>' +
          '<div class="scroll"><table class="t" style="margin-top:10px"><thead><tr><th>Process</th><th class="num">In RAM</th><th class="num">Swapped</th><th class="num">Faults</th></tr></thead><tbody>' +
          procs.map(p => '<tr><td><span class="chip" style="background:' + OS.pidColor(p.pid) + ';color:#fff">' + p.pid + '</span> ' + esc(p.name) + '</td><td class="num">' + p.pt.filter(e => e.frame >= 0).length +
            '</td><td class="num">' + p.pt.filter(e => e.swap >= 0).length + '</td><td class="num">' + p.faults + '</td></tr>').join('') + '</tbody></table></div>';
      }

      /* ----- page replacement ----- */
      function rPage() {
        view.innerHTML = '<p class="lead">Type a page reference string and the number of frames. Orange cells are page faults: the page was loaded into that frame.</p>' +
          '<label class="field">Reference string<input class="in" id="ml-refs" inputmode="numeric" autocomplete="off"></label>' +
          '<div class="fields"><label class="field">Frames<input class="in num" type="number" min="1" max="8" id="ml-n"></label></div>' +
          '<div class="row"><button class="btn tonal sm" data-preset="book">Textbook string</button><button class="btn tonal sm" data-preset="belady">Belady\'s anomaly</button></div>' +
          '<div class="seg">' + Object.keys(ALG).map(k => '<button data-alg="' + k + '">' + ALG[k] + '</button>').join('') + '</div><div class="ml-res"></div>';
        view.querySelector('#ml-refs').value = st.refs;
        view.querySelector('#ml-n').value = st.n;
        pageRes();
      }
      function pageRes() {
        view.querySelectorAll('[data-alg]').forEach(b => b.classList.toggle('on', b.dataset.alg === st.algo));
        const refs = nums(st.refs).slice(0, 40);
        const n = Math.max(1, Math.min(8, st.n | 0));
        const res = view.querySelector('.ml-res');
        if (!refs.length) { res.innerHTML = '<p class="note bad">Enter at least one page number.</p>'; return; }
        const r = M.replace(refs, n, st.algo);
        let prev = [];
        const cols = r.steps.map(s => { const c = { s, prev }; prev = s.frames; return c; });
        const rows = [];
        for (let f = 0; f < n; f++) {
          rows.push('<tr>' + cols.map(c => {
            const v = c.s.frames[f];
            if (v === undefined) return '<td class="empty"></td>';
            const isNew = !c.s.hit && c.prev[f] !== v;
            return '<td class="' + (isNew ? 'new' : '') + '">' + v + '</td>';
          }).join('') + '</tr>');
        }
        const cmp = Object.keys(ALG).map(k => ({ k, v: M.replace(refs, n, k).faults }));
        const best = Math.min(...cmp.map(c => c.v));
        const max = Math.max(...cmp.map(c => c.v), 1);
        const f1 = M.replace(refs, n, 'FIFO').faults, f2 = M.replace(refs, n + 1, 'FIFO').faults;
        res.innerHTML = '<div class="kgrid"><div><b>' + r.faults + '</b><span>page faults</span></div><div><b>' + Math.round((r.hits / refs.length) * 100) + '%</b><span>hit ratio (' + r.hits + ' hits)</span></div></div>' +
          '<div class="card"><h3>' + ALG[st.algo] + ' <small>' + n + ' frames</small></h3><div class="scroll"><table class="pg"><tbody>' +
          '<tr class="ref">' + cols.map(c => '<td>' + c.s.ref + '</td>').join('') + '</tr>' + rows.join('') +
          '<tr class="res">' + cols.map(c => '<td class="' + (c.s.hit ? 'h' : 'f') + '">' + (c.s.hit ? 'hit' : 'F') + '</td>').join('') + '</tr></tbody></table></div></div>' +
          '<div class="card"><h3>All algorithms <small>page faults, lower is better</small></h3><div class="bars">' +
          cmp.map(c => '<div class="bar' + (c.v === best ? ' best' : '') + '"><span>' + ALG[c.k] + '</span><span class="tr"><i style="width:' + (c.v / max) * 100 + '%"></i></span><b>' + c.v + '</b></div>').join('') + '</div></div>' +
          (f2 > f1 ? '<p class="note bad">Belady\'s anomaly: FIFO has ' + f1 + ' faults with ' + n + ' frames but ' + f2 + ' with ' + (n + 1) + ' frames. More memory made it worse.</p>'
            : '<p class="note">FIFO with ' + (n + 1) + ' frames: ' + f2 + ' faults (vs ' + f1 + ' with ' + n + '). Optimal is the lower bound no real algorithm can beat.</p>');
        save();
      }

      /* ----- contiguous allocation ----- */
      function rFit() {
        view.innerHTML = '<p class="lead">Memory holes (KB) and process requests (KB). Each request is placed in a hole using the chosen strategy; what is left of the hole stays free.</p>' +
          '<label class="field">Holes<input class="in" id="ml-holes" inputmode="numeric" autocomplete="off"></label>' +
          '<label class="field" style="margin-top:8px">Requests<input class="in" id="ml-reqs" inputmode="numeric" autocomplete="off"></label>' +
          '<div class="seg">' + Object.keys(FIT).map(k => '<button data-fit="' + k + '">' + FIT[k] + '</button>').join('') + '</div><div class="ml-res"></div>';
        view.querySelector('#ml-holes').value = st.holes;
        view.querySelector('#ml-reqs').value = st.reqs;
        fitRes();
      }
      function fitRes() {
        view.querySelectorAll('[data-fit]').forEach(b => b.classList.toggle('on', b.dataset.fit === st.fit));
        const holes = nums(st.holes).filter(n => n > 0).slice(0, 10), reqs = nums(st.reqs).filter(n => n > 0).slice(0, 10);
        const res = view.querySelector('.ml-res');
        if (!holes.length || !reqs.length) { res.innerHTML = '<p class="note bad">Enter at least one hole and one request.</p>'; return; }
        const r = M.fit(holes, reqs, st.fit);
        const colors = ['#e2462a', '#0e7c86', '#2f5be0', '#b4690e', '#7048e8', '#1b8a5a', '#c2255c', '#495057', '#0b7285', '#862e9c'];
        const failed = r.res.filter(x => x.hole < 0);
        const freeTotal = r.free.reduce((a, b) => a + b, 0);
        const score = k => M.fit(holes, reqs, k).res.filter(x => x.hole >= 0).length;
        res.innerHTML = '<div class="holes">' + holes.map((h, i) => '<div class="hole"><span>Hole ' + (i + 1) + '<br>' + h + ' KB</span><span class="hb">' +
          r.used[i].map(u => '<i style="width:' + (u.size / h) * 100 + '%;background:' + colors[u.req % colors.length] + '" title="P' + (u.req + 1) + ' ' + u.size + ' KB">P' + (u.req + 1) + '</i>').join('') +
          '</span></div>').join('') + '</div>' +
          '<div class="scroll"><table class="t"><thead><tr><th>Process</th><th class="num">Size</th><th>Placed in</th></tr></thead><tbody>' +
          r.res.map((x, i) => '<tr><td>P' + (i + 1) + '</td><td class="num">' + x.req + ' KB</td><td>' + (x.hole >= 0 ? 'Hole ' + (x.hole + 1) + ' (' + holes[x.hole] + ' KB)' : '<span class="chip bad">must wait</span>') + '</td></tr>').join('') +
          '</tbody></table></div>' +
          (failed.length ? '<p class="note bad">External fragmentation: ' + freeTotal + ' KB is free in total, but no single hole is big enough for ' + failed.map(f => f.req + ' KB').join(', ') + '.</p>'
            : '<p class="note">All requests placed. ' + freeTotal + ' KB left free in ' + r.free.filter(f => f > 0).length + ' holes.</p>') +
          '<div class="card"><h3>Placed requests by strategy</h3><div class="bars">' + Object.keys(FIT).map(k => { const v = score(k); return '<div class="bar' + (v === reqs.length ? ' best' : '') + '"><span>' + FIT[k] + '</span><span class="tr"><i style="width:' + (v / reqs.length) * 100 + '%"></i></span><b>' + v + '/' + reqs.length + '</b></div>'; }).join('') + '</div></div>';
        save();
      }

      const render = () => {
        ctx.body.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === st.tab));
        if (st.tab === 'live') rLive(); else if (st.tab === 'page') rPage(); else rFit();
      };

      ctx.body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'ml-refs') { st.refs = t.value; pageRes(); }
        else if (t.id === 'ml-n') { st.n = +t.value || 1; pageRes(); }
        else if (t.id === 'ml-holes') { st.holes = t.value; fitRes(); }
        else if (t.id === 'ml-reqs') { st.reqs = t.value; fitRes(); }
      });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-tab],[data-alg],[data-fit],[data-preset],[data-act]');
        if (!t) return;
        if (t.dataset.tab) { st.tab = t.dataset.tab; save(); render(); }
        else if (t.dataset.alg) { st.algo = t.dataset.alg; pageRes(); }
        else if (t.dataset.fit) { st.fit = t.dataset.fit; fitRes(); }
        else if (t.dataset.preset) {
          if (t.dataset.preset === 'book') { st.refs = '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1'; st.n = 3; }
          else { st.refs = '1 2 3 4 1 2 5 1 2 3 4 5'; st.n = 3; st.algo = 'FIFO'; }
          rPage();
        } else if (t.dataset.act === 'hog') {
          const p = K.sys('spawn', { name: 'memhog', pages: 20, io: 0.6, prio: 12 });
          OS.toast(p ? 'memhog started (PID ' + p.pid + ')' : 'Out of memory');
          rLive();
        } else if (t.dataset.act === 'free') {
          let n = 0;
          P.list().forEach(p => { if (p.name === 'memhog' && p.state !== 'zombie') { K.sys('kill', p.pid, 'SIGTERM'); n++; } });
          OS.toast(n ? 'Stopped ' + n + ' memory hog' + (n > 1 ? 's' : '') : 'No memory hogs running');
          rLive();
        }
      });

      render();
      return { onTick() { if (st.tab === 'live') rLive(); } };
    },
  });
})();
