'use strict';
// ============================================================
//  SQUADRA FISICA — engine: input, loop, collisioni, particelle,
//  suoni sintetizzati. Nessuna logica di gioco qui dentro.
// ============================================================
const MJ = (globalThis.MJ = globalThis.MJ || {});

MJ.VIEW_W = 320;
MJ.VIEW_H = 240;

// ---------------------------- INPUT ----------------------------
MJ.Input = {
  down: {},
  pressed: {},
  init: function () {
    window.addEventListener('keydown', function (e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
      if (e.repeat) return;
      MJ.Input.pressed[e.key] = true;
      MJ.Input.down[e.key] = true;
      MJ.Sound.unlock();
      if (e.key.toLowerCase() === 'm') MJ.Sound.toggleMusic();
    });
    window.addEventListener('keyup', function (e) { MJ.Input.down[e.key] = false; });
  },
  isDown: function () {
    for (let i = 0; i < arguments.length; i++) if (this.down[arguments[i]]) return true;
    return false;
  },
  justPressed: function () {
    for (let i = 0; i < arguments.length; i++) if (this.pressed[arguments[i]]) return true;
    return false;
  },
  endFrame: function () { this.pressed = {}; }
};

// ------------------------ COLLISIONI ---------------------------
MJ.isSolidTile = function (world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) return true;
  return world.solidTiles[world.tiles[ty * world.w + tx]];
};

// Entità: x,y = centro dei piedi; box = bw x bh ancorato ai piedi.
MJ.moveWithCollision = function (world, ent, dx, dy) {
  const T = MJ.TILE, half = ent.bw / 2;
  if (dx !== 0) {
    const dir = dx > 0 ? 1 : -1;
    const nx = ent.x + dx;
    const tx = Math.floor((nx + dir * half) / T);
    const ty0 = Math.floor((ent.y - ent.bh + 1) / T);
    const ty1 = Math.floor((ent.y - 1) / T);
    let blocked = false;
    for (let ty = ty0; ty <= ty1; ty++) if (MJ.isSolidTile(world, tx, ty)) { blocked = true; break; }
    if (blocked) ent.x = dir > 0 ? tx * T - half - 0.01 : (tx + 1) * T + half + 0.01;
    else ent.x = nx;
  }
  if (dy !== 0) {
    const dir = dy > 0 ? 1 : -1;
    const ny = ent.y + dy;
    const ty = Math.floor((ny + (dir > 0 ? 0 : -ent.bh)) / T);
    const tx0 = Math.floor((ent.x - half + 1) / T);
    const tx1 = Math.floor((ent.x + half - 1) / T);
    let blocked = false;
    for (let tx = tx0; tx <= tx1; tx++) if (MJ.isSolidTile(world, tx, ty)) { blocked = true; break; }
    if (blocked) ent.y = dir > 0 ? ty * T - 0.01 : (ty + 1) * T + ent.bh + 0.01;
    else ent.y = ny;
  }
  MJ.resolveProps(world, ent);
};

MJ.resolveProps = function (world, ent) {
  for (let i = 0; i < world.props.length; i++) {
    const p = world.props[i];
    if (!p.solid) continue;
    const dx = ent.x - p.x, dy = (ent.y - 3) - p.y;
    const rr = p.r + 4;
    const d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      ent.x = p.x + dx / d * rr;
      ent.y = p.y + dy / d * rr + 3;
    }
  }
};

MJ.dist = function (a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
};

// ------------------------ PARTICELLE ---------------------------
MJ.Particles = {
  list: [],
  clear: function () { this.list = []; },
  spawn: function (x, y, vx, vy, life, color, size, grav) {
    if (this.list.length > 400) return;
    this.list.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, color: color, size: size || 2, grav: grav || 0 });
  },
  burst: function (x, y, color, n, speed, life, grav, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.4), color, size || 2, grav || 0);
    }
  },
  update: function () {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.life--;
      if (p.life <= 0) L.splice(i, 1);
    }
  },
  render: function (ctx, cam) {
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      ctx.globalAlpha = Math.min(1, p.life / (p.maxLife * 0.5));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - cam.x - p.size / 2), Math.round(p.y - cam.y - p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
};

