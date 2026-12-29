# Design

## Context

La implementació actual ja usa una graella 5×5 i cinc colors, però la targeta es construeix repetint el conjunt de colors i barrejant-lo. El canvi conserva el contracte de cinc colors i se centra en fer explícit el recompte, la distribució global i la presentació visual.

## Goals / Non-Goals

**Goals:**

- Garantir cinc caselles exactes per color en cada targeta nova.
- Evitar qualsevol lògica que intenti equilibrar colors per fila o columna.
- Fer més saturats els tokens visuals del grid, badges i estat marcat.
- Mantenir les cinc preguntes, la validació i la regla de marcar només el color de la ronda.

**Non-Goals:**

- No canviar la mida 5×5 ni la condició de victòria per línia.
- No eliminar ni afegir colors o tipus de pregunta.
- No migrar les targetes de jugadors que ja estan persistides.

## Decisions

- La font de veritat serà la llista `HITSTER_COLORS`, que continuarà contenint els cinc colors actuals.
- La targeta es construirà a partir d’un multiconjunt amb cinc ocurrències de cada color i una única barreja global de les 25 ocurrències. Això evita patrons artificials per fila i conserva el recompte exacte.
- La generació mantindrà les posicions fila/columna 0–4 i els identificadors de casella existents, de manera que les targetes persistides i el marcatge no canvien de contracte.
- Els colors CSS tindran tokens més saturats, amb vores i estats marcats que mantinguin el color base. Es prioritzarà contrast suficient per a mòbil i no només la diferència de text.
- La zona de resposta serà una columna única sota la pregunta, amb `width: 100%` per als grups de radio, el dropdown, el textbox i el botó de submit. Les opcions de radio es presentaran com targetes grans seleccionables; el dropdown i el textbox tindran una alçada tàctil còmoda.
- El control es triarà segons el color: radio per verd/rosa, dropdown per morat i textbox per groc/blau. El botó de submit serà sempre l’últim element i ocuparà tot l’ample.
- Les proves comprovaran el recompte per color, la validesa de línies amb distribucions no uniformes i la compatibilitat del flux HTTP actual.

## Risks / Trade-offs

- [Risc] Una barreja aleatòria pot generar moltes caselles consecutives del mateix color → Mitigació: això és permès pel requisit; cada color continua limitat a cinc ocurrències.
- [Risc] Colors molt saturats poden reduir la llegibilitat del text → Mitigació: les caselles no depenen de text i els badges ajustaran el color del text quan calgui.
- [Risc] Targetes antigues poden contenir colors que ja no coincideixin amb futurs canvis → Mitigació: no es reescriuen targetes existents i es manté la llista de cinc colors.

## Migration Plan

1. Actualitzar la generació i els tokens visuals.
2. Afegir proves de recompte i distribució global.
3. Executar les proves Hitster i la regressió simple.
4. Fer rollback revertint el canvi de generació/CSS; les targetes ja persistides no requereixen migració.
