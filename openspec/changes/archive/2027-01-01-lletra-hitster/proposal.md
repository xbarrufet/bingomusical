# Proposal

## Why

Depèn del change `unificar-api-rondes`, que fa que Bingo i Hitster exposin la mateixa `round` a la vista pública.

La lletra de la cançó només surt a la TV de Bingo i Descobriment. A Hitster (BSO i Hits) `lyricsMode` retorna `off` perquè, fins ara, Hitster no omplia `drawn`. Des de l'unificació de rondes (`game.rounds[]`), `lyricsPayload` i el rellotge de reproducció ja llegeixen la ronda actual, així que el bloqueig només és la política i la zona de la TV.

## What Changes

- Hitster Hits i Hitster BSO mostren la lletra a la TV amb mode fix `after-reveal`: només després de revelar la ronda, perquè la lletra pot delatar títol, artista o any. No hi ha selector al wizard ni camp `lyrics` configurable a Hitster.
- A la franja inferior de la TV, un cop revelada la ronda, la lletra ocupa el lloc de la informació de la solució (`hitster-tv-info`). A Hits, la lletra ocupa tota la franja.
- A Hitster BSO, la TV ofereix un botó de swap que alterna el panell d'informació de la pel·lícula/sèrie amb el panell de lletra. Per defecte, en revelar es mostra la informació; el swap mostra la lletra.
- El botó de swap és un canvi de vista local de la TV: no envia cap acció al servidor ni amplia el token de control de la TV.
- La lletra es desa a `song_lyrics` amb clau `spotify:<id>` per a totes les cançons amb id de Spotify (Bingo, Descobriment i Hitster). Un script de manteniment (`tools/catalog-prep/backfill_lyrics.py`) precarrega les lletres del catàleg BSO, que és una llista tancada, i l'alta guiada de BSO en cerca la lletra en desar una entrada nova. En partida no cal consultar LRCLIB per a cançons ja precarregades.
- Al catàleg BSO de `/settings`, una columna i un filtre d'estat de la lletra (amb lletra, sense lletra, pendent) i una cerca manual per fila: candidats de LRCLIB amb vista prèvia per triar-ne un, marcar la cançó sense lletra o esborrar una lletra falsa. Serveix per revisar les dubtoses de l'script i les lletres que puguin ser d'un cover.
- Sense lletra (la majoria de bandes sonores són instrumentals), la franja mostra la informació habitual i el botó de swap es veu inactiu, perquè no sembli que falta.

## Capabilities

### New Capabilities

### Modified Capabilities
- `tv-lyrics-display`: el mode de lletra deixa de ser configurable a Hitster, que passa a `after-reveal` fix, amb la visibilitat decidida pel servidor igual que a la resta de jocs.
- `tv-screen-layout`: la franja del 75% de Hitster mostra informació de la solució o lletra; a BSO, amb un swap entre els dos panells.
- `song-lyrics`: la lletra s'identifica per l'identificador de Spotify, i un script precarrega les lletres del catàleg BSO.
- `hitster-soundtrack-catalog`: l'alta guiada de BSO cerca i desa la lletra de la cançó nova.
- `smarttv-control`: la barra de controls de la TV vinculada afegeix el control de swap a Hitster BSO quan hi ha lletra.

## Impact

- Servidor: `server/lyrics/lyrics.js` (`lyricsMode` per a `hitster-bso` i `hitster-hits`) i `server/services/game-support.js` (sincronització de la posició de reproducció, que avui s'omet si el mode és `off`).
- TV: `public/js/screen/adapters/hitster.js` (muntar la zona de lletra i el panell de swap), `public/js/screen/lyrics-zone.js` (ja llegeix `round`, gràcies a `unificar-api-rondes`) i `public/js/screen/tv-controls.js` (control de swap).
- Cerca manual a `public/js/admin/settings.js`, nous endpoints a `server/routes/hitster-soundtracks.js` i una funció per esborrar registres als dos repositoris.
- Script nou `tools/catalog-prep/backfill_lyrics.py` i cerca de la lletra a l'alta guiada (`server/routes/hitster-soundtracks.js`, `server/services/hitster-soundtrack-service.js`).
- Sense canvis d'esquema a la base de dades (es reutilitza `song_lyrics`), al wizard ni al token de control de la TV.
- La precàrrega de lletres del wizard continua sense activar-se a Hitster: la lletra es descarrega en revelar, i la primera petició pot trigar una mica.
