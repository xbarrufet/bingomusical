# Proposal

## Why

Les consoles de Bingo, Descobriment, Hitster i Karaoke repeteixen parts de la pantalla d’administració, però cada vista està construïda per separat. Una estructura comuna farà més coherent el control de partides i permetrà mantenir en cada joc les accions i dades que li són pròpies.

## What Changes

- Crear en un únic lloc la fitxa de cançó i el botó «Següent», idèntics en contingut, estructura i estil a totes les consoles.
- Definir una estructura comuna per a la capçalera de partida i els controls compartits de sala, TV, dispositiu i finalització.
- Integrar-hi Bingo, Descobriment, les variants de Hitster i Karaoke.
- Mantenir les accions particulars de cada joc, incloent-hi revelar i l’historial de Bingo, el temporitzador, la pregunta, les respostes i la revisió de dades de Hitster, i la cerca, la cua i la sincronització de lletra de Karaoke.
- Mantenir l’etiqueta «Següent» comuna; deixar que cada joc en decideixi la disponibilitat i l’acció segons el seu estat.

## Capabilities

### New Capabilities
- `admin-game-console`: Estructura i comportament compartits de les consoles d’administració de tots els jocs.

### Modified Capabilities
- `karaoke-session`: La consola de Karaoke adopta l’estructura comuna i conserva els controls de cerca, cua i reproducció.

## Impact

- Marc compartit a `public/js/admin/console.js` i vistes d’administració a `public/js/admin/host.js`, `public/js/admin/hitster-admin.js` i `public/js/karaoke.js`.
- Estils compartits de la consola a `public/style-refinements.css` i, si escau, `public/styles.css`.
- Precàrrega del nou mòdul als service workers d’Admin i Player.
- Comportament de presentació i actualització de les consoles. No es preveuen canvis als endpoints ni al model de dades.
