'use strict';
// ============================================================
//  SQUADRA ASSET — sprite in matrici di pixel
//  Ogni sprite: { scale, frames: [matrice, matrice, ...] }
//  Una matrice è un array di stringhe, un carattere = un pixel.
// ============================================================
const MJ = (globalThis.MJ = globalThis.MJ || {});

// Specchia una matrice orizzontalmente (per le animazioni a sinistra)
MJ.mirrorRows = function (rows) {
  return rows.map(function (r) { return r.split('').reverse().join(''); });
};

// Converte una matrice in canvas (solo browser)
MJ.makeSprite = function (rows, scale) {
  scale = scale || 1;
  const w = rows[0].length, h = rows.length;
  const c = document.createElement('canvas');
  c.width = w * scale; c.height = h * scale;
  const g = c.getContext('2d');
  const pal = MJ.PALETTE;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const col = pal[rows[y][x]];
      if (col) { g.fillStyle = col; g.fillRect(x * scale, y * scale, scale, scale); }
    }
  }
  return c;
};

// ------------------------------------------------------------
//  MICHAEL — 16x18, giacca rossa, fedora, guanto bianco
// ------------------------------------------------------------
const MJ_DOWN_A = [
  '......KKKK......',
  '.....KKKKKK.....',
  '....KYYYYYYK....',
  '..KKKKKKKKKKKK..',
  '..kkkkkkkkkkkk..',
  '....SSSSSSSS....',
  '....SKKSSKKS....',
  '....SSSKKSSS....',
  '.....SSSSSS.....',
  '....RRWWWWRR....',
  '...RRRWWWWRRR...',
  '..RRRRWWWWRRRR..',
  '.WRRRRRRRRRRRRS.',
  '..RRRRRRRRRRRR..',
  '..KKKKKYYKKKKK..',
  '....KKK..KKK....',
  '....WWW..WWW....',
  '...KKKK..KKKK...',
];
const MJ_DOWN_B = MJ_DOWN_A.slice(0, 15).concat([
  '...KKK....KKK...',
  '...WWW....WWW...',
  '..KKKK....KKKK..',
]);
const MJ_UP_A = [
  '......KKKK......',
  '.....KKKKKK.....',
  '....KYYYYYYK....',
  '..KKKKKKKKKKKK..',
  '..kkkkkkkkkkkk..',
  '....kkkkkkkk....',
  '....kkkkkkkk....',
  '....kkkkkkkk....',
  '.....kkkkkk.....',
  '....RRRRRRRR....',
  '...RRRRRRRRRR...',
  '..RRRRRRRRRRRR..',
  '.WRRRRRRRRRRRRS.',
  '..RRRRRRRRRRRR..',
  '..KKKKKKKKKKKK..',
  '....KKK..KKK....',
  '....WWW..WWW....',
  '...KKKK..KKKK...',
];
const MJ_UP_B = MJ_UP_A.slice(0, 15).concat([
  '...KKK....KKK...',
  '...WWW....WWW...',
  '..KKKK....KKKK..',
]);
const MJ_RIGHT_A = [
  '......KKKK......',
  '.....KKKKKK.....',
  '.....KYYYYK.....',
  '..KKKKKKKKKKKK..',
  '..kkkkkkkkkkkk..',
  '.....SSSSSSS....',
  '.....SSSKKS.....',
  '.....SSSSSS.....',
  '......SSSS......',
  '.....RRWWRR.....',
  '....RRRRWWRR....',
  '....RRRRRRRR....',
  '....RRRRRRRRW...',
  '....RRRRRRRR....',
  '....KKKKKKKK....',
  '.....KKKKKK.....',
  '.....WW.WW......',
  '....KKKK.KKKK...',
];
const MJ_RIGHT_B = MJ_RIGHT_A.slice(0, 15).concat([
  '....KKK...KKK...',
  '....WW.....WW...',
  '...KKK.....KKK..',
]);
const MJ_LEFT_A = MJ.mirrorRows(MJ_RIGHT_A);
const MJ_LEFT_B = MJ.mirrorRows(MJ_RIGHT_B);

