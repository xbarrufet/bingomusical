# Proposal

## Why

Carrera ja funciona com a POC, però queda fora del procés habitual de creació i de les pantalles compartides dels altres jocs. Integrar-lo al Wizard, al Player i a Smart TV permetrà jugar-lo amb el mateix recorregut i la mateixa coherència visual que la resta.

## What Changes

- Afegir Carrera al catàleg del Wizard i configurar-lo amb la zona comuna existent i una zona pròpia per a les opcions específiques del joc.
- Adaptar el Player perquè enviï el polsador des de `pointerdown` per reduir latència i mostri a la part superior les puntuacions de tots els jugadors.
- Integrar Carrera a la consola d’administració seguint el patró de zona comuna i zona específica.
- Adaptar Smart TV: abans de començar, mostrar el QR i els jugadors a la dreta; durant el joc, mostrar la cançó i l’estat de reproducció a dalt a l’esquerra, la cua de respostes a baix a l’esquerra i les puntuacions a la dreta.
- Mantenir el títol i l’artista ocults a les pantalles compartides fins que l’administrador validi una resposta correcta.
- Revelar la lletra només després que l’administrador validi una resposta correcta i fer que la targeta de cançó encaixi al layout compartit.
- Puntuar la primera resposta correcta amb 10 punts i restar-ne 3 per cada resposta incorrecta anterior, amb un mínim d’1 punt.
- No mostrar els límits de rondes o cançons de Bingo i Descobriment quan s’ha seleccionat Carrera.

## Capabilities

### New Capabilities

- `carrera-player-experience`: Interacció de polsador i puntuacions de Carrera a la pantalla del jugador.

### Modified Capabilities

- `game-creation-wizard`: Afegir Carrera al catàleg i al flux comú de configuració i selecció de playlist.
- `admin-game-console`: Integrar els controls de Carrera dins les zones comunes i específiques de la consola.
- `tv-screen-layout`: Definir les vistes d’espera i de joc de Carrera amb QR, cua i puntuacions.

## Impact

- Afecta el catàleg de jocs i els passos del Wizard d’administració.
- Afecta la interfície i els esdeveniments d’entrada de `/player`.
- Afecta la consola d’administració de Carrera i la presentació Smart TV, reutilitzant l’estat i els canals Realtime ja creats per al POC.
- Manté l’ordre i l’adjudicació de respostes de Carrera; actualitza el càlcul de punts.
