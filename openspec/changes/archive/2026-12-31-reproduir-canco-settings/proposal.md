# Proposal

## Why

Als catàlegs de Settings l'organitzador veu títols i dades, però no pot comprovar de quina cançó es tracta sense sortir a Spotify. Per validar una entrada (sobretot després d'una alta guiada o d'una importació) cal poder escoltar-la allà mateix.

## What Changes

- Botó Play (triangle) a cada fila dels catàlegs BSO (`/settings`) i Hits (`/settings/music`). En prémer-lo, la cançó sona sencera al dispositiu Spotify actiu de l'organitzador.
- Mentre sona, el botó d'aquella fila passa a Pausa; en prémer-lo s'atura. Només hi ha una cançó sonant: prémer Play en una altra fila substitueix l'anterior.
- Dos endpoints nous d'organitzador: reproduir una cançó per `spotify_id` i pausar.
- Avisos clars a la fila si Spotify no està connectat o no hi ha cap dispositiu disponible.
- No es cacheja ni es desa res: és una acció puntual sobre el dispositiu.

## Capabilities

### New Capabilities

### Modified Capabilities

- `spotify-integration`: afegeix la reproducció puntual d'una cançó fora d'una partida i la pausa.
- `hitster-soundtrack-catalog`: botó Play/Pausa a la llista BSO.
- `hitster-hits-catalog`: botó Play/Pausa a la llista de Hits.

## Impact

- Backend: `server/routes/spotify.js` (`POST /api/spotify/play-track`, `POST /api/spotify/pause`) i una funció a `server/spotify/client.js` que reutilitza `findDevice` i `playOnDevice`.
- Frontend: `public/js/admin/settings.js` (vistes BSO i Hits), probablement un petit mòdul compartit per al control de reproducció, i estils del botó.
- Tests: nou test d'API amb Spotify simulat.
- Sense canvis de base de dades. Requereix Spotify Premium connectat i un dispositiu obert, com a les partides.
