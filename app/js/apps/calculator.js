/* Calculator: a recursive-descent expression parser (no eval). */
(function () {
  'use strict';

  function evaluate(src) {
    const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
    let i = 0;
    const peek = () => s[i];
    function factor() {
      if (peek() === '-') { i++; return -factor(); }
      if (peek() === '+') { i++; return factor(); }
      if (peek() === '(') {
        i++;
        const v = sum();
        if (peek() === ')') i++;
        return v;
      }
      const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)/);
      if (!m) throw new Error('syntax');
      i += m[0].length;
      let v = parseFloat(m[0]);
      if (peek() === '%') { i++; v /= 100; }
      return v;
    }
    function product() {
      let v = factor();
      while (peek() === '*' || peek() === '/') {
        const op = s[i++];
        const r = factor();
        v = op === '*' ? v * r : v / r;
      }
      return v;
    }
    function sum() {
      let v = product();
      while (peek() === '+' || peek() === '-') {
        const op = s[i++];
        const r = product();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    const v = sum();
    if (i < s.length) throw new Error('syntax');
    return v;
  }
  const show = v => (!Number.isFinite(v) ? 'Cannot divide by 0' : String(Math.round(v * 1e10) / 1e10));

  OS.register({
    id: 'calc', name: 'Calculator', short: 'Calc', proc: 'com.uhs.calc', pages: 1, icon: 'calc', color: '#455a64',
    mount(ctx) {
      let ex = '', last = '';
      const keys = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];
      ctx.body.innerHTML = '<div class="calc"><div class="cdisp" aria-live="polite"><div class="ex"></div><div class="rs">0</div></div><div class="ckeys">' +
        keys.map(k => '<button data-k="' + k + '" class="' + ('÷×−+()C'.includes(k) ? 'op' : k === '=' ? 'eq' : '') + '" aria-label="' + ({ '⌫': 'Delete', C: 'Clear', '÷': 'Divide', '×': 'Multiply', '−': 'Minus' }[k] || k) + '">' + k + '</button>').join('') + '</div></div>';
      const exEl = ctx.body.querySelector('.ex'), rsEl = ctx.body.querySelector('.rs');
      const paint = () => {
        exEl.textContent = ex || last;
        let preview = '';
        try { if (ex) preview = show(evaluate(ex)); } catch (e) { preview = ''; }
        rsEl.textContent = ex ? preview || ex : rsEl.textContent;
      };
      function press(k) {
        if (k === 'C') { ex = ''; last = ''; rsEl.textContent = '0'; }
        else if (k === '⌫') ex = ex.slice(0, -1);
        else if (k === '=') {
          try { const v = show(evaluate(ex)); last = ex + ' ='; ex = ''; rsEl.textContent = v; exEl.textContent = last; return; }
          catch (e) { rsEl.textContent = 'Error'; return; }
        } else {
          if (!ex && '×÷+−'.includes(k) && rsEl.textContent !== '0' && /^-?[\d.]+$/.test(rsEl.textContent)) ex = rsEl.textContent;
          ex += k;
        }
        paint();
      }
      ctx.body.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
      const map = { '*': '×', '/': '÷', '-': '−', Enter: '=', '=': '=', Backspace: '⌫', Escape: null, c: 'C' };
      const onKey = e => {
        if (!OS.fg || OS.fg.id !== 'calc' || e.target.closest('input,textarea')) return;
        const k = e.key in map ? map[e.key] : '0123456789.+()'.includes(e.key) ? e.key : null;
        if (k) { e.preventDefault(); press(k); }
      };
      addEventListener('keydown', onKey);
      return { unmount() { removeEventListener('keydown', onKey); } };
    },
  });
})();
