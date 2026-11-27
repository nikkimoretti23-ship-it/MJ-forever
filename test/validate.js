'use strict';
// Test headless (Squadra Asset QA): verifica che ogni matrice sprite
// sia rettangolare e usi solo colori della palette.
require('../assets/palette.js');
require('../assets/sprites.js');
require('../assets/tiles.js');

const MJ = globalThis.MJ;
let errors = 0, checked = 0;

for (const name in MJ.SPRITEDATA) {
  const def = MJ.SPRITEDATA[name];
  def.frames.forEach(function (rows, fi) {
    const w = rows[0].length;
    if (rows.length < 3) { console.log(`ERR ${name}[${fi}]: meno di 3 righe`); errors++; }
    rows.forEach(function (row, ri) {
      checked++;
      if (row.length !== w) {
        console.log(`ERR ${name}[${fi}] riga ${ri}: lunghezza ${row.length} != ${w}`);
        errors++;
      }
      for (const ch of row) {
        if (!(ch in MJ.PALETTE)) {
          console.log(`ERR ${name}[${fi}] riga ${ri}: carattere "${ch}" fuori palette`);
          errors++;
        }
      }
    });
  });
}

// smoke test logica pura: mirror
const m = MJ.mirrorRows(['ab.', '.cd']);
if (m[0] !== '.ba' || m[1] !== 'dc.') { console.log('ERR mirrorRows'); errors++; }

console.log(`Matrici controllate: ${checked} righe — errori: ${errors}`);
process.exit(errors ? 1 : 0);
