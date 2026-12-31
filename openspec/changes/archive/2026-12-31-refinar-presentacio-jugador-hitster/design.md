# Design

## Context

La vista del jugador es genera a `public/js/player/hitster-player.js`. El taulell, la pregunta i els controls comparteixen una pantalla mòbil; els estils específics viuen a `public/styles.css` i `public/style-refinements.css`. Les preguntes de dècada ja porten opcions numèriques des del servei, i la resposta d’abans/després de 2000 es valida amb els valors `before` i `after`.

## Goals / Non-Goals

**Goals:**

- Fer que les files i les caselles mantinguin una mida uniforme amb més separació visual.
- Col·locar la graella al principi i agrupar pregunta i badge.
- Reduir el radi dels controls de resposta.
- Mostrar la dècada com un desplegable i la pregunta abans/després de 2000 com a Sí/No.

**Non-Goals:**

- Canviar la generació aleatòria o el recompte de colors del taulell.
- Canviar el contracte de resposta de l’API o les regles de correcció.
- Redissenyar les vistes d’administració o TV.

## Decisions

- **Mantenir la graella dins del mateix bloc de targeta.** Es conservarà la generació actual de les 25 caselles i s’ajustarà el CSS del jugador amb cinc files i cinc columnes explícites, dimensions iguals i separació més gran. Això evita que l’estat marcat alteri l’alçada d’una fila.
- **Retirar la marca superior del jugador.** La graella serà el primer element de la pantalla. La pregunta i el badge es renderitzaran dins d’un mateix encapçalament flexible, amb el badge al costat quan hi hagi espai i la pregunta amb ample suficient per llegir-se.
- **Construir les dècades a partir de les opcions del servidor.** El desplegable conservarà els valors numèrics que valida el backend. Les dècades seran 1930, 1940, …, 2020, i la interfície indicarà que la dècada dels 2020 arriba fins al 2026. Un desplegable evita ocupar l’espai de la pantalla amb una llista de botons.
- **Presentar la pregunta abans/després de 2000 com a Sí/No.** El text de la pregunta s’ajustarà a «És anterior a l’any 2000?». Els botons enviaran `before` per a Sí i `after` per a No, així es conserva la validació actual. Preguntes categòriques com pel·lícula/sèrie i artista/grup conservaran les seves etiquetes pròpies.
- **Fer els controls menys arrodonits amb CSS local de Hitster.** S’ajustaran els radis dels camps, opcions i botó d’enviament dins de la vista del jugador. La resta de l’aplicació no heretarà aquest canvi.

## Risks / Trade-offs

- [Risc] L’etiqueta «2020–2026» quedarà desfasada quan canviï l’any → Mitigació: generar el límit superior a partir de l’any actual i mantenir el valor enviat com a 2020.
- [Risc] Una graella més gran pot deixar menys controls visibles sense desplaçament en mòbils petits → Mitigació: conservar el scroll vertical i ajustar el padding i les separacions en pantalles estretes.
- [Risc] Sí/No pot ser ambigu si no queda clar què significa «Sí» → Mitigació: formular la pregunta com «És anterior a l’any 2000?» i mantenir els valors esperats del servidor.

## Migration Plan

No cal migració de dades. Els valors existents de resposta `before` i `after` continuaran sent vàlids.
