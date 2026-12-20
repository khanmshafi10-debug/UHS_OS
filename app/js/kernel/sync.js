/* Process synchronization
 * Counting semaphores with wait queues (wait = P, signal = V) and two classic problems
 * that run on them, one instruction per step:
 *   - bounded-buffer producer-consumer (semaphores empty, full, mutex)
 *   - dining philosophers (one mutex per fork), naive order (can deadlock)
 *     or resource ordering (deadlock-free)
 */
(function () {
  'use strict';

  const pickRandom = arr => arr[Math.floor(Math.random() * arr.length)];

  /* ---------- bounded buffer ---------- */
  const PC_CODE = {
    producer: ['item = produce()', 'wait(empty)', 'wait(mutex)', 'buffer[in] = item', 'signal(mutex)', 'signal(full)'],
    consumer: ['wait(full)', 'wait(mutex)', 'item = buffer[out]', 'signal(mutex)', 'signal(empty)', 'consume(item)'],
  };

  function ProducerConsumer(size, producers, consumers) {
    const s = {
      size, buffer: new Array(size).fill(null), in: 0, out: 0, next: 1,
      sem: { empty: size, full: 0, mutex: 1 },
      queue: { empty: [], full: [], mutex: [] },
      agents: [], log: [], last: null, produced: 0, consumed: 0,
    };
    for (let i = 1; i <= producers; i++) s.agents.push({ id: 'P' + i, kind: 'producer', pc: 0, blocked: null, item: null });
    for (let i = 1; i <= consumers; i++) s.agents.push({ id: 'C' + i, kind: 'consumer', pc: 0, blocked: null, item: null });

    const say = m => { s.log.unshift(m); if (s.log.length > 8) s.log.pop(); };
    const advance = a => { a.pc = (a.pc + 1) % PC_CODE[a.kind].length; };

    s.step = () => {
      const run = s.agents.filter(a => !a.blocked);
      if (!run.length) { say('All processes blocked'); return; }
      const a = pickRandom(run);
      s.last = a.id;
      const ins = PC_CODE[a.kind][a.pc];
      const m = ins.match(/^(wait|signal)\((\w+)\)$/);
      if (m && m[1] === 'wait') {
        const sem = m[2];
        if (s.sem[sem] > 0) { s.sem[sem]--; advance(a); }
        else { a.blocked = sem; s.queue[sem].push(a); say(a.id + ' blocked on ' + sem); }
        return;
      }
      if (m && m[1] === 'signal') {
        const sem = m[2];
        const w = s.queue[sem].shift();
        if (w) { w.blocked = null; advance(w); say(a.id + ' signal(' + sem + ') wakes ' + w.id); }
        else s.sem[sem]++;
        advance(a);
        return;
      }
      if (ins.startsWith('item = produce')) { a.item = s.next++; say(a.id + ' produced item ' + a.item); }
      else if (ins.startsWith('buffer[in]')) { s.buffer[s.in] = a.item; s.in = (s.in + 1) % s.size; s.produced++; }
      else if (ins.startsWith('item = buffer')) { a.item = s.buffer[s.out]; s.buffer[s.out] = null; s.out = (s.out + 1) % s.size; }
      else if (ins.startsWith('consume')) { s.consumed++; say(a.id + ' consumed item ' + a.item); a.item = null; }
      advance(a);
    };
    return s;
  }

  /* ---------- dining philosophers ---------- */
  const DP_CODE = ['think()', 'take(first fork)', 'take(second fork)', 'eat()', 'put(second fork)', 'put(first fork)'];

  function Philosophers(n, ordered) {
    const s = {
      n, ordered, forks: new Array(n).fill(null), waiting: Array.from({ length: n }, () => []),
      phil: Array.from({ length: n }, (_, i) => ({ id: i, pc: 0, blocked: null, meals: 0 })),
      deadlock: false, log: [], last: null,
    };
    const say = m => { s.log.unshift(m); if (s.log.length > 8) s.log.pop(); };
    // philosopher i sits between fork i (left) and fork (i+1)%n (right)
    s.forkOrder = i => {
      const l = i, r = (i + 1) % n;
      return ordered ? [Math.min(l, r), Math.max(l, r)] : [l, r];
    };
    const take = (p, f) => {
      if (s.forks[f] === null) { s.forks[f] = p.id; p.pc++; }
      else { p.blocked = f; s.waiting[f].push(p.id); say('P' + p.id + ' waits for fork ' + f + ' (held by P' + s.forks[f] + ')'); }
    };
    const put = (p, f) => {
      s.forks[f] = null;
      const w = s.waiting[f].shift();
      if (w != null) { const q = s.phil[w]; s.forks[f] = w; q.blocked = null; q.pc++; say('P' + p.id + ' hands fork ' + f + ' to P' + w); }
    };
    s.exec = p => {
      const [first, second] = s.forkOrder(p.id);
      s.last = p.id;
      switch (p.pc) {
        case 0: p.pc = 1; break;                       // think, then get hungry
        case 1: take(p, first); break;
        case 2: take(p, second); break;
        case 3: p.meals++; say('P' + p.id + ' eats (meal ' + p.meals + ')'); p.pc = 4; break;
        case 4: put(p, second); p.pc = 5; break;
        case 5: put(p, first); p.pc = 0; break;
      }
    };
    s.check = () => {
      s.deadlock = s.phil.every(p => p.blocked !== null);
      if (s.deadlock) say('DEADLOCK: every philosopher holds one fork and waits for the next (circular wait)');
      return s.deadlock;
    };
    s.step = () => {
      if (s.deadlock) return;
      const run = s.phil.filter(p => p.blocked === null);
      if (!run.length) { s.check(); return; }
      s.exec(pickRandom(run));
      s.check();
    };
    // everybody becomes hungry at once: all take their first fork, then all reach for the second
    s.allGrab = () => {
      if (s.deadlock) return;
      s.phil.forEach(p => { if (p.blocked === null && p.pc === 0) p.pc = 1; });
      s.phil.forEach(p => { if (p.blocked === null && p.pc === 1) s.exec(p); });
      s.phil.forEach(p => { if (p.blocked === null && p.pc === 2) s.exec(p); });
      s.check();
    };
    s.state = p => (p.blocked !== null ? 'waiting' : p.pc >= 3 ? 'eating' : p.pc === 0 ? 'thinking' : 'hungry');
    return s;
  }

  K.Sync = { PC_CODE, DP_CODE, ProducerConsumer, Philosophers };
})();
