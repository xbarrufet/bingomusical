# Design

## Context

La finalització manual de Bingo i Hitster usa ara una confirmació nativa i el servidor dedueix els guanyadors des de la puntuació. La vista de resultats ja comparteix el renderitzat entre consola d’administració i SmartTV, i ja pot destacar els identificadors de `finalResults.winners`.

## Goals / Non-Goals

**Goals:**

- Capturar una selecció explícita de participant abans de tancar Bingo o Hitster.
- Validar la selecció al servidor i congelar-la al resum final.
- Reordenar la classificació perquè el guanyador triat aparegui primer, mantenint les puntuacions i l’ordre per puntuació de la resta.

**Non-Goals:**

- Canviar com es calculen els encerts de Bingo o Hitster.
- Canviar el tancament automàtic o la determinació del guanyador de Carrera.
- Afegir selecció manual de guanyador a Descobriment.

## Decisions

- Substituir el `confirm()` de Bingo i Hitster per un diàleg accessible amb desplegable de participants i accions «Finalitzar partida» i «Cancel·lar». Un desplegable permet mostrar la llista real de jugadors, a diferència de la confirmació nativa.
- Enviar `winnerPlayerId` al mateix endpoint de tancament. El servei exigirà un id vàlid que pertanyi a la partida només per Bingo i Hitster, abans de pausar serveis o modificar l’estat. Carrera i Descobriment continuaran acceptant el tancament sense aquest camp.
- Construir `finalResults` amb les puntuacions habituals, però amb el guanyador triat al davant i `winners` limitat a aquest id. La resta de files mantindrà l’ordre descendent per puntuació. No es canvien els valors de puntuació.
- Reutilitzar el tractament visual existent de `.is-winner` al renderitzador compartit d’administració i SmartTV; confirmar que el fons diferenciat queda aplicat a la primera fila.
- Mantenir el canvi al resum de partida existent; no cal una migració perquè el resultat final ja es persisteix com a part de les dades de la partida.

## Risks / Trade-offs

- [Un client antic podria tancar Bingo o Hitster sense enviar `winnerPlayerId`] → El servidor rebutja la petició amb un error clar i no finalitza la partida.
- [El desplegable podria quedar desactualitzat mentre la consola és oberta] → Generar les opcions amb l’estat actual de la partida i validar de nou l’id al servidor.
- [El guanyador triat pot tenir menys encerts que altres jugadors] → Mantenir intactes les puntuacions visibles i destacar explícitament el guanyador; la resta queda ordenada per encerts.

## Migration Plan

No cal migració de dades. Els resultats ja tancats es mantenen igual; el nou flux s’aplica a les partides Bingo i Hitster finalitzades després del desplegament.
