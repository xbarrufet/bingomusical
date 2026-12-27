# Proposal

## Why

Quan l'organitzador prem "Nova Partida", la creació de la partida i la descàrrega de les playlists de Spotify triguen uns segons i no hi ha cap indicació visual. L'usuari no sap si el sistema està treballant o s'ha penjat, i pot prémer el botó diverses vegades.

## What Changes

- Mostrar un overlay de càrrega amb el missatge "Carregant dades de Spotify..." des que es prem "Nova Partida" fins que apareix la pantalla de selecció de playlists.
- Mantenir l'overlay mentre `setupView` carrega la partida i la llista de playlists, i retirar-lo quan la pantalla està renderitzada (o si hi ha error).
- Evitar clics duplicats a "Nova Partida" mentre es crea la partida.

## Capabilities

### New Capabilities
- `loading-feedback`: indicador visual de càrrega durant el flux de creació de partida i càrrega de playlists.

### Modified Capabilities

## Impact

- `public/app.js`: `createLobby` (pantalla principal) i `setupView`.
- `public/styles.css`: estils de l'overlay.
- Sense canvis de backend ni d'API.
