## 1. Backend

- [x] 1.1 Afegir `listOpenGames(hostId)` a `server/db/repositories.js` (Supabase i memòria) amb codi, estat, `createdAt`, nombre de jugadors i de cançons extretes
- [x] 1.2 Afegir `GET /api/games` (organitzador autenticat) a `server/routes/games.js`
- [x] 1.3 Afegir `POST /api/games/:id/close` (només amfitrió) que desa `status: 'finished'`
- [x] 1.4 Respondre 409 a `start`, `draw`, `pause`, `resume`, `reveal`, `playlist`, `join` i `mark` sobre partides `finished`

## 2. Frontend organitzador

- [x] 2.1 A `home()`, carregar i pintar "Partides obertes" (data i hora, jugadors, cançons) només si autenticat i n'hi ha
- [x] 2.2 Botó Recuperar: navegar a `?setup=` (lobby) o `?admin=` (playing)
- [x] 2.3 Botó Tancar amb confirmació; refrescar el llistat
- [x] 2.4 Estils a `public/styles.css`

## 3. Jugador i TV

- [x] 3.1 `mobileView`, `renderWaiting` i `renderCard`: en `finished` aturar el polling i mostrar "Partida finalitzada"
- [x] 3.2 `screenView`: mostrar "Partida finalitzada" en `finished`

## 4. Verificació

- [x] 4.1 Provar manualment: crear, tancar la finestra, recuperar des de l'inici (lobby i playing)
- [x] 4.2 Provar tancar amb un jugador connectat i comprovar l'avís; comprovar que no es pot entrar de nou
