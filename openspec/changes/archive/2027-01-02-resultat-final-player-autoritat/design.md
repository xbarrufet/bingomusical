# Design

## Context

La vista pública de player ja rep `status` per polling i Carrera inclou `finalResults`. El servidor també afegeix `playerWon` quan la petició porta l’id del jugador, però el renderitzador final pot tornar a deduir la victòria a partir de `finalResults.winners`.

## Goals / Non-Goals

**Goals:**

- Fer que la resposta `finished` contingui l’estat final i un resultat individual explícit en el mateix snapshot.
- Fer que el player representi aquest resultat sense calcular guanyadors.
- Conservar la classificació de Carrera per mostrar-la al player.

**Non-Goals:**

- Canviar com es decideixen els guanyadors de cada joc.
- Exposar la classificació completa de Bingo o Hitster al player.
- Canviar els resultats mostrats a administració o SmartTV.

## Decisions

- Substituir el booleà `playerWon` per `playerOutcome`, amb valors `winner` i `participant`, a la resposta `view=player` quan el joc és `finished` i la petició identifica un participant. El servidor calcula aquest valor a partir del `finalResults` congelat; retorna `participant` també quan el guanyador és un altre.
- Incloure `playerOutcome` en la mateixa resposta que `status: finished`, no en una segona crida ni en una notificació posterior. Això evita que la UI mostri un final incomplet abans de conèixer el resultat.
- Fer que totes les pantalles finals de player rebin i consumeixin `playerOutcome`. El renderitzador no inspeccionarà puntuacions ni `finalResults.winners` per decidir el missatge o el confeti.
- Continuar incloent `finalResults` en les respostes de player de Carrera perquè la classificació completa s’hi pugui mostrar. En aquesta vista, les puntuacions només alimenten el llistat.
- Mantenir l’enllaç del logo a `/player`; l’animació de confeti s’activa només amb `playerOutcome: winner`.
- No cal migració de dades: `playerOutcome` es deriva al llegir el resum final ja desat.

## Risks / Trade-offs

- [Una petició finished sense id de participant no pot tenir resultat individual] → El player autenticat manté el seu id a la petició de polling; els intents d’entrada nous a una partida tancada conserven el missatge existent.
- [Un client antic pot esperar `playerWon`] → Actualitzar servidor i clients del mateix desplegament i mantenir `playerWon` durant una transició només si la compatibilitat de cache ho exigeix.
- [El resum final no està disponible en una partida antiga] → Retornar `playerOutcome: participant` per defecte i no inferir cap victòria des del client.
