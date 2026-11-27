# MOONWALKER CITY

RPG d'azione in **pixel art**: Michael Jackson pattuglia la città, combina a pugni i cattivi,
sfodera la **piroetta a 360°** e usa il **bazooka** per spazzare via chiunque gli si parti davanti — boss incluso.

## Come si gioca

Apri `index.html` nel browser (nessuna installazione, funziona anche da file locale).

| Tasto | Azione |
|---|---|
| Frecce / WASD | Muoviti per la città |
| SPAZIO / J | Combo di pugni |
| **K** | **Piroetta 360°** (consume la barra SPECIALE, colpisce tutto around, respinge i proiettili) |
| **L** | **Bazooka** (un razzo = boss in polvere, chiunque sia davanti) |
| M | Musica on/off (funk bass in 8-bit) |

Ondata dopo ondata di thug, gunner e brute: dopo **10 uccisioni** arriva **BIG D**, il boss.
Razzo in faccia → città liberata.

---

## Divisione del lavoro (le due squadre)

### Squadra ASSET — `assets/`
Chi lavora qui non tocca la logica: produce solo pixel.

- [x] `palette.js` — palette condivisa (un carattere = un colore)
- [x] `sprites.js` — matrici pixel: Michael (4 direzioni × 2 frame), thug, gunner, brute, boss BIG D, oggetti, props
- [x] `tiles.js` — tileset città: asfalto, strisce, marciapiedi, erba, palazzi, finestre, porte

**Prossimi task asset:** animazioni extra (moonwalk!), sprite alternativi del boss, decorazioni invernali/notturne.

### Squadra FISICA — `src/`
Chi lavora qui non disegna nulla: solo fisica, IA e regole.

- [x] `engine.js` — input, game loop a passo fisso, collisioni AABB vs tilemap, props solidi, particelle, screen shake, synth audio (WebAudio)
- [x] `game.js` — generazione procedurale della città, IA nemici (inseguimento / distanza di tiro / separazione), boss con telegraph + carica + enrage, danno, knockback, drop, ondate, HUD, schermate

**Prossimi task fisica:** pathfinding sui marciapiedi, secondi boss, sistema di combo con punteggio.

## Verifica

```bash
node --check src/engine.js && node --check src/game.js
node test/validate.js   # QA squadre asset: matrici rettangolari e in palette
```
