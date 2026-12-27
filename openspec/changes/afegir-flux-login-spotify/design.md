# Design

## Context

La portada ja consulta `/api/auth/me` i `/api/spotify/status`, però el formulari d’autenticació i el flux de Spotify conviuen dins del contingut secundari de la home. Les funcions de client ja existents (`signInWithGoogle()`, login per correu i `connectSpotify()`) són suficients; el canvi és principalment una reorganització de l’estat i de la presentació.

## Goals / Non-Goals

**Goals:**

- Separar visualment l’autenticació de Bingo Musical de la connexió amb Spotify.
- Fer que qualsevol entrada vàlida —contrasenya o Google— desemboqui en el mateix pas de Spotify.
- Conservar la sessió actual, els endpoints i la protecció del servidor.
- Fer recuperables els errors dels dos fluxos sense deixar la pantalla buida.

**Non-Goals:**

- No canviar el proveïdor d’autenticació ni afegir registre social nou.
- No demanar ni emmagatzemar credencials de Spotify dins de Bingo Musical; la connexió continua sent OAuth.
- No modificar la creació de partides ni les vistes `admin`, `screen` o `room`.

## Decisions

### Estat explícit de passos al client

La home mantindrà un estat de presentació amb els passos `login`, `spotify` i `ready`. `login` renderitza el formulari normal i Google; `spotify` renderitza una invitació a connectar Spotify; `ready` conserva `Nova Partida`.

Alternativa considerada: navegar a tres URLs diferents. Es descarta perquè no cal persistència ni deep-linking i afegiria complexitat al flux existent.

### Reutilització de handlers d’autenticació

El submit normal continuarà cridant `/api/auth/login` i, després de guardar el token, refrescarà o reconsultarà els estats. `signInWithGoogle()` es mantindrà com a entrada alternativa. Els missatges d’error es mostraran en un element de feedback del formulari.

Alternativa considerada: implementar un únic formulari que també demani Spotify. Es descarta perquè barrejaria credencials de dos serveis i contradiria la separació de passos.

### Transició al pas Spotify

La transició dependrà de la resposta real de `/api/auth/me` i `/api/spotify/status`, no només de l’èxit local del submit. Això evita mostrar `Nova Partida` si el token no és vàlid o Spotify encara no està connectat.

### Compatibilitat amb el botó de la top bar

El botó Spotify de la top bar, quan no hi ha sessió, obrirà el pas `login`; quan hi ha sessió sense Spotify, mostrarà el pas `spotify`; quan ja hi ha connexió, continuarà permetent reconnectar.

## Risks / Trade-offs

- [La sessió pot requerir una recàrrega després del login] → reconsultar els endpoints i renderitzar el pas corresponent després de guardar el token.
- [El callback de Google o Spotify pot tornar amb error] → conservar el pas actual i mostrar feedback recuperable.
- [Un usuari autenticat pot no tenir Spotify configurat al servidor] → mostrar l’error existent de configuració sense marcar la connexió com a activa.

## Migration Plan

1. Separar el markup del formulari d’autenticació i el pas Spotify dins de `home()`.
2. Connectar els handlers als estats i conservar els endpoints actuals.
3. Afegir els estils dels passos, errors i responsive.
4. Verificar login normal, Google, error de credencials, Spotify connectat i Spotify desconnectat.
5. Si cal rollback, revertir els canvis de `home()` i els estils; no hi ha migració de dades.
