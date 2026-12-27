# Tasks

## 1. Base de dades i claus

- [x] 1.1 Crear la migració `supabase/migrations/..._spotify_credentials.sql` amb la taula `spotify_credentials` (`organizer_id` pk, `client_id`, `client_secret_encrypted`, marques de temps, trigger `set_updated_at`), RLS activada sense cap política; verificar que la migració s'aplica i que una consulta amb la clau pública i amb sessió d'organitzador retorna 0 files.
- [x] 1.2 Fer obligatòries `SPOTIFY_TOKEN_ENCRYPTION_KEY` i `SPOTIFY_STATE_SECRET` a `server/spotify.js`, eliminant tots els fallbacks de `secretMaterial()`, amb claus separades per xifrar i per signar; verificar amb un test que sense la clau el xifratge falla amb un error explícit i que un `state` signat amb una clau no es valida amb l'altra.
- [x] 1.3 Afegir un script o test (`scripts/`) que cobreixi `encrypt`/`decrypt` del secret (ronda completa, manipulació del text xifrat rebutjada) i executar-lo.

## 2. Backend de credencials

- [x] 2.1 Implementar `spotifyCredentials(organizerId)` i la validació amb `client_credentials` contra Spotify; verificar amb un test que unes credencials errònies no es desen i que unes correctes es desen amb el secret xifrat.
- [x] 2.2 Afegir `PUT` i `DELETE /api/spotify/credentials` a `server/routes/spotify.js` amb `authenticateOrganizer`, validació de camps buits i resposta sense el secret; verificar els escenaris 400, 401 i 200 de l'especificació.
- [x] 2.3 Implementar la invalidació en canviar o esborrar el `client_id` (esborrar `spotify_connections` i els access tokens en memòria) i verificar que, amb el mateix `client_id`, la connexió es manté.

## 3. Flux de Spotify amb credencials per organitzador

- [x] 3.1 Fer que `spotifyTokenRequest`, `/login`, `spotifyAccessToken` i el callback resolguin les credencials per `organizerId` i eliminar tota lectura de `SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` de l'entorn (també a `server/auth/organizer-auth.js`); verificar amb `grep` que no en queda cap ús.
- [x] 3.2 Adaptar `/status` a `{ configured, authenticated, redirectUri, clientId }` segons l'organitzador, i fer que el callback informi quan les credencials ja no existeixen; verificar els escenaris corresponents.
- [x] 3.3 Cobrir amb un test l'aïllament: dos organitzadors amb credencials diferents obtenen tokens amb la seva pròpia aplicació (Spotify simulat).

## 4. Interfície

- [x] 4.1 Substituir `spotifySetupGuide` per un formulari de `client_id` i `client_secret` amb la Redirect URI per copiar, que cridi `PUT /api/spotify/credentials` i mostri els errors conservant els camps; verificar al navegador que, sense credencials, el pas mostra el formulari i, després de desar, el botó "Connectar".
- [x] 4.2 Afegir des de `#spotify-top` les accions "Canviar credencials" i "Esborrar credencials i desconnectar", amb el camp del secret buit en reobrir; verificar al navegador que esborrar torna al formulari i que deixar el secret buit el manté.
- [x] 4.3 Ajustar els estils a `public/styles.css` per al formulari, i comprovar-ho en mòbil i en escriptori.

## 5. Configuració, documentació i integració

- [x] 5.1 Actualitzar `config.env`, l'exemple i `scripts/vercel-deploy-check.js` (clau de xifratge i secret del `state` obligatoris, `SPOTIFY_CLIENT_*` retirades); verificar que el script de comprovació falla si falten les claus.
- [x] 5.2 Actualitzar `docs/fase-7-spotify-per-organitzador.md` amb el nou model, el pla de migració i la gestió de la clau; verificar que les ordres documentades funcionen tal com s'expliquen.
- [x] 5.3 Prova d'integració manual: dos comptes d'organitzador amb apps de Spotify diferents fan login, configuren credencials, connecten i reprodueixen una cançó cadascun; verificar que cap resposta de l'API conté el `client_secret`.

## Workflow follow-up

- Aplicar la migració i el pla de migració de `design.md` a Supabase i Vercel abans de desplegar.
- Arxivar el canvi un cop revisat.
