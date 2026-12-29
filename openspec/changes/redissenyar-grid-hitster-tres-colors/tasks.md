# Tasks

## 1. Generació del taulell

- [x] 1.1 Fer explícit que la targeta Hitster genera 25 colors amb cinc ocurrències exactes de cadascun i verificar-ho amb una prova de domini.
- [x] 1.2 Confirmar que la barreja és global i que no hi ha cap restricció per fila o columna; verificar-ho amb diverses targetes i amb una distribució que contingui repeticions.
- [x] 1.3 Mantenir la compatibilitat de les cinc preguntes, el marcatge per color i les targetes persistides; verificar-ho amb el flux HTTP Hitster existent.

## 2. Presentació visual

- [x] 2.1 Actualitzar els tokens CSS dels cinc colors perquè siguin més saturats i diferenciables en mòbil; verificar visualment badges, caselles i caselles marcades.
- [x] 2.2 Ajustar vores, contrast i estat marcat perquè cada casella conservi la seva identitat de color; verificar-ho en la pantalla de jugador i en les vistes Admin/TV.
- [x] 2.3 Redissenyar la zona de resposta amb controls a ample complet: radio per verd/rosa, dropdown per morat i textbox per groc/blau; verificar-ho en mòbil estret.
- [x] 2.4 Fer que el botó d’enviament ocupi tot l’ample i quedi bloquejat després del primer enviament; verificar feedback visual i bloqueig de doble submit.

## 3. Proves i regressió

- [x] 3.1 Ampliar les proves de domini per validar recompte, identificadors i detecció de línies amb distribucions aleatòries; executar la prova de domini.
- [x] 3.2 Executar la prova HTTP de Hitster BSO i la suite de regressió del mode simple; verificar que Bingo, Karaoke, TV i jugador tardà continuen passant.
- [x] 3.3 Executar `openspec validate "redissenyar-grid-hitster-tres-colors" --strict` i revisar el diff de la proposta abans de l’aplicació.
