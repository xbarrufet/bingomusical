# Design

## Context

La implementació actual serveix una única shell estàtica i decideix la vista amb query params com `?setup=`, `?admin=`, `?room=` i `?screen=`. La creació de sala obre actualment una finestra de pantalla TV (`screenView`, vista pública `view=screen`) amb un QR generat per `api.qrserver.com` que apunta a `/?room=<codi>`; com que `/` és ara l’entrada d’Admin, aquest QR no porta a Player. La vista Player només es pot obrir directament amb el codi ja inclòs a la URL. Vercel ja reescriu les rutes no-API cap a `index.html` i les rutes `/api/*` cap a la Function compartida.

## Goals / Non-Goals

**Goals:**

- Servir tres entrades, `/admin` (PC amb TV), `/admin/mobile` (mòbil sense TV) i `/player`, dins del domini de Vercel; deixar els subdominis com una opció futura.
- Fer que la mateixa API i el mateix model de partida siguin compartits per les tres entrades.
- Que el mode d’Admin el decideixi la URL, sense detecció de dispositiu ni interruptor, i que només `/admin` mostri TV i QR.
- Que el QR, la URL `/player?room=` i el codi escrit portin al mateix estat de Player.
- Que Player pugui començar sense cap codi a la URL, introduir sala i nom, o escanejar el QR dins l’aplicació.
- Fer instal·lables Admin mòbil i Player amb identitat PWA pròpia.

**Non-Goals:**

- No canviar el model de dades de partides, participants, cartrons o cançons.
- No afegir un sistema d’autenticació per als jugadors.
- No substituir el polling actual per WebSockets.
- No canviar la vista `screen` més enllà del QR i la càrrega des de `/admin`; continua sent pública i es pot obrir també per URL en un altre dispositiu.

## Decisions

### Rutes separades amb un desplegament compartit

El mateix projecte Vercel servirà `/admin`, `/admin/mobile` i `/player` (el servidor ja serveix la shell per a qualsevol `/admin/*`). `/` es manté com a àlies d’`/admin` per no trencar enllaços ni la redirect URI d’OAuth de Spotify. El client identificarà el rol i el mode d’Admin (`pc` o `mobile`) a partir de `location.pathname` i renderitzarà la shell corresponent, mentre que `/api/*` continuarà utilitzant les mateixes rutes i credencials de servidor.

Alternativa considerada: dos projectes, dos dominis o dos repositoris independents. Es descarta perquè duplicaria frontend, desplegament i risc de divergència, sense aportar separació de dades.

### Rutes internes específiques per a cada rol

Cada entrada tindrà una portada pròpia i rutes de partida amb deep-linking. Les dues entrades d’Admin conservaran el flux de login, Spotify, creació de sala, selecció de playlist i control. Player començarà amb el formulari de nom i sala i només mostrarà espera o cartró.

Les query params antigues es podran conservar com a compatibilitat durant la migració, però no seran la navegació principal de les dues PWA.

Alternativa considerada: mantenir una única portada i mostrar un selector de rol. Es descarta perquè permetria entrar al flux equivocat i faria menys clara la instal·lació de cada aplicació.

### Tres camins d’entrada a Player amb un únic resultat

Admin mostrarà el codi retornat per `POST /api/games` i la llista de participants connectats. Player validarà el codi amb la consulta de partida i cridarà l’endpoint existent de `join` amb el nom introduït. El codi pot arribar a Player de tres maneres equivalents: escrit al formulari, per `/player?room=<codi>` (destí del QR, que omple el camp i deixa només el nom), o escanejat des del botó de la càmera dins de Player, que extreu el codi de la URL del QR i omple el mateix camp. En tots els casos l’usuari acaba al mateix formulari amb el codi omplert.

El QR només es mostra a la pantalla TV d’`/admin`. Es genera al client amb una llibreria servida des de `public/`; així el codi de sala no surt cap a un tercer i la pantalla funciona sense internet extern. Alternativa descartada: mantenir `api.qrserver.com`, per privacitat i dependència externa.

L’escàner usa `getUserMedia` i descodifica fotogrames amb una llibreria JS (p. ex. jsQR) perquè `BarcodeDetector` no existeix a iOS Safari. Només accepta URLs del mateix origen amb `?room=` i descarta qualsevol altre QR.

La protecció del participant continuarà basant-se en el `joinToken` existent, guardat només en l’emmagatzematge de sessió del navegador Player. El token d’organitzador i el `joinToken` quedaran separats per rol i no es faran servir per concedir permisos creuats.

