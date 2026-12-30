# Proposal

## Why

Les captures actuals tenen una identitat visual clara, però el flux encara tracta l’administrador, el jugador i la TV com si fossin variacions de la mateixa pantalla. Això fa que la jerarquia d’accions, els estats d’espera i la informació crítica no siguin prou evidents durant una partida en directe.

## What Changes

- Redissenyar l’experiència completa en tres superfícies amb responsabilitats explícites: panell de l’organitzador, mòbil del jugador i pantalla TV.
- Fer que cada pantalla tingui una única acció principal visible i un estat de partida persistent: preparant, en joc, pausada, resposta/revelació i finalitzada.
- Simplificar l’entrada del jugador amb un flux centrat en escanejar el QR, introduir el nom i confirmar que ja és dins de la sala.
- Millorar el lobby de la TV amb codi de sala i QR més llegibles, recompte de participants i instrucció accionable, sense URL llarga com a informació principal.
- Reorganitzar el panell de l’organitzador en una capçalera d’estat, controls de reproducció, participants i historial, mantenint les accions destructives separades i confirmades.
- Unificar els patrons de Bingo, Descobriment, Hitster i Karaoke sense eliminar les seves accions específiques.
- Aplicar millores d’accessibilitat i UX: contrast, focus visible, àrees tàctils, feedback de càrrega, errors recuperables, aria-live per als canvis de partida i suport de comandament a distància a la TV.
- Mantenir les APIs, sessions, tokens de TV, persistència de jugador i lògica de joc existents; el canvi és principalment de presentació i interacció.

## Capabilities

### New Capabilities

- `multidevice-game-experience`: Model visual i d’interacció compartit per coordinar estats, jerarquia i feedback entre organitzador, jugador i TV.

### Modified Capabilities

No es modifiquen els contractes funcionals existents; les millores de presentació i feedback es defineixen com una capacitat transversal perquè siguin aplicables a totes les superfícies sense duplicar la lògica de Bingo, Hitster, Descobriment o Karaoke.

## Impact

- `public/app.js`: separar renderitzat per rol, estats de partida i feedback de mutacions; afegir atributs semàntics i missatges d’estat.
- `public/index.html`: ajustar la shell comuna i els punts d’entrada.
- `public/styles.css` i `public/style-refinements.css`: definir tokens, layouts responsius, focus, contrast, estats i variants TV/mòbil.
- `openspec/specs/`: actualitzar els contractes de les capacitats afectades i afegir la capacitat transversal.
- No es preveuen canvis d’API, base de dades, dependències ni model de permisos.
