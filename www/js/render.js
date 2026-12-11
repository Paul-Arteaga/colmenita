/* Dibujo de la partida en canvas: fondos por zona, sprites (del arte SVG), partículas, textos que saltan,
 * temblor de pantalla y el marcador. Todo en coordenadas lógicas 360 x 640, escaladas a la pantalla. */
(function (root) {
  'use strict';
  const W = 360, H = 640;
  const ZONE_STYLE = [
    { top: '#8fd3ff', bottom: '#dff5ff', far: '#9fd98a', near: '#6cc05b', ground: '#5fae4f', accent: ['#ff7eb6', '#ffd23f', '#ffffff', '#b892e8'] },
    { top: '#9fd6c0', bottom: '#e9f7dc', far: '#4f9e5c', near: '#3f8f4f', ground: '#357a40', accent: ['#ffd23f', '#ff9f1c', '#fff7b0', '#ff7eb6'] },
    { top: '#aab8ff', bottom: '#f3ecff', far: '#9c8fc4', near: '#7fae63', ground: '#6a9a52', accent: ['#b892e8', '#ffffff', '#ffd23f', '#7fd1ff'] },
  ];

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext ? canvas.getContext('2d') : null;
    this.dpr = 1; this.s = 1; this.ox = 0; this.oy = 0;
    this.sprites = {}; this.bgCache = {}; this.zone = 0;
    this.particles = []; this.shake = 0; this.flash = 0; this.time = 0; this.banner = null;
    this.resize();
  }

  Renderer.prototype.resize = function () {
    const c = this.canvas;
    const r = c.getBoundingClientRect ? c.getBoundingClientRect() : { width: W, height: H };
    const cw = Math.max(1, r.width || c.clientWidth || W), ch = Math.max(1, r.height || c.clientHeight || H);
    this.dpr = Math.min(2.5, root.devicePixelRatio || 1);
    c.width = Math.round(cw * this.dpr); c.height = Math.round(ch * this.dpr);
    this.cw = cw; this.ch = ch;
    this.s = Math.min(cw / W, ch / H);
    this.ox = (cw - W * this.s) / 2; this.oy = (ch - H * this.s) / 2;
    this.bgCache = {};
  };

  // pantalla -> mundo lógico
  Renderer.prototype.toWorld = function (clientX, clientY) {
    const r = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : { left: 0, top: 0 };
    return { x: (clientX - r.left - this.ox) / this.s, y: (clientY - r.top - this.oy) / this.s };
  };

  // ---------- sprites desde el arte SVG ----------
  Renderer.prototype.sprite = function (key, size) {
    const id = key + '@' + size;
    const cached = this.sprites[id];
    if (cached) return cached.ready ? cached.cv : null;
    const svg = root.ART && root.ART[key];
    if (!svg || typeof root.Image === 'undefined' || !root.document) return null;
    const vb = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg);
    const aspect = vb ? (+vb[4] / +vb[3]) : 1;
    const px = Math.max(8, Math.round(size * this.s * this.dpr));
    const w = px, h = Math.round(px * aspect);
    const entry = { ready: false, cv: null, w: size, h: size * aspect };
    this.sprites[id] = entry;
    const img = new root.Image();
    img.onload = () => {
      const cv = root.document.createElement('canvas');
      cv.width = w; cv.height = h;
      const cx = cv.getContext && cv.getContext('2d');
      if (!cx) return;
      cx.drawImage(img, 0, 0, w, h);
      entry.cv = cv; entry.ready = true;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${w}" height="${h}" `));
    return null;
  };
  Renderer.prototype.preload = function () {
    const list = [['queen', 46], ['bee', 30], ['wasp', 40], ['waspArmored', 44], ['hornet', 120], ['flower', 34], ['sunflower', 38],
      ['hive', 92], ['drop', 24], ['drop', 34], ['p_magnet', 34], ['p_frenzy', 34], ['p_shield', 34], ['p_bomb', 34], ['stinger', 16],
      ['heart', 12], ['star', 18], ['starEmpty', 18], ['p_magnet', 30], ['p_frenzy', 30], ['p_shield', 30], ['pollen', 16]];
    for (const [k, s] of list) this.sprite(k, s);
  };
  // dibuja un sprite centrado en (x, y) con ancho "size"
  Renderer.prototype.draw = function (key, x, y, size, opts) {
    const c = this.ctx, sp = this.sprite(key, size), ent = this.sprites[key + '@' + size];
    if (!sp || !c) return;
    opts = opts || {};
    const w = size, h = ent.h;
    c.save();
    c.translate(x, y);
    if (opts.rot) c.rotate(opts.rot);
    if (opts.flip) c.scale(-1, 1);
    if (opts.scale) c.scale(opts.scale, opts.scale);
    if (opts.alpha !== undefined) c.globalAlpha = opts.alpha;
    c.drawImage(sp, -w / 2, -h / 2, w, h);
    if (opts.tint) { const sil = this.silhouette(key, size, sp); if (sil) { c.globalAlpha = opts.tint; c.drawImage(sil, -w / 2, -h / 2, w, h); } }
    c.restore();
  };
  // versión blanca del sprite para el destello al recibir un golpe
  Renderer.prototype.silhouette = function (key, size, sp) {
    const id = key + '@' + size + ':w';
    if (this.sprites[id]) return this.sprites[id];
    const cv = root.document.createElement('canvas');
    cv.width = sp.width; cv.height = sp.height;
    const x = cv.getContext && cv.getContext('2d');
    if (!x) return null;
    x.drawImage(sp, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height);
    this.sprites[id] = cv;
    return cv;
  };

  // ---------- fondo por zona (se dibuja una vez y se reutiliza) ----------
  Renderer.prototype.background = function (zone) {
    const key = zone + ':' + this.cw + 'x' + this.ch;
    if (this.bgCache[key]) return this.bgCache[key];
    if (!root.document) return null;
    const cv = root.document.createElement('canvas');
    cv.width = this.canvas.width; cv.height = this.canvas.height;
    const c = cv.getContext && cv.getContext('2d');
    if (!c) return null;
    const z = ZONE_STYLE[zone] || ZONE_STYLE[0];
    c.scale(this.dpr, this.dpr);
    // cielo de borde a borde, también fuera del área de juego
    const sky = c.createLinearGradient(0, 0, 0, this.ch);
    sky.addColorStop(0, z.top); sky.addColorStop(0.75, z.bottom); sky.addColorStop(1, z.ground);
    c.fillStyle = sky; c.fillRect(0, 0, this.cw, this.ch);
    c.fillStyle = z.ground; c.fillRect(0, this.oy + 600 * this.s, this.cw, this.ch);
    c.translate(this.ox, this.oy); c.scale(this.s, this.s);
    // detalles con una semilla fija para que el fondo no cambie
    let seed = 7 + zone * 31;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // nubes
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 4; i++) {
      const x = rnd() * W, y = 40 + rnd() * 160;
      for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + k * 16, y + (k % 2) * -6, 14 + rnd() * 6, 0, 7); c.fill(); }
    }
    if (zone === 2) { // montañas con nieve
      for (const [x, h, col] of [[40, 300, '#a99fcf'], [170, 250, '#9c8fc4'], [300, 290, '#b2a8d8']]) {
        c.fillStyle = col; c.beginPath(); c.moveTo(x - 140, 560); c.lineTo(x, 560 - h); c.lineTo(x + 140, 560); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 32, 560 - h + 70); c.lineTo(x, 560 - h); c.lineTo(x + 32, 560 - h + 70);
        c.lineTo(x + 14, 560 - h + 58); c.lineTo(x, 560 - h + 74); c.lineTo(x - 14, 560 - h + 58); c.fill();
      }
    }
    // colinas lejanas y cercanas
    c.fillStyle = z.far;
    c.beginPath(); c.moveTo(0, 520);
    for (let x = 0; x <= W; x += 20) c.lineTo(x, 470 + Math.sin(x / 50 + zone) * 26);
    c.lineTo(W, H); c.lineTo(0, H); c.fill();
    if (zone === 1) { // árboles del bosque
      for (let i = 0; i < 9; i++) {
        const x = i * 44 + rnd() * 16, y = 470 + rnd() * 30, s = 0.8 + rnd() * 0.5;
        c.fillStyle = '#6b4423'; c.fillRect(x - 4 * s, y, 8 * s, 34 * s);
        c.fillStyle = i % 2 ? '#2f7a3c' : '#3a8c46';
        c.beginPath(); c.moveTo(x - 26 * s, y + 6); c.lineTo(x, y - 60 * s); c.lineTo(x + 26 * s, y + 6); c.fill();
        c.beginPath(); c.moveTo(x - 22 * s, y - 20 * s); c.lineTo(x, y - 76 * s); c.lineTo(x + 22 * s, y - 20 * s); c.fill();
      }
    }
    c.fillStyle = z.near;
    c.beginPath(); c.moveTo(0, 560);
    for (let x = 0; x <= W; x += 15) c.lineTo(x, 540 + Math.sin(x / 34 + zone * 2) * 14);
    c.lineTo(W, H); c.lineTo(0, H); c.fill();
    // florecitas en el pasto
    for (let i = 0; i < 40; i++) {
      const x = rnd() * W, y = 556 + rnd() * 80;
      c.fillStyle = z.accent[i % z.accent.length];
      c.beginPath(); c.arc(x, y, 2 + rnd() * 2, 0, 7); c.fill();
    }
    this.bgCache[key] = cv;
    return cv;
  };

  // ---------- partículas ----------
  Renderer.prototype.burst = function (x, y, n, colors, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (opts.speed || 120) * (0.4 + Math.random() * 0.8);
      this.particles.push({ kind: opts.kind || 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0),
        life: 0, max: (opts.life || 0.6) * (0.7 + Math.random() * 0.6), size: (opts.size || 4) * (0.6 + Math.random() * 0.8),
        color: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, grav: opts.grav === undefined ? 200 : opts.grav });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  };
  Renderer.prototype.text = function (x, y, str, color, size) {
    this.particles.push({ kind: 'text', x, y, vx: 0, vy: -60, life: 0, max: 0.9, size: size || 18, color: color || '#fff', text: str, grav: 0 });
  };
  Renderer.prototype.ring = function (x, y, color, size) {
    this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0, max: 0.45, size: size || 40, color, grav: 0 });
  };
  Renderer.prototype.say = function (str, color, dur) { this.banner = { text: str, color: color || '#fff', t: 0, dur: dur || 1.4 }; };
  Renderer.prototype.kick = function (amount) { this.shake = Math.max(this.shake, amount); };

  // ---------- fotograma ----------
  Renderer.prototype.frame = function (g, dt, hud) {
    const c = this.ctx;
    if (!c) return;
    this.time += dt;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const bg = this.background(g ? g.def.zone : this.zone);
    if (bg) c.drawImage(bg, 0, 0, this.cw, this.ch);
    else { c.fillStyle = '#8fd3ff'; c.fillRect(0, 0, this.cw, this.ch); }
    if (!g) return;
    // temblor
    let sx = 0, sy = 0;
    if (this.shake > 0) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 40); }
    c.translate(this.ox + sx * this.s, this.oy + sy * this.s); c.scale(this.s, this.s);
    const t = this.time, E = root.Engine;

    // colmena
    const hv = E.HIVE, hurt = g.hiveHp < g.hiveMax;
    this.draw('hive', hv.x, hv.y - 18, 92, { scale: 1 + Math.sin(t * 2) * 0.015 });
    if (g.t < g.shieldUntil) {
      c.save(); c.globalAlpha = 0.25 + Math.sin(t * 8) * 0.08; c.fillStyle = '#7fe0a0';
      c.beginPath(); c.arc(hv.x, hv.y - 20, 62, 0, 7); c.fill();
      c.globalAlpha = 0.8; c.strokeStyle = '#43aa5b'; c.lineWidth = 3; c.stroke(); c.restore();
    }
    if (hurt && this.flash > 0) { c.save(); c.globalAlpha = this.flash; c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(hv.x, hv.y - 20, 56, 0, 7); c.fill(); c.restore(); }
    this.flash = Math.max(0, this.flash - dt * 2);

    // radio del imán
    if (g.t < g.magnetUntil) {
      c.save(); c.globalAlpha = 0.18; c.strokeStyle = '#3a86ff'; c.lineWidth = 2; c.setLineDash([6, 6]);
      c.beginPath(); c.arc(g.queen.x, g.queen.y, g.st.magnet * 2.6, 0, 7); c.stroke(); c.restore();
    }

    // flores
    for (const f of g.flowers) {
      const pop = f.grow < 1 ? f.grow : 1 + Math.sin(t * 4 + f.x) * 0.04;
      const fade = f.ttl < 1.5 ? 0.4 + (f.ttl / 1.5) * 0.6 : 1;
      if (f.golden) {
        c.save(); c.globalAlpha = 0.35 + Math.sin(t * 6) * 0.15; c.fillStyle = '#fff3a0';
        c.beginPath(); c.arc(f.x, f.y, 26, 0, 7); c.fill(); c.restore();
        this.draw('sunflower', f.x, f.y, 38, { scale: pop, alpha: fade });
      } else this.draw('flower', f.x, f.y, 34, { scale: pop, alpha: fade, rot: Math.sin(t * 2 + f.y) * 0.08 });
    }
    // potenciadores
    for (const p of g.powerups) {
      const blink = p.ttl < 2 ? (Math.sin(t * 20) > 0 ? 1 : 0.35) : 1;
      this.draw('p_' + p.kind, p.x, p.y + Math.sin(p.bob * 3) * 5, 34, { alpha: blink, scale: 1 + Math.sin(t * 5) * 0.06 });
    }
    // gotas
    for (const d of g.drops) this.draw('drop', d.x, d.y, d.big ? 34 : 24, { rot: Math.sin(t * 3 + d.sway) * 0.2 });

    // estela del enjambre
    c.save(); c.globalAlpha = 0.25; c.strokeStyle = '#fff6c9'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < Math.min(g.trail.length, g.followers.length * 5 + 6); i += 2) { const p = g.trail[i]; if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }
    c.stroke(); c.restore();
    // abejas obreras
    for (const f of g.followers) this.draw('bee', f.x, f.y + Math.sin(f.wing) * 1.5, 30, { flip: g.queen.x < f.x - 2 });
    // reina
    const q = g.queen, frenzy = g.t < g.frenzyUntil;
    if (frenzy) { c.save(); c.globalAlpha = 0.35; c.fillStyle = '#ff8c42'; c.beginPath(); c.arc(q.x, q.y, 28 + Math.sin(t * 12) * 3, 0, 7); c.fill(); c.restore(); }
    this.draw('queen', q.x, q.y + Math.sin(t * 9) * 2, 46, { flip: Math.cos(q.angle) < 0, rot: Math.sin(q.angle) * 0.15 * (Math.cos(q.angle) < 0 ? -1 : 1) });

    // avispas
    for (const w of g.wasps) {
      const size = w.armored ? 44 : 40;
      this.draw(w.armored ? 'waspArmored' : 'wasp', w.x, w.y, size, { flip: w.dir < 0, rot: 0.35 * (w.dir < 0 ? -1 : 1), tint: w.flash > 0 ? 0.7 : 0 });
      if (w.armored && w.hp < w.max) { c.fillStyle = '#333'; c.fillRect(w.x - 14, w.y - 24, 28, 4); c.fillStyle = '#ff595e'; c.fillRect(w.x - 14, w.y - 24, 28 * w.hp / w.max, 4); }
    }
    // jefe
    const b = g.boss;
    if (b && !b.dead) {
      const rage = b.hp < b.max * 0.4;
      if (rage) { c.save(); c.globalAlpha = 0.18; c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(b.x, b.y, 60 + Math.sin(t * 10) * 4, 0, 7); c.fill(); c.restore(); }
      this.draw('hornet', b.x, b.y + Math.sin(t * 6) * 3, 120, { flip: Math.cos(b.t * 0.9) < 0, tint: b.flash > 0 ? 0.45 : 0 });
    }
    for (const s of g.stingers) this.draw('stinger', s.x, s.y, 16, { rot: Math.atan2(s.vy, s.vx) - Math.PI / 2 });

    // partículas
    for (const p of this.particles) {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.rot += (p.vr || 0) * dt;
      const k = 1 - p.life / p.max;
      if (k <= 0) continue;
      c.save(); c.globalAlpha = Math.min(1, k * 1.5); c.lineJoin = 'round';
      if (p.kind === 'text') {
        c.font = `900 ${p.size * (1 + (1 - k) * 0.2)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 4; c.strokeStyle = 'rgba(60,30,0,.85)'; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.color; c.fillText(p.text, p.x, p.y);
      } else if (p.kind === 'ring') {
        c.strokeStyle = p.color; c.lineWidth = 4 * k; c.beginPath(); c.arc(p.x, p.y, p.size * (1.2 - k), 0, 7); c.stroke();
      } else if (p.kind === 'star') {
        c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? p.size * 0.45 : p.size; c.lineTo(Math.cos(i * Math.PI / 5) * r, Math.sin(i * Math.PI / 5) * r); }
        c.fill();
      } else if (p.kind === 'petal') {
        c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, 7); c.fill();
      } else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * k, 0, 7); c.fill(); }
      c.restore();
    }
    this.particles = this.particles.filter(p => p.life < p.max);

    this.hud(g, hud || {});
  };

  function roundRect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  Renderer.prototype.hud = function (g, hud) {
    const c = this.ctx, t = this.time, tr = hud.t || (k => k);
    c.save(); c.lineJoin = 'round';
    // panel superior
    c.fillStyle = 'rgba(255,248,225,.92)'; roundRect(c, 8, 8, 344, 54, 16); c.fill();
    c.strokeStyle = '#e0a63a'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#5a3a1a'; c.font = '800 13px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(tr('lvShort') + ' ' + g.def.n, 18, 24);
    // tiempo
    const secs = Math.max(0, Math.ceil(g.timeLeft));
    c.textAlign = 'right'; c.font = '900 20px system-ui, sans-serif';
    c.fillStyle = secs <= 10 && Math.sin(t * 10) > 0 ? '#e63946' : '#5a3a1a';
    c.fillText(secs + 's', 342, 26);
    // barra de puntos o vida del jefe
    const bx = 18, by = 40, bw = 244, bh = 12;
    c.fillStyle = '#ead9b0'; roundRect(c, bx, by, bw, bh, 6); c.fill();
    if (g.def.boss && g.boss) {
      const k = Math.max(0, g.boss.hp / g.boss.max);
      c.fillStyle = '#e63946'; roundRect(c, bx, by, Math.max(6, bw * k), bh, 6); c.fill();
      c.fillStyle = '#5a3a1a'; c.font = '800 12px system-ui, sans-serif'; c.textAlign = 'left';
      c.fillText(tr('bossBar'), 70, 24);
    } else {
      const goal = g.def.target * 2, k = Math.min(1, g.score / goal);
      const grad = c.createLinearGradient(bx, 0, bx + bw, 0); grad.addColorStop(0, '#ffb703'); grad.addColorStop(1, '#fb8500');
      c.fillStyle = grad; roundRect(c, bx, by, Math.max(6, bw * k), bh, 6); c.fill();
      for (const m of [0.5, 0.75, 1]) { // estrellas en 1x, 1.5x y 2x del objetivo
        const reached = g.score >= goal * m;
        this.draw(reached ? 'star' : 'starEmpty', bx + bw * m - (m === 1 ? 8 : 0), by + 6, 18);
      }
      c.fillStyle = '#5a3a1a'; c.font = '800 13px system-ui, sans-serif'; c.textAlign = 'left';
      c.fillText(g.score + ' / ' + g.def.target, 70, 24);
    }
    // colmena (corazones)
    // corazones de la colmena: hasta 5 dibujados y el resto como número
    const shown = Math.min(5, g.hiveMax), extra = g.hiveMax - shown;
    const hx = 344 - shown * 12 - (extra ? 16 : 0) + 6;
    c.textAlign = 'left'; c.font = '800 11px system-ui, sans-serif'; c.fillStyle = '#5a3a1a';
    for (let i = 0; i < shown; i++) {
      c.globalAlpha = i < g.hiveHp ? 1 : 0.25;
      this.draw('heart', hx + i * 12, 46, 12);
    }
    c.globalAlpha = 1;
    if (extra) c.fillText('+' + Math.max(0, Math.min(extra, g.hiveHp - shown)), hx + shown * 12 - 4, 46);

    // combo
    if (g.combo >= 2) {
      const m = root.Engine.mult(g);
      const y = 84, pulse = 1 + Math.max(0, 0.15 - (g.st.comboTime - g.comboTimer)) * 2;
      c.textAlign = 'center'; c.font = `900 ${Math.round(20 * pulse)}px system-ui, sans-serif`;
      c.lineWidth = 5; c.strokeStyle = 'rgba(90,40,0,.8)';
      const label = tr('combo') + ' ' + g.combo + (m > 1 ? '  x' + (Math.round(m * 10) / 10) : '');
      c.strokeText(label, 180, y); c.fillStyle = m >= 3 ? '#ff595e' : m >= 2 ? '#fb8500' : '#ffd23f'; c.fillText(label, 180, y);
      const k = Math.max(0, g.comboTimer / g.st.comboTime);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(130, y + 14, 100, 4); c.fillStyle = '#ffd23f'; c.fillRect(130, y + 14, 100 * k, 4);
    }
    // potenciadores activos
    const act = [];
    if (g.t < g.magnetUntil) act.push(['p_magnet', g.magnetUntil - g.t]);
    if (g.t < g.frenzyUntil) act.push(['p_frenzy', g.frenzyUntil - g.t]);
    if (g.t < g.shieldUntil) act.push(['p_shield', g.shieldUntil - g.t]);
    act.forEach(([k, left], i) => {
      const x = 26 + i * 40, y = 84;
      this.draw(k, x, y, 30, { alpha: left < 2 && Math.sin(t * 20) < 0 ? 0.4 : 1 });
      c.fillStyle = '#5a3a1a'; c.font = '800 10px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(Math.ceil(left) + 's', x, y + 22);
    });
    // aviso grande en el centro
    if (this.banner) {
      const bn = this.banner; bn.t += 1 / 60;
      const k = bn.t / bn.dur;
      if (k >= 1) this.banner = null;
      else {
        const sc = k < 0.15 ? 0.5 + k / 0.15 * 0.6 : k < 0.25 ? 1.1 - (k - 0.15) : 1;
        c.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
        c.translate(180, 300); c.scale(sc, sc);
        c.font = '900 34px system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = 'rgba(80,35,0,.9)';
        c.strokeText(bn.text, 0, 0); c.fillStyle = bn.color; c.fillText(bn.text, 0, 0);
      }
    }
    c.restore();
  };

  // ---------- reacción visual a los eventos del motor ----------
  Renderer.prototype.react = function (e, tr) {
    switch (e.type) {
      case 'pollen':
        this.burst(e.x, e.y, e.golden ? 18 : 9, e.golden ? ['#ffd23f', '#fff3a0', '#ff9f1c'] : ['#ff7eb6', '#ffd23f', '#ffffff'], { kind: e.golden ? 'star' : 'petal', size: e.golden ? 6 : 5, speed: 140, up: 40 });
        this.text(e.x, e.y - 14, '+' + e.pts, e.golden ? '#ffd23f' : '#ffffff', e.golden ? 22 : 17);
        break;
      case 'swat':
        this.burst(e.x, e.y, 14, ['#ffdd00', '#1d1d1d', '#ffffff'], { speed: 180, size: 4 });
        this.ring(e.x, e.y, '#fff', 30);
        this.text(e.x, e.y - 16, '+' + e.pts, '#ffdd00', 18);
        this.kick(e.armored ? 5 : 3);
        break;
      case 'hit': this.burst(e.x, e.y, 6, ['#cfd8e3', '#ffffff'], { speed: 120, size: 3 }); this.kick(2); break;
      case 'miss': this.ring(e.x, e.y, 'rgba(255,255,255,.7)', 18); break;
      case 'drop': this.burst(e.x, e.y, 10, ['#ffb703', '#ffd23f'], { speed: 120, size: 4 }); this.text(e.x, e.y - 12, '+' + e.value + ' 🍯', '#ffb703', 16); break;
      case 'power': this.burst(e.x, e.y, 22, ['#3a86ff', '#ff8c42', '#43aa5b', '#9b59b6', '#ffd23f'], { kind: 'star', speed: 200, size: 6 });
        this.say(tr('pw_' + e.kind), '#ffffff', 1.2);
        if (e.kind === 'bomb') { this.kick(12); this.ring(180, 300, '#ffffff', 260); }
        break;
      case 'bossHit': this.burst(e.x, e.y, 5, ['#ff8a00', '#ffffff'], { speed: 140, size: 3 }); this.kick(2); break;
      case 'bossDown': this.burst(e.x, e.y, 60, ['#ff8a00', '#ffd23f', '#ffffff', '#1d1d1d'], { kind: 'star', speed: 280, size: 7, life: 1 }); this.kick(18); this.say(tr('bossDown'), '#ffd23f', 1.8); break;
      case 'bossIn': this.say(tr('bossIn'), '#ff595e', 1.6); this.kick(8); break;
      case 'pop': this.burst(e.x, e.y, 6, ['#ff8a00', '#5a1a1a'], { speed: 100, size: 3 }); break;
      case 'wilt': this.burst(e.x, e.y, 4, ['#c9b48a'], { kind: 'petal', speed: 40, size: 4, grav: 60 }); break;
      case 'hiveHit': this.flash = 0.6; this.kick(10); this.text(root.Engine.HIVE.x, root.Engine.HIVE.y - 70, '-1 ♥', '#ff595e', 22); break;
      case 'shieldBlock': this.ring(e.x, e.y, '#43aa5b', 24); break;
      case 'comboMilestone': this.say(tr('combo') + ' ' + e.combo + '!', '#ffd23f', 1); this.burst(e.x, e.y, 16, ['#ffd23f', '#ff9f1c'], { kind: 'star', speed: 160 }); break;
      case 'comboLost': this.text(e.x, e.y - 30, tr('comboLost'), '#ffffff', 15); break;
      case 'continue': this.say(tr('goOn'), '#7fe0a0', 1.2); break;
    }
  };

  root.Renderer = Renderer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
