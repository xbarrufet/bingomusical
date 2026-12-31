# Design

## Context

El wizard construeix el pas 1 a `public/js/admin/wizard.js` amb `wizard.gameType` i les definicions del catàleg de jocs. Els modes existents ja cobreixen Bingo, Descobriment, Hitster BSO i Hitster Custom. El canvi reorganitza la selecció a la UI, sense introduir un tipus de partida nou. El prototip `exploratory/game-creation-mockup.html` fixa el tractament visual proposat.

## Goals / Non-Goals

**Goals:**
- Separar la tria del joc principal de la tria de variant.
- Mantenir les validacions i els fluxos dels tipus de partida existents.
- Fer que la capçalera i els selectors segueixin el prototip també en mòbil.
- Fer que la configuració del Bingo sigui ràpida d'escollir, amb opcions finites i errors visibles.
- Permetre escollir quan es mostra la lletra amb controls ràdio condicionals.

**Non-Goals:**
- Canviar les regles de Bingo, Descobriment, Hitster BSO o Hitster Custom.
- Crear o modificar Hitster Musical.
- Canviar els passos de selecció de música i creació de sala.
- Canviar la validació del servidor o els modes de lletra acceptats per l'API.

## Decisions

- Mantenir `wizard.gameType` com a valor canònic que utilitzen els passos següents. La selecció principal i la variant només controlen la presentació i assignen `bingo`, `discovery`, `hitster-bso` o `hitster-custom`.
- Anomenar la variant de Hitster Custom «Hits» únicament al wizard. Això conserva playlist i verificació existents sense crear un mode backend addicional.
- Renderitzar les opcions principals amb els assets `bola_bingo_small.png` i `grid_hitster_small.png`; mantenir variants com a controls secundaris rosa. La capçalera usa el logo de marca existent i la tipografia Momo Trust Display ja carregada al projecte.
- Treure la top bar només del wizard i no alterar les capçaleres d'altres pantalles.
- Renderitzar Files (2–5), Columnes (5–9) i Caselles (5–9) com a `<select>`; conservar els valors per defecte retornats pel catàleg quan siguin dins dels rangs i mantenir la validació existent de Caselles ≤ Columnes.
- Deixar el resum textual del total de cançons i eliminar només la graella de previsualització.
- Mantenir els valors interns `always` i `after-reveal` als ràdios «Sempre» i «En revelar». Amagar el grup ràdio quan `lyricsOn` és fals i enviar `off`, tal com ja fa el codi quan es crea la partida.
- Retirar la nota LRCLIB del pas 1; la descàrrega de lletra continua com a comportament existent.
- Aplicar el botó rosa amb vora a «Següent» dins del wizard sense canviar l'estil dels botons d'altres pantalles.

## Risks / Trade-offs

- [El nom «Hits» pot semblar una modalitat independent] → mantenir intacte el comportament de Hitster Custom i fer que el pas de playlist continuï mostrant que es tria una playlist pròpia.
- [Amagar variants del catàleg podria deixar tipus actius sense accés des del wizard] → limitar l'impacte al pas 1; conservar els endpoints i tipus per a partides existents.