### OAuth d’organitzador limitat a la ruta Admin

El login d’organitzador i els callbacks de Google/Spotify s’iniciaran des de la ruta Admin. La configuració de Spotify haurà d’acceptar la redirect URI del domini Vercel; Player no renderitzarà ni cridarà els fluxos d’autenticació d’organitzador.

Alternativa considerada: permetre OAuth indistintament als dos dominis. Es descarta perquè exposaria un flux que Player no necessita i complicaria les redirect URIs de Spotify.

### Dos manifests i service workers independents

Hi ha dos manifests: `/admin/mobile` i `/player`. Admin PC (`/admin`) no té manifest ni s’instal·la, perquè s’usa des del navegador i es projecta. Cada manifest té nom, icona i `start_url` propis. Les dues PWA compartiran origen però tindran service workers i caches separats. El service worker podrà cachejar shell i assets estàtics, però les peticions `/api/*`, polling, heartbeat, join, mark i controls hauran d’anar a xarxa i no podran servir respostes antigues com si fossin actuals.

### Pantalla TV només a Admin PC

A `/admin`, en crear la partida s’obre la pantalla TV (`window.open` cap a `screen`) i es manté sempre visible un botó “Obrir pantalla” per reobrir-la. A `/admin/mobile` no hi ha ni l’obertura automàtica ni el botó, i la sala es mostra amb el codi gran i els jugadors. Alternatives descartades: detecció automàtica pel dispositiu (falla amb un PC sense TV o una tauleta que projecta) i un interruptor en crear la partida (la URL ja expressa la intenció).

## Risks / Trade-offs

- [El navegador bloqueja el `window.open` posterior a un `await`] -> botó “Obrir pantalla” sempre visible a `/admin`; obrir la finestra just al clic de crear partida quan sigui possible.
- [La càmera només funciona en HTTPS o localhost] -> no funciona amb `http://192.168.x.x` en proves de xarxa local; en aquest cas Player continua amb codi o amb la càmera nativa del mòbil, i el botó mostra un missatge clar. Vercel serveix HTTPS.
- [L’usuari denega el permís de càmera] -> missatge recuperable i el formulari amb el codi continua disponible.
- [Un QR aliè escanejat dins de Player] -> només s’accepten URLs del mateix origen amb `?room=`.
- [El pes de les llibreries de QR] -> carregar l’escàner només en obrir-lo.
- [El domini Vercel pot canviar si es renomena el projecte] -> copiar l’URL final del projecte a Spotify i a la documentació abans de producció.
- [Spotify rebutja un callback amb hostname no registrat] -> registrar explícitament les redirect URIs Admin de Preview i Production i verificar-les amb el mateix origen des d’on s’inicia OAuth.
- [Un service worker serveix una shell antiga] -> versionar la cache estàtica i aplicar una estratègia de xarxa obligatòria per a API i navegació de dades.
- [Els enllaços antics amb query params deixen de funcionar] -> conservar temporalment els branques actuals i redirigir-los o renderitzar-los de manera compatible durant la migració.
- [Configuració incorrecta de DNS o domini a Vercel] -> provar les tres rutes, `/api/health`, manifests i instal·lació abans d’acceptar el desplegament.

## Migration Plan

1. Separar la selecció de shell i les rutes Admin/Player en el frontend, mantenint els endpoints actuals.
2. Afegir la portada Player amb entrada de nom i codi, `?room=` i l’escàner de QR; separar el mode d’Admin PC (TV + QR) del d’Admin mòbil (sense TV ni QR).
3. Afegir manifests i service workers per a `/admin/mobile` i `/player`, amb cache només d’assets estàtics.
4. Confirmar l’URL `.vercel.app` del projecte i configurar-hi les redirect URIs d’Admin a Spotify i Google si aplica.
5. Validar login Admin, creació de sala, registre Player, inici, cartró, marcatge, reconexió i control de cançons en dos dispositius.
6. Si cal rollback, conservar el desplegament anterior i revertir la detecció de ruta, els manifests i els canvis de shell; no cal migració de dades.

## Open Questions

- Quines llibreries concretes de generació i escaneig de QR s’usen i com es serveixen des de `public/`? Només afecta la implementació i el pes del bundle.
- Quin serà el nom final del projecte a Vercel? Només afecta l’URL pública i les redirect URIs.
