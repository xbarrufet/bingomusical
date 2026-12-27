## 1. Backend

- [x] 1.1 A `POST /api/games/:id/close` (`server/routes/games.js`), pausar Spotify si la partida era `playing`, ignorant errors de Spotify

## 2. Frontend

- [x] 2.1 A `hostView`, afegir el botó "Finalitzar partida" a `host-actions` (PC i mòbil) amb estil destructiu a `public/styles.css`
- [x] 2.2 Confirmar, cridar `close`, aturar el polling i tornar a `adminUrl()`; en error, mostrar el missatge i mantenir el control
- [x] 2.3 Al polling de `hostView`, detectar `status === 'finished'`, aturar-lo, avisar i tornar a l'inici

## 3. Tests i verificació

- [x] 3.1 Ampliar `scripts/finished-game-test.js`: tancar una partida `playing` sense Spotify no falla
- [x] 3.2 Provar al navegador (PC i `/admin/mobile`): finalitzar des del control, i tancar des de la llista amb el control obert en un altre dispositiu; jugadors i TV mostren l'avís
