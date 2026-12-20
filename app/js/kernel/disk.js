/* Disk scheduling algorithms: FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK
 * run(head, requests, algo, cylinders, direction) -> { order, total }
 * total = total head movement in cylinders (C-SCAN / C-LOOK include the return seek)
 */
(function () {
  'use strict';

  const ALGOS = ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'];

  function run(head, reqs, algo, size, dir) {
    const order = [head];
    let cur = head, total = 0;
    const go = c => { total += Math.abs(c - cur); cur = c; order.push(c); };
    const end = size - 1;
    const lo = reqs.filter(r => r < head).sort((a, b) => b - a);   // nearest first, going down
    const hi = reqs.filter(r => r >= head).sort((a, b) => a - b);  // nearest first, going up
    const up = dir !== 'down';

    if (algo === 'FCFS') reqs.forEach(go);
    else if (algo === 'SSTF') {
      const left = reqs.slice();
      while (left.length) {
        let k = 0;
        left.forEach((r, i) => { if (Math.abs(r - cur) < Math.abs(left[k] - cur)) k = i; });
        go(left.splice(k, 1)[0]);
      }
    } else if (algo === 'SCAN') {
      if (up) { hi.forEach(go); if (lo.length) { if (cur !== end) go(end); lo.forEach(go); } }
      else { lo.forEach(go); if (hi.length) { if (cur !== 0) go(0); hi.forEach(go); } }
    } else if (algo === 'LOOK') {
      if (up) { hi.forEach(go); lo.forEach(go); }
      else { lo.forEach(go); hi.forEach(go); }
    } else if (algo === 'C-SCAN') {
      if (up) { hi.forEach(go); if (lo.length) { if (cur !== end) go(end); go(0); lo.slice().reverse().forEach(go); } }
      else { lo.forEach(go); if (hi.length) { if (cur !== 0) go(0); go(end); hi.slice().reverse().forEach(go); } }
    } else if (algo === 'C-LOOK') {
      if (up) { hi.forEach(go); lo.slice().reverse().forEach(go); }
      else { lo.forEach(go); hi.slice().reverse().forEach(go); }
    }
    return { order, total };
  }

  K.Disk = { ALGOS, run };
})();
