/* Niveles, mejoras, recompensa diaria y guardado del progreso (sin DOM: se prueba en Node). */
(function (root) {
  'use strict';
  const LEVEL_COUNT = 30;
  const ZONES = ['pradera', 'bosque', 'montana'];

  function levelDef(n) {
    const zone = Math.min(ZONES.length - 1, Math.floor((n - 1) / 10));
    const boss = n % 5 === 0;
    const d = n - 1;
    return {
      n, zone, boss,
      duration: boss ? 90 : 60,
      target: boss ? 0 : Math.round(110 + d * 34 + Math.pow(d, 1.5) * 3),
      waspEvery: Math.max(0.55, 2.6 - d * 0.07),       // segundos entre avispas
      waspSpeed: 34 + d * 1.6,                          // px/s
      armored: Math.min(0.45, d >= 3 ? 0.06 + d * 0.012 : 0),
      zigzag: Math.min(0.5, d >= 6 ? 0.08 + d * 0.012 : 0),
      flowerEvery: Math.max(0.45, 1.0 - d * 0.012),
      golden: 0.08,
      dropEvery: 7,
      bossHp: boss ? 40 + d * 6 : 0,
      bossSpeed: 50 + d * 1.5,
    };
  }

  // Mejoras permanentes con miel
  const UPGRADES = [
    { id: 'swarm',  max: 10, base: 60,  growth: 1.55 },   // abejas que te siguen: 3 + nivel
    { id: 'speed',  max: 8,  base: 80,  growth: 1.6 },    // velocidad de la reina
    { id: 'magnet', max: 8,  base: 90,  growth: 1.6 },    // radio para juntar polen
    { id: 'hive',   max: 6,  base: 120, growth: 1.7 },    // vida de la colmena: 3 + nivel
    { id: 'combo',  max: 6,  base: 100, growth: 1.65 },   // tiempo para mantener el combo
    { id: 'sting',  max: 6,  base: 150, growth: 1.75 },   // daño de tus abejas
  ];
  function upgradeCost(id, lvl) {
    const u = UPGRADES.find(x => x.id === id);
    return Math.round(u.base * Math.pow(u.growth, lvl));
  }

  // Potenciadores que se compran con jalea antes de un nivel
  const BOOSTERS = [
    { id: 'b_shield', cost: 10 },  // colmena invencible los primeros 15 s
    { id: 'b_bees',   cost: 10 },  // +4 abejas en este nivel
    { id: 'b_magnet', cost: 8 },   // imán gigante los primeros 20 s
  ];

  const DAILY = [
    { honey: 50 }, { honey: 80 }, { jelly: 5 }, { honey: 150 }, { honey: 220 }, { jelly: 10 }, { honey: 400, jelly: 20 },
  ];

  function stats(save, boosts) {
    const u = save.upg;
    boosts = boosts || {};
    return {
      bees: 3 + u.swarm + (boosts.b_bees ? 4 : 0),
      speed: 260 + u.speed * 28,
      magnet: 24 + u.magnet * 6,
      hiveHp: 3 + u.hive,
      comboTime: 1.6 + u.combo * 0.25,
      sting: 1 + u.sting * 0.5,
      honeyMult: save.vip ? 2 : 1,
    };
  }

  function newSave(now) {
    return {
      v: 2, honey: 0, jelly: 15, stars: {}, best: {}, unlocked: 1,
      upg: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
      vip: false, dailyDay: 0, lastDaily: 0, lastAdJelly: 0,
      settings: { sound: true, music: true, lang: null }, played: 0, created: now,
      tutorial: false,
    };
  }

  function load(str, now) {
    const s = newSave(now);
    if (!str) return s;
    try {
      const d = JSON.parse(str);
      if (!d || d.v !== 2) return s; // partidas de la versión 1 no se usan
      Object.assign(s, d);
      s.upg = Object.assign(newSave(now).upg, d.upg || {});
      s.settings = Object.assign(newSave(now).settings, d.settings || {});
      for (const k of ['honey', 'jelly']) if (!isFinite(s[k]) || s[k] < 0) s[k] = 0;
      s.unlocked = Math.max(1, Math.min(LEVEL_COUNT, s.unlocked | 0));
      return s;
    } catch (e) { return s; }
  }

  function buyUpgrade(save, id) {
    const u = UPGRADES.find(x => x.id === id);
    const lvl = save.upg[id];
    if (!u || lvl >= u.max) return false;
    const c = upgradeCost(id, lvl);
    if (save.honey < c) return false;
    save.honey -= c; save.upg[id] = lvl + 1;
    return true;
  }

  function dayKey(t) { const d = new Date(t); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); }
  function dailyState(save, now) {
    if (!save.lastDaily) return { ready: true, day: 0 };
    const diff = dayKey(now) - dayKey(save.lastDaily);
    if (diff <= 0) return { ready: false, day: save.dailyDay };
    // un día de racha perdido reinicia el calendario
    const consecutive = diff === 1 || (new Date(now).getDate() === 1 && diff < 32 && now - save.lastDaily < 2 * 864e5);
    return { ready: true, day: consecutive ? save.dailyDay % DAILY.length : 0 };
  }
  function claimDaily(save, now) {
    const st = dailyState(save, now);
    if (!st.ready) return null;
    const r = DAILY[st.day];
    save.honey += r.honey || 0; save.jelly += r.jelly || 0;
    save.lastDaily = now; save.dailyDay = st.day + 1;
    return r;
  }

  // Resultado de un nivel -> miel ganada y desbloqueos
  function finishLevel(save, n, res) {
    save.played++;
    if (!res.won) {
      const consolation = Math.round(res.score * 0.15 + (res.honeyBonus || 0)) * (save.vip ? 2 : 1);
      save.honey += consolation;
      return { honey: consolation, newBest: false };
    }
    const prevStars = save.stars[n] || 0;
    const honey = Math.round((res.score * 0.6 + res.stars * 15 + n * 4 + (res.honeyBonus || 0)) * (save.vip ? 2 : 1));
    save.honey += honey;
    save.stars[n] = Math.max(prevStars, res.stars);
    const newBest = !save.best[n] || res.score > save.best[n];
    if (newBest) save.best[n] = res.score;
    if (n >= save.unlocked && n < LEVEL_COUNT) save.unlocked = n + 1;
    if (prevStars === 0 && n % 5 === 0) save.jelly += 5; // premio por vencer a un jefe
    return { honey, newBest, firstWin: prevStars === 0 };
  }

  const IAP = [
    { id: 'jalea_pequena', jelly: 120 },
    { id: 'jalea_grande', jelly: 800 },
    { id: 'vip', vip: true },
  ];
  function deliverIap(save, id) {
    const p = IAP.find(x => x.id === id);
    if (!p) return false;
    if (p.jelly) save.jelly += p.jelly;
    if (p.vip) save.vip = true;
    return true;
  }

  function totalStars(save) { return Object.values(save.stars).reduce((a, b) => a + b, 0); }

  root.Levels = { LEVEL_COUNT, ZONES, UPGRADES, BOOSTERS, DAILY, levelDef, upgradeCost, stats, newSave, load,
    buyUpgrade, dailyState, claimDaily, finishLevel, IAP, deliverIap, totalStars,
    AD_JELLY: 5, AD_JELLY_COOLDOWN: 10 * 60 * 1000 };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Levels;
})(typeof globalThis !== 'undefined' ? globalThis : this);
