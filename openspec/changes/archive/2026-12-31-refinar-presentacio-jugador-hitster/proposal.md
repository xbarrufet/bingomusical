# Proposal

## Why

La pantalla del jugador deixa poc protagonisme al taulell i conserva un encapçalament que redueix l’espai disponible. La referència de Hitster suggereix una graella més gran, caselles més separades i una presentació més clara de la pregunta i el seu color.

## What Changes

- Donar més espai a la graella 5×5 i augmentar la separació visual entre caselles.
- Retirar el títol superior de la vista del jugador per aprofitar millor l’espai.
- Agrupar visualment el badge de color i la pregunta en un mateix bloc.
- Ajustar els colors de les caselles cap a tons suaus amb degradat i vores fosques, conservant una distinció clara entre els cinc colors i l’estat marcat.
- Reduir l’arrodoniment dels botons de resposta i d’enviament.
- Presentar les preguntes binàries d’abans de 2000 com una pregunta de Sí/No, mantenint els valors interns que ja valida el servidor.
- Limitar les opcions de dècada a 1930–2026, agrupades per dècades.

## Capabilities

### New Capabilities

Cap.

### Modified Capabilities

- `hitster-bso-grid`: Actualitzar la presentació visual dels colors i dels controls de resposta.
- `hitster-bso-responsive-player`: Prioritzar una graella més gran, presentar la pregunta amb el badge de color i actualitzar la descripció visual dels colors a la vista responsive del jugador.

## Impact

- Vista del jugador a `public/js/player/hitster-player.js`.
- Estils de la graella Hitster, el bloc de pregunta i els controls a `public/styles.css` i `public/style-refinements.css`.
- Sense canvis previstos al contracte de resposta de l’API ni a la lògica de generació de taulells.
