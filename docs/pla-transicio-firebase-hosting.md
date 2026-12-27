# Pla de transició a Firebase Hosting

## 1. Objectiu

Portar Bingo Musical des de l’MVP local, amb un servidor Node.js i estat en memòria, a una arquitectura desplegable a internet amb:

- frontend estàtic a Firebase Hosting;
- backend Node.js a Cloud Run;
- dades persistents a Cloud Firestore;
- autenticació d’organitzadors amb Firebase Authentication;
- integració de Spotify amb OAuth per usuari.

El canvi s’ha de fer de manera incremental. L’MVP local continuarà funcionant fins que el desplegament nou estigui validat.

## 2. Arquitectura objectiu

```text
Navegador de l’organitzador i mòbils
                 |
                 v
        Firebase Hosting
        HTML / CSS / JS
                 |
        /api/** rewrite HTTPS
                 v
             Cloud Run
        API Node.js del joc
          |              |
          v              v
      Firestore       Spotify Web API
          |
          v
 Firebase Authentication
```

Firebase Hosting servirà els fitxers estàtics i redirigirà les peticions `/api/**` al servei de Cloud Run. Firebase documenta aquesta integració per servir APIs i microserveis dinàmics des de Hosting: [Cloud Run amb Firebase Hosting](https://firebase.google.com/docs/hosting/cloud-run).

### Decisions tecnològiques

| Àrea | Tecnologia | Motiu |
|---|---|---|
| Frontend | Vite + JavaScript modular o TypeScript | Manté les pantalles actuals però afegeix build i variables d’entorn |
| Hosting | Firebase Hosting | HTTPS, domini `web.app`, CDN i deploy senzill |
| Backend | Node.js a Cloud Run | Reutilitza el servidor actual amb canvis limitats |
| Persistència | Cloud Firestore | Substitueix els `Map()` i permet actualitzacions en temps real |
| Identitat | Firebase Authentication | Dona un `uid` estable a cada organitzador |
| Secrets | Secret Manager | Manté el client secret de Spotify fora del frontend i del repositori |
| Música | Spotify Web API | Importació de playlists i control de reproducció |

No cal migrar inicialment a React, Next.js ni a una aplicació mòbil nativa. El client actual amb JavaScript modular és suficient per a aquesta fase.

## 3. Estat actual de l’MVP

L’MVP actual té aquestes limitacions per a producció:

- `server.js` manté grups, partides i tokens en memòria;
- un reinici del procés elimina les sales actives;
- dues instàncies del backend no compartirien estat;
- `spotifyAuth` és global i no està associat a un organitzador;
- la configuració utilitza `config.env` local;
- el frontend es serveix directament des de Node.js.

Per tant, no s’ha de desplegar l’MVP tal com està a una arquitectura escalable. Primer cal fer la migració de persistència i identitat.

## 4. Fases d’implementació

### Fase 0 — Congelar i protegir l’MVP

- Crear un tag Git `v1.0-mvp` sobre l’estat funcional actual.
- Conservar l’arrencada local amb `npm start`.
- Afegir una prova manual o automatitzada del flux actual:
  - crear partida;
  - unir participants;
  - generar cartrons;
  - marcar caselles;
  - finalitzar i veure resultats.
- No eliminar la ruta local de Spotify fins que la nova autenticació estigui validada.

**Sortida:** l’MVP es pot recuperar amb un únic checkout o tag.

### Fase 1 — Preparar el frontend per al deploy

- Convertir el frontend en un projecte Vite o afegir Vite sense canviar encara el comportament.
- Separar configuració de desenvolupament i producció:
  - `VITE_API_BASE_URL` només si l’API no utilitza rewrite;
  - en producció, preferir peticions relatives a `/api`.
- Afegir `firebase.json` amb el directori de build i el rewrite de `/api/**`.
- Afegir fallback de SPA perquè les URLs de les pantalles continuïn funcionant després d’un refresc.
- Publicar una primera versió estàtica sense abandonar encara el backend local.

**Criteri:** la pantalla inicial i les pantalles de client es carreguen des de Firebase Hosting.

### Fase 2 — Separar el backend del servidor estàtic

- Extreure `server.js` en mòduls:

```text
server/
  app.js
  routes/
    groups.js
    games.js
    playlists.js
    spotify.js
  services/
    group-service.js
    game-service.js
    playlist-service.js
    spotify-service.js
  repositories/
    firestore-repository.js
```

- Mantenir temporalment el servidor estàtic local per desenvolupament.
- Fer que l’API pugui escoltar el port proporcionat per Cloud Run (`process.env.PORT`).
- Afegir un `Dockerfile` i una comanda de build/deploy.
- Fer que Cloud Run serveixi només l’API, no el frontend.

**Criteri:** el backend arrenca localment i en un contenidor amb les mateixes rutes HTTP.

### Fase 3 — Migrar l’estat a Firestore

Col·leccions proposades:

```text
users/{uid}
users/{uid}/integrations/spotify
groups/{groupId}
groups/{groupId}/participants/{participantId}
games/{gameId}
games/{gameId}/marks/{participantId}
games/{gameId}/draws/{drawId}
```

El document `groups/{groupId}` contindrà el nom, l’estat, l’organitzador i la referència a la partida. La partida contindrà la playlist, la configuració, l’estat i els participants. Les marques s’han de guardar separades per participant per evitar que un jugador pugui modificar el cartró d’un altre.

Els identificadors de sessió dels participants continuaran sent tokens opacs. No s’han de guardar en URLs permanents ni mostrar-los a altres participants.

**Criteri:** un reinici de Cloud Run no elimina una sala activa i dues instàncies poden llegir el mateix estat.

### Fase 4 — Afegir identitat d’organitzador

- Activar Firebase Authentication amb el proveïdor inicial més senzill per al producte, preferiblement Google o correu electrònic.
- Associar cada grup a `hostUid`.
- Validar al backend el Firebase ID token abans de permetre:
  - iniciar una partida;
  - extreure cançons;
  - pausar o reprendre;
  - finalitzar;
  - consultar tokens de Spotify.
- Els participants no necessiten compte per unir-se al grup; continuaran entrant amb QR i token de sala.

Firebase Authentication proporciona un `uid` estable per a cada usuari. Les peticions del frontend han d’enviar el Firebase ID token al backend, que el validarà amb l’Admin SDK: [Firebase Authentication](https://firebase.google.com/docs/auth/web/manage-users).

### Fase 5 — Migrar Spotify a tokens per usuari

El flux nou serà:

```text
Organitzador inicia sessió a Firebase
          |
          v
Connecta Spotify
          |
          v
Spotify callback al backend
          |
          v
Tokens associats a users/{uid}/integrations/spotify
```

Regles:

- El `client_secret` de Spotify només existirà a Cloud Run/Secret Manager.
- El `refresh_token` es guardarà xifrat i només serà accessible pel backend.
- L’`access_token` es refrescarà automàticament quan s’apropi la caducitat.
- Si Spotify retorna `invalid_grant`, es marcarà la integració com a desconnectada i es demanarà una nova autorització.
- La redirect URI de producció serà HTTPS i s’haurà de registrar exactament al dashboard de Spotify, per exemple:

```text
https://bingo-musical.web.app/api/spotify/callback
```

Spotify indica que el `refresh_token` permet obtenir nous access tokens i que s’ha de tractar com una credencial sensible: [Spotify Refresh Tokens](https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens).

### Fase 6 — Temps real i presència

Primera versió:

- mantenir polling per a la partida i el panell de control;
- usar timestamps de `lastSeenAt` per detectar participants inactius;
- actualitzar el grup amb Firestore listeners només quan el flux bàsic estigui estable.

No cal introduir WebSockets en la primera migració. Firestore ja permet actualitzacions en temps real i el polling actual és suficient per a grups petits.

### Fase 7 — Deploy i domini

1. Crear projecte Firebase de desenvolupament.
2. Activar Hosting, Authentication i Firestore.
3. Crear el servei Cloud Run.
4. Configurar secrets de Spotify.
5. Configurar rewrite de Hosting cap a Cloud Run.
6. Registrar les redirect URIs de desenvolupament i producció a Spotify.
7. Provar amb un domini `web.app`.
8. Connectar el domini final quan el flux estigui validat.
9. Crear un projecte Firebase de producció separat abans de publicar dades reals.

## 5. Seguretat

- No enviar mai `SPOTIFY_CLIENT_SECRET` al navegador.
- No guardar refresh tokens en `localStorage`, `sessionStorage` ni documents llegibles directament pel client.
- Validar sempre que l’organitzador és el propietari de la partida.
- Limitar la lectura de Firestore amb Security Rules i/o fer que Firestore sigui només backend.
- Validar al servidor els identificadors de cartró i participant rebuts a `/marks`.
- Afegir rate limiting a crear grups, unir-se i autenticar-se.
- No posar tokens reals a logs, errors o analítica.
- Configurar CORS només per als dominis necessaris.

Si s’utilitza l’Admin SDK des de Cloud Run, cal recordar que les llibreries de servidor bypassen les Firestore Security Rules; l’autorització s’ha de fer explícitament al backend i mitjançant IAM: [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/rules-structure).

## 6. Estratègia de migració de dades

No cal migrar les partides de l’MVP perquè l’estat actual és efímer i no hi ha persistència promesa.

Sí que cal conservar:

- playlists locals de `public/playlists`;
- configuració de Spotify per a cada organitzador, quan es connecti per primera vegada a la versió nova;
- opcionalment, resultats històrics només si decidim convertir-los en una funcionalitat de producte.

Les playlists locals es poden empaquetar amb el backend o migrar a una col·lecció `playlists` de Firestore en una fase posterior.

## 7. Rollback

- Mantenir el servei local de l’MVP fins que Cloud Run i Firestore superin les proves.
- Publicar Hosting amb canals de preview abans de tocar producció.
- Conservar el tag `v1.0-mvp` i la imatge anterior de Cloud Run.
- Si falla la migració, tornar el rewrite d’Hosting al backend anterior o desactivar temporalment les rutes de producció.
- No executar migracions destructives a Firestore durant la primera versió.

## 8. Criteris d’acceptació

La transició es considerarà completa quan:

- un organitzador pugui iniciar sessió i connectar Spotify;
- el refresh del token funcioni sense tornar a autenticar l’usuari;
- es pugui crear un grup des del domini de Firebase Hosting;
- dos mòbils puguin unir-se via QR;
- la sala sobrevisqui a un reinici del backend;
- la partida i les marques quedin guardades a Firestore;
- només l’organitzador pugui controlar Spotify i finalitzar la partida;
- els resultats siguin visibles per al grup;
- no hi hagi secrets al bundle del frontend;
- el flux local de desenvolupament continuï funcionant.

## 9. Ordre recomanat de treball

1. Tag de l’MVP i proves bàsiques.
2. Modularitzar definitivament `server.js`.
3. Crear projecte Vite i deploy estàtic.
4. Portar l’API a Cloud Run mantenint estat en memòria temporalment.
5. Afegir Firestore.
6. Afegir Firebase Authentication.
7. Migrar Spotify a tokens per usuari.
8. Afegir regles de seguretat i observabilitat.
9. Fer proves end-to-end en un projecte Firebase de desenvolupament.
10. Publicar producció i mantenir rollback disponible.
