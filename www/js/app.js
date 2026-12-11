/* Pantallas, menús y bucle de juego de Colmenita (versión de acción). */
(function () {
  'use strict';
  const L = window.Levels, E = window.Engine, P = window.Platform, S = window.Sound, A = window.ART;
  const t = (k, v) => I18N.t(k, v);
  const $ = id => document.getElementById(id);
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1).replace('.0', '') + 'k' : String(Math.floor(n));
  const now = () => Date.now();

  let save = L.newSave(now());
  let renderer = null, game = null, level = 0, boosts = {}, ended = false, rafId = 0, lastT = 0;
  let view = 'map', tutorialStep = -1, tipEl = null;

  // ---------- guardado ----------
  let saveTimer = 0;
  function persist(soon) {
    clearTimeout(saveTimer);
    const run = () => P.Storage.save(JSON.stringify(save));
    if (soon) saveTimer = setTimeout(run, 400); else run();
  }

  // ---------- avisos y ventanas ----------
  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 1800);
    setTimeout(() => el.remove(), 2300);
  }
  function modal(html, cls) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal ${cls || ''}">${html}</div>`;
    $('modals').appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('in'));
    return { el: wrap.firstElementChild, close() { wrap.classList.remove('in'); setTimeout(() => wrap.remove(), 200); } };
  }
  function closeAllModals() { $('modals').innerHTML = ''; }
  const ui = {
    confirm(text) {
      return new Promise(res => {
        const m = modal(`<p class="msg">${text}</p><div class="row"><button class="btn ghost" data-a="no">${t('no')}</button><button class="btn" data-a="yes">${t('yes')}</button></div>`);
        m.el.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (!a) return; S.play('click'); m.close(); res(a.dataset.a === 'yes'); });
      });
    },
    demoAd() { // anuncio simulado en el navegador
      return new Promise(res => {
        const m = modal(`<div class="ad-demo"><div class="ad-tag">AD</div><h3>${t('adDemo')}</h3><p>${t('adDemoText')}</p><div class="ad-count">3</div><button class="btn" disabled>${t('close')}</button></div>`);
        let n = 3; const cnt = m.el.querySelector('.ad-count'), b = m.el.querySelector('button');
        const iv = setInterval(() => { n--; cnt.textContent = Math.max(0, n); if (n <= 0) { clearInterval(iv); b.disabled = false; } }, 1000);
        b.onclick = () => { m.close(); res(true); };
      });
    },
  };
  // anuncio con recompensa; con VIP no hace falta verlo
  async function rewarded() {
    if (save.vip) return true;
    S.suspend();
    toast(t('adLoading'));
    const ok = await P.Ads.showRewarded(ui);
    S.resume();
    if (!ok) toast(t('adFail'));
    return ok;
  }
  const icon = (k, cls) => `<span class="i ${cls || ''}">${A[k] || ''}</span>`;

  // ---------- barra superior ----------
  function updateBar() {
    $('honey').textContent = fmt(save.honey);
    $('jelly').textContent = fmt(save.jelly);
    $('starsTotal').textContent = L.totalStars(save) + '/' + L.LEVEL_COUNT * 3;
    const ds = L.dailyState(save, now());
    $('navShop').classList.toggle('dot', ds.ready);
  }

  // ---------- mapa ----------
  const NODE_GAP = 96, ZONE_HEAD = 70;
  function nodePos(n) { // nivel 1 abajo, nivel 30 arriba
    const i = n - 1, zone = Math.floor(i / 10);
    const fromBottom = i * NODE_GAP + zone * ZONE_HEAD + 90;
    return { x: 50 + Math.sin(i * 0.95) * 28, y: fromBottom };
  }
  function renderMap() {
    const total = (L.LEVEL_COUNT - 1) * NODE_GAP + 3 * ZONE_HEAD + 200;
    const pts = [];
    let html = '';
    for (let z = 0; z < 3; z++) { // franjas de color por zona
      const y0 = nodePos(z * 10 + 1).y - 70, y1 = z === 2 ? total : nodePos(z * 10 + 11).y - 70;
      const locked = save.unlocked < z * 10 + 1;
      html += `<div class="zone z${z}" style="bottom:${y0}px;height:${y1 - y0}px"><div class="zone-name ${locked ? 'locked' : ''}" style="top:4px">${t('z' + z)}</div></div>`;
    }
    for (let n = 1; n <= L.LEVEL_COUNT; n++) {
      const p = nodePos(n), def = L.levelDef(n), st = save.stars[n] || 0;
      const locked = n > save.unlocked, current = n === save.unlocked;
      pts.push(p);
      const stars = [0, 1, 2].map(i => icon(i < st ? 'star' : 'starEmpty', 'st')).join('');
      html += `<button class="node ${def.boss ? 'boss' : ''} ${locked ? 'locked' : ''} ${current ? 'current' : ''} ${st ? 'done' : ''}" data-level="${n}" style="left:${p.x}%;bottom:${p.y}px">
        ${current ? `<span class="you">${A.queen}</span>` : ''}
        <span class="num">${locked ? icon('lock') : def.boss ? icon('hornet', 'bossi') : n}</span>
        ${!locked ? `<span class="stars">${stars}</span>` : ''}</button>`;
    }
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${total - p.y}`).join(' ');
    const doneUntil = Math.max(1, save.unlocked);
    const pathDone = pts.slice(0, doneUntil).map((p, i) => `${i ? 'L' : 'M'}${p.x} ${total - p.y}`).join(' ');
    $('mapPath').style.height = total + 'px';
    $('mapPath').innerHTML = `<svg class="trail" viewBox="0 0 100 ${total}" preserveAspectRatio="none">
      <path d="${path}" class="road"/><path d="${pathDone}" class="road done"/></svg>` + html;
  }
  function scrollMapToCurrent() {
    const sc = $('mapScroll'), p = nodePos(save.unlocked);
    const total = parseFloat($('mapPath').style.height) || 0;
    sc.scrollTop = Math.max(0, total - p.y - sc.clientHeight * 0.6);
  }

  // ---------- mejoras ----------
  function renderUpg() {
    $('upgView').innerHTML = `<p class="hint">${t('upgHint')}</p>` + L.UPGRADES.map(u => {
      const lvl = save.upg[u.id], maxed = lvl >= u.max, cost = maxed ? 0 : L.upgradeCost(u.id, lvl);
      const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
      return `<div class="card upg"><div class="upg-ic">${upgIcon(u.id)}</div>
        <div class="grow"><b>${t('up_' + u.id)}</b><small>${t('up_' + u.id + '_d')}</small><div class="pips">${pips}</div></div>
        <button class="btn buy ${!maxed && save.honey < cost ? 'cant' : ''}" data-upg="${u.id}" ${maxed ? 'disabled' : ''}>${maxed ? t('max') : icon('drop') + fmt(cost)}</button></div>`;
    }).join('');
  }
  function upgIcon(id) {
    return { swarm: A.bee, speed: A.queen, magnet: A.p_magnet, hive: A.hivebox, combo: A.p_frenzy, sting: A.stinger }[id];
  }

  // ---------- tienda ----------
  function renderShop() {
    const ds = L.dailyState(save, now());
    const cal = L.DAILY.map((r, i) => {
      const got = ds.ready ? i < ds.day : i < save.dailyDay;
      const today = ds.ready && i === ds.day;
      const reward = (r.honey ? icon('drop') + r.honey : '') + (r.jelly ? (r.honey ? '<br>' : '') + icon('jelly') + r.jelly : '');
      return `<div class="day ${got ? 'got' : ''} ${today ? 'today' : ''}"><small>${t('day', { n: i + 1 })}</small><div>${reward}</div></div>`;
    }).join('');
    const adLeft = Math.max(0, save.lastAdJelly + L.AD_JELLY_COOLDOWN - now());
    const prod = (id, ic, priceFallback) => {
      const owned = id === 'vip' && save.vip;
      return `<div class="card prod ${id === 'vip' ? 'vip' : ''}"><div class="upg-ic">${ic}</div>
        <div class="grow"><b>${t('iap_' + id)}</b><small>${t('iap_' + id + '_d')}</small></div>
        <button class="btn buy" data-iap="${id}" ${owned ? 'disabled' : ''}>${owned ? t('owned') : P.Billing.price(id, priceFallback)}</button></div>`;
    };
    $('shopView').innerHTML = `
      <div class="card daily"><b>${t('daily')}</b><div class="cal">${cal}</div>
        <button class="btn wide" id="btnDaily" ${ds.ready ? '' : 'disabled'}>${ds.ready ? t('claim') : t('claimed')}</button></div>
      <div class="card prod"><div class="upg-ic">${A.play}</div><div class="grow"><b>${t('freeJelly')}</b><small>${t('freeJellyD')}</small></div>
        <button class="btn buy" id="btnAdJelly" ${adLeft ? 'disabled' : ''}>${adLeft ? t('wait', { m: Math.ceil(adLeft / 60000) }) : icon('play') + t('watch')}</button></div>
      ${prod('jalea_pequena', A.jelly, '$0,99')}
      ${prod('jalea_grande', A.jelly, '$4,99')}
      ${prod('vip', A.crown, '$2,99')}
      <p class="hint">${t('shopHint')}</p>
      <button class="btn ghost wide" id="btnRestore">${t('restore')}</button>`;
  }

  function claimDaily(fromPopup) {
    const r = L.claimDaily(save, now());
    if (!r) return;
    S.play('coin');
    toast((r.honey ? '+' + r.honey + ' ' + t('honey') : '') + (r.jelly ? (r.honey ? ' · ' : '') + '+' + r.jelly + ' ' + t('jelly') : ''));
    persist(); updateBar();
    if (!fromPopup) renderShop();
  }
  function dailyPopup() {
    const ds = L.dailyState(save, now());
    if (!ds.ready) return;
    const r = L.DAILY[ds.day];
    const m = modal(`<div class="gift">${A.gift}</div><h2>${t('dailyTitle')}</h2><p class="small">${t('day', { n: ds.day + 1 })} / 7</p>
      <div class="reward">${r.honey ? icon('drop') + '+' + r.honey : ''} ${r.jelly ? icon('jelly') + '+' + r.jelly : ''}</div>
      <button class="btn wide" data-a="claim">${t('claim')}</button>`, 'center');
    m.el.querySelector('[data-a=claim]').onclick = () => { m.close(); claimDaily(true); if (view === 'shop') renderShop(); };
  }

  // ---------- navegación ----------
  function show(v) {
    view = v;
    for (const id of ['map', 'upg', 'shop']) $('view-' + id).hidden = id !== v;
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    if (v === 'map') { renderMap(); requestAnimationFrame(scrollMapToCurrent); }
    if (v === 'upg') renderUpg();
    if (v === 'shop') renderShop();
    updateBar();
  }

  // ---------- inicio de nivel ----------
  function levelPopup(n) {
    if (n > save.unlocked) { toast(t('locked')); return; }
    const def = L.levelDef(n);
    boosts = {};
    const sel = () => L.BOOSTERS.map(b => `<button class="boost ${boosts[b.id] ? 'on' : ''} ${!boosts[b.id] && save.jelly < b.cost ? 'cant' : ''}" data-b="${b.id}">
      ${icon({ b_shield: 'p_shield', b_bees: 'bee', b_magnet: 'p_magnet' }[b.id])}<b>${t(b.id)}</b><small>${t(b.id + '_d')}</small><span class="cost">${icon('jelly')}${b.cost}</span></button>`).join('');
    const m = modal(`<h2>${t(def.boss ? 'bossLevel' : 'level', { n })}</h2>
      <div class="lvl-art">${def.boss ? A.hornet : A.flower}</div>
      <p class="goal">${def.boss ? t('goalBoss', { s: def.duration }) : t('goal', { t: def.target, s: def.duration })}</p>
      <p class="small">${t(def.boss ? 'starsHowBoss' : 'starsHow')}${save.best[n] ? ' · ' + t('best', { s: save.best[n] }) : ''}</p>
      <h4>${t('boosters')}</h4><div class="boosts">${sel()}</div>
      <div class="row"><button class="btn ghost" data-a="x">${t('close')}</button><button class="btn big" data-a="go">${t('play')}</button></div>`, 'center');
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-b]');
      if (b) {
        const def = L.BOOSTERS.find(x => x.id === b.dataset.b);
        const spent = L.BOOSTERS.reduce((s, x) => s + (boosts[x.id] ? x.cost : 0), 0);
        if (boosts[def.id]) delete boosts[def.id];
        else if (save.jelly - spent >= def.cost) boosts[def.id] = true;
        else { toast(t('notEnough')); return; }
        S.play('click');
        m.el.querySelector('.boosts').innerHTML = sel();
        return;
      }
      const a = e.target.closest('[data-a]');
      if (!a) return;
      S.play('click'); m.close();
      if (a.dataset.a === 'go') startLevel(n);
    });
  }

  function startLevel(n) {
    level = n;
    for (const b of L.BOOSTERS) if (boosts[b.id]) save.jelly -= b.cost;
    const def = L.levelDef(n), st = L.stats(save, boosts);
    game = E.create(def, st, { seed: now(), shield: boosts.b_shield, magnet: boosts.b_magnet });
    ended = false;
    persist(true);
    document.body.classList.add('playing');
    renderer.resize(); renderer.particles = []; renderer.banner = null;
    renderer.say(t(def.boss ? 'bossLevel' : 'level', { n }), '#ffffff', 1.6);
    S.music(def.boss ? 'boss' : 'level');
    tutorialStep = (n === 1 && !save.tutorial) ? 0 : -1;
    if (def.boss && !save.stars[n]) tip(t('tipBoss'), 6);
    lastT = performance.now();
    cancelAnimationFrame(rafId); rafId = requestAnimationFrame(loop);
  }

  function tip(text, secs) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip'; document.getElementById('app').appendChild(tipEl); }
    tipEl.textContent = text; tipEl.classList.add('in');
    clearTimeout(tipEl._t); tipEl._t = setTimeout(() => tipEl.classList.remove('in'), (secs || 4) * 1000);
  }
  function tutorial() {
    if (tutorialStep < 0 || !game) return;
    const at = [0, 5, 10, 16], keys = ['tip1', 'tip2', 'tip3', 'tip4'];
    if (tutorialStep < 4 && game.t >= at[tutorialStep]) { tip(t(keys[tutorialStep]), 5); tutorialStep++; }
  }

  // ---------- bucle ----------
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    let dt = Math.min(0.05, Math.max(0, (ts - lastT) / 1000)); lastT = ts;
    if (!game) return;
    if (!game.paused) {
      // pasos chicos para que los choques sean precisos
      let left = dt;
      while (left > 0) { const d = Math.min(1 / 60, left); E.step(game, d); left -= d; }
      tutorial();
    } else dt = 0;
    for (const e of game.events) onEvent(e);
    game.events.length = 0;
    renderer.frame(game, dt, { t });
    if (game.over && !ended) { ended = true; setTimeout(() => endLevel(), 900); }
  }

  function onEvent(e) {
    renderer.react(e, t);
    switch (e.type) {
      case 'pollen': S.play(e.golden ? 'golden' : 'pollen', e.combo); break;
      case 'swat': S.play('swat'); break;
      case 'hit': S.play('hit'); break;
      case 'drop': S.play('drop'); break;
      case 'power': S.play('power'); break;
      case 'hiveHit': S.play('hiveHit'); if (navigator.vibrate) try { navigator.vibrate(40); } catch (er) { /* nada */ } break;
      case 'shieldBlock': S.play('shield'); break;
      case 'comboMilestone': S.play('combo'); break;
      case 'comboLost': S.play('comboLost'); break;
      case 'bossHit': S.play('bossHit'); break;
      case 'bossShoot': S.play('bossShoot'); break;
      case 'bossIn': S.play('bossIn'); break;
      case 'bossDown': S.play('bossDown'); break;
      case 'win': S.play('win'); break;
      case 'lose': S.play('lose'); break;
    }
  }

  // ---------- fin de nivel ----------
  function endLevel() {
    if (!game) return;
    if (game.won) return showWin();
    if (!game.continued) {
      const m = modal(`<h2>${t(game.reason === 'hive' ? 'loseHive' : 'loseTime')}</h2><div class="lvl-art sad">${A.hive}</div>
        <h3>${t('continueQ')}</h3><p class="small">${t('continueD')}</p>
        <button class="btn big wide" data-a="cont">${save.vip ? icon('crown') + t('continueVip') : icon('play') + t('continueAd')}</button>
        <button class="btn ghost wide" data-a="no">${t('noThanks')}</button>`, 'center');
      m.el.addEventListener('click', async e => {
        const a = e.target.closest('[data-a]'); if (!a) return;
        S.play('click');
        if (a.dataset.a === 'cont') {
          a.disabled = true;
          if (await rewarded()) { m.close(); E.continueGame(game); ended = false; S.music(game.def.boss ? 'boss' : 'level'); return; }
          a.disabled = false; return;
        }
        m.close(); showLose();
      });
      return;
    }
    showLose();
  }
  function statsLine(r) { return t('statsLine', { p: r.pollen, w: r.swats, c: r.bestCombo }); }
  function showLose() {
    const r = E.result(game), out = L.finishLevel(save, level, r);
    persist(); S.music('map');
    const m = modal(`<h2>${t(game.reason === 'hive' ? 'loseHive' : 'loseTime')}</h2>
      <p class="small">${t('consolation')}</p>
      <div class="reward">${icon('drop')}+${fmt(out.honey)}</div><p class="small">${statsLine(r)}</p>
      <div class="row"><button class="btn ghost" data-a="map">${t('map')}</button><button class="btn" data-a="retry">${t('retry')}</button></div>`, 'center');
    m.el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      S.play('click'); m.close();
      if (a.dataset.a === 'retry') { backToMap(true); levelPopup(level); } else backToMap();
    });
  }
  function showWin() {
    const r = E.result(game), out = L.finishLevel(save, level, r);
    if (level === 1) save.tutorial = true;
    persist(); S.music('map');
    let doubled = false;
    const stars = [0, 1, 2].map(i => `<span class="bigstar" data-i="${i}">${A.starEmpty}</span>`).join('');
    const m = modal(`<h2>${t('win')}</h2><div class="stars3">${stars}</div>
      <div class="score">${t('score')} <b>${r.score}</b>${out.newBest ? ` <span class="badge">${t('newBest')}</span>` : ''}</div>
      <p class="small">${statsLine(r)}</p>
      <div class="reward">${icon('drop')}+<span id="wonHoney">${fmt(out.honey)}</span></div>
      ${out.firstWin && level % 5 === 0 ? `<p class="small">${icon('jelly')}${t('bossJelly')}</p>` : ''}
      <button class="btn gold wide" data-a="x2">${save.vip ? icon('crown') + t('x2vip') : icon('play') + t('x2ad')}</button>
      <div class="row"><button class="btn ghost" data-a="map">${t('map')}</button>
      ${level < L.LEVEL_COUNT ? `<button class="btn big" data-a="next">${t('next')}</button>` : ''}</div>`, 'center');
    // estrellas una por una
    for (let i = 0; i < r.stars; i++) setTimeout(() => {
      const s = m.el.querySelector(`.bigstar[data-i="${i}"]`);
      if (s) { s.innerHTML = A.star; s.classList.add('pop'); S.play('star', i); }
    }, 350 + i * 380);
    m.el.addEventListener('click', async e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      S.play('click');
      if (a.dataset.a === 'x2') {
        if (doubled) return;
        a.disabled = true;
        if (await rewarded()) {
          doubled = true; save.honey += out.honey; persist(); updateBar();
          m.el.querySelector('#wonHoney').textContent = fmt(out.honey * 2);
          a.textContent = t('x2done'); S.play('coin');
        } else a.disabled = false;
        return;
      }
      m.close();
      if (a.dataset.a === 'next') { backToMap(true); levelPopup(level + 1); } else backToMap();
    });
  }
  function backToMap(quiet) {
    game = null; cancelAnimationFrame(rafId);
    document.body.classList.remove('playing');
    if (tipEl) tipEl.classList.remove('in');
    S.music('map'); show('map');
    if (!quiet && level === save.unlocked - 1 && level % 10 === 0) toast(t('z' + Math.min(2, level / 10)));
  }

  // ---------- pausa y ajustes ----------
  function pause() {
    if (!game || game.over) return;
    game.paused = true;
    const m = modal(`<h2>${t('pause')}</h2>${settingsRows()}
      <button class="btn big wide" data-a="resume">${t('resume')}</button>
      <div class="row"><button class="btn ghost" data-a="quit">${t('quit')}</button><button class="btn ghost" data-a="retry">${t('retry')}</button></div>`, 'center');
    bindSettings(m);
    m.el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      S.play('click'); m.close();
      if (a.dataset.a === 'resume') { game.paused = false; lastT = performance.now(); }
      if (a.dataset.a === 'quit') backToMap();
      if (a.dataset.a === 'retry') { backToMap(true); levelPopup(level); }
    });
  }
  function settingsRows() {
    const tg = (k, on) => `<button class="toggle ${on ? 'on' : ''}" data-set="${k}">${t(k)}<span>${on ? t('on') : t('off')}</span></button>`;
    return `<div class="settings">${tg('sound', save.settings.sound)}${tg('music', save.settings.music)}
      <button class="toggle" data-set="lang">${t('language')}<span>${I18N.lang === 'es' ? 'Español' : 'English'}</span></button></div>`;
  }
  function bindSettings(m) {
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-set]'); if (!b) return;
      const k = b.dataset.set;
      if (k === 'sound') { save.settings.sound = !save.settings.sound; S.setSfx(save.settings.sound); }
      if (k === 'music') { save.settings.music = !save.settings.music; S.setMusic(save.settings.music); }
      if (k === 'lang') { save.settings.lang = I18N.lang === 'es' ? 'en' : 'es'; I18N.setLang(save.settings.lang); applyStatic(); }
      S.play('click'); persist();
      m.el.querySelector('.settings').outerHTML = settingsRows();
    });
  }
  function openSettings() {
    const m = modal(`<h2>${t('settings')}</h2>${settingsRows()}
      <a class="btn ghost wide" href="${(window.GAME_CONFIG || {}).PRIVACY_URL || 'privacidad.html'}">${t('privacy')}</a>
      <button class="btn danger wide" data-a="reset">${t('resetGame')}</button>
      <button class="btn wide" data-a="close">${t('close')}</button>`, 'center');
    bindSettings(m);
    m.el.addEventListener('click', async e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      S.play('click');
      if (a.dataset.a === 'close') m.close();
      if (a.dataset.a === 'reset') {
        m.close();
        if (await ui.confirm(t('resetConfirm'))) { await P.Storage.clear(); save = L.newSave(now()); save.settings.lang = I18N.lang; persist(); show('map'); }
      }
    });
  }

  // ---------- textos fijos ----------
  function applyStatic() {
    document.documentElement.lang = I18N.lang;
    $('title').textContent = t('title'); $('subtitle').textContent = t('subtitle');
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    $('btnSettings').setAttribute('aria-label', t('settings'));
    $('btnPause').setAttribute('aria-label', t('pause'));
    if (view) show(view);
  }

  // ---------- entrada ----------
  function bindInput() {
    const cv = $('cv');
    let down = false;
    const pos = e => renderer.toWorld(e.clientX, e.clientY);
    cv.addEventListener('pointerdown', e => {
      if (!game || game.paused || game.over) return;
      e.preventDefault(); down = true;
      try { cv.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
      const p = pos(e);
      E.tapAt(game, p.x, p.y); E.pointerMove(game, p.x, p.y);
    });
    cv.addEventListener('pointermove', e => { if (!down || !game) return; const p = pos(e); E.pointerMove(game, p.x, p.y); });
    const up = () => { down = false; if (game) E.pointerUp(game); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    // el primer toque habilita el sonido (los navegadores lo exigen)
    document.addEventListener('pointerdown', () => { S.resume(); if (!game) S.music('map'); }, { once: true });

    $('nav').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) { S.play('click'); show(b.dataset.view); } });
    $('mapPath').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b) { S.play('click'); levelPopup(+b.dataset.level); } });
    $('upgView').addEventListener('click', e => {
      const b = e.target.closest('[data-upg]'); if (!b) return;
      if (L.buyUpgrade(save, b.dataset.upg)) { S.play('buy'); persist(); renderUpg(); updateBar(); }
      else toast(t('notEnough'));
    });
    $('shopView').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      S.play('click');
      if (b.id === 'btnDaily') claimDaily(false);
      else if (b.id === 'btnAdJelly') {
        b.disabled = true;
        if (await rewarded()) { save.jelly += L.AD_JELLY; save.lastAdJelly = now(); persist(); S.play('coin'); toast('+' + L.AD_JELLY + ' ' + t('jelly')); }
        renderShop(); updateBar();
      } else if (b.dataset.iap) await P.Billing.buy(b.dataset.iap, ui);
      else if (b.id === 'btnRestore') await P.Billing.restore();
    });
    $('btnSettings').addEventListener('click', () => { S.play('click'); openSettings(); });
    $('btnPause').addEventListener('click', () => { S.play('click'); pause(); });
    window.addEventListener('resize', () => { if (renderer) renderer.resize(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { persist(); if (game && !game.over && !game.paused) pause(); S.suspend(); }
      else S.resume();
    });
    window.addEventListener('pagehide', () => persist());
  }

  // ---------- arranque ----------
  async function boot() {
    const raw = await P.Storage.load();
    save = L.load(raw, now());
    I18N.setLang(save.settings.lang || I18N.detect());
    S.setSfx(save.settings.sound); S.setMusic(save.settings.music);
    $('iconHoney').innerHTML = A.drop; $('iconJelly').innerHTML = A.jelly; $('iconStars').innerHTML = A.star;
    $('btnSettings').innerHTML = A.gear;
    renderer = new window.Renderer($('cv'));
    renderer.preload();
    bindInput();
    applyStatic();
    show('map');
    P.Ads.init();
    P.Billing.init(id => {
      if (L.deliverIap(save, id)) { persist(); updateBar(); if (view === 'shop') renderShop(); toast(t('thanks')); S.play('coin'); }
    }, () => { if (view === 'shop') renderShop(); });
    setTimeout(dailyPopup, 500);
    setInterval(() => { if (view === 'shop' && !game) renderShop(); }, 30000);
  }
  window.ColmenitaApp = { boot, get save() { return save; }, get game() { return game; }, startLevel, levelPopup, show, endLevel };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
