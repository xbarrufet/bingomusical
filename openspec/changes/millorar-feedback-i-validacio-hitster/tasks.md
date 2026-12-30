# Tasks

## 1. Estat de preparació a l’aplicació

- [x] 1.1 Actualitzar la vista d’administració Hitster perquè mostri «Preparant la cançó…» mentre `hitster.prepare.status` és `preparing`, mantingui desactivada l’acció de nova ronda i mostri l’error quan l’estat sigui `failed`; verificar-ho amb el flux de polling i una prova de vista o HTTP.
- [x] 1.2 Actualitzar la pantalla TV Hitster perquè mostri l’estat de preparació mentre no hi ha una ronda disponible i recuperi la pregunta només quan la ronda estigui creada; verificar-ho amb una prova de renderitzat o una prova HTTP de l’estat públic.
- [x] 1.3 Afegir o ajustar el test d’integració de Hitster per cobrir una preparació en curs, una preparació correcta i una preparació fallida sense exposar una pregunta falsa; verificar amb `node scripts/hitster-custom-test.js` o el test específic equivalent.

## 2. Validació estricta dels anys

- [x] 2.1 Fer que la validació del servidor exigeixi quatre dígits per a `release_year` i només dígits per a `release_year_margin` abans de convertir la resposta a número; verificar casos vàlids, lletres, decimals, espais interns i notació científica amb tests unitaris.
- [x] 2.2 Ajustar el control de resposta del jugador perquè les preguntes d’any indiquin teclat numèric i limitin el format corresponent; verificar el HTML generat per a `release_year` i `release_year_margin`.
- [x] 2.3 Afegir casos de regressió a les proves de Hitster per assegurar que una entrada no numèrica no es desa com a resposta vàlida i que els anys numèrics correctes mantenen la seva validació; verificar amb el test de Hitster complet.

## 3. Verificació final

- [x] 3.1 Executar comprovacions de sintaxi i la suite de proves afectada, inclosos `node --check server/services/game-service.js`, `node --check public/app.js` i els tests de Hitster, i confirmar que no es trenca BSO ni Hitster Musical.
- [x] 3.2 Executar `openspec validate "millorar-feedback-i-validacio-hitster" --strict` i corregir qualsevol error de l’especificació abans de donar el canvi per preparat.
