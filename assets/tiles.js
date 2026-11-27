'use strict';
// ============================================================
//  SQUADRA ASSET — tileset della città, disegnato a runtime
//  Ogni tile è 16x16 px. Il dettaglio è deterministico (hash
//  dalle coordinate) così la città è sempre identica.
// ============================================================
const MJ = (globalThis.MJ = globalThis.MJ || {});

MJ.TILE = 16;

MJ.T = {
  ROAD: 0, DASH_V: 1, DASH_H: 2, CROSSWALK: 3, SIDEWALK: 4,
  GRASS: 5, BUILDING: 6, WINDOW: 7, DOOR: 8,
};

MJ.Tiles = {
  solid: { 6: true, 7: true, 8: true }, // BUILDING, WINDOW, DOOR

  draw: function (ctx, type, px, py, wx, wy) {
    const P = MJ.PALETTE;
    const h = (((wx * 73856093) ^ (wy * 19349663)) >>> 0) % 97;
    const R = function (x, y, w, ht, c) { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, ht); };

    switch (type) {
      case MJ.T.ROAD:
        R(0, 0, 16, 16, '#33353d');
        if (h % 6 === 0) R(h % 13, h % 12, 2, 1, P.g);
        if (h % 11 === 0) R((h * 3) % 13, (h * 7) % 14, 1, 1, P.G);
        break;
      case MJ.T.DASH_V:
        R(0, 0, 16, 16, '#33353d');
        R(7, 1, 2, 10, P.w);
        break;
      case MJ.T.DASH_H:
        R(0, 0, 16, 16, '#33353d');
        R(1, 7, 10, 2, P.w);
        break;
      case MJ.T.CROSSWALK:
        R(0, 0, 16, 16, '#33353d');
        for (let i = 0; i < 4; i++) R(2, 1 + i * 4, 12, 2, P.w);
        break;
      case MJ.T.SIDEWALK:
        R(0, 0, 16, 16, P.E);
        R(0, 15, 16, 1, P.g);
        R(15, 0, 1, 16, P.g);
        if (wx % 2 === 0) R(0, 0, 1, 16, P.g);
        if (h % 5 === 0) R(h % 12, (h * 2) % 12, 2, 1, P.g);
        break;
      case MJ.T.GRASS:
        R(0, 0, 16, 16, P.D);
        R(h % 14, (h * 3) % 14, 2, 1, P.L);
        R((h * 5) % 14, (h * 7) % 14, 1, 1, P.D);
        if (h % 4 === 0) R((h * 2) % 13, (h * 5) % 13, 2, 1, P.L);
        break;
      case MJ.T.BUILDING:
        R(0, 0, 16, 16, '#2c2c34');
        R(0, 3, 16, 1, '#202028');
        R(0, 7, 16, 1, '#202028');
        R(0, 11, 16, 1, '#202028');
        R(0, 15, 16, 1, '#141418');
        break;
      case MJ.T.WINDOW: {
        R(0, 0, 16, 16, '#2c2c34');
        R(0, 15, 16, 1, '#141418');
        R(3, 3, 10, 10, P.K);
        R(4, 4, 8, 8, (h % 3 === 0) ? P.Y : P.T);
        if (h % 3 === 0) R(4, 4, 8, 3, '#ffe9a0');
        else R(4, 4, 3, 8, '#7a94b8');
        break;
      }
      case MJ.T.DOOR:
        R(0, 0, 16, 16, '#2c2c34');
        R(3, 2, 10, 14, P.K);
        R(4, 3, 8, 13, P.n);
        R(10, 9, 1, 2, P.Y);
        break;
      default:
        R(0, 0, 16, 16, '#ff00ff');
        break;
    }
  }
};
