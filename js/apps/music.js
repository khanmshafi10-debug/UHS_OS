/* Music (Store app): three built-in tracks synthesised live with the Web Audio API,
 * plus audio files from this device. Keeps playing in the background while its
 * process is alive; killing the process stops the music. */
(function () {
  'use strict';
  const esc = OS.esc, svg = OS.svg;
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  const TRACKS = [
    { title: 'Morning Kernel', artist: 'UHS synth', bpm: 100, root: 60, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], scale: [0, 2, 4, 7, 9], wave: 'triangle', seed: 3, art: ['#ffb38a', '#e2462a'] },
    { title: 'Night Scheduler', artist: 'UHS synth', bpm: 84, root: 57, chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], scale: [0, 3, 5, 7, 10], wave: 'sine', seed: 11, art: ['#3f5fa8', '#0b1a3a'] },
    { title: 'Page Fault Funk', artist: 'UHS synth', bpm: 116, root: 62, chords: [[0, 3, 7], [5, 9, 12], [7, 10, 14], [3, 7, 10]], scale: [0, 3, 5, 7, 10], wave: 'square', seed: 29, art: ['#7fe0d4', '#0f6e6c'] },
  ];

  OS.register({
    id: 'music', name: 'Music', proc: 'com.uhs.music', pages: 4, icon: 'music', color: '#ec407a',
    store: { category: 'Apps', size: 96, version: '1.4', tag: 'Built-in tracks and your own songs',
      desc: 'Plays three built-in tracks that are synthesised live by the Web Audio API, and audio files you choose from this device. Music keeps playing when you leave the app, because its process stays alive in the background; force-stop the app and the music stops.' },
    mount(ctx) {
      let actx = null, master = null, analyser = null, seqTimer = 0, raf = 0, audio = null, srcNode = null;
      let list = TRACKS.map(t => Object.assign({ kind: 'synth' }, t)), cur = 0, playing = false, started = 0, nextT = 0, step = 0;

      ctx.body.innerHTML = '<div class="mu-art"><canvas class="mu-viz" aria-hidden="true"></canvas><span class="mu-ic">' + svg('music') + '</span></div>' +
        '<div class="mu-meta"><b class="mu-t"></b><span class="mu-a"></span></div><div class="mu-time"><span class="mu-el">0:00</span><span class="mu-bar"><i></i></span><span class="mu-du"></span></div>' +
        '<div class="mu-ctl"><button class="icb" data-act="prev" aria-label="Previous">' + svg('prev') + '</button><button class="mu-play" data-act="play" aria-label="Play"></button><button class="icb" data-act="next" aria-label="Next">' + svg('step') + '</button></div>' +
        '<div class="row" style="justify-content:space-between"><span class="lbl" style="margin:0">Playlist</span><label class="btn text sm">' + svg('plus') + 'Add songs<input type="file" accept="audio/*" multiple hidden id="mu-file"></label></div><div class="mu-list"></div>';
      const $ = s => ctx.body.querySelector(s);
      const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

      function ensureAudio() {
        if (actx) return;
        actx = new (window.AudioContext || window.webkitAudioContext)();
        master = actx.createGain();
        master.gain.value = 0.22;
        analyser = actx.createAnalyser();
        analyser.fftSize = 64;
        master.connect(analyser);
        analyser.connect(actx.destination);
      }
      function note(freq, t, dur, type, vol) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type;
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
      function schedule() {
        const tr = list[cur], spb = 60 / tr.bpm / 2;
        while (nextT < actx.currentTime + 0.15) {
          const bar = Math.floor(step / 8) % 4, chord = tr.chords[bar], pos = step % 8;
          if (pos === 0) chord.forEach(n => note(midi(tr.root + n), nextT, spb * 8, 'triangle', 0.045));
          if (pos % 4 === 0) note(midi(tr.root - 12 + chord[0]), nextT, spb * 3, 'sine', 0.16);
          const r = Math.abs(Math.sin((step + 1) * tr.seed * 12.9898)) % 1;
          if (r > 0.38) note(midi(tr.root + 12 + tr.scale[Math.floor(r * 100) % tr.scale.length] + (r > 0.85 ? 12 : 0)), nextT, spb * 1.6, tr.wave, tr.wave === 'square' ? 0.03 : 0.06);
          if (pos % 2 === 1) note(9000, nextT, 0.03, 'square', 0.006);
          nextT += spb;
          step++;
        }
      }
      function stop() {
        clearInterval(seqTimer);
        seqTimer = 0;
        if (audio) { audio.pause(); }
        playing = false;
        const p = K.Proc.get(ctx.pid);
        if (p) p.io = OS.fg && OS.fg.id === 'music' ? 0.35 : 0.9;
        paint();
      }
      let lastNote = -1;
      function play() {
        ensureAudio();
        actx.resume();
        const tr = list[cur];
        if (tr.kind === 'file' && audio && audio.dataset.i === String(cur)) audio.play();   // resume the paused song
        else {
          stopSources();
          if (tr.kind === 'synth') {
            step = 0;
            nextT = actx.currentTime + 0.06;
            seqTimer = setInterval(schedule, 30);
            started = Date.now();
          } else {
            audio = new Audio(tr.url);
            audio.dataset.i = String(cur);
            srcNode = actx.createMediaElementSource(audio);   // route through the analyser for the visualiser
            srcNode.connect(master);
            audio.addEventListener('ended', () => next(1));
            audio.play().catch(() => OS.toast('This file cannot be played', 'warn'));
          }
        }
        playing = true;
        const p = K.Proc.get(ctx.pid);
        if (p) p.io = 0.2;
        if (lastNote !== cur) {
          lastNote = cur;
          K.printk('audio: pid ' + ctx.pid + ' playing "' + tr.title + '"');
          OS.notify('Now playing', tr.title + ' · ' + tr.artist, 'music', '#ec407a');
        }
        paint();
        loop();
      }
      function stopSources() {
        clearInterval(seqTimer);
        seqTimer = 0;
        if (audio) { audio.pause(); audio = null; }
        if (srcNode) { try { srcNode.disconnect(); } catch (e) { /* gone */ } srcNode = null; }
      }
      function next(d) { cur = (cur + d + list.length) % list.length; if (playing) play(); else paint(); }

      function paint() {
        const tr = list[cur];
        ctx.body.querySelector('.mu-art').style.background = 'linear-gradient(150deg,' + tr.art[0] + ',' + tr.art[1] + ')';
        $('.mu-t').textContent = tr.title;
        $('.mu-a').textContent = tr.artist;
        $('.mu-play').innerHTML = svg(playing ? 'pause' : 'play');
        $('.mu-play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
        $('.mu-du').textContent = tr.kind === 'file' && audio && audio.duration ? fmt(audio.duration) : tr.kind === 'synth' ? 'live' : '';
        $('.mu-list').innerHTML = list.map((t, i) => '<button class="sl' + (i === cur ? ' on' : '') + '" data-i="' + i + '"><span class="si" style="--c:' + t.art[1] + '">' + svg(i === cur && playing ? 'pause' : 'music') + '</span><span class="tx"><b>' + esc(t.title) + '</b><small>' + esc(t.artist) + '</small></span></button>').join('');
      }
      function loop() {
        cancelAnimationFrame(raf);
        const cv = $('.mu-viz');
        const draw = () => {
          raf = requestAnimationFrame(draw);
          if (!playing || !analyser || !OS.fg || OS.fg.id !== 'music') return;
          const tr = list[cur], el = tr.kind === 'file' && audio ? audio.currentTime : (Date.now() - started) / 1000;
          $('.mu-el').textContent = fmt(el);
          $('.mu-bar i').style.width = tr.kind === 'file' && audio && audio.duration ? (audio.currentTime / audio.duration) * 100 + '%' : ((el % 60) / 60) * 100 + '%';
          const w = cv.clientWidth, h = cv.clientHeight;
          if (cv.width !== w) { cv.width = w; cv.height = h; }
          const data = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(data);
          const g = cv.getContext('2d');
          g.clearRect(0, 0, w, h);
          g.fillStyle = 'rgba(255,255,255,.55)';
          const n = 24, bw = w / n;
          for (let i = 0; i < n; i++) { const v = data[i + 2] / 255; g.fillRect(i * bw + 2, h - v * h * 0.9, bw - 4, v * h * 0.9); }
        };
        draw();
      }

      $('#mu-file').addEventListener('change', e => {
        [...e.target.files].forEach(f => list.push({ kind: 'file', title: f.name.replace(/\.[^.]+$/, ''), artist: 'From this device', url: URL.createObjectURL(f), art: ['#9e9e9e', '#424242'] }));
        e.target.value = '';
        paint();
      });
      ctx.body.addEventListener('click', e => {
        const t = e.target.closest('[data-act],[data-i]');
        if (!t) return;
        if (t.dataset.i) { cur = +t.dataset.i; play(); return; }
        const a = t.dataset.act;
        if (a === 'play') { if (playing) stop(); else play(); }
        else if (a === 'next') next(1);
        else if (a === 'prev') next(-1);
      });

      paint();
      return {
        onResume() { if (playing) { const p = K.Proc.get(ctx.pid); if (p) p.io = 0.2; loop(); } },
        unmount() { stopSources(); cancelAnimationFrame(raf); list.forEach(t => { if (t.url) URL.revokeObjectURL(t.url); }); if (actx) actx.close(); },
      };
    },
  });
})();
