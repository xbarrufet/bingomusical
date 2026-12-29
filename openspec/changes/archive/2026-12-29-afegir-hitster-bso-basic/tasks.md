# Tasks

## 1. Catàleg de jocs i configuració

- [x] 1.1 Afegir `hitster-bso` al catàleg públic de jocs amb nom, descripció, `usesPlayers`, configuració Basic i sense límits de playlist; verificar amb una prova de catàleg que apareix disponible i que Bingo continua sent el joc per defecte.
- [x] 1.2 Implementar la normalització i validació de `difficulty` i `songSeconds`, incloent `basic` i 25 segons per defecte; verificar casos de configuració vàlida, durada no positiva i Expert rebutjat.
- [x] 1.3 Afegir la consulta de les entrades Hitster actives i la selecció aleatòria d’una entrada no jugada; verificar que les entrades inactives i les ja jugades queden excloses i que el catàleg esgotat retorna un error de domini.

## 2. Estat de partida i taulell de colors

- [x] 2.1 Afegir l’estat específic Hitster a la partida i conservar-lo a través dels repositoris de memòria i Supabase; verificar que una partida es pot desar i recuperar amb configuració, ronda, entrades jugades i guanyadors.
- [x] 2.2 Implementar la generació aleatòria de taulells 5×5 amb exactament cinc caselles de cada color i identificadors estables; verificar la distribució, la independència entre jugadors i l’estat inicial no marcat.
- [x] 2.3 Implementar la comprovació de files, columnes i diagonals i el registre de múltiples guanyadors; verificar les deu línies possibles i que una partida finalitza quan qualsevol jugador completa una línia.

## 3. Creació i cicle de vida Hitster

- [x] 3.1 Adaptar la creació de partides perquè `hitster-bso` no exigeixi `playlistId` i requereixi almenys una entrada activa del catàleg; verificar la resposta de creació i els errors de catàleg buit.
- [x] 3.2 Adaptar l’inici de partida perquè generi taulells per als jugadors connectats, passi a `playing` i no iniciï cap ronda automàticament; verificar la sala sense jugadors i la primera ronda manual.
- [x] 3.3 Afegir la reproducció d’una entrada Hitster a partir del seu `spotify_id`, reutilitzant l’estat de playback i els avisos existents; verificar amb una prova de servei que una ronda conserva l’entrada encara que Spotify falli.

## 4. Rondes, temps i respostes

- [x] 4.1 Afegir l’acció d’iniciar una ronda amb color aleatori, entrada no jugada, `startedAt` i `deadlineAt`; verificar que no es poden solapar rondes i que el temps deriva de `songSeconds`.
- [x] 4.2 Implementar el tancament autoritatiu i idempotent de la ronda quan arriba el `deadline`; verificar que les respostes posteriors són rebutjades encara que el client no s’hagi actualitzat.
- [x] 4.3 Implementar l’enviament autenticat d’una resposta, una sola resposta per jugador i la validació Basic de verd, rosa, morat i blau; verificar les respostes correctes, incorrectes, formats invàlids i el marge de ±4.
- [x] 4.4 Implementar la resposta groga com a `pending` i les accions autenticades de l’administrador per acceptar-la o rebutjar-la; verificar que no es pot marcar una casella abans de la validació.
- [x] 4.5 Afegir les accions autenticades per marcar una casella del color de la ronda i bloquejar color incorrecte, casella ja marcada, jugador no autoritzat i partida finalitzada; verificar també el registre de guanyadors múltiples.
- [x] 4.6 Afegir les rutes HTTP i els errors normalitzats per iniciar ronda, respondre, resoldre resposta i marcar casella; verificar permisos de jugador/organitzador i les vistes per audiència.

## 5. Wizard i administració

- [x] 5.1 Adaptar el pas 1 del wizard per mostrar Hitster BSO, Basic i els segons; verificar valors inicials, validació i que Expert no es pot seleccionar.
- [x] 5.2 Adaptar el pas 2 per mostrar el catàleg Hitster actiu sense playlists i permetre crear la sala quan el catàleg no és buit; verificar que no es fa cap petició ni selecció de playlist.
- [x] 5.3 Adaptar el pas 3 i el panell d’administració per iniciar rondes manualment, mostrar compte enrere, participants que han respost i validar respostes de títol; verificar el canvi de ronda i el final amb guanyadors.
- [x] 5.4 Afegir estils i estats d’error de Hitster a la interfície d’administració sense regressions visuals en Bingo, Karaoke i Descobriment; verificar-ho en l’entrada PC i mòbil.

## 6. Pantalles de jugador i TV

- [x] 6.1 Implementar la pantalla de jugador Hitster amb el taulell de colors, resposta per color, compte enrere i estat d’enviament; verificar els cinc tipus de control i el bloqueig després d’enviar.
- [x] 6.2 Implementar el marcatge interactiu de caselles després d’una resposta correcta i actualitzar la pantalla quan el servidor retorna una victòria; verificar el rollback visual quan el servidor rebutja el marcatge.
- [x] 6.3 Adaptar la pantalla TV per mostrar color, pregunta, compte enrere, participants que han respost, solució i guanyadors segons l’estat de la ronda; verificar que la solució no apareix abans del `deadline`.
- [x] 6.4 Afegir estils responsive per al taulell 5×5 i els controls de resposta; verificar que la pantalla de jugador no té desbordament horitzontal en mòbil i que la TV manté la informació llegible.

## 7. Verificació d’integració

- [x] 7.1 Afegir una prova de flux complet que creï una partida Hitster, faci entrar jugadors, iniciï una ronda, enviï respostes, tanqui el temps, marqui caselles i comprovi guanyadors múltiples; verificar que passa en mode simple.
- [x] 7.2 Executar la suite existent de partides, wizard, jugador tardà, TV i modes de funcionament; verificar que Bingo, Descobriment, Karaoke i les partides existents continuen passant.
- [x] 7.3 Executar `openspec validate "afegir-hitster-bso-basic" --strict` i documentar qualsevol ajust necessari abans d’arxivar el canvi.
