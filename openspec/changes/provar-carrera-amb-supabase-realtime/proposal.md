# Proposal

## Why

Cal validar que diversos jugadors poden competir per respondre alhora des de `/player` i que el primer polsador es resol de manera consistent. El flux actual consulta l’estat amb polling, així que un POC permetrà provar Supabase Realtime abans d’integrar el joc al wizard.

## What Changes

- Definir un POC exploratori del joc Carrera amb pantalla d’administrador i sessions de jugador a `/player`.
- Coordinar per Supabase Realtime l’estat del torn, la pausa de la cançó, l’adjudicació i els canvis de puntuació.
- Fer que el servidor accepti de manera autoritativa els polsadors i calculi 10/7/4/1 punts segons l’ordre dels intents incorrectes.
- Mantenir el canvi en fase de POC; no afegir encara Carrera al wizard de producció.

## Capabilities

### New Capabilities
- `carrera-game`: Torn de polsador, validació de respostes, puntuació i avanç manual de cançons al joc Carrera.

### Modified Capabilities

## Impact

- Exploració de pantalles d’administrador i jugador i de la sincronització multidispositiu.
- Supabase Realtime, el servei de partides i el control de reproducció Spotify existents.
- Flux d’entrada de jugador a `/player`; sense canvis encara al catàleg de jocs de producció.
