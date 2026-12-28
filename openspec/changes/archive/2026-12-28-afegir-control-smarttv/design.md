# Design

## Context

Vegeu `proposal.md` per a la motivació. L'estat actual rellevant:

- La TV (`/?screen=<id>`) és pública i només llegeix (`?view=screen`, `/songs`, `/lyrics`). No té cap token.
- `pause`, `resume`, `reveal` i `draw` passen per `requireOrganizer`, que valida un Bearer de Supabase (o l'organitzador únic del mode simple). `pause`, `resume` i `draw` usen `organizer.id` per obtenir les credencials de Spotify de l'amfitrió; `reveal` no usa l'organitzador.
- L'estat de la partida es persisteix a Supabase si hi és (`saveGame`/`findGame`) i en memòria si no. A Vercel cada petició pot ser una invocació diferent, així que qualsevol estat nou ha de seguir el mateix patró de persistència dual.
- `vercel.json` ja reescriu tot el que no és `/api/` cap a `index.html`; el servidor local té una llista explícita de rutes shell a `server/http.js`.

## Goals / Non-Goals

**Goals:**
- Que una TV sense sessió pugui controlar una partida sense cap secret d'organitzador, amb el mínim privilegi possible.
- Reutilitzar el render de `screenView` i les accions existents, sense duplicar la lògica de partida.
- Funcionar igual en mode simple i en mode supabase, i en entorns sense estat compartit en memòria.

**Non-Goals:**
- Desvincular una TV manualment des de l'admin (només es revoca en tancar la partida).
- Vincular una mateixa TV a diverses partides alhora, o diverses TV a una mateixa partida amb permisos diferents.
- Aprofitar tecles específiques de cada marca (colors, play/pause multimèdia).

## Decisions

### 1. La sessió de TV és la credencial: no hi ha un segon token

La TV crea una sessió amb `POST /api/tv/sessions` i rep `{ sessionId, secret, code, expiresAt }`. El `secret` és un valor aleatori de 32 bytes que només coneix la TV; el servidor només en guarda el hash SHA-256 (com ja es fa amb els tokens de jugador). Quan l'organitzador vincula el codi, el servidor escriu `game_id` a la sessió. El `secret` passa a ser, de facto, el token de control: l'autoritat ve del `game_id` lligat en el servidor, no del que digui el client.

*Alternativa descartada*: emetre un JWT amb gameId i accions. Obligaria a gestionar claus i revocació; amb una fila a la BD, revocar és canviar-ne l'estat.

### 2. Persistència: taula `tv_sessions` amb el mateix patró dual que les partides

Taula nova `tv_sessions (id, pair_code, secret_hash, game_id null, created_at, expires_at)` amb una migració de Supabase i un mapa en memòria quan no hi ha Supabase (mode simple). Les funcions del repositori segueixen el patró `if (!supabaseConfigured) …`. La neteja és mandrosa: una sessió caducada o d'una partida `finished` s'elimina quan es consulta.

*Alternativa descartada*: només memòria. Falla a Vercel, on el codi mostrat per una invocació pot no existir a la següent.

### 3. El codi de vinculació

6 caràcters d'un alfabet sense ambigüitats (sense `0 O 1 I L`), generats aleatòriament, amb una vigència de 10 minuts mentre la sessió no està vinculada. El codi només es resol a `tv_sessions`, mai a partides, així que el codi de sala no val per vincular encara que tingui el mateix format. Es comprova que un codi nou no coincideix amb cap sessió vigent.

L'organitzador és qui escriu el codi, de manera que no cal que sigui numèric ni fàcil de teclejar amb el comandament. Un codi un sol ús, vinculat per un organitzador autenticat i amb vigència curta fa innecessari un límit d'intents addicional.

### 4. Rutes

- Públiques, sense organitzador, noves a `server/routes/tv.js`:
  - `POST /api/tv/sessions` crea la sessió i retorna el secret i el codi.
  - `GET /api/tv/sessions/:id` (capçalera `X-TV-Secret`) retorna `{ status: 'pending', code, expiresAt }`, `{ status: 'paired', gameId }` o `{ status: 'expired' }` perquè la TV en demani una de nova. També retorna `expired` quan la partida està `finished`.
- Protegida per l'organitzador, a `server/routes/games.js`:
  - `POST /api/games/:id/tv/pair` amb `{ code }`, amb `requireOrganizer(req, res, game)`; només l'amfitrió pot vincular.

### 5. Autorització de les accions: l'excepció és estreta i abans de `requireOrganizer`

A `server/routes/games.js`, quan la petició porta `X-TV-Secret` es resol la sessió; si `gameId` coincideix amb la partida i l'acció és una de `pause | resume | reveal | draw | lyrics/offset`, l'organitzador efectiu passa a ser `{ id: game.hostId, viaTv: true }`. Així `pauseSpotify(organizer.id)` i `playSpotifySong(…, organizer.id)` usen les credencials de Spotify de l'amfitrió sense cap canvi als serveis. Qualsevol altra acció amb aquesta capçalera respon 403 i no es prova com a organitzador. Les partides `finished` ja responen 409 abans d'arribar-hi.

*Alternativa descartada*: afegir el token al Bearer existent. Barreja dues classes de credencial i obre la porta a acceptar-ne una allà on no toca.

### 6. Control concurrent

Els serveis ja carreguen la partida en cada petició. `pause`, `resume` i `reveal` són idempotents pel seu efecte final. `draw` no ho és: dues ordres alhora extreurien dues cançons. No es bloqueja al servidor: la barra de controls de la TV es desactiva mentre hi ha una petició en curs i `draw` ja era així al panell d'admin. L'última escriptura guanya i el polling de totes dues parts es reconcilia.

### 7. Frontend

La mateixa barra serveix a la pantalla pública quan el navegador té sessió d'organitzador (`hasOrganizerSession()`, definit per mode): hi mostra només l'ajust de la lletra, perquè la TV pública sense sessió continua de només lectura. La llista de Descobriment s'ajusta amb una cerca de mida de lletra fins que totes les columnes hi caben.


- `/smarttv` s'afegeix a les rutes shell de `server/http.js`; `vercel.json` no necessita canvis.
- `app.js` reconeix `pathname === '/smarttv'` com a entrada pròpia (sense barra superior ni PWA). Guarda `{ sessionId, secret }` a `localStorage` de la TV i, en carregar, consulta la sessió: `pending` mostra el codi, `paired` crida `screenView(gameId, { tvSecret })`, `expired` n'esborra l'estat i en crea una de nova.
- `screenView` accepta una opció `tvSecret`. Sense ella es comporta exactament com ara; amb ella afegeix la barra de controls. El render, el polling i la lletra són els mateixos.
- La barra són `<button>` amb `tabindex`, un focus molt visible a 3 m i un gestor de tecles propi (fletxes esquerra i dreta, Enter) en comptes de dependre de la navegació espacial del navegador de la TV, que no és fiable. S'amaga després d'uns segons sense tecles i reapareix amb qualsevol tecla.
- Al panell d'admin, "Vincular TV" mostra un camp per al codi i el resultat, al costat d'"Obre pantalla".

## Risks / Trade-offs

- [Un token filtrat controla la partida fins que es tanca] → Només permet cinc accions sobre una partida, no donarà accés a Spotify ni al compte, i caduca en tancar-la. L'amfitrió pot tancar-la.
- [`localStorage` d'una TV compartida] → El mateix token només serveix mentre la partida estigui activa; la TV l'esborra en veure `expired`.
- [Navegadors de Smart TV antics] → Evitar sintaxi i APIs modernes a la part nova; provar amb el comandament real abans de donar-ho per bo. El codi existent de `screenView` ja hi funcionaria.
- [Sessions pendents que s'acumulen] → Vigència de 10 minuts i neteja mandrosa en consultar. Un límit de sessions per IP queda fora d'aquest canvi; no és una dada sensible.
- [`draw` doble] → Es mitiga amb els botons desactivats mentre hi ha petició en curs; no es garanteix al servidor.

## Migration Plan

1. Aplicar la migració de `tv_sessions` a Supabase (afegeix una taula, no toca les existents).
2. Desplegar servidor i front; no hi ha dades a migrar i `/?screen=<id>` no canvia.
3. Reversió: desplegar la versió anterior; les sessions de TV restants són inertes i es poden esborrar amb la taula.

## Open Questions

- Un botó "Desvincular TV" al panell d'admin: es pot afegir més endavant sense canviar el model.
