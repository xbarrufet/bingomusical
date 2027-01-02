# Design

## Context

Les sessions `/player` actuals mantenen presència i estat mitjançant peticions periòdiques. Supabase està configurat al servidor amb una clau secreta; el codi client no té encara una subscripció Realtime de partida. Les partides i les rondes es persisteixen a Supabase, i el servidor ja controla el playback de Spotify.

## Goals / Non-Goals

**Goals:**
- Mesurar i validar l’actualització multidispositiu del torn de Carrera amb Supabase Realtime.
- Evitar que dos polsadors simultanis obtinguin el torn o puntuïn alhora.
- Fer observables els temps de resposta entre polsador, pausa, adjudicació i represa.

**Non-Goals:**
- Afegir Carrera al wizard o presentar-lo com a joc de producció.
- Automatitzar el judici de la resposta parlada.
- Avançar automàticament de cançó després d’una resposta correcta.

## Decisions

### El servidor decideix el torn i calcula els punts

El jugador envia el polsador a una acció de servidor autenticada amb la sessió actual. El servidor serialitza els polsadors per partida i ronda, en conserva l’ordre i només afegeix una entrada per jugador. El primer polsador acceptat inicia la pausa. Realtime no és la font d’autoritat ni el mecanisme que determina l’ordre.

Alternativa considerada: deixar que els clients enviïn esdeveniments Broadcast i ordenar-los segons quan els rep cada dispositiu. Es descarta perquè l’ordre de recepció pot diferir entre clients i no permet mantenir una cua consistent.

### Realtime distribueix avisos d’estat; les pantalles llegeixen la vista autoritativa

Després d’una transició confirmada, el servidor publica un avís de canvi al canal de la partida. Administrador i jugadors reaccionen refrescant la vista autoritzada de la partida. Els avisos no contenen credencials i, per si sols, no canvien el guanyador ni els punts. El POC ha de mesurar Realtime enfront del polling actual i conservar una recuperació de l’estat si una subscripció es desconnecta.

Alternativa considerada: usar només Postgres Changes per sincronitzar tota la partida. Broadcast dona un senyal explícit per a cada transició de joc i deixa l’esquema intern de persistència fora del contracte de les pantalles.

### La puntuació depèn de l’ordre de les respostes

Una resposta correcta val 10 punts menys 3 per cada resposta incorrecta anterior d’aquella cançó, amb un mínim d’1 punt. Les respostes incorrectes no puntuen i donen pas al següent jugador; només una validació correcta revela la cançó.

Els polsadors posteriors s’afegeixen a la cua encara que la cançó estigui pausada. Si l’administrador marca una resposta com a incorrecta, aquell jugador queda exclòs i el següent de la cua rep automàticament el torn sense reprendre la cançó. La reproducció reprèn només quan no queden respostes pendents. Si una resposta és correcta, s’afegeixen els punts, la ronda es tanca i l’administrador inicia manualment la següent cançó.

### El POC s’aïlla del selector de jocs

La prova viu a l’espai exploratori i reutilitza, tant com sigui viable, la sessió de jugador, el control de playback i la persistència existents. No altera les opcions del wizard ni els fluxos dels altres jocs. L’experiment cobreix com a mínim una pantalla d’administrador i diverses sessions `/player` connectades.

## Risks / Trade-offs

- [El trànsit Realtime pot arribar duplicat o fora d’ordre] → Tractar els avisos com a senyals per tornar a llegir la vista autoritativa i identificar les transicions amb una versió de ronda.
- [Una caiguda de xarxa pot deixar un dispositiu desactualitzat] → Reconciliar estat en reconnectar i mantenir polling de recuperació durant el POC.
- [La pausa del playback i l’escriptura de l’estat poden fallar parcialment] → Fer que les accions d’adjudicació siguin idempotents i mostrar l’error a l’administrador abans de reprendre o avançar.
- [El temps del servidor pot diferir del moment físic en què es prem el botó] → Basar el resultat en l’arribada acceptada al servidor i registrar marques temporals per avaluar la latència percebuda.
