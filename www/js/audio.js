/* Música y efectos generados en el momento con Web Audio (no usa archivos de sonido). */
(function (root) {
  'use strict';
  let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
  let sfxOn = true, musicOn = true, current = null, timer = null, nextTime = 0, stepIdx = 0;

  function init() {
    if (ctx) return true;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = musicOn ? 0.32 : 0; musicGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = sfxOn ? 0.7 : 0; sfxGain.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function resume() { if (init() && ctx.state === 'suspended') ctx.resume(); }

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  function tone(freq, start, dur, type, vol, dest, slideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(dest || sfxGain); o.start(start); o.stop(start + dur + 0.02);
  }
  function noise(start, dur, vol, freq, dest) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq || 2000; f.Q.value = 0.8;
    g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxGain); s.start(start); s.stop(start + dur + 0.02);
  }

  // ---------- efectos ----------
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const SFX = {
    pollen(combo) {
      const n = 72 + PENTA[Math.min(PENTA.length - 1, (combo || 0) % 11)];
      tone(midi(n), ctx.currentTime, 0.12, 'triangle', 0.25);
      tone(midi(n + 12), ctx.currentTime + 0.03, 0.08, 'sine', 0.08);
    },
    golden() { const t = ctx.currentTime; [76, 79, 84, 88].forEach((n, i) => tone(midi(n), t + i * 0.05, 0.15, 'triangle', 0.2)); },
    swat() { const t = ctx.currentTime; noise(t, 0.09, 0.5, 1400); tone(320, t, 0.1, 'square', 0.12, null, 90); },
    hit() { noise(ctx.currentTime, 0.05, 0.3, 3000); },
    miss() { tone(260, ctx.currentTime, 0.05, 'sine', 0.05); },
    drop() { const t = ctx.currentTime; tone(midi(84), t, 0.08, 'sine', 0.2); tone(midi(91), t + 0.06, 0.12, 'sine', 0.18); },
    power() { const t = ctx.currentTime; [60, 64, 67, 72, 76].forEach((n, i) => tone(midi(n), t + i * 0.045, 0.14, 'square', 0.08)); },
    hiveHit() { const t = ctx.currentTime; tone(160, t, 0.3, 'sawtooth', 0.18, null, 60); noise(t, 0.2, 0.3, 400); },
    shield() { tone(midi(79), ctx.currentTime, 0.15, 'sine', 0.15, null, midi(91)); },
    combo() { const t = ctx.currentTime; [72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.06, 0.18, 'triangle', 0.18)); },
    comboLost() { const t = ctx.currentTime; tone(midi(67), t, 0.15, 'triangle', 0.1); tone(midi(62), t + 0.1, 0.2, 'triangle', 0.1); },
    bossHit() { noise(ctx.currentTime, 0.06, 0.25, 900); tone(140, ctx.currentTime, 0.08, 'square', 0.08, null, 80); },
    bossShoot() { tone(500, ctx.currentTime, 0.2, 'sawtooth', 0.06, null, 200); },
    bossIn() { const t = ctx.currentTime; [48, 51, 55, 58].forEach((n, i) => tone(midi(n), t + i * 0.12, 0.3, 'sawtooth', 0.12)); },
    bossDown() { const t = ctx.currentTime; noise(t, 0.6, 0.5, 300); [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(midi(n), t + 0.2 + i * 0.07, 0.25, 'triangle', 0.18)); },
    win() { const t = ctx.currentTime; [[72, 0], [76, .12], [79, .24], [84, .36], [79, .5], [84, .62]].forEach(([n, d]) => { tone(midi(n), t + d, 0.3, 'triangle', 0.22); tone(midi(n - 12), t + d, 0.3, 'sine', 0.12); }); },
    lose() { const t = ctx.currentTime; [67, 63, 60, 55].forEach((n, i) => tone(midi(n), t + i * 0.16, 0.35, 'triangle', 0.18)); },
    click() { tone(midi(81), ctx.currentTime, 0.05, 'sine', 0.12); },
    buy() { const t = ctx.currentTime; tone(midi(76), t, 0.08, 'square', 0.08); tone(midi(83), t + 0.07, 0.14, 'square', 0.08); },
    star(i) { tone(midi(79 + (i || 0) * 5), ctx.currentTime, 0.25, 'triangle', 0.22); },
    coin() { tone(midi(88), ctx.currentTime, 0.06, 'square', 0.06); tone(midi(95), ctx.currentTime + 0.05, 0.12, 'square', 0.06); },
  };
  function play(name, arg) {
    if (!sfxOn || !init() || !SFX[name]) return;
    try { SFX[name](arg); } catch (e) { /* sin sonido */ }
  }

  // ---------- música por pasos (corcheas) ----------
  // Progresiones en grados: cada compás 8 pasos.
  const SONGS = {
    map: { bpm: 96, root: 60, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], lead: 'sine', drums: false, mel: [0, null, 2, 4, null, 4, 2, null, 7, null, 4, null, 2, 0, null, null] },
    level: { bpm: 128, root: 62, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], lead: 'triangle', drums: true, mel: [0, 4, 7, 4, 9, 7, 4, 2, 0, 2, 4, 7, 4, 2, 0, null] },
    boss: { bpm: 144, root: 57, chords: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], lead: 'square', drums: true, mel: [0, 3, 7, 3, 8, 7, 3, 0, 12, 10, 8, 7, 5, 3, 2, null] },
  };
  function schedule() {
    if (!current || !ctx) return;
    const song = SONGS[current], stepDur = 60 / song.bpm / 2;
    while (nextTime < ctx.currentTime + 0.15) {
      const bar = Math.floor(stepIdx / 8) % song.chords.length, s = stepIdx % 8;
      const ch = song.chords[bar];
      if (s === 0 || s === 4) tone(midi(song.root - 24 + ch[0]), nextTime, stepDur * 3.5, 'sine', 0.35, musicGain);
      if (s % 2 === 0) tone(midi(song.root + ch[(s / 2) % 3]), nextTime, stepDur * 1.6, 'sine', 0.08, musicGain);
      const m = song.mel[stepIdx % song.mel.length];
      if (m !== null && (stepIdx % 32) >= 16) tone(midi(song.root + 12 + m), nextTime, stepDur * 1.8, song.lead, song.lead === 'square' ? 0.05 : 0.12, musicGain);
      if (song.drums) {
        if (s === 0 || s === 4) tone(110, nextTime, 0.12, 'sine', 0.5, musicGain, 40);
        if (s === 2 || s === 6) noise(nextTime, 0.08, 0.18, 2500, musicGain);
        noise(nextTime, 0.025, 0.05, 8000, musicGain);
      }
      nextTime += stepDur; stepIdx++;
    }
  }
  function music(name) {
    if (current === name) return;
    current = name;
    if (!init()) return;
    stepIdx = 0; nextTime = ctx.currentTime + 0.1;
    if (!timer) timer = setInterval(schedule, 30);
  }
  function stopMusic() { current = null; }

  root.Sound = {
    resume, play, music, stopMusic,
    setSfx(on) { sfxOn = on; if (sfxGain) sfxGain.gain.value = on ? 0.7 : 0; },
    setMusic(on) { musicOn = on; if (musicGain) musicGain.gain.value = on ? 0.32 : 0; },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
