# Tasks

## 1. Flux d’autenticació

- [x] 1.1 Separar el contingut de la home en els estats `login`, `spotify` i `ready`, mantenint `Login` com a entrada al formulari; verificar que un usuari no autenticat veu els camps d’usuari/correu i contrasenya.
- [x] 1.2 Connectar l’enviament del formulari a `/api/auth/login` i mantenir `Continuar amb Google` amb `signInWithGoogle()`; verificar que un login correcte avança al pas Spotify i que un error conserva el formulari amb feedback.
- [x] 1.3 Fer que un login correcte reconsulti `/api/auth/me` i `/api/spotify/status` abans de decidir si mostra Spotify o `Nova Partida`; verificar el cas de Spotify ja connectat.

## 2. Pas de connexió Spotify

- [x] 2.1 Renderitzar el pas de Spotify per a usuaris autenticats sense connexió i connectar-lo a `connectSpotify('/')`; verificar que el callback correcte porta a l’estat `ready`.
- [x] 2.2 Ajustar el botó de Spotify de la top bar perquè obri login si no hi ha sessió i el pas Spotify si ja hi ha sessió; verificar els tres estats sense duplicar fluxos OAuth.
- [x] 2.3 Afegir els estils de formulari, feedback d’errors i pas Spotify mantenint el responsive de la portada; verificar visualment escriptori i mòbil i que no hi ha desbordament horitzontal.

## 3. Verificació

- [x] 3.1 Executar `node --check public/app.js` i `node --check server.js`; verificar que no hi ha errors de sintaxi.
- [x] 3.2 Executar `npm run test:smoke` i provar manualment login normal, error de credencials, Google, Spotify desconnectat i Spotify connectat; verificar la seqüència i els textos visibles.
