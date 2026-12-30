# Tasks

## 1. Finalització del servidor

- [x] 1.1 Extreure o reutilitzar el tancament idempotent de `hitsterTick` per poder-lo executar tant pel `deadline` com per l’última resposta; verificar que pausa, solució i estats de resposta es conserven igual.
- [x] 1.2 Desar a cada ronda el snapshot `requiredPlayerIds` dels jugadors registrats en iniciar-la i detectar, després de desar una resposta, quan tots han respost; verificar que una entrada tardana no canvia els requisits de la ronda.
- [x] 1.3 Fer que `answerHitster` tanqui immediatament la ronda quan arriba l’última resposta i retorni la vista finalitzada; verificar que una resposta posterior és rebutjada.

## 2. Tests de comportament

- [x] 2.1 Afegir tests per a una ronda amb dos jugadors on la primera resposta manté `answering` i la segona revela la ronda i pausa la reproducció; verificar amb el test HTTP de Hitster.
- [x] 2.2 Afegir tests per a una resposta de text pendent, una partida sense jugadors i una entrada tardana; verificar que el text continua `pending`, que el `deadline` encara tanca una ronda sense jugadors i que el late join no bloqueja la ronda existent.
- [x] 2.3 Afegir una prova de concurrència o idempotència per assegurar que la pausa i la revelació només s’executen una vegada; verificar amb el test de playback o d’integració corresponent.

## 3. Verificació final

- [x] 3.1 Executar `node --check server/services/game-service.js`, `node --check public/app.js` i els tests de Hitster/TV afectats, confirmant que BSO, Musical i Custom continuen funcionant.
- [x] 3.2 Executar `openspec validate "finalitzar-ronda-amb-totes-respostes" --strict` i corregir qualsevol error abans de donar el canvi per preparat.