// ------------------------------------------------------------
//  NEMICI
// ------------------------------------------------------------
const THUG_A = [
  '....KKKKKK....',
  '....SSSSSS....',
  '....SKSSKS....',
  '....SSSSSS....',
  '.....SSSS.....',
  '...PPPPPPPP...',
  '..SPPPPPPPPS..',
  '..SPPPPPPPPS..',
  '...PPPPPPPP...',
  '...BBBBBBBB...',
  '....BB..BB....',
  '....BB..BB....',
  '....BB..BB....',
  '...KKK..KKK...',
];
const THUG_B = THUG_A.slice(0, 10).concat([
  '...BB....BB...',
  '...BB....BB...',
  '..KKK....KKK..',
  '..KKK....KKK..',
]);
const GUNNER_A = [
  '....kkkkkk....',
  '....SSSSSS....',
  '....SKSSKS....',
  '....SSSSSS....',
  '.....SSSS.....',
  '...GGGGGGGG...',
  '..GGGGGGGGGG..',
  '..SGGGGGGYY...',
  '...GGGGGGGG...',
  '...gggggggg...',
  '....KK..KK....',
  '....KK..KK....',
  '...KKK..KKK...',
];
const GUNNER_B = GUNNER_A.slice(0, 10).concat([
  '...KK....KK...',
  '...KK....KK...',
  '..KKK....KKK..',
  '..KKK....KKK..',
]);
const BRUTE_A = [
  '.....SSSSSS.....',
  '.....SSSSSS.....',
  '.....SKSSKS.....',
  '.....SSSSSS.....',
  '......SSSS......',
  '...GGGGGGGGGG...',
  '..SGGGGGGGGGGS..',
  '..SGGGGGGGGGGS..',
  '...GGGGGGGGGG...',
  '...gggggggggg...',
  '....KKKKKKKK....',
  '....KKK..KKK....',
  '....KKK..KKK....',
  '...KKKK..KKKK...',
];
const BRUTE_B = BRUTE_A.slice(0, 11).concat([
  '...KKK....KKK...',
  '...KKK....KKK...',
  '..KKKK....KKKK..',
]);
const BOSS = [
  '......KKKKKK......',
  '.....SSSSSSSS.....',
  '.....SKKSSKKS.....',
  '.....SSSSSSSS.....',
  '......SSSSSS......',
  '....PPPPPPPPPP....',
  '..PPPPYYYYYYPPPP..',
  '.SPPPPPPPPPPPPPPS.',
  '.SPPPPPPPPPPPPPPS.',
  '...PPPPPPPPPPPP...',
  '...PPPPPPPPPPPP...',
  '....KKKKKKKKKK....',
  '...KKKKK..KKKKK...',
  '...KKKKK..KKKKK...',
  '...KKKKK..KKKKK...',
  '..KKKKK....KKKKK..',
];

// ------------------------------------------------------------
//  OGGETTI E PROPS
// ------------------------------------------------------------
const HEART = [
  '.VV.VV.',
  'VVVVVVV',
  'VVVWVVV',
  '.VVVVV.',
  '..VVV..',
  '...V...',
];
const ROCKET_ITEM = [
  '....V....',
  '...WWW...',
  '..WWWWW..',
  '..WWWWW..',
  '..G...G..',
  '..G...G..',
];
const STAR = [
  '...Y...',
  '...Y...',
  '..YYY..',
  'YYYYYYY',
  '.YYYYY.',
  '..YYY..',
  '.Y...Y.',
];
const FIST = [
  'WWWW.',
  'WWWWW',
  'WWWWW',
  '.WWW.',
];
const LAMP = [
  '..Y..',
  '.YYY.',
  '.YYY.',
  '..g..',
  '..g..', '..g..', '..g..', '..g..', '..g..', '..g..', '..g..', '..g..',
  '.ggg.',
  'ggggg',
];
const HYDRANT = [
  '..VVV..',
  '.VVVVV.',
  '.VVVVV.',
  'VVVVVVV',
  '.VVVVV.',
  '.VVVVV.',
  '..VVV..',
];
const TRASH = [
  '.GGGGG.',
  'GGGGGGG',
  '.GgGgG.',
  '.GgGgG.',
  '.GgGgG.',
  '.GgGgG.',
  '.GgGgG.',
  '.ggggg.',
];
const TREE = [
  '.....DD.......',
  '...DDDDDD.....',
  '..DDDDDDDD....',
  '..DDLDDDDD....',
  '.DDDDDDDDDD...',
  '.DDDLDDDDDD...',
  '.DDDDDDDLDD...',
  '..DDDDDDDD....',
  '..DDDDDDDD....',
  '...DDDDDD.....',
  '....NNNN......',
  '....NNNN......',
  '....NNNN......',
  '....NNNN......',
  '...NNNNNN.....',
  '..NNNNNNNN....',
];

// ------------------------------------------------------------
//  Registro: i canvas vengono costruiti da MJ.Assets.build()
// ------------------------------------------------------------
MJ.SPRITEDATA = {
  mjDown:  { scale: 1, frames: [MJ_DOWN_A, MJ_DOWN_B] },
  mjUp:    { scale: 1, frames: [MJ_UP_A, MJ_UP_B] },
  mjRight: { scale: 1, frames: [MJ_RIGHT_A, MJ_RIGHT_B] },
  mjLeft:  { scale: 1, frames: [MJ_LEFT_A, MJ_LEFT_B] },
  thug:    { scale: 1, frames: [THUG_A, THUG_B] },
  gunner:  { scale: 1, frames: [GUNNER_A, GUNNER_B] },
  brute:   { scale: 1, frames: [BRUTE_A, BRUTE_B] },
  boss:    { scale: 2, frames: [BOSS] },
  heart:   { scale: 1, frames: [HEART] },
  rocket:  { scale: 1, frames: [ROCKET_ITEM] },
  star:    { scale: 1, frames: [STAR] },
  fist:    { scale: 1, frames: [FIST] },
  lamp:    { scale: 1, frames: [LAMP] },
  hydrant: { scale: 1, frames: [HYDRANT] },
  trash:   { scale: 1, frames: [TRASH] },
  tree:    { scale: 1, frames: [TREE] },
};

MJ.Assets = {
  SPR: {},
  build: function () {
    this.SPR = {};
    for (const name in MJ.SPRITEDATA) {
      const def = MJ.SPRITEDATA[name];
      this.SPR[name] = def.frames.map(function (f) { return MJ.makeSprite(f, def.scale); });
    }
  }
};
