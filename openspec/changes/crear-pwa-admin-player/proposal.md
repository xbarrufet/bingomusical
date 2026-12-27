# Proposal

## Why

Bingo Musical necessita separar clarament l’accés de l’organitzador i el dels jugadors perquè cada rol pugui entrar des del dispositiu adequat. L’organitzador pot jugar de dues maneres: des d’un PC amb una pantalla projectable (TV o monitor) que mostra l’estat del joc i un QR per entrar, o només amb el mòbil, sense pantalla ni QR, on els jugadors entren amb el codi de sala. El jugador sempre juga des del mòbil i ha de poder entrar per qualsevol d’aquests camins amb el mateix resultat.

## What Changes

- Crear tres punts d’entrada per a la mateixa aplicació:
  - `/admin`: Admin PC, per iniciar sessió, crear sales i controlar partides amb pantalla TV;
  - `/admin/mobile`: Admin mòbil, el mateix control però sense pantalla TV ni QR;
  - `/player`: Player, per registrar jugadors i jugar des del mòbil.
- Mantenir el login de l’organitzador i el flux de connexió amb Spotify a les dues entrades d’Admin.
- Fer que Admin generi i mostri un codi de sala després de crear la partida; a `/admin` obrir a més la pantalla TV amb un QR que apunta a `/player?room=<codi>`, amb un botó “Obrir pantalla” sempre visible per si el navegador bloqueja el pop-up; a `/admin/mobile` no mostrar cap QR.
- Generar el QR al client, sense enviar el codi de sala a cap servei extern.
- Afegir a Player un formulari inicial amb nom i codi de sala, que s’omple sol amb `?room=<codi>`, i un botó per escanejar el QR amb la càmera dins de l’app (compatible amb iOS Safari). Escanejar el QR amb la càmera del mòbil i obrir-lo al navegador dona el mateix resultat que escriure el codi.
- Permetre el registre del jugador quan la sala existeix i encara està oberta, i conservar el flux actual d’espera, generació de cartró i marcatge de cançons.
- Adaptar la navegació i el renderitzat segons la URL d’Admin o Player, mantenint l’API i el model de partida compartits.
- Afegir la configuració necessària perquè `/admin/mobile` i `/player` siguin instal·lables com a PWA, cadascuna amb nom, icona i `start_url` propis. `/admin` (PC) no s’instal·la.
- Excloure de `/admin/mobile` les funcionalitats de QR i pantalla TV; no es modifica el funcionament de la partida ni el control de cançons.

## Capabilities

### New Capabilities

- `admin-player-entrypoints`: Entrades separades per a Admin PC (amb pantalla TV i QR), Admin mòbil (sense TV ni QR) i Player, amb fluxos i permisos adequats a cada rol.
- `player-join-flow`: Entrada d’un jugador mitjançant nom i codi de sala, enllaç del QR o escàner dins de l’app, espera d’inici i accés al cartró interactiu.
- `pwa-installation`: Configuració instal·lable de les experiències Admin mòbil i Player amb dos manifests i comportament responsive.

### Modified Capabilities

Cap. El projecte encara no té especificacions duradores existents; les capacitats anteriors es definiran com a noves.

## Impact

- Frontend: `public/index.html`, `public/app.js` i `public/styles.css` per separar les experiències Admin i Player i adaptar-les a mòbil.
- PWA: dos manifests (`/admin/mobile` i `/player`) amb les seves icones i service workers, amb cura de no cachejar respostes dinàmiques de l’API. L’`admin.webmanifest` actual (`start_url: /admin`) passa a `/admin/mobile`.
- Pantalla TV (`screenView`): el QR deixa d’apuntar a `/?room=` (que ara obre Admin) i de dependre d’`api.qrserver.com`; apunta a `/player?room=`.
- Dependències de client: una llibreria de generació de QR i una d’escaneig (p. ex. jsQR), servides des de `public/` sense CDN.
- Desplegament: `vercel.json` i configuració de dominis o rutes per servir les dues entrades des del mateix projecte i compartir `/api`.
- Backend: es reutilitzaran els endpoints actuals de login, Spotify, creació de partides, consulta de sales, registre de jugadors, inici i control; només caldran canvis si la separació d’entrades revela una necessitat de seguretat o navegació.
- No es canvia el model persistent de partides com a part d’aquesta proposta.