// --------------------- TESTO FLOATING --------------------------
MJ.FloatText = {
  list: [],
  clear: function () { this.list = []; },
  add: function (x, y, str, color) { this.list.push({ x: x, y: y, str: str, color: color || '#f4f4f0', life: 45 }); },
  update: function () {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i];
      f.y -= 0.5; f.life--;
      if (f.life <= 0) this.list.splice(i, 1);
    }
  },
  render: function (ctx, cam) {
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < this.list.length; i++) {
      const f = this.list[i];
      ctx.globalAlpha = Math.min(1, f.life / 20);
      ctx.fillStyle = '#000';
      ctx.fillText(f.str, f.x - cam.x + 1, f.y - cam.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.str, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }
};

// -------------------- SCREEN SHAKE -----------------------------
MJ.shake = 0;

// ---------------------- AUDIO (WebAudio) -----------------------
MJ.MUSIC_PATTERN = [
  98.00, 0, 98.00, 116.54, 98.00, 0, 130.81, 116.54,
  98.00, 0, 98.00, 87.31, 98.00, 116.54, 130.81, 146.83,
];

MJ.Sound = {
  ctx: null, musicOn: true, musicTimer: null, nextTime: 0, step: 0,
  unlock: function () {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      this.startMusic();
    } else if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone: function (freq, dur, type, vol, slideTo, when) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + (when || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.06, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  noise: function (dur, vol, when) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.05, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(g); g.connect(this.ctx.destination);
    src.start(t0);
  },
  sfx: function (name) {
    if (!this.ctx) return;
    switch (name) {
      case 'punch': this.tone(200, 0.07, 'square', 0.06, 90); break;
      case 'hit': this.noise(0.08, 0.05); break;
      case 'spin':
        this.tone(262, 0.06, 'square', 0.05, null, 0);
        this.tone(330, 0.06, 'square', 0.05, null, 0.05);
        this.tone(392, 0.06, 'square', 0.05, null, 0.10);
        this.tone(523, 0.10, 'square', 0.06, null, 0.15);
        break;
      case 'rocket':
        this.noise(0.3, 0.05);
        this.tone(320, 0.3, 'sawtooth', 0.04, 70);
        break;
      case 'explosion':
        this.noise(0.45, 0.12);
        this.tone(95, 0.5, 'sine', 0.1, 28);
        break;
      case 'pickup':
        this.tone(660, 0.06, 'square', 0.05);
        this.tone(990, 0.09, 'square', 0.05, null, 0.06);
        break;
      case 'hurt': this.tone(220, 0.2, 'sawtooth', 0.07, 60); break;
      case 'boss': this.tone(60, 0.7, 'sawtooth', 0.1, 40); break;
      case 'shoot': this.tone(500, 0.05, 'square', 0.04, 250); break;
    }
  },
  startMusic: function () {
    if (this.musicTimer || !this.ctx) return;
    const self = this;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.musicTimer = setInterval(function () { self.schedule(); }, 80);
  },
  schedule: function () {
    if (!this.ctx || !this.musicOn) return;
    const stepDur = 60 / 132 / 2;
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      const when = Math.max(0, this.nextTime - this.ctx.currentTime);
      const n = MJ.MUSIC_PATTERN[this.step % MJ.MUSIC_PATTERN.length];
      if (n) this.tone(n, stepDur * 0.9, 'square', 0.04, null, when);
      if (this.step % 2 === 0) this.noise(0.025, 0.012, when);
      this.nextTime += stepDur;
      this.step++;
    }
  },
  toggleMusic: function () { this.musicOn = !this.musicOn; }
};

// ------------------------ CAMERA -------------------------------
MJ.camera = { x: 0, y: 0 };
MJ.updateCamera = function (world) {
  const p = world.player;
  const tx = Math.max(0, Math.min(world.w * MJ.TILE - MJ.VIEW_W, p.x - MJ.VIEW_W / 2));
  const ty = Math.max(0, Math.min(world.h * MJ.TILE - MJ.VIEW_H, p.y - MJ.VIEW_H / 2));
  MJ.camera.x += (tx - MJ.camera.x) * 0.15;
  MJ.camera.y += (ty - MJ.camera.y) * 0.15;
};
