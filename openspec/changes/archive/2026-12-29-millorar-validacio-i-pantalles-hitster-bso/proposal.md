# Proposal

## Why

La primera versió de Hitster BSO ja permet respondre i marcar caselles, però la pantalla del jugador desaprofita espai vertical i el flux de validació no reflecteix prou bé l’estat de cada resposta. Cal fer més ràpida la interacció mòbil i donar a l’administrador el control final sobre totes les respostes abans de permetre els marcatges.

## What Changes

- Simplificar la pantalla del jugador eliminant el text de benvinguda i posant el taulell a la part superior.
- Mostrar el compte enrere superposat sobre el taulell.
- Fer els colors del taulell més saturats i llegibles.
- Mostrar a administració i TV quins jugadors ja han contestat i quins estan pendents.
- Quan acaba el temps, mostrar a administració i TV la resposta de cada jugador.
- Afegir un estat de validació OK per resposta, marcat automàticament en les respostes que el servidor considera correctes.
- Permetre a l’administrador corregir manualment qualsevol resultat automàtic des del panell Admin o des de la TV vinculada.
- Marcar visualment en verd les respostes validades com a correctes.
- Afegir una confirmació explícita de l’administrador abans d’habilitar el marcatge de caselles, disponible des del panell Admin i des de la TV vinculada.
- Fer que la TV vinculada actuï com a comandament remot per validar respostes, confirmar rondes i avançar a la següent pregunta.
- Permetre que només els jugadors amb resposta OK marquin el color de la ronda després de la confirmació.

## Capabilities

### New Capabilities

- `hitster-bso-round-validation`: Revisió, correcció i confirmació administrativa de les respostes d’una ronda Hitster BSO.
- `hitster-bso-responsive-player`: Presentació mòbil compacta del jugador i projecció d’estats de resposta a administració i TV.

### Modified Capabilities

<!-- No es modifica una especificació principal existent; Hitster BSO encara està en procés d’arxiu com a nova capacitat. -->

## Impact

- Backend: estat de respostes validat manualment, confirmació de ronda i regles de marcatge.
- Frontend: pantalla de jugador, panell d’administració i pantalla TV.
- API: noves accions per corregir respostes, confirmar una ronda i avançar el joc, amb autorització d’organitzador o TV vinculada.
- Compatibilitat: no canvia el comportament de Bingo, Karaoke ni Descobriment.
