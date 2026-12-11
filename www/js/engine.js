/* Partida en tiempo real: la reina sigue tu dedo, el enjambre la sigue en fila,
 * junta polen de las flores, choca o toca avispas, atrapa gotas de miel y potenciadores.
 * Sin DOM: el dibujo está en render.js. Mundo lógico de 360 x 640. */
(function (root) {
  'use strict';
  const W = 360, H = 640;
  const HIVE = { x: 180, y: 588, r: 34 };

  function rng(seed) { // generador simple y repetible
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

  function create(def, st, opts) {
    opts = opts || {};
    const g = {
      def, st, rnd: rng(opts.seed || Date.now()),
      t: 0, timeLeft: def.duration, over: false, won: false, paused: false,
      score: 0, pollen: 0, swats: 0, combo: 0, comboTimer: 0, bestCombo: 0, honeyBonus: 0,
      hiveHp: st.hiveHp, hiveMax: st.hiveHp, hiveHits: 0, shieldUntil: opts.shield ? 15 : 0,
      magnetUntil: opts.magnet ? 20 : 0, frenzyUntil: 0,
      queen: { x: 180, y: 430, tx: 180, ty: 430, angle: 0 },
      trail: [], followers: [], flowers: [], wasps: [], drops: [], powerups: [], stingers: [],
      boss: null, events: [], touching: false,
      nextWasp: 2.2, nextFlower: 0.2, nextDrop: def.dropEvery, nextPower: 12, continued: false,
    };
    for (let i = 0; i < 400; i++) g.trail.push({ x: 180, y: 430 + i * 0.5 });
    for (let i = 0; i < st.bees; i++) g.followers.push({ x: 180, y: 440 + i * 10, hitCd: 0, wing: g.rnd() * 6 });
    if (def.boss) g.boss = { x: 180, y: -60, hp: def.bossHp, max: def.bossHp, phase: 0, t: 0, enter: true, hitCd: 0, flash: 0, diveT: 0 };
    // primeras flores para empezar con algo que hacer
    for (let i = 0; i < 3; i++) spawnFlower(g);
    return g;
  }

  function emit(g, type, x, y, extra) { g.events.push(Object.assign({ type, x, y }, extra || {})); }

  function addCombo(g) {
    g.combo++; g.comboTimer = g.st.comboTime;
    if (g.combo > g.bestCombo) g.bestCombo = g.combo;
    if (g.combo % 10 === 0) emit(g, 'comboMilestone', g.queen.x, g.queen.y, { combo: g.combo });
  }
  function mult(g) { return Math.min(4, 1 + Math.floor(g.combo / 5) * 0.5) * (g.t < g.frenzyUntil ? 2 : 1); }

  function spawnFlower(g) {
    if (g.flowers.length >= 7) return;
    const golden = g.rnd() < g.def.golden;
    let x, y, tries = 0;
    do { x = 30 + g.rnd() * 300; y = 90 + g.rnd() * 400; tries++; }
    while (tries < 10 && (g.flowers.some(f => dist2(f, { x, y }) < 60 * 60) || dist2({ x, y }, HIVE) < 90 * 90));
    g.flowers.push({ x, y, golden, grow: 0, ttl: golden ? 6 : 9 + g.rnd() * 3, pollen: golden ? 5 : 1, hue: Math.floor(g.rnd() * 4) });
  }

  function spawnWasp(g) {
    const side = g.rnd();
    let x, y;
    if (side < 0.6) { x = 20 + g.rnd() * 320; y = -20; }
    else if (side < 0.8) { x = -20; y = 40 + g.rnd() * 300; }
    else { x = W + 20; y = 40 + g.rnd() * 300; }
    const armored = g.rnd() < g.def.armored;
    const zig = !armored && g.rnd() < g.def.zigzag;
    g.wasps.push({ x, y, hp: armored ? 3 : 1, max: armored ? 3 : 1, armored, zig, t: g.rnd() * 6,
      speed: g.def.waspSpeed * (armored ? 0.75 : zig ? 1.15 : 1) * (0.9 + g.rnd() * 0.2), hitCd: 0, flash: 0 });
  }

  function spawnPower(g) {
    const kinds = ['magnet', 'frenzy', 'shield', 'bomb'];
    const kind = kinds[Math.floor(g.rnd() * kinds.length)];
    g.powerups.push({ kind, x: 40 + g.rnd() * 280, y: 120 + g.rnd() * 300, ttl: 7, bob: 0 });
  }

  // ---- entrada del jugador ----
  function pointerMove(g, x, y) { g.queen.tx = x; g.queen.ty = Math.min(y, H - 70); g.touching = true; }
  function pointerUp(g) { g.touching = false; }
  // toque rápido: golpea avispas, atrapa gotas y potenciadores cerca del dedo
  function tapAt(g, x, y) {
    if (g.over) return false;
    const p = { x, y }; let hit = false;
    for (const d of g.drops) if (!d.dead && dist2(d, p) < 34 * 34) { catchDrop(g, d); hit = true; }
    for (const pu of g.powerups) if (!pu.dead && dist2(pu, p) < 32 * 32) { takePower(g, pu); hit = true; }
    let best = null, bd = 36 * 36;
    for (const w of g.wasps) { const d = dist2(w, p); if (!w.dead && d < bd) { bd = d; best = w; } }
    if (best) { damageWasp(g, best, 1, true); hit = true; }
    if (g.boss && !g.boss.dead && !g.boss.enter && dist2(g.boss, p) < 50 * 50) { damageBoss(g, 1, x, y); hit = true; }
    for (const s of g.stingers) if (!s.dead && dist2(s, p) < 26 * 26) { s.dead = true; emit(g, 'pop', s.x, s.y); hit = true; }
    if (!hit) emit(g, 'miss', x, y);
    return hit;
  }

  function catchDrop(g, d) {
    d.dead = true;
    const v = d.big ? 25 : 8;
    g.honeyBonus += v;
    emit(g, 'drop', d.x, d.y, { value: v });
  }
  function takePower(g, pu) {
    pu.dead = true;
    if (pu.kind === 'magnet') g.magnetUntil = g.t + 10;
    if (pu.kind === 'frenzy') g.frenzyUntil = g.t + 10;
    if (pu.kind === 'shield') g.shieldUntil = g.t + 10;
    if (pu.kind === 'bomb') {
      for (const w of g.wasps) if (!w.dead) damageWasp(g, w, 99, false);
      for (const s of g.stingers) s.dead = true;
      if (g.boss && !g.boss.dead && !g.boss.enter) damageBoss(g, 8, g.boss.x, g.boss.y);
    }
    emit(g, 'power', pu.x, pu.y, { kind: pu.kind });
  }
  function damageWasp(g, w, dmg, byTap) {
    w.hp -= dmg; w.flash = 0.15;
    if (w.hp <= 0) {
      w.dead = true; g.swats++; addCombo(g);
      const pts = Math.round((w.armored ? 4 : 2) * mult(g));
      g.score += pts;
      emit(g, 'swat', w.x, w.y, { pts, armored: w.armored, byTap });
    } else emit(g, 'hit', w.x, w.y);
  }
  function damageBoss(g, dmg, x, y) {
    const b = g.boss; b.hp -= dmg; b.flash = 0.12;
    emit(g, 'bossHit', x, y);
    if (b.hp <= 0 && !b.dead) {
      b.dead = true; g.score += 50; g.honeyBonus += 60;
      emit(g, 'bossDown', b.x, b.y);
    }
  }

  // ---- paso de simulación ----
  function step(g, dt) {
    if (g.over || g.paused) return;
    g.t += dt; g.timeLeft -= dt;
    const st = g.st, def = g.def, q = g.queen;

    // reina
    const dx = q.tx - q.x, dy = q.ty - q.y, d = Math.hypot(dx, dy);
    if (d > 1) {
      const mv = Math.min(d, st.speed * dt * (g.touching ? 1 : 0.5));
      q.x += dx / d * mv; q.y += dy / d * mv; q.angle = Math.atan2(dy, dx);
    }
    q.x = Math.max(12, Math.min(W - 12, q.x)); q.y = Math.max(40, Math.min(H - 60, q.y));
    // la estela se guarda por distancia recorrida, así la fila de abejas queda pareja
    const last = g.trail[0];
    if (dist2(last, q) > 9) { g.trail.unshift({ x: q.x, y: q.y }); if (g.trail.length > 400) g.trail.pop(); }
    g.followers.forEach((f, i) => {
      const target = g.trail[Math.min(g.trail.length - 1, (i + 1) * 5)];
      f.x += (target.x - f.x) * Math.min(1, dt * 12); f.y += (target.y - f.y) * Math.min(1, dt * 12);
      f.hitCd = Math.max(0, f.hitCd - dt); f.wing += dt * 30;
    });

    // combo
    if (g.comboTimer > 0) { g.comboTimer -= dt; if (g.comboTimer <= 0) { if (g.combo >= 5) emit(g, 'comboLost', q.x, q.y, { combo: g.combo }); g.combo = 0; } }

    // aparecer cosas
    g.nextFlower -= dt; if (g.nextFlower <= 0) { spawnFlower(g); g.nextFlower = def.flowerEvery * (0.7 + g.rnd() * 0.6); }
    const waspRate = def.boss ? def.waspEvery * 1.8 : def.waspEvery * (1 - Math.min(0.35, g.t / def.duration * 0.35));
    g.nextWasp -= dt; if (g.nextWasp <= 0 && !(g.boss && g.boss.enter)) { spawnWasp(g); g.nextWasp = waspRate * (0.6 + g.rnd() * 0.8); }
    g.nextDrop -= dt; if (g.nextDrop <= 0) { g.drops.push({ x: 30 + g.rnd() * 300, y: -16, vy: 70 + g.rnd() * 40, big: g.rnd() < 0.2, sway: g.rnd() * 6 }); g.nextDrop = def.dropEvery * (0.6 + g.rnd() * 0.8); }
    g.nextPower -= dt; if (g.nextPower <= 0) { spawnPower(g); g.nextPower = 14 + g.rnd() * 8; }

    // flores: se juntan con la reina o cualquier abeja del enjambre
    const mag = st.magnet * (g.t < g.magnetUntil ? 2.6 : 1);
    const collectors = [q, ...g.followers];
    for (const f of g.flowers) {
      f.grow = Math.min(1, f.grow + dt * 2.5); f.ttl -= dt;
      if (f.ttl <= 0) { f.dead = true; emit(g, 'wilt', f.x, f.y); continue; }
      if (f.grow < 0.6) continue;
      for (const c of collectors) {
        if (dist2(c, f) < (mag + 10) ** 2) {
          f.dead = true; addCombo(g);
          const pts = Math.round(f.pollen * 2 * mult(g));
          g.score += pts; g.pollen += f.pollen;
          emit(g, 'pollen', f.x, f.y, { pts, golden: f.golden, combo: g.combo });
          break;
        }
      }
    }

    // avispas
    for (const w of g.wasps) {
      if (w.dead) continue;
      w.t += dt; w.flash = Math.max(0, w.flash - dt); w.hitCd = Math.max(0, w.hitCd - dt);
      const tx = HIVE.x - w.x, ty = HIVE.y - w.y, td = Math.hypot(tx, ty) || 1;
      let vx = tx / td * w.speed, vy = ty / td * w.speed;
      if (w.zig) { vx += Math.cos(w.t * 5) * 90; }
      else { vx += Math.sin(w.t * 3) * 18; }
      w.x += vx * dt; w.y += vy * dt; w.dir = vx < 0 ? -1 : 1;
      // choque con la reina y el enjambre
      if (w.hitCd <= 0) {
        if (dist2(w, q) < 22 * 22) { damageWasp(g, w, st.sting, false); w.hitCd = 0.25; }
        else for (const f of g.followers) { if (f.hitCd <= 0 && dist2(w, f) < 18 * 18) { damageWasp(g, w, st.sting, false); f.hitCd = 0.35; w.hitCd = 0.25; break; } }
      }
      if (!w.dead && td < HIVE.r) { w.dead = true; hurtHive(g, w.armored ? 2 : 1, w.x, w.y); }
    }

    // gotas de miel que caen
    for (const dr of g.drops) {
      if (dr.dead) continue;
      dr.y += dr.vy * dt; dr.x += Math.sin(g.t * 2 + dr.sway) * 20 * dt;
      if (dist2(dr, q) < 24 * 24) catchDrop(g, dr);
      else if (dr.y > H + 20) dr.dead = true;
    }
    // potenciadores
    for (const pu of g.powerups) {
      if (pu.dead) continue;
      pu.ttl -= dt; pu.bob += dt;
      if (pu.ttl <= 0) pu.dead = true;
      else if (dist2(pu, q) < 26 * 26) takePower(g, pu);
    }

    // jefe
    const b = g.boss;
    if (b && !b.dead) {
      b.t += dt; b.flash = Math.max(0, b.flash - dt); b.hitCd = Math.max(0, b.hitCd - dt);
      if (b.enter) { b.y += 60 * dt; if (b.y >= 120) { b.enter = false; emit(g, 'bossIn', b.x, b.y); } }
      else {
        const rage = b.hp < b.max * 0.4 ? 1.5 : 1;
        b.x = 180 + Math.sin(b.t * 0.9 * rage) * 120;
        b.y = 130 + Math.sin(b.t * 1.7) * 30;
        b.diveT += dt;
        if (b.diveT > 2.6 / rage) {
          b.diveT = 0;
          const n = rage > 1 ? 3 : 2;
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(HIVE.y - b.y, HIVE.x - b.x) + (i - (n - 1) / 2) * 0.22;
            g.stingers.push({ x: b.x, y: b.y + 30, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120 });
          }
          emit(g, 'bossShoot', b.x, b.y);
        }
        if (b.hitCd <= 0) {
          let hits = dist2(b, q) < 48 * 48 ? 1 : 0;
          for (const f of g.followers) if (f.hitCd <= 0 && dist2(b, f) < 46 * 46) { hits++; f.hitCd = 0.3; }
          if (hits) { damageBoss(g, hits * st.sting * 0.6, q.x, q.y); b.hitCd = 0.25; }
        }
      }
    }
    for (const s of g.stingers) {
      if (s.dead) continue;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (dist2(s, q) < 18 * 18) { s.dead = true; emit(g, 'pop', s.x, s.y); }
      else if (dist2(s, HIVE) < HIVE.r * HIVE.r) { s.dead = true; hurtHive(g, 1, s.x, s.y); }
      else if (s.y > H + 20 || s.x < -20 || s.x > W + 20) s.dead = true;
    }

    // limpiar
    for (const k of ['flowers', 'wasps', 'drops', 'powerups', 'stingers']) if (g[k].some(e => e.dead)) g[k] = g[k].filter(e => !e.dead);

    // fin
    if (def.boss && b && b.dead) return end(g, true);
    if (g.hiveHp <= 0) return end(g, false, 'hive');
    if (g.timeLeft <= 0) return end(g, def.boss ? false : g.score >= def.target, 'time');
  }

  function hurtHive(g, dmg, x, y) {
    if (g.t < g.shieldUntil) { emit(g, 'shieldBlock', x, y); return; }
    g.hiveHp -= dmg; g.hiveHits++;
    emit(g, 'hiveHit', x, y, { hp: g.hiveHp });
  }

  function end(g, won, reason) {
    g.over = true; g.won = won; g.reason = reason || '';
    let stars = 0;
    if (won) {
      if (g.def.boss) stars = g.hiveHits === 0 ? 3 : g.hiveHp >= g.hiveMax / 2 ? 2 : 1;
      else stars = g.score >= g.def.target * 2 ? 3 : g.score >= g.def.target * 1.5 ? 2 : 1;
    }
    g.stars = stars;
    emit(g, won ? 'win' : 'lose', 180, 320);
  }

  // anuncio o VIP: colmena llena y 15 segundos más, una vez por nivel
  function continueGame(g) {
    if (g.continued) return false;
    g.continued = true; g.over = false; g.won = false;
    g.hiveHp = g.hiveMax; g.shieldUntil = g.t + 4;
    if (g.timeLeft < 15) g.timeLeft = 15;
    for (const w of g.wasps) w.dead = true;
    g.wasps = []; g.stingers = [];
    emit(g, 'continue', 180, 320);
    return true;
  }

  function result(g) {
    return { won: g.won, score: g.score, stars: g.stars || 0, pollen: g.pollen, swats: g.swats, bestCombo: g.bestCombo, honeyBonus: g.honeyBonus };
  }

  root.Engine = { W, H, HIVE, create, step, pointerMove, pointerUp, tapAt, continueGame, result, mult };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Engine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
