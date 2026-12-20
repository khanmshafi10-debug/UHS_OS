/* Tic-tac-toe (Store game): play against the phone or a friend.
 * The "Hard" opponent uses the minimax search (it never loses); "Easy" picks
 * a random free square most of the time. While the phone is thinking, the
 * app's process does real CPU work: it counts the positions it searched. */
(function () {
  'use strict';
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const winner = b => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { p: b[a], line: [a, c, d] }; return b.every(Boolean) ? { p: 'draw' } : null; };

  let searched = 0;
  function minimax(b, me, turn, depth) {
    searched++;
    const w = winner(b);
    if (w) return w.p === 'draw' ? 0 : w.p === me ? 10 - depth : depth - 10;
    let best = turn === me ? -99 : 99;
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = turn;
      const v = minimax(b, me, turn === 'X' ? 'O' : 'X', depth + 1);
      b[i] = null;
      best = turn === me ? Math.max(best, v) : Math.min(best, v);
    }
    return best;
  }
  function bestMove(b, me) {
    let pick = -1, score = -99;
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = me;
      const v = minimax(b, me, me === 'X' ? 'O' : 'X', 1);
      b[i] = null;
      if (v > score) { score = v; pick = i; }
    }
    return pick;
  }

  const MARK = {
    X: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 10L30 30M30 10L10 30" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/></svg>',
    O: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="11" stroke="currentColor" stroke-width="5" fill="none"/></svg>',
  };

  OS.register({
    id: 'ttt', name: 'Tic-tac-toe', short: 'Tic-tac-toe', proc: 'com.uhs.tictactoe', pages: 2, icon: 'hash', color: '#5e35b1',
    store: { category: 'Games', size: 32, version: '1.1', tag: 'Play against the phone or a friend',
      desc: 'The classic three-in-a-row game. Play against the phone on Easy or Hard, or pass the phone to a friend. On Hard the phone searches every possible game with the minimax algorithm, so it never loses; the app shows how many positions it checked.' },
    mount(ctx) {
      const st = OS.store.get('uhsos.ttt', { mode: 'hard', x: 0, o: 0, d: 0 });
      let b, turn, done, thinking = false;
      const save = () => OS.store.set('uhsos.ttt', st);

      ctx.body.innerHTML = '<div class="ttt"><div class="seg ttt-mode">' + [['easy', 'Easy'], ['hard', 'Hard'], ['two', '2 players']].map(([k, t]) => '<button data-m="' + k + '">' + t + '</button>').join('') + '</div>' +
        '<div class="ttt-score"><span><i class="tx-x">' + MARK.X + '</i><b id="tt-x">0</b><small id="tt-xl">You</small></span><span><b id="tt-d">0</b><small>Draws</small></span><span><i class="tx-o">' + MARK.O + '</i><b id="tt-o">0</b><small id="tt-ol">Phone</small></span></div>' +
        '<div class="ttt-msg" id="tt-msg" aria-live="polite"></div>' +
        '<div class="ttt-grid" role="grid" aria-label="Board">' + Array.from({ length: 9 }, (_, i) => '<button data-i="' + i + '" aria-label="Square ' + (i + 1) + '"></button>').join('') + '</div>' +
        '<div class="row" style="justify-content:center"><button class="btn tonal" data-act="new">New game</button><button class="btn text" data-act="zero">Reset score</button></div>' +
        '<p class="lead ttt-info" id="tt-info"></p></div>';
      const cells = [...ctx.body.querySelectorAll('[data-i]')];
      const $ = id => ctx.body.querySelector('#' + id);

      function paint(w) {
        cells.forEach((c, i) => {
          c.innerHTML = b[i] ? MARK[b[i]] : '';
          c.className = (b[i] ? 'tx-' + b[i].toLowerCase() : '') + (w && w.line && w.line.includes(i) ? ' win' : '');
          c.disabled = !!b[i] || done || thinking;
          c.setAttribute('aria-label', 'Square ' + (i + 1) + (b[i] ? ', ' + b[i] : ', empty'));
        });
        ctx.body.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x.dataset.m === st.mode));
        $('tt-x').textContent = st.x;
        $('tt-o').textContent = st.o;
        $('tt-d').textContent = st.d;
        $('tt-xl').textContent = st.mode === 'two' ? 'Player 1' : 'You';
        $('tt-ol').textContent = st.mode === 'two' ? 'Player 2' : 'Phone';
      }
      function say(t) { $('tt-msg').textContent = t; }
      function newGame() {
        b = Array(9).fill(null);
        turn = 'X';
        done = false;
        thinking = false;
        $('tt-info').textContent = '';
        say(st.mode === 'two' ? 'Player 1 (X) to move' : 'Your move: you are X');
        paint();
      }
      function finish(w) {
        done = true;
        if (w.p === 'draw') { st.d++; say('Draw'); }
        else if (w.p === 'X') { st.x++; say(st.mode === 'two' ? 'Player 1 wins' : 'You win!'); }
        else { st.o++; say(st.mode === 'two' ? 'Player 2 wins' : 'The phone wins'); }
        save();
        paint(w);
      }
      function move(i) {
        if (done || b[i]) return;
        b[i] = turn;
        const w = winner(b);
        if (w) return finish(w);
        turn = turn === 'X' ? 'O' : 'X';
        if (st.mode === 'two') { say((turn === 'X' ? 'Player 1 (X)' : 'Player 2 (O)') + ' to move'); paint(); return; }
        if (turn === 'O') phoneMove();
      }
      function phoneMove() {
        thinking = true;
        say('The phone is thinking…');
        paint();
        const p = K.Proc.get(ctx.pid);
        if (p) p.io = 0.05;   // CPU-bound while searching
        setTimeout(() => {
          searched = 0;
          const free = b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
          const i = st.mode === 'easy' && Math.random() < 0.7 ? free[Math.floor(Math.random() * free.length)] : bestMove(b, 'O');
          $('tt-info').textContent = st.mode === 'easy' && !searched ? 'Easy: the phone picked a random square.' : 'Minimax checked ' + searched.toLocaleString() + ' positions for this move.';
          if (p) p.io = 0.35;
          thinking = false;
          b[i] = 'O';
          const w = winner(b);
          if (w) return finish(w);
          turn = 'X';
          say('Your move');
          paint();
        }, 380);
      }

      ctx.body.addEventListener('click', async e => {
        const t = e.target.closest('[data-i],[data-m],[data-act]');
        if (!t || thinking) return;
        const d = t.dataset;
        if (d.i != null) move(+d.i);
        else if (d.m) { if (st.mode !== d.m) { st.mode = d.m; save(); newGame(); } }
        else if (d.act === 'new') newGame();
        else if (d.act === 'zero') { st.x = st.o = st.d = 0; save(); paint(); }
      });
      newGame();
      return {};
    },
  });
})();
