/* Deadlock avoidance: Banker's algorithm
 * safety(avail, max, alloc)  -> is the state safe? which order can every process finish in?
 * request(i, req, ...)       -> resource-request algorithm: grant only if the new state is safe
 */
(function () {
  'use strict';

  const need = (max, alloc) => max.map((row, i) => row.map((v, j) => v - alloc[i][j]));
  const le = (a, b) => a.every((v, j) => v <= b[j]);

  function safety(avail, max, alloc) {
    const n = max.length;
    const nd = need(max, alloc);
    const work = avail.slice();
    const finish = new Array(n).fill(false);
    const seq = [];
    const steps = [];
    let progress = true;
    while (progress) {
      progress = false;
      for (let i = 0; i < n; i++) {
        if (finish[i] || !le(nd[i], work)) continue;
        const before = work.slice();
        alloc[i].forEach((v, j) => { work[j] += v; });
        finish[i] = true;
        seq.push(i);
        steps.push({ i, need: nd[i], before, after: work.slice() });
        progress = true;
      }
    }
    return { safe: seq.length === n, seq, steps, work, need: nd, stuck: finish.map((f, i) => (f ? -1 : i)).filter(i => i >= 0) };
  }

  function request(i, req, avail, max, alloc) {
    const nd = need(max, alloc);
    if (!le(req, nd[i])) return { ok: false, reason: 'P' + i + ' asked for more than its declared maximum need (error).' };
    if (!le(req, avail)) return { ok: false, reason: 'Not enough resources available now: P' + i + ' must wait.' };
    const a2 = avail.map((v, j) => v - req[j]);
    const al2 = alloc.map((row, k) => (k === i ? row.map((v, j) => v + req[j]) : row.slice()));
    const s = safety(a2, max, al2);
    if (!s.safe) return { ok: false, reason: 'Granting it would leave the system in an unsafe state: P' + i + ' must wait.', check: s };
    return { ok: true, avail: a2, alloc: al2, check: s };
  }

  K.Banker = { need, safety, request };
})();
