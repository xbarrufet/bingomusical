# Proposal

## Why

Quan Hitster Custom consulta MusicBrainz abans de reproduir una cançó, l’operació pot trigar uns instants però l’administrador i la TV no tenen cap indicació del que està passant. A més, les preguntes que demanen un any han de restringir l’entrada a valors numèrics perquè les respostes siguin consistents i previsibles.

## What Changes

- Mostrar un estat visible de preparació mentre es busca, valida i prepara la cançó de la ronda.
- Donar feedback de preparació a l’administració i a la TV, incloent-hi el retorn a l’estat normal quan la ronda està disponible o si la preparació falla.
- Fer que les preguntes d’any només acceptin dígits, tant al control del jugador com a la validació del servidor.
- Rebutjar entrades amb lletres, decimals, notació científica o altres caràcters no numèrics per a les preguntes d’any.

## Capabilities

### New Capabilities

- `hitster-round-interaction`: Estat visible de preparació de rondes i entrada estrictament numèrica per a preguntes d’any.

### Modified Capabilities

- Cap.

## Impact

- `server/services/game-service.js` i la vista pública de la partida per exposar i mantenir l’estat de preparació.
- `public/app.js` per mostrar el feedback a Admin i TV i restringir el control d’any.
- Tests HTTP/unitaris de Hitster per cobrir preparació, error de preparació i respostes d’any no numèriques.
- No s’afegeixen dependències externes ni es modifica el model de persistència més enllà de l’estat de preparació ja existent.
