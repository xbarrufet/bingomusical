# Tasks

## 1. Selecció i validació del guanyador al servidor

- [x] 1.1 Acceptar `winnerPlayerId` al tancament manual de Bingo i Hitster, exigir que identifiqui un jugador de la partida i retornar un error sense tancar-la si falta o no és vàlid; afegir casos i verificar-los amb `node scripts/finished-game-test.js`.
- [x] 1.2 Generar `finalResults` amb el guanyador seleccionat al primer lloc, les puntuacions originals i la resta ordenada descendentment; verificar amb casos on el guanyador té menys encerts i confirmar que Carrera continua igual amb `node scripts/finished-game-test.js`.

## 2. Diàleg de finalització a l’administració

- [x] 2.1 Crear un diàleg accessible amb desplegable de participants, confirmació desactivada fins a triar jugador i acció de cancel·lar; verificar navegació per teclat i estats del formulari amb el diàleg HTML natiu i ESLint.
- [x] 2.2 Connectar el diàleg als controls d’administració de Bingo i Hitster i enviar el jugador triat al tancament; verificar que Cancel·lar no fa cap petició i que els errors deixen la partida oberta pel flux de cancel·lació i tractament d’errors dels dos controls.

## 3. Presentació de la classificació

- [x] 3.1 Mostrar el guanyador al primer lloc i amb fons diferenciat a la classificació de l’administració i la SmartTV, mantenint visibles els encerts; verificar l’ordre amb un guanyador que no sigui el primer per puntuació i el ressaltat compartit al renderitzador de resultats.
- [x] 3.2 Verificar que Carrera conserva l’ordre i el guanyador per puntuació amb `node scripts/finished-game-test.js`, i que Descobriment es tanca sense guanyador manual amb `node scripts/rounds-test.js` i el control d’administració.
