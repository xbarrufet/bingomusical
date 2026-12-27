# Design

## Context

La implementació actual serveix una única shell estàtica i decideix la vista amb query params com `?setup=`, `?admin=`, `?room=` i `?screen=`. La creació de sala obre actualment una finestra de pantalla TV, i la vista Player només es pot obrir directament amb el codi ja inclòs a la URL. Vercel ja reescriu les rutes no-API cap a `index.html` i les rutes `/api/*` cap a la Function compartida.

## Goals / Non-Goals

**Goals:**

- Servir una experiència Admin i una experiència Player a través de dues rutes independents, `/admin` i `/player`, dins del domini de Vercel; deixar els subdominis com una opció futura.
- Fer que la mateixa API i el mateix model de partida siguin compartits pels dos hostnames.
- Eliminar la dependència del QR i de la pantalla TV del flux Admin mòbil.
- Fer que Player pugui començar sense cap codi a la URL i introduir sala i nom dins l’aplicació.
- Fer instal·lables les dues experiències amb identitat PWA pròpia.

**Non-Goals:**

- No canviar el model de dades de partides, participants, cartrons o cançons.
- No afegir un sistema d’autenticació per als jugadors.
- No substituir el polling actual per WebSockets.
- No eliminar necessàriament la vista `screen` antiga si encara es vol conservar per a usos d’escriptori; quedarà fora del flux Admin/Player nou.

## Decisions

### Rutes separades amb un desplegament compartit

El mateix projecte Vercel servirà `/admin` i `/player`. El client identificarà el rol a partir de `location.pathname` i renderitzarà la shell Admin o Player corresponent, mentre que `/api/*` continuarà utilitzant les mateixes rutes i credencials de servidor.

Alternativa considerada: dos projectes, dos dominis o dos repositoris independents. Es descarta perquè duplicaria frontend, desplegament i risc de divergència, sense aportar separació de dades.

### Rutes internes específiques per a cada rol

Cada hostname tindrà una portada pròpia i rutes de partida amb deep-linking. Admin conservarà el flux de login, Spotify, creació de sala, selecció de playlist i control. Player començarà amb el formulari de nom i sala i només mostrarà espera o cartró.

Les query params antigues es podran conservar com a compatibilitat durant la migració, però no seran la navegació principal de les dues PWA.

Alternativa considerada: mantenir una única portada i mostrar un selector de rol. Es descarta perquè permetria entrar al flux equivocat i faria menys clara la instal·lació de cada aplicació.

### Codi de sala com a únic mecanisme de descoberta Player

Admin mostrarà el codi retornat per `POST /api/games` i la llista de participants connectats. Player validarà el codi amb la consulta de partida i cridarà l’endpoint existent de `join` amb el nom introduït. No es generarà ni mostrarà un QR en la nova shell.

La protecció del participant continuarà basant-se en el `joinToken` existent, guardat només en l’emmagatzematge de sessió del navegador Player. El token d’organitzador i el `joinToken` quedaran separats per rol i no es faran servir per concedir permisos creuats.

### OAuth d’organitzador limitat a la ruta Admin

El login d’organitzador i els callbacks de Google/Spotify s’iniciaran des de la ruta Admin. La configuració de Spotify haurà d’acceptar la redirect URI del domini Vercel; Player no renderitzarà ni cridarà els fluxos d’autenticació d’organitzador.

Alternativa considerada: permetre OAuth indistintament als dos dominis. Es descarta perquè exposaria un flux que Player no necessita i complicaria les redirect URIs de Spotify.

### Dos manifests i service workers independents

Cada ruta servirà el seu manifest amb nom, icona i `start_url` propis. Les dues PWA compartiran origen però tindran service workers i caches separats. El service worker podrà cachejar shell i assets estàtics, però les peticions `/api/*`, polling, heartbeat, join, mark i controls hauran d’anar a xarxa i no podran servir respostes antigues com si fossin actuals.

### Eliminació de l’obertura automàtica de TV

La creació de lobby deixarà de fer `window.open` per a `screen`. Admin mostrarà directament la sala i els jugadors. La vista TV existent, si es conserva, només serà accessible per una ruta explícita i no formarà part de cap botó o flux obligatori de la nova experiència mòbil.

## Risks / Trade-offs

- [El domini Vercel pot canviar si es renomena el projecte] -> copiar l’URL final del projecte a Spotify i a la documentació abans de producció.
- [Spotify rebutja un callback amb hostname no registrat] -> registrar explícitament les redirect URIs Admin de Preview i Production i verificar-les amb el mateix origen des d’on s’inicia OAuth.
- [Un service worker serveix una shell antiga] -> versionar la cache estàtica i aplicar una estratègia de xarxa obligatòria per a API i navegació de dades.
- [Els enllaços antics amb query params deixen de funcionar] -> conservar temporalment els branques actuals i redirigir-los o renderitzar-los de manera compatible durant la migració.
- [Configuració incorrecta de DNS o domini a Vercel] -> provar resolució dels dos hostnames, `/api/health`, manifests i instal·lació abans d’acceptar el desplegament.

## Migration Plan

1. Separar la selecció de shell i les rutes Admin/Player en el frontend, mantenint els endpoints actuals.
2. Afegir la portada Player amb entrada de nom i codi i retirar l’obertura automàtica de pantalla TV del flux Admin.
3. Afegir manifests i service workers específics per ruta, amb cache només d’assets estàtics.
4. Confirmar l’URL `.vercel.app` del projecte i configurar-hi les redirect URIs d’Admin a Spotify i Google si aplica.
5. Validar login Admin, creació de sala, registre Player, inici, cartró, marcatge, reconexió i control de cançons en dos dispositius.
6. Si cal rollback, conservar el desplegament anterior i revertir la detecció de hostname, els manifests i els canvis de shell; no cal migració de dades.

## Open Questions

- Quin serà el nom final del projecte a Vercel? Només afecta l’URL pública i les redirect URIs.
