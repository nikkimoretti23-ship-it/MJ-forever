'use strict';
// Test di parità browser: concatena tutti gli script nello STESSO scope
// (come i tag <script> del browser) e simula boot + partita + tasti.
// Avrebbe beccato il bug "const MJ" ridichiarato tra script.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const files = ['assets/palette.js', 'assets/sprites.js', 'assets/tiles.js', 'src/engine.js', 'src/game.js'];
const code = files.map(function (f) { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); }).join('\n;\n');

const listeners = {};
let rafCb = null;
const ctxStub = new Proxy({}, {
  get: function (t, k) { return (k in t) ? t[k] : function () {}; },
  set: function (t, k, v) { t[k] = v; return true; }
});
let clock = 0;
const sandbox = {
  console: console,
  performance: { now: function () { return clock; } },
  Math: Math,
  setTimeout: setTimeout,
  setInterval: function () { return 0; },
  clearInterval: function () {},
  requestAnimationFrame: function (cb) { rafCb = cb; },
  window: {
    addEventListener: function (ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); },
    AudioContext: undefined,
    webkitAudioContext: undefined,
  },
  document: {
    getElementById: function () { return { width: 320, height: 240, getContext: function () { return ctxStub; } }; },
    createElement: function () { return { width: 0, height: 0, getContext: function () { return ctxStub; } }; },
  },
};
vm.createContext(sandbox);

let failures = 0;
function check(cond, label) {
  if (cond) console.log('PASS ' + label);
  else { console.log('FAIL ' + label); failures++; }
}

function key(k) {
  (listeners.keydown || []).forEach(function (cb) {
    cb({ key: k, repeat: false, preventDefault: function () {} });
  });
}
function frames(n) {
  for (let i = 0; i < n; i++) { clock += 16; rafCb(clock); }
}

try {
  vm.runInContext(code, sandbox, { filename: 'browser-bundle.js' });
  check(true, 'tutti gli script coesistono nello scope globale (no SyntaxError)');
} catch (e) {
  console.log('FAIL caricamento script: ' + e.message);
  process.exit(1);
}

(listeners.load || []).forEach(function (cb) { cb(); });
check(typeof rafCb === 'function', 'loop avviato al load');
frames(30);
key('Enter');
frames(240);
const st = vm.runInContext('MJ.Game.state', sandbox);
check(st === 'play', 'INVIO avvia la partita (stato: ' + st + ')');
frames(120);
key('k');
frames(10);
check(vm.runInContext('MJ.Game.world.player.special', sandbox) < 50, 'piroetta consuma la speciale');
frames(60);
key('l');
frames(10);
check(vm.runInContext('MJ.Game.world.player.ammo', sandbox) < 2, 'bazooka consuma un razzo');
frames(300);
check(true, '700+ frame totali senza errori nel bundle browser');

console.log(failures ? 'Browser-bundle test FALLITO: ' + failures : 'Browser-bundle test OK');
process.exit(failures ? 1 : 0);
