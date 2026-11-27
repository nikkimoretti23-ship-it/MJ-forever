'use strict';
// Smoke test headless (Squadra Fisica QA): simula una partita senza browser.
global.window = { addEventListener: function () {} };
global.document = { getElementById: function () { return {}; } };

require('../assets/palette.js');
require('../assets/sprites.js');
require('../assets/tiles.js');
require('../src/engine.js');
require('../src/game.js');

const MJ = globalThis.MJ;
const G = MJ.Game;

// stub dei canvas sprite (il rendering reale avviene solo nel browser)
for (const name in MJ.SPRITEDATA) {
  MJ.Assets.SPR[name] = MJ.SPRITEDATA[name].frames.map(function () { return { width: 16, height: 18 }; });
}

let failures = 0;
function check(cond, label) {
  if (cond) console.log('PASS ' + label);
  else { console.log('FAIL ' + label); failures++; }
}

// --- generazione mondo ---
G.world = G.genWorld();
G.state = 'play';
check(G.world.tiles.length === 60 * 48, 'mappa 60x48 generata');
check(G.world.player.x > 0, 'player esiste');

// --- 600 frame di gioco liberi (spawn, IA, nessun crash) ---
MJ.Input.pressed = {}; MJ.Input.down = {};
for (let i = 0; i < 600; i++) G.update();
check(true, '600 frame senza crash (al Spawn: ' + G.world.enemies.length + ' nemici)');

// --- pugno ---
const w = G.world;
w.enemies.length = 0;
const thug = G.makeEnemy('thug', w.player.x + 14, w.player.y);
w.enemies.push(thug);
w.player.dir = 'right';
w.player.state = 'normal';
MJ.Input.pressed = { j: true };
G.update();
for (let i = 0; i < 10; i++) G.update();
check(thug.hp < thug.maxHp, 'il pugno toglie HP al thug (' + thug.hp + '/' + thug.maxHp + ')');

// --- piroetta 360° ---
w.player.special = 100;
w.player.state = 'normal';
w.player.x = thug.x - 20; w.player.y = thug.y;
MJ.Input.pressed = { k: true };
G.update();
check(w.player.state === 'spin', 'la piroetta attiva lo stato spin');
const hpBefore = thug.hp;
for (let i = 0; i < 16; i++) G.update();
check(thug.hp < hpBefore, 'la piroetta colpisce i nemici vicino (' + thug.hp + ')');
check(w.player.special < 100, 'la piroetta consuma la barra speciale');

// --- bazooka vs boss ---
w.kills = 10;
G.spawning(w);
check(w.bossSpawned && w.boss && w.boss.hp > 0, 'boss spawnato dopo 10 uccisioni');
const boss = w.boss;
const bossHpBefore = boss.hp;
G.explode(w, boss.x, boss.y);
check(boss.hp <= bossHpBefore - 150, 'il razzo toglie 150 HP al boss (' + boss.hp + ')');
boss.hp = 1;
G.explode(w, boss.x, boss.y);
check(boss.hp <= 0, 'il razzo uccide il boss chiunque abbia davanti');
for (let i = 0; i < 95; i++) G.update();
check(G.state === 'win', 'vittoria dopo la morte del boss');

// --- game over ---
G.world = G.genWorld();
G.state = 'play';
G.world.player.hp = 1;
const killer = G.makeEnemy('brute', G.world.player.x + 4, G.world.player.y);
G.world.enemies.push(killer);
for (let i = 0; i < 200 && G.state === 'play'; i++) G.update();
check(G.state === 'over', 'game over quando MJ muore');

console.log(failures ? 'Smoke test FALLITO: ' + failures : 'Smoke test OK: tutti i check passati');
process.exit(failures ? 1 : 0);
