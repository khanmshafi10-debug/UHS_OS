/* Banker's lab: deadlock avoidance with the Banker's algorithm.
 * Edit Allocation, Max and Available, check whether the state is safe,
 * and try resource requests (granted only if the system stays safe). */
(function () {
  'use strict';
  const esc = OS.esc;
  const BOOK = { alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]], max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]], avail: [3, 3, 2] };
  const UNSAFE = { alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]], max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]], avail: [1, 1, 0] };
  const R = ['A', 'B', 'C'];
  const copy = s => JSON.parse(JSON.stringify(s));

  OS.register({
    id: 'deadlock', name: "Banker's lab", short: 'Banker', proc: 'com.uhs.banker', pages: 2, icon: 'bank', color: '#c5221f',
    mount(ctx) {
      let st = OS.store.get('uhsos.banker', null) || copy(BOOK);
      let result = null, reqMsg = null;
      const req = { p: 1, v: [1, 0, 2] };
      const save = () => OS.store.set('uhsos.banker', st);

      function matrix(name, key, ro) {
        const data = ro ? K.Banker.need(st.max, st.alloc) : st[key];
        return '<div><p class="lbl" style="margin-top:4px">' + name + '</p><table class="mx"><thead><tr><th></th>' + R.map(r => '<th>' + r + '</th>').join('') + '</tr></thead><tbody>' +
          data.map((row, i) => '<tr><th>P' + i + '</th>' + row.map((v, j) => ro ? '<td class="ro' + (v < 0 ? ' bad' : '') + '">' + v + '</td>'
            : '<td><input type="number" min="0" max="20" id="bk-' + key + '-' + i + '-' + j + '" data-m="' + key + '" data-i="' + i + '" data-j="' + j + '" value="' + v + '" aria-label="' + name + ' P' + i + ' ' + R[j] + '"></td>').join('') + '</tr>').join('') + '</tbody></table></div>';
      }

      function render() {
        const need = K.Banker.need(st.max, st.alloc);
        const bad = need.some(r => r.some(v => v < 0));
        ctx.body.innerHTML = '<p class="lead">5 processes, 3 resource types (A, B, C). Need = Max − Allocation. The system is safe if some order lets every process get its full need and finish.</p>' +
          '<div class="mxs">' + matrix('Allocation', 'alloc') + matrix('Max', 'max') + matrix('Need', 'need', true) + '</div>' +
          '<p class="lbl">Available</p><table class="mx"><tbody><tr>' + R.map((r, j) => '<th>' + r + '</th><td><input type="number" min="0" max="20" id="bk-avail-' + j + '" data-m="avail" data-j="' + j + '" value="' + st.avail[j] + '" aria-label="Available ' + r + '"></td>').join('') + '</tr></tbody></table>' +
          (bad ? '<p class="note bad">Allocation is larger than Max somewhere: a process can never hold more than its declared maximum.</p>' : '') +
          '<div class="row" style="margin-top:12px"><button class="btn" data-act="check"' + (bad ? ' disabled' : '') + '>Check safety</button><button class="btn tonal sm" data-act="book">Textbook state</button><button class="btn tonal sm" data-act="unsafe">Unsafe state</button></div>' +
          '<div class="bk-res">' + resHtml() + '</div>' +
          '<div class="card"><h3>Resource request</h3><div class="row"><label class="field">Process<select class="in" id="bk-rp">' + st.alloc.map((_, i) => '<option value="' + i + '"' + (i === req.p ? ' selected' : '') + '>P' + i + '</option>').join('') + '</select></label>' +
          R.map((r, j) => '<label class="field" style="width:64px">' + r + '<input class="in num" type="number" min="0" max="20" id="bk-rq-' + j + '" data-rq="' + j + '" value="' + req.v[j] + '"></label>').join('') + '</div>' +
          '<button class="btn teal full" style="margin-top:10px" data-act="request"' + (bad ? ' disabled' : '') + '>Request resources</button>' + (reqMsg ? '<p class="note' + (reqMsg.ok ? '' : ' bad') + '">' + esc(reqMsg.text) + '</p>' : '') + '</div>';
      }

      function resHtml() {
        if (!result) return '';
        const r = result;
        if (r.safe) {
          return '<div class="card"><h3><span class="chip ok">Safe</span> sequence</h3><div class="seq">' + r.seq.map((i, k) => (k ? '<span>→</span>' : '') + '<span class="chip ready">P' + i + '</span>').join('') + '</div>' +
            '<div class="scroll"><table class="t"><thead><tr><th>Step</th><th>Need</th><th>Work before</th><th>Work after</th></tr></thead><tbody>' +
            r.steps.map((s, k) => '<tr><td>' + (k + 1) + '. P' + s.i + '</td><td class="mono">' + s.need.join(' ') + '</td><td class="mono">' + s.before.join(' ') + '</td><td class="mono">' + s.after.join(' ') + '</td></tr>').join('') +
            '</tbody></table></div><p class="lead">Each step: the process\'s need fits in Work, so it can finish and return its allocation (Work += Allocation).</p></div>';
        }
        return '<div class="card"><h3><span class="chip bad">Unsafe</span></h3><p class="lead">' + (r.seq.length ? 'P' + r.seq.join(', P') + ' can finish, then Work = [' + r.work.join(' ') + '] is not enough for ' : 'With Work = [' + r.work.join(' ') + '] no process can finish: ') +
          r.stuck.map(i => 'P' + i + ' (needs ' + r.need[i].join(' ') + ')').join(', ') + '. These processes could deadlock.</p></div>';
      }

      ctx.body.addEventListener('input', e => {
        const t = e.target;
        const v = Math.max(0, Math.min(20, +t.value || 0));
        if (t.dataset.m === 'avail') st.avail[+t.dataset.j] = v;
        else if (t.dataset.m) st[t.dataset.m][+t.dataset.i][+t.dataset.j] = v;
        else if (t.dataset.rq) { req.v[+t.dataset.rq] = v; return; }
        else if (t.id === 'bk-rp') { req.p = +t.value; return; }
        else return;
        result = null;
        reqMsg = null;
        save();
        const id = t.id;
        const pos = t.selectionStart;
        render();
        const again = ctx.body.querySelector('#' + id);
        if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (er) { /* number inputs */ } }
      });
      ctx.body.addEventListener('change', e => { if (e.target.id === 'bk-rp') req.p = +e.target.value; });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-act]');
        if (!t) return;
        const a = t.dataset.act;
        if (a === 'check') { result = K.Banker.safety(st.avail, st.max, st.alloc); reqMsg = null; }
        else if (a === 'book' || a === 'unsafe') { st = copy(a === 'book' ? BOOK : UNSAFE); result = K.Banker.safety(st.avail, st.max, st.alloc); reqMsg = null; save(); }
        else if (a === 'request') {
          const r = K.Banker.request(req.p, req.v.slice(), st.avail, st.max, st.alloc);
          if (r.ok) {
            st.avail = r.avail;
            st.alloc = r.alloc;
            result = r.check;
            reqMsg = { ok: true, text: 'Granted. P' + req.p + ' got [' + req.v.join(' ') + '] and the system is still safe.' };
            save();
          } else { reqMsg = { ok: false, text: 'Denied. ' + r.reason }; if (r.check) result = r.check; }
        }
        render();
      });

      render();
      return {};
    },
  });
})();
