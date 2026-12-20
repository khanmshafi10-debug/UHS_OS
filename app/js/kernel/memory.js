/* UHS OS memory manager
 * Live part (used by the running kernel):
 *   - physical RAM split into fixed-size frames, every process has a page table
 *   - paging with a swap area; when RAM is full the page of the least recently
 *     run process is swapped out (LRU victim, done by "kswapd")
 *   - demand paging: when a process is dispatched, its swapped-out pages are
 *     brought back in (each one is a page fault)
 * Teaching part (used by the Memory lab):
 *   - page-replacement simulation: FIFO, LRU, Optimal, Clock (second chance)
 *   - contiguous allocation: first fit, best fit, worst fit, next fit
 */
(function () {
  'use strict';

  // 128 frames x 32 MB = 4 GB of RAM. SWAP is the "memory extension" (virtual RAM on storage).
  const M = (K.Mem = { FRAMES: 128, FRAME_MB: 32, SWAP: 64, HOG: 40 });

  // memory extension size in swap slots (0 = off, 64 = 2 GB, 128 = 4 GB); applied at boot
  M.configure = swapSlots => { M.SWAP = Math.max(0, swapSlots | 0); };

  M.reset = () => {
    M.frames = new Array(M.FRAMES).fill(null);   // frame -> { pid, page } or null
    M.swap = new Array(M.SWAP).fill(null);       // swap slot -> { pid, page } or null
    M.faults = 0;
    M.swapIns = 0;
    M.swapOuts = 0;
  };
  M.reset();

  M.freeFrames = () => M.frames.reduce((n, f) => n + (f ? 0 : 1), 0);
  M.usedFrames = () => M.FRAMES - M.freeFrames();
  M.usedSwap = () => M.swap.reduce((n, s) => n + (s ? 1 : 0), 0);
  M.mb = frames => frames * M.FRAME_MB;

  /* Pick a victim page and move it to swap. Victim = least recently run process
     that is not the requester, not running and not init. Returns the freed frame or -1. */
  function evict(forPid) {
    const slot = M.swap.indexOf(null);
    if (slot < 0) return -1;
    const victims = [...K.Proc.table.values()]
      .filter(p => p.pid !== forPid && p !== K.Proc.running && p.pid !== 1 && p.pt.some(e => e.frame >= 0))
      .sort((a, b) => a.lastRun - b.lastRun);
    if (!victims.length) return -1;
    const v = victims[0];
    let page = -1;
    for (let i = v.pt.length - 1; i >= 0; i--) if (v.pt[i].frame >= 0) { page = i; break; }
    const e = v.pt[page];
    const frame = e.frame;
    M.frames[frame] = null;
    M.swap[slot] = { pid: v.pid, page };
    e.frame = -1;
    e.swap = slot;
    M.swapOuts++;
    K.interrupt('disk', 'page-out');
    return frame;
  }

  function frameFor(pid) {
    const f = M.frames.indexOf(null);
    return f >= 0 ? f : evict(pid);
  }

  /* Allocate up to n new pages for process p. Returns how many were allocated. */
  M.alloc = (p, n) => {
    let done = 0;
    for (; done < n; done++) {
      const f = frameFor(p.pid);
      if (f < 0) break;
      M.frames[f] = { pid: p.pid, page: p.pt.length };
      p.pt.push({ frame: f, swap: -1 });
    }
    return done;
  };

  /* Demand paging: make every page of p resident before it runs. */
  M.touch = p => {
    for (let i = 0; i < p.pt.length; i++) {
      const e = p.pt[i];
      if (e.frame >= 0) continue;
      M.faults++;
      p.faults++;
      const f = frameFor(p.pid);
      if (f < 0) return false;
      M.swap[e.swap] = null;
      e.swap = -1;
      e.frame = f;
      M.frames[f] = { pid: p.pid, page: i };
      M.swapIns++;
      K.interrupt('disk', 'page-in');
    }
    return true;
  };

  /* Free every frame and swap slot of p (process exit). */
  M.release = p => {
    for (const e of p.pt) {
      if (e.frame >= 0) M.frames[e.frame] = null;
      if (e.swap >= 0) M.swap[e.swap] = null;
    }
    p.pt = [];
  };

  /* ---------- teaching: page replacement ---------- */
  M.replace = (refs, n, algo) => {
    const frames = [];
    const fifo = [];
    const lastUse = {};
    const useBit = [];
    let hand = 0;
    let faults = 0;
    const steps = refs.map((r, t) => {
      let hit = frames.includes(r);
      let victim = null;
      if (hit) {
        if (algo === 'CLOCK') useBit[frames.indexOf(r)] = 1;
      } else {
        faults++;
        if (frames.length < n) {
          frames.push(r);
          useBit.push(1);
          fifo.push(r);
        } else {
          let idx = 0;
          if (algo === 'FIFO') {
            idx = frames.indexOf(fifo.shift());
          } else if (algo === 'LRU') {
            let best = Infinity;
            frames.forEach((f, i) => { if (lastUse[f] < best) { best = lastUse[f]; idx = i; } });
          } else if (algo === 'OPT') {
            let far = -1;
            frames.forEach((f, i) => {
              const next = refs.indexOf(f, t + 1);
              const d = next < 0 ? Infinity : next;
              if (d > far) { far = d; idx = i; }
            });
          } else {
            while (useBit[hand]) { useBit[hand] = 0; hand = (hand + 1) % n; }
            idx = hand;
            hand = (hand + 1) % n;
          }
          victim = frames[idx];
          frames[idx] = r;
          useBit[idx] = 1;
          if (algo === 'FIFO') fifo.push(r);
        }
      }
      lastUse[r] = t;
      return { ref: r, frames: frames.slice(), hit, victim };
    });
    return { steps, faults, hits: refs.length - faults };
  };

  /* ---------- teaching: contiguous allocation ---------- */
  M.fit = (holes, reqs, how) => {
    const free = holes.slice();
    const used = holes.map(() => []);
    let last = 0;
    const res = reqs.map((r, ri) => {
      let idx = -1;
      if (how === 'first') {
        idx = free.findIndex(s => s >= r);
      } else if (how === 'next') {
        for (let k = 0; k < free.length; k++) {
          const j = (last + k) % free.length;
          if (free[j] >= r) { idx = j; break; }
        }
        if (idx >= 0) last = idx;
      } else {
        free.forEach((s, i) => {
          if (s < r) return;
          if (idx < 0 || (how === 'best' ? s < free[idx] : s > free[idx])) idx = i;
        });
      }
      if (idx >= 0) { free[idx] -= r; used[idx].push({ req: ri, size: r }); }
      return { req: r, hole: idx };
    });
    return { res, free, used };
  };
})();
