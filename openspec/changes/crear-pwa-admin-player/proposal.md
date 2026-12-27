# Proposal

## Why

Bingo Musical necessita separar clarament l’accés de l’organitzador i el dels jugadors perquè cada rol pugui entrar des del dispositiu adequat. La versió mòbil no ha de dependre d’un QR ni d’una pantalla de TV: l’organitzador crea una sala i els jugadors hi accedeixen introduint directament el codi.

## What Changes

- Crear dos punts d’entrada independents per a la mateixa aplicació:
  - una URL d’Admin per iniciar sessió, crear sales i controlar partides;
  - una URL de Player per registrar jugadors i jugar des del mòbil.
- Fer que l’entrada d’Admin sigui usable tant des de PC com des de mòbil.
- Mantenir el login de l’organitzador i el flux de connexió amb Spotify a Admin.
- Fer que Admin generi i mostri un codi de sala després de crear la partida, sense mostrar cap QR.
- Afegir a Player un formulari inicial que demani el nom del jugador i el codi de sala.
- Permetre el registre del jugador quan la sala existeix i encara està oberta, i conservar el flux actual d’espera, generació de cartró i marcatge de cançons.
- Adaptar la navegació i el renderitzat segons la URL d’Admin o Player, mantenint l’API i el model de partida compartits.
- Afegir la configuració necessària perquè cada URL sigui instal·lable com a PWA, amb nom, icona i `start_url` propis.
- Excloure del flux mòbil les funcionalitats de QR i pantalla TV; no es modifica el funcionament de la partida ni el control de cançons.

## Capabilities

### New Capabilities

- `admin-player-entrypoints`: Entrades separades per a organitzadors i jugadors, amb fluxos i permisos adequats a cada rol.
- `player-join-flow`: Entrada d’un jugador mitjançant nom i codi de sala, espera d’inici i accés al cartró interactiu.
- `pwa-installation`: Configuració instal·lable de les experiències Admin i Player amb manifests i comportament responsive.

### Modified Capabilities

Cap. El projecte encara no té especificacions duradores existents; les capacitats anteriors es definiran com a noves.

## Impact

- Frontend: `public/index.html`, `public/app.js` i `public/styles.css` per separar les experiències Admin i Player i adaptar-les a mòbil.
- PWA: nous manifests, icones o configuració equivalent per a les dues URLs i un service worker amb cura de no cachejar respostes dinàmiques de l’API.
- Desplegament: `vercel.json` i configuració de dominis o rutes per servir les dues entrades des del mateix projecte i compartir `/api`.
- Backend: es reutilitzaran els endpoints actuals de login, Spotify, creació de partides, consulta de sales, registre de jugadors, inici i control; només caldran canvis si la separació d’entrades revela una necessitat de seguretat o navegació.
- No s’afegeixen dependències de joc noves ni es canvia el model persistent de partides com a part d’aquesta proposta.
