# Proposal

## Why

Afegir una cançó al catàleg BSO obliga a preparar a mà un JSON amb les dades de la pel·lícula o sèrie (títol, any, directors, repartiment, `tmdb_id`...). És lent i propens a errors. L'organitzador només hauria de saber el codi de Spotify de la cançó: la resta es pot obtenir de Spotify i de TMDB i validar-se amb una confirmació.

## What Changes

- Botó «+» a la capçalera de la llista del catàleg BSO (`/settings`) que obre un modal d'alta guiada.
- Pas 1: l'organitzador enganxa un ID, URI o URL de cançó de Spotify. El sistema l'obté de Spotify (títol, àlbum, popularitat).
- Pas 2: si el `spotify_id` ja és al catàleg, s'avisa i es pot triar entre actualitzar o cancel·lar.
- Pas 3: es cerca a TMDB (pel·lícules i sèries) amb l'àlbum de la cançó sense sufixos tipus «Original Motion Picture Soundtrack»; si no hi ha resultats, l'organitzador pot refinar la cerca amb un text propi.
- Pas 4: si hi ha diversos resultats es mostren (pòster, tipus, any) i se'n tria un.
- Pas 5: es recullen tipus (pel·lícula/sèrie), títol (en-US), títol localitzat (es-ES), any, director(s) (creadors en una sèrie) i 5 actors amb personatge, i es mostren en una pantalla de confirmació.
- Pas 6: en confirmar, es desa; si el `spotify_id` ja existeix s'actualitza la mateixa entrada.
- Nous endpoints d'organitzador per a la cerca de cançó i de TMDB; la clau de TMDB viu al servidor.
- Nova variable d'entorn `TMDB_API_KEY`. Si falta, el modal ho indica i no permet continuar.
- L'import per JSON es manté.

## Capabilities

### New Capabilities

### Modified Capabilities

- `hitster-soundtrack-catalog`: afegeix l'alta guiada per Spotify i TMDB.

## Impact

- Backend: client TMDB (`server/services/`), extensió de `server/spotify/client.js` per retornar àlbum i popularitat, parsejar URL/URI de cançó, nous handlers a `server/routes/hitster-soundtracks.js`.
- Frontend: `public/js/admin/settings.js` (vista BSO) i estils del modal a `public/style-refinements.css`.
- Configuració: `TMDB_API_KEY` a `.env.example` i `docs/tecnic.md`.
- Dependència externa nova: API de TMDB. Sense canvis d'esquema de base de dades.
- Requereix que l'organitzador tingui Spotify connectat (la consulta de cançons ja fa servir el seu token).
