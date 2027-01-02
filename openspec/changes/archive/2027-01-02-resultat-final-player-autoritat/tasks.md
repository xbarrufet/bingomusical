# Tasks

## 1. Snapshot final autoritatiu

- [x] 1.1 Retornar `playerOutcome: winner|participant` dins la mateixa vista player que retorna `status: finished`, calculat al servidor amb el participant i el resum final; afegir casos per guanyador, participant i ID invàlid i verificar-los amb `node scripts/finished-game-test.js`.
- [x] 1.2 Mantenir `finalResults` a la mateixa resposta final de Carrera i no exposar la classificació de Bingo/Hitster al player; verificar l’abast de les dades amb `node scripts/finished-game-test.js`.

## 2. Presentació al player

- [x] 2.1 Passar `playerOutcome` als fluxos de finalització de player i fer que el renderitzador no dedueixi la victòria de puntuacions o de `finalResults.winners`; verificar amb ESLint i els casos de resultat guanyador/no guanyador de `node scripts/finished-game-test.js`.
- [x] 2.2 Mostrar felicitació i confeti només amb `playerOutcome: winner`, conservar el logo com a enllaç a `/player` i mostrar la classificació completa a Carrera; verificar les variants al renderitzador i els resultats complets de Carrera amb `node scripts/finished-game-test.js` i ESLint.
