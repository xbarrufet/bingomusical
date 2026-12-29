# Tasks

## 1. Marcatge i domini

- [x] 1.1 Permetre marcar i desmarcar qualsevol casella Hitster no buida sense resposta correcta, color de ronda o confirmació; verificar-ho amb proves de domini i HTTP.
- [x] 1.2 Fer que la nova pregunta no depengui de la confirmació de la ronda anterior; verificar que Admin/TV poden avançar directament.
- [x] 1.3 Persistir i exposar les caselles marcades sense afectar Bingo, Karaoke ni Descobriment; verificar reconnexió i regressió.

## 2. Registre administratiu i pantalles

- [x] 2.1 Afegir el resum de colors encertats per jugador com a registre no bloquejant; verificar actualització i persistència.
- [x] 2.2 Eliminar el botó de validar/confirmar resultats d’Admin i TV i mantenir les respostes com a informació de revisió conjunta; verificar que no queda cap gate visual.
- [x] 2.3 Actualitzar el player perquè mostri l’estat de resposta però permeti continuar marcant i desmarcant; verificar-ho en mòbil.

## 3. Proves i regressió

- [x] 3.1 Afegir proves de flux complet per marcatge lliure, desmarcatge, nova pregunta sense confirmació i comprovació de línia.
- [x] 3.2 Executar la prova Hitster BSO i la suite de regressió del mode simple.
- [x] 3.3 Executar `openspec validate "simplificar-workflow-hitster-bso" --strict` i revisar el diff abans de l’aplicació.
