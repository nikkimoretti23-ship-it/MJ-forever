'use strict';
// ============================================================
//  SQUADRA FISICA — gameplay: mondo, IA, combattimento, boss, HUD
//  Mossa speciale: piroetta 360° + bazooka che spazza via il boss.
// ============================================================
var MJ = (globalThis.MJ = globalThis.MJ || {});

const DIRV = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

MJ.Game = {
  state: 'title',   // title | play | over | win
  stateT: 0,
  world: null,
  frame: 0,

  // ----------------------------------------------------------
  //  GENERAZIONE DELLA CITTÀ
  // ----------------------------------------------------------
  genWorld: function () {
    const w = 60, h = 48;
    let seed = 90210;
    const rnd = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const T = MJ.T;
    const tiles = new Uint8Array(w * h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const rv = x % 10 < 2, rh = y % 10 < 2;
        let t;
        if (rv && rh) t = T.ROAD;
        else if (rv) t = (y % 10 === 8) ? T.CROSSWALK : ((y % 5 === 2) ? T.DASH_V : T.ROAD);
        else if (rh) t = (x % 5 === 2) ? T.DASH_H : T.ROAD;
        else {
          const onRing = (x % 10 === 2 || x % 10 === 9 || y % 10 === 2 || y % 10 === 9);
          if (onRing) t = T.SIDEWALK;
          else {
            const bx = Math.floor(x / 10), by = Math.floor(y / 10);
            const isPark = ((bx * 7 + by * 13) % 4) === 1;
            t = isPark ? T.GRASS : (((x % 10 === 3 || x % 10 === 8 || y % 10 === 3 || y % 10 === 8) && (x + y) % 2 === 0) ? T.WINDOW : T.BUILDING);
            if (!isPark && y % 10 === 8 && (x % 10 === 5 || x % 10 === 6)) t = T.DOOR;
          }
        }
        tiles[y * w + x] = t;
      }
    }

    // props (solidi: alberi, lampioni, idranti, bidoni)
    const props = [];
    const SOLIDPROP = { tree: 6, lamp: 2, hydrant: 4, trash: 4 };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = tiles[y * w + x];
        const cx = x * 16 + 8, cy = y * 16 + 13;
        if (t === T.GRASS && rnd() < 0.22) props.push({ type: 'tree', x: cx, y: cy, r: SOLIDPROP.tree, solid: true });
        else if (t === T.SIDEWALK && rnd() < 0.10) {
          const r = rnd();
          const type = r < 0.5 ? 'lamp' : (r < 0.75 ? 'hydrant' : 'trash');
          props.push({ type: type, x: cx, y: cy, r: SOLIDPROP[type], solid: true });
        }
      }
    }

    const world = {
      w: w, h: h, tiles: tiles, props: props,
      solidTiles: [], player: null, enemies: [], bullets: [], rockets: [], pickups: [],
      spawnTimer: 120, wave: 1, waveTimer: 900, kills: 0,
      bossSpawned: false, boss: null, bossDelay: 0, winT: 0,
      banner: null, bannerT: 0,
    };
    const names = MJ.Tiles.solid;
    for (const k in names) world.solidTiles[k] = true;

    world.player = this.makePlayer(25 * 16, 5 * 16);
    MJ.Particles.clear();
    MJ.FloatText.clear();
    MJ.camera.x = world.player.x - 160;
    MJ.camera.y = world.player.y - 120;
    return world;
  },

  walkableTile: function (world, tx, ty) {
    if (tx < 1 || ty < 1 || tx >= world.w - 1 || ty >= world.h - 1) return false;
    if (world.solidTiles[world.tiles[ty * world.w + tx]]) return false;
    for (let i = 0; i < world.props.length; i++) {
      const p = world.props[i];
      if (p.solid && Math.abs(p.x - (tx * 16 + 8)) < 10 && Math.abs(p.y - (ty * 16 + 8)) < 12) return false;
    }
    return true;
  },

  // ----------------------------------------------------------
  //  FACTORY ENTITÀ
  // ----------------------------------------------------------
  makePlayer: function (x, y) {
    return {
      kind: 'player', x: x, y: y, dir: 'down', frame: 0, animT: 0,
      hp: 100, maxHp: 100, bw: 10, bh: 8,
      state: 'normal', stateT: 0, invuln: 0, atkCd: 0, fireCd: 0,
      special: 50, ammo: 2, score: 0,
    };
  },
  makeEnemy: function (kind, x, y) {
    const base = {
      thug:   { hp: 30, speed: 0.7, dmg: 8,  bw: 10, bh: 8, score: 10 },
      gunner: { hp: 20, speed: 0.6, dmg: 6,  bw: 10, bh: 8, score: 15 },
      brute:  { hp: 80, speed: 0.45, dmg: 15, bw: 12, bh: 8, score: 25 },
      boss:   { hp: 300, speed: 0.5, dmg: 20, bw: 16, bh: 10, score: 500 },
    }[kind];
    return {
      kind: kind, x: x, y: y, dir: 'down', frame: 0, animT: 0,
      hp: base.hp, maxHp: base.hp, speed: base.speed, dmg: base.dmg,
      bw: base.bw, bh: base.bh, score: base.score,
      atkCd: 60, flash: 0, vx: 0, vy: 0, state: 'normal',
      telegraph: 0, enraged: false,
    };
  },

  // ----------------------------------------------------------
  //  UPDATE PRINCIPALE
  // ----------------------------------------------------------
  update: function () {
    this.frame++;
    if (this.state === 'title') {
      if (MJ.Input.justPressed('Enter')) { this.world = this.genWorld(); this.state = 'play'; this.banner('BENVENUTO A MOONWALKER CITY!'); }
      return;
    }
    if (this.state === 'over' || this.state === 'win') {
      if (MJ.Input.justPressed('Enter')) { this.state = 'title'; }
      return;
    }

    const world = this.world;
    this.updatePlayer(world);
    this.updateEnemies(world);
    this.updateBullets(world);
    this.updateRockets(world);
    this.updatePickups(world);
    this.spawning(world);
    MJ.Particles.update();
    MJ.FloatText.update();
    MJ.updateCamera(world);
    if (MJ.shake > 0) MJ.shake--;

    if (world.bannerT > 0) world.bannerT--;

    if (world.player.hp <= 0) {
      this.state = 'over';
      MJ.Sound.sfx('explosion');
    }
    if (world.boss && world.boss.hp <= 0) {
      world.winT++;
      if (world.winT > 90) this.state = 'win';
    }
  },

  banner: function (text) {
    this.world.banner = text;
    this.world.bannerT = 150;
  },

  // ----------------------------------------------------------
  //  PLAYER: movimento, pugni, piroetta 360°, bazooka
  // ----------------------------------------------------------
  updatePlayer: function (world) {
    const p = world.player;
    if (p.invuln > 0) p.invuln--;
    if (p.atkCd > 0) p.atkCd--;
    if (p.fireCd > 0) p.fireCd--;

    if (p.state === 'spin') {
      p.stateT++;
      if (p.stateT % 8 === 0) {
        for (const e of world.enemies) {
          if (e.hp > 0 && MJ.dist(p, e) < 46) {
            this.damageEnemy(world, e, 12, (e.x - p.x) * 0.15, (e.y - p.y) * 0.15);
          }
        }
        if (world.boss && world.boss.hp > 0 && MJ.dist(p, world.boss) < 56) {
          this.damageEnemy(world, world.boss, 12, (world.boss.x - p.x) * 0.15, (world.boss.y - p.y) * 0.15);
        }
        for (let i = world.bullets.length - 1; i >= 0; i--) {
          if (MJ.dist(p, world.bullets[i]) < 50) {
            MJ.Particles.burst(world.bullets[i].x, world.bullets[i].y, MJ.PALETTE.C, 5, 1.5, 20);
            world.bullets.splice(i, 1);
          }
        }
      }
      MJ.Particles.spawn(p.x + (Math.random() - 0.5) * 30, p.y - 14 - Math.random() * 12, 0, -0.4, 22, Math.random() < 0.5 ? MJ.PALETTE.W : MJ.PALETTE.C, 2);
      if (p.stateT % 16 === 0) MJ.FloatText.add(p.x, p.y - 26, 'HEE-HEE!', MJ.PALETTE.C);
      if (p.stateT > 48) p.state = 'normal';
      return;
    }
    if (p.state === 'punch') {
      p.stateT++;
      if (p.stateT === 5) this.punchHit(world, p);
      if (p.stateT > 14) p.state = 'normal';
      return;
    }

    // movimento
    let mx = 0, my = 0;
    if (MJ.Input.isDown('ArrowLeft', 'a')) mx--;
    if (MJ.Input.isDown('ArrowRight', 'd')) mx++;
    if (MJ.Input.isDown('ArrowUp', 'w')) my--;
    if (MJ.Input.isDown('ArrowDown', 's')) my++;
    if (mx !== 0 && my !== 0) { mx *= 0.707; my *= 0.707; }
    if (mx !== 0 || my !== 0) {
      if (Math.abs(mx) > Math.abs(my)) p.dir = mx > 0 ? 'right' : 'left';
      else p.dir = my > 0 ? 'down' : 'up';
      p.animT++;
      if (p.animT % 12 === 0) p.frame = (p.frame + 1) % 2;
      MJ.moveWithCollision(world, p, mx * p.speed, my * p.speed);
    } else {
      p.frame = 0;
    }

    // pugno
    if (MJ.Input.justPressed(' ', 'j') && p.atkCd <= 0) {
      p.state = 'punch'; p.stateT = 0; p.atkCd = 22;
      MJ.Sound.sfx('punch');
    }
    // PIROETTA 360°
    if (MJ.Input.justPressed('k', 'x') && p.special >= 40) {
      p.special -= 40;
      p.state = 'spin'; p.stateT = 0;
      MJ.Sound.sfx('spin');
      MJ.FloatText.add(p.x, p.y - 30, '360° SPIN!', MJ.PALETTE.Y);
      MJ.shake = 4;
    }
    // BAZOOKA
    if (MJ.Input.justPressed('l', 'c') && p.ammo > 0 && p.fireCd <= 0) {
      p.ammo--;
      p.fireCd = 30;
      const v = DIRV[p.dir];
      world.rockets.push({ x: p.x + v[0] * 8, y: p.y - 8 + v[1] * 8, vx: v[0] * 4, vy: v[1] * 4, life: 200 });
      MJ.Sound.sfx('rocket');
    }
  },

  punchHit: function (world, p) {
    const v = DIRV[p.dir];
    const hx = p.x + v[0] * 14, hy = p.y - 8 + v[1] * 12;
    let hitAny = false;
    const targets = world.enemies.concat(world.boss && world.boss.hp > 0 ? [world.boss] : []);
    for (const e of targets) {
      if (e.hp <= 0) continue;
      if (Math.abs(e.x - hx) < 13 && Math.abs((e.y - 8) - hy) < 12) {
        this.damageEnemy(world, e, 18, v[0] * 2.5, v[1] * 2.5);
        hitAny = true;
      }
    }
    if (hitAny) {
      MJ.Sound.sfx('hit');
      p.special = Math.min(100, p.special + 6);
      MJ.Particles.burst(hx, hy, MJ.PALETTE.H, 6, 2, 15);
    }
  },

  damageEnemy: function (world, e, dmg, kx, ky) {
    e.hp -= dmg;
    e.flash = 8;
    e.x += kx || 0; e.y += ky || 0;
    MJ.FloatText.add(e.x, e.y - e.bh - 14, String(dmg), dmg >= 100 ? MJ.PALETTE.O : MJ.PALETTE.W);
    if (e.hp <= 0) {
      MJ.Particles.burst(e.x, e.y - 8, MJ.PALETTE.Y, 14, 2.2, 30, 0.05);
      MJ.Particles.burst(e.x, e.y - 8, MJ.PALETTE.H, 8, 1.5, 25, 0.05);
      world.player.score += e.score;
      world.kills++;
      MJ.Sound.sfx('hit');
      if (e.kind === 'boss') {
        MJ.shake = 20;
        MJ.Sound.sfx('explosion');
        MJ.Particles.burst(e.x, e.y - 10, MJ.PALETTE.O, 40, 3.5, 60, 0.03, 3);
        MJ.FloatText.add(e.x, e.y - 40, 'BOSS SCONFITTO!', MJ.PALETTE.Y);
        world.boss = e; // resta per il render della esplosione
      } else {
        this.dropLoot(world, e.x, e.y);
      }
    }
  },

  dropLoot: function (world, x, y) {
    const r = Math.random();
    if (r < 0.15) world.pickups.push({ type: 'heart', x: x, y: y });
    else if (r < 0.25) world.pickups.push({ type: 'rocket', x: x, y: y });
    else if (r < 0.35) world.pickups.push({ type: 'star', x: x, y: y });
  },

  // ----------------------------------------------------------
  //  NEMICI + BOSS IA
  // ----------------------------------------------------------
  updateEnemies: function (world) {
    const p = world.player;
    let list = world.enemies;
    if (world.boss && world.boss.hp > 0) list = list.concat([world.boss]);

    for (const e of list) {
      if (e.hp <= 0) continue;
      if (e.flash > 0) e.flash--;
      if (e.atkCd > 0) e.atkCd--;
      const d = MJ.dist(e, p);

      // separazione tra nemici
      for (const o of list) {
        if (o === e || o.hp <= 0) continue;
        const dd = MJ.dist(e, o);
        if (dd < 12 && dd > 0.01) {
          e.x += (e.x - o.x) / dd * 0.4;
          e.y += (e.y - o.y) / dd * 0.4;
        }
      }

      let sx = 0, sy = 0;
      if (e.kind === 'gunner') {
        if (d > 120) { sx = (p.x - e.x) / d * e.speed; sy = (p.y - e.y) / d * e.speed; }
        else if (d < 80) { sx = -(p.x - e.x) / d * e.speed; sy = -(p.y - e.y) / d * e.speed; }
        if (d < 150 && e.atkCd <= 0) {
          e.atkCd = 100;
          const a = Math.atan2(p.y - 8 - (e.y - 8), p.x - e.x) + (Math.random() - 0.5) * 0.2;
          world.bullets.push({ x: e.x, y: e.y - 8, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, life: 180 });
          MJ.Sound.sfx('shoot');
        }
      } else if (e.kind === 'boss') {
        this.updateBoss(world, e, p, d);
        continue;
      } else {
        if (d > 10) { sx = (p.x - e.x) / d * e.speed; sy = (p.y - e.y) / d * e.speed; }
        if (d < 15 && e.atkCd <= 0) {
          e.atkCd = 70;
          this.damagePlayer(world, e.dmg, e);
        }
      }
      if (sx !== 0 || sy !== 0) {
        e.animT++;
        if (e.animT % 14 === 0) e.frame = (e.frame + 1) % 2;
        e.dir = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up');
        MJ.moveWithCollision(world, e, sx, sy);
      }
    }
    world.enemies = world.enemies.filter(function (e) { return e.hp > 0; });
    if (world.boss && world.boss.hp <= 0 && world.bossDelay < 9999) world.bossDelay++;
  },

  updateBoss: function (world, e, p, d) {
    if (!e.enraged && e.hp < e.maxHp * 0.5) {
      e.enraged = true;
      e.speed = 0.75;
      this.banner('IL BOSS È FURIOSO!');
      for (let i = 0; i < 2; i++) this.spawnEnemyAt(world, 'thug', e.x + (i ? 30 : -30), e.y);
    }
    if (e.state === 'normal') {
      if (d > 14) {
        MJ.moveWithCollision(world, e, (p.x - e.x) / d * e.speed, (p.y - e.y) / d * e.speed);
        e.animT++;
        if (e.animT % 16 === 0) e.frame = (e.frame + 1) % 2;
        e.dir = Math.abs(p.x - e.x) > Math.abs(p.y - e.y) ? (p.x > e.x ? 'right' : 'left') : (p.y > e.y ? 'down' : 'up');
      }
      if (d < 20 && e.atkCd <= 0) { e.atkCd = 80; this.damagePlayer(world, e.dmg, e); }
      if (e.atkCd <= 0 && d > 60) { e.state = 'telegraph'; e.telegraph = 45; }
      if (e.atkCd < 0) e.atkCd = 0;
    } else if (e.state === 'telegraph') {
      e.telegraph--;
      if (e.telegraph <= 0) {
        e.state = 'charge'; e.telegraph = 32;
        e.vx = (p.x - e.x) / d * 3.2; e.vy = (p.y - e.y) / d * 3.2;
      }
    } else if (e.state === 'charge') {
      e.telegraph--;
      MJ.moveWithCollision(world, e, e.vx, e.vy);
      MJ.Particles.spawn(e.x, e.y - 4, (Math.random() - 0.5), -0.3, 15, MJ.PALETTE.G, 2);
      if (d < 22 && e.atkCd <= 0) { e.atkCd = 60; this.damagePlayer(world, e.dmg + 5, e); }
      if (e.telegraph <= 0) { e.state = 'normal'; e.atkCd = 140; }
    }
  },

  damagePlayer: function (world, dmg, from) {
    const p = world.player;
    if (p.invuln > 0 || p.state === 'spin') return;
    p.hp -= dmg;
    p.invuln = 60;
    const d = Math.max(1, MJ.dist(p, from));
    MJ.moveWithCollision(world, p, (p.x - from.x) / d * 8, (p.y - from.y) / d * 8);
    MJ.Sound.sfx('hurt');
    MJ.FloatText.add(p.x, p.y - 26, '-' + dmg, MJ.PALETTE.V);
    MJ.Particles.burst(p.x, p.y - 8, MJ.PALETTE.R, 8, 1.8, 20);
  },

  // ----------------------------------------------------------
  //  PROIETTILI
  // ----------------------------------------------------------
  updateBullets: function (world) {
    const p = world.player;
    for (let i = world.bullets.length - 1; i >= 0; i--) {
      const b = world.bullets[i];
      b.x += b.vx; b.y += b.vy; b.life--;
      const tx = Math.floor(b.x / 16), ty = Math.floor(b.y / 16);
      if (b.life <= 0 || MJ.isSolidTile(world, tx, ty)) {
        MJ.Particles.burst(b.x, b.y, MJ.PALETTE.G, 4, 1, 12);
        world.bullets.splice(i, 1);
        continue;
      }
      if (p.invuln <= 0 && p.state !== 'spin' && Math.abs(b.x - p.x) < 6 && Math.abs(b.y - (p.y - 8)) < 8) {
        this.damagePlayer(world, 6, { x: b.x - b.vx * 5, y: b.y - b.vy * 5 + 8 });
        world.bullets.splice(i, 1);
      }
    }
  },

  updateRockets: function (world) {
    for (let i = world.rockets.length - 1; i >= 0; i--) {
      const r = world.rockets[i];
      r.x += r.vx; r.y += r.vy; r.life--;
      MJ.Particles.spawn(r.x, r.y, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 14, MJ.PALETTE.G, 2);
      let boom = r.life <= 0;
      const tx = Math.floor(r.x / 16), ty = Math.floor(r.y / 16);
      if (MJ.isSolidTile(world, tx, ty)) boom = true;
      const targets = world.enemies.concat(world.boss && world.boss.hp > 0 ? [world.boss] : []);
      for (const e of targets) {
        if (e.hp > 0 && Math.abs(e.x - r.x) < 12 && Math.abs((e.y - 8) - r.y) < 12) boom = true;
      }
      if (boom) {
        world.rockets.splice(i, 1);
        this.explode(world, r.x, r.y);
      }
    }
  },

  // Il bazooka spazza via CHIUNQUE si trovi davanti: nemici e boss.
  explode: function (world, x, y) {
    MJ.shake = 14;
    MJ.Sound.sfx('explosion');
    MJ.Particles.burst(x, y, MJ.PALETTE.O, 30, 3, 45, 0.02, 3);
    MJ.Particles.burst(x, y, MJ.PALETTE.Y, 20, 2.2, 35, 0.02, 2);
    MJ.Particles.burst(x, y, MJ.PALETTE.g, 14, 1.5, 50, -0.01, 3);
    const targets = world.enemies.concat(world.boss && world.boss.hp > 0 ? [world.boss] : []);
    for (const e of targets) {
      if (e.hp <= 0) continue;
      const d = MJ.dist({ x: x, y: y }, { x: e.x, y: e.y - 8 });
      if (d < 56) {
        if (e.kind === 'boss') this.damageEnemy(world, e, 150, (e.x - x) * 0.1, (e.y - y) * 0.1);
        else this.damageEnemy(world, e, 999, (e.x - x) * 0.2, (e.y - y) * 0.2);
      }
    }
  },

  // ----------------------------------------------------------
  //  PICKUP
  // ----------------------------------------------------------
  updatePickups: function (world) {
    const p = world.player;
    for (let i = world.pickups.length - 1; i >= 0; i--) {
      const it = world.pickups[i];
      if (Math.abs(it.x - p.x) < 10 && Math.abs(it.y - p.y) < 12) {
        if (it.type === 'heart') { p.hp = Math.min(p.maxHp, p.hp + 25); MJ.FloatText.add(p.x, p.y - 26, '+25 HP', MJ.PALETTE.V); }
        if (it.type === 'rocket') { p.ammo++; MJ.FloatText.add(p.x, p.y - 26, '+1 RAZZO', MJ.PALETTE.O); }
        if (it.type === 'star') { p.special = Math.min(100, p.special + 40); MJ.FloatText.add(p.x, p.y - 26, 'SPECIALE+', MJ.PALETTE.C); }
        MJ.Sound.sfx('pickup');
        world.pickups.splice(i, 1);
      }
    }
  },

  // ----------------------------------------------------------
  //  ONDATE + BOSS
  // ----------------------------------------------------------
  spawning: function (world) {
    world.waveTimer--;
    if (world.waveTimer <= 0) {
      world.wave++;
      world.waveTimer = 900;
    }
    if (!world.bossSpawned && world.kills >= 10) {
      world.bossSpawned = true;
      this.spawnBoss(world);
      return;
    }
    if (world.bossSpawned) return;

    world.spawnTimer--;
    const alive = world.enemies.length;
    const target = Math.min(4 + world.wave, 12);
    if (world.spawnTimer <= 0 && alive < target) {
      world.spawnTimer = Math.max(40, 160 - world.wave * 10);
      const roll = Math.random();
      const kind = world.wave >= 3 && roll < 0.2 ? 'brute' : (roll < 0.55 ? 'gunner' : 'thug');
      this.spawnEnemyRandom(world, kind);
    }
  },

  spawnEnemyRandom: function (world, kind) {
    for (let i = 0; i < 60; i++) {
      const tx = 1 + Math.floor(Math.random() * (world.w - 2));
      const ty = 1 + Math.floor(Math.random() * (world.h - 2));
      if (!this.walkableTile(world, tx, ty)) continue;
      const x = tx * 16 + 8, y = ty * 16 + 12;
      const d = MJ.dist({ x: x, y: y }, world.player);
      if (d < 160 || d > 420) continue;
      world.enemies.push(this.makeEnemy(kind, x, y));
      return;
    }
  },

  spawnEnemyAt: function (world, kind, x, y) {
    world.enemies.push(this.makeEnemy(kind, x, y));
  },

  spawnBoss: function (world) {
    const p = world.player;
    let bx = p.x + 140, by = p.y;
    const tx = Math.max(2, Math.min(world.w - 3, Math.floor(bx / 16)));
    const ty = Math.max(2, Math.min(world.h - 3, Math.floor(by / 16)));
    if (!this.walkableTile(world, tx, ty)) { bx = 30 * 16; by = 5 * 16 + 20; }
    world.boss = this.makeEnemy('boss', bx, by);
    this.banner('IL BOSS DELLA CITTÀ È ARRIVATO!');
    MJ.Sound.sfx('boss');
    MJ.shake = 10;
  },

  // ----------------------------------------------------------
  //  RENDER
  // ----------------------------------------------------------
  render: function (ctx) {
    const W = MJ.VIEW_W, H = MJ.VIEW_H;
    ctx.imageSmoothingEnabled = false;

    if (this.state === 'title') { this.renderTitle(ctx); return; }
    if (!this.world) return;

    const world = this.world;
    let camx = Math.round(MJ.camera.x), camy = Math.round(MJ.camera.y);
    if (MJ.shake > 0) {
      camx += Math.round((Math.random() - 0.5) * MJ.shake);
      camy += Math.round((Math.random() - 0.5) * MJ.shake);
    }
    const cam = { x: camx, y: camy };

    // tile
    const x0 = Math.max(0, Math.floor(camx / 16)), y0 = Math.max(0, Math.floor(camy / 16));
    const x1 = Math.min(world.w - 1, Math.ceil((camx + W) / 16)), y1 = Math.min(world.h - 1, Math.ceil((camy + H) / 16));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        MJ.Tiles.draw(ctx, world.tiles[ty * world.w + tx], tx * 16 - camx, ty * 16 - camy, tx, ty);
      }
    }

    // pickups
    for (const it of world.pickups) {
      const spr = MJ.Assets.SPR[it.type][0];
      const bob = Math.sin(this.frame * 0.1) * 2;
      ctx.drawImage(spr, Math.round(it.x - spr.width / 2), Math.round(it.y - 12 - spr.height + bob));
    }

    // props + entità con y-sort
    const drawables = [];
    for (const pr of world.props) {
      if (pr.x > camx - 24 && pr.x < camx + W + 24 && pr.y > camy - 32 && pr.y < camy + H + 24) {
        drawables.push({ y: pr.y, draw: function (c) {
          const spr = MJ.Assets.SPR[pr.type][0];
          c.drawImage(spr, Math.round(pr.x - spr.width / 2), Math.round(pr.y - spr.height));
        }});
      }
    }
    for (const e of world.enemies) drawables.push({ y: e.y, draw: this.entityDrawer(e, cam) });
    if (world.boss) drawables.push({ y: world.boss.y, draw: this.entityDrawer(world.boss, cam) });
    drawables.push({ y: world.player.y, draw: this.playerDrawer(world.player, cam) });
    drawables.sort(function (a, b) { return a.y - b.y; });
    for (const d of drawables) d.draw(ctx);

    // proiettili
    for (const b of world.bullets) {
      ctx.fillStyle = MJ.PALETTE.Y;
      ctx.fillRect(Math.round(b.x - cam.x - 1), Math.round(b.y - cam.y - 1), 3, 3);
    }
    for (const r of world.rockets) {
      const spr = MJ.Assets.SPR.rocket[0];
      ctx.save();
      ctx.translate(Math.round(r.x - cam.x), Math.round(r.y - cam.y));
      ctx.rotate(Math.atan2(r.vy, r.vx) + Math.PI / 2);
      ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
      ctx.restore();
    }

    MJ.Particles.render(ctx, cam);
    MJ.FloatText.render(ctx, cam);
    this.renderHUD(ctx, world);
    if (this.state === 'over') this.renderOverlay(ctx, 'SEI STATO SCONFITTO', 'SCORE: ' + world.player.score, 'PREMI INVIO');
    if (this.state === 'win') this.renderOverlay(ctx, 'CITTÀ LIBERATA!', 'MJ HA SCONFITTO IL BOSS — SCORE: ' + world.player.score, 'PREMI INVIO');
  },

  entityDrawer: function (e, cam) {
    return function (ctx) {
      if (e.hp <= 0) return;
      const frames = MJ.Assets.SPR[e.kind] || MJ.Assets.SPR.thug;
      const spr = frames[e.frame % frames.length];
      const dx = Math.round(e.x - cam.x - spr.width / 2);
      const dy = Math.round(e.y - cam.y - spr.height);

      // ombra
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(Math.round(e.x - cam.x - 5), Math.round(e.y - cam.y - 2), 10, 3);

      if (e.flash > 0) ctx.filter = 'brightness(2.5)';
      if (e.dir === 'left') {
        ctx.save();
        ctx.translate(Math.round(e.x - cam.x), 0);
        ctx.scale(-1, 1);
        ctx.drawImage(spr, -Math.round(spr.width / 2), dy);
        ctx.restore();
      } else {
        ctx.drawImage(spr, dx, dy);
      }
      ctx.filter = 'none';

      // telegraph boss
      if (e.state === 'telegraph' && Math.floor(e.telegraph / 4) % 2 === 0) {
        ctx.fillStyle = 'rgba(240,80,80,0.5)';
        ctx.fillRect(dx - 2, dy - 2, spr.width + 4, spr.height + 4);
      }
      // hp bar mini
      if (e.hp < e.maxHp && e.kind !== 'boss') {
        ctx.fillStyle = '#14141c';
        ctx.fillRect(dx, dy - 4, spr.width, 3);
        ctx.fillStyle = MJ.PALETTE.V;
        ctx.fillRect(dx, dy - 4, Math.max(0, spr.width * e.hp / e.maxHp), 3);
      }
    };
  },

  playerDrawer: function (p, cam) {
    const self = this;
    return function (ctx) {
      const px = Math.round(p.x - cam.x), py = Math.round(p.y - cam.y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(px - 5, py - 2, 10, 3);

      if (p.state === 'spin') {
        // PIROETTA 360°: sprite ruotante + scie
        const base = MJ.Assets.SPR.mjDown[0];
        const ang = p.stateT * 0.45;
        for (let g = 2; g >= 0; g--) {
          ctx.save();
          ctx.globalAlpha = g === 0 ? 1 : 0.25;
          ctx.translate(px, py - base.height / 2);
          ctx.rotate(ang - g * 0.5);
          if (g > 0) ctx.filter = 'brightness(1.8)';
          ctx.drawImage(base, -base.width / 2, -base.height / 2);
          ctx.filter = 'none';
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        return;
      }

      if (p.invuln > 0 && p.invuln % 6 < 3) return; // flicker i-frames

      const frames = MJ.Assets.SPR[p.dir === 'left' ? 'mjLeft' : p.dir === 'right' ? 'mjRight' : p.dir === 'up' ? 'mjUp' : 'mjDown'];
      const spr = frames[p.frame % frames.length];
      const dx = px - spr.width / 2, dy = py - spr.height;
      ctx.drawImage(spr, Math.round(dx), Math.round(dy));

      if (p.state === 'punch') {
        const v = DIRV[p.dir];
        const fist = MJ.Assets.SPR.fist[0];
        ctx.drawImage(fist, Math.round(px + v[0] * 13 - fist.width / 2), Math.round(py - 10 + v[1] * 10 - fist.height / 2));
      }
    };
  },

  renderHUD: function (ctx, world) {
    const p = world.player;
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // pannello
    ctx.fillStyle = 'rgba(10,10,18,0.75)';
    ctx.fillRect(2, 2, 96, 30);

    // HP
    ctx.fillStyle = MJ.PALETTE.K;
    ctx.fillRect(6, 6, 70, 6);
    ctx.fillStyle = MJ.PALETTE.V;
    ctx.fillRect(6, 6, Math.max(0, 70 * p.hp / p.maxHp), 6);
    ctx.fillStyle = MJ.PALETTE.H;
    ctx.fillText('MJ', 78, 5);

    // SPECIALE
    ctx.fillStyle = MJ.PALETTE.K;
    ctx.fillRect(6, 14, 70, 6);
    ctx.fillStyle = p.special >= 40 ? MJ.PALETTE.C : MJ.PALETTE.G;
    ctx.fillRect(6, 14, 70 * p.special / 100, 6);
    ctx.fillStyle = MJ.PALETTE.w;
    ctx.fillText('SPIN', 78, 13);

    // BAZOOKA
    const rSpr = MJ.Assets.SPR.rocket[0];
    ctx.drawImage(rSpr, 6, 22);
    ctx.fillStyle = MJ.PALETTE.H;
    ctx.fillText('x' + p.ammo, 18, 24);

    // SCORE + ONDATA
    ctx.textAlign = 'right';
    ctx.fillStyle = MJ.PALETTE.Y;
    ctx.fillText('SCORE ' + p.score, MJ.VIEW_W - 4, 5);
    ctx.fillStyle = MJ.PALETTE.w;
    ctx.fillText('ONDATA ' + world.wave, MJ.VIEW_W - 4, 15);
    if (!world.bossSpawned) {
      ctx.fillText('BOSS: ' + Math.max(0, 10 - world.kills), MJ.VIEW_W - 4, 25);
    }

    // barra boss
    if (world.boss && world.boss.hp > 0) {
      const bw = 200;
      ctx.fillStyle = 'rgba(10,10,18,0.75)';
      ctx.fillRect((MJ.VIEW_W - bw) / 2 - 4, MJ.VIEW_H - 18, bw + 8, 14);
      ctx.fillStyle = MJ.PALETTE.P;
      ctx.fillRect((MJ.VIEW_W - bw) / 2, MJ.VIEW_H - 14, bw * Math.max(0, world.boss.hp / world.boss.maxHp), 6);
      ctx.fillStyle = MJ.PALETTE.H;
      ctx.textAlign = 'center';
      ctx.fillText('BIG D — CAPO CRIMINE', MJ.VIEW_W / 2, MJ.VIEW_H - 24);
    }

    // banner
    if (world.bannerT > 0 && world.banner) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,10,18,0.8)';
      ctx.fillRect(0, 40, MJ.VIEW_W, 16);
      ctx.fillStyle = MJ.PALETTE.Y;
      ctx.fillText(world.banner, MJ.VIEW_W / 2, 44);
    }
  },

  renderOverlay: function (ctx, big, mid, small) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(0, 0, MJ.VIEW_W, MJ.VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = MJ.PALETTE.R;
    ctx.fillText(big, MJ.VIEW_W / 2, 84);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = MJ.PALETTE.H;
    ctx.fillText(mid, MJ.VIEW_W / 2, 112);
    if (Math.floor(this.frame / 30) % 2 === 0) {
      ctx.fillStyle = MJ.PALETTE.Y;
      ctx.fillText(small, MJ.VIEW_W / 2, 140);
    }
  },

  renderTitle: function (ctx) {
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, MJ.VIEW_W, MJ.VIEW_H);

    // scena di sfondo: strisce palazzo
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#1a1a26' : '#14141c';
      ctx.fillRect(i * 42, 0, 42, 150);
      for (let wy = 0; wy < 6; wy++) {
        for (let wx = 0; wx < 3; wx++) {
          if ((i * 7 + wy * 3 + wx) % 3 !== 0) {
            ctx.fillStyle = '#f2c33c';
            ctx.fillRect(i * 42 + 8 + wx * 12, 10 + wy * 22, 6, 8);
          }
        }
      }
    }
    ctx.fillStyle = '#33353d';
    ctx.fillRect(0, 150, MJ.VIEW_W, 90);
    ctx.fillStyle = '#2a2a36';
    for (let i = 0; i < 6; i++) ctx.fillRect(0, 156 + i * 16, MJ.VIEW_W, 1);

    // Michael gigante
    const spr = MJ.Assets.SPR.mjDown[0];
    ctx.save();
    ctx.translate(MJ.VIEW_W / 2, 178);
    ctx.scale(4, 4);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, -spr.width / 2, -spr.height);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = MJ.PALETTE.K;
    ctx.fillText('MOONWALKER CITY', MJ.VIEW_W / 2 + 2, 32);
    ctx.fillStyle = MJ.PALETTE.R;
    ctx.fillText('MOONWALKER CITY', MJ.VIEW_W / 2, 30);
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = MJ.PALETTE.H;
    ctx.fillText('Michael pattuglia la città e spazza via i cattivi', MJ.VIEW_W / 2, 52);
    ctx.fillStyle = MJ.PALETTE.C;
    ctx.fillText('K: PIROETTA 360°  ·  L: BAZOOKA  ·  SPAZIO: PUGNI', MJ.VIEW_W / 2, 64);
    if (Math.floor(this.frame / 30) % 2 === 0) {
      ctx.fillStyle = MJ.PALETTE.Y;
      ctx.font = 'bold 10px monospace';
      ctx.fillText('PREMI INVIO PER INIZIARE', MJ.VIEW_W / 2, 206);
    }
    // sparkles
    if (this.frame % 8 === 0) {
      MJ.Particles.spawn(60 + Math.random() * 200, 60 + Math.random() * 140, 0, -0.3, 30, MJ.PALETTE.W, 2);
    }
    MJ.Particles.update();
    MJ.Particles.render(ctx, { x: 0, y: 0 });
  },

  // ----------------------------------------------------------
  //  BOOT + LOOP
  // ----------------------------------------------------------
  boot: function () {
    MJ.Input.init();
    MJ.Assets.build();
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let last = performance.now(), acc = 0;
    const STEP = 1000 / 60;
    const self = this;
    function showError(e) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, MJ.VIEW_W, MJ.VIEW_H);
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = MJ.PALETTE.V;
      ctx.fillText('ERRORE: ' + e.message, 8, 16);
      ctx.fillStyle = MJ.PALETTE.H;
      const lines = String(e.stack || '').split('\n').slice(1, 10);
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i].trim().slice(0, 55), 8, 30 + i * 11);
    }
    function frame(now) {
      try {
        acc += Math.min(100, now - last);
        last = now;
        while (acc >= STEP) {
          self.update();
          MJ.Input.endFrame();
          acc -= STEP;
        }
        self.render(ctx);
      } catch (e) {
        showError(e);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  },
};

window.addEventListener('load', function () {
  try {
    MJ.Game.boot();
  } catch (e) {
    console.error(e);
    const el = document.getElementById('game');
    if (!el) return;
    const ctx = el.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, el.width || 320, el.height || 240);
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#e05050';
    ctx.fillText('ERRORE AVVIO: ' + e.message, 8, 20);
  }
});
