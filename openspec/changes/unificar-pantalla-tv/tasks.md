# Tasks

## 1. Línia base i seguretat

- [x] 1.1 Executar `hitster-screen-test`, `smarttv-test`, `frontend-modules-test`, `admin-console-test`, `karaoke-test`, `karaoke-tv-logging-test` i anotar-ne l'estat actual (verificació: totes en verd abans de tocar res; fet, i captures de referència de la TV de cada joc i estat).
- [x] 1.2 Revisar què cobreixen els tests de TV existents i llistar els buits que es provaran a mà (verificació: els tests són de tipus «grep» del codi font; layout i clics es verifiquen amb captures i un recorregut de clics amb Chromium fora del repo).

## 2. Treure la revisió de dades de la TV

- [x] 2.1 Esborrar `paintReview`, el formulari d'edició, `reviewEditing` i els handlers de «Editar dades»/«Dades OK» de `public/js/screen/hitster-screen.js` (verificació: la TV de Hitster Custom no mostra cap control de revisió; `hitster-screen-test` actualitzat).
- [x] 2.2 Confirmar que la partida avança amb dades sense confirmar i que la consola d'admin manté l'edició i la confirmació (verificació: test de servidor/admin existent o nou).

## 3. Botons i accions comuns

- [x] 3.1 Definir el mapa d'accions per adaptador (start, pause/resume, reveal, next) i fer que `tv-controls.js` el usi en lloc dels endpoints fixats (verificació: Bingo segueix cridant `draw`/`reveal`; test unitari del mapa).
- [x] 3.2 Fer servir `tv-controls.js` a Hitster en lloc dels botons i handlers propis; etiqueta «Nova pregunta» (el focus inicial és «Revela» mentre es respon) (verificació: `hitster-screen-test` i prova manual de Començar, Pausa, Revela i Nova pregunta).
- [x] 3.3 Comprovar que Karaoke conserva els seus botons (verificació: `karaoke-test` i `karaoke-tv-logging-test` en verd).

## 4. Shell comú i adaptadors

- [x] 4.1 Crear `public/js/screen/shell.js` amb l'estructura, QR, jugadors, botó d'inici, polling i la fitxa revelada comuna amb una sola funció d'ajust de text (verificació: test de mòduls a `frontend-modules-test`).
- [x] 4.2 Crear `adapters/bingo.js` (Bingo i Descobriment, amb el placeholder «Aquesta partida no accepta jugadors») i migrar-hi la lògica de `screenView` (verificació: prova manual de lobby, en joc, revelada i finalitzada a Bingo i Descobriment).
- [x] 4.3 Crear `adapters/hitster.js` (BSO i Custom) i migrar-hi la lògica de `hitster-screen.js`; eliminar-ne el codi duplicat (verificació: `hitster-screen-test` i prova manual a BSO i Custom).
- [x] 4.4 Fer que `screenView` delegui al shell per a Bingo, Descobriment i Hitster i deixi Karaoke pel seu camí (verificació: tests de Karaoke en verd).
- [x] 4.5 Ajustar `public/styles.css` per a les zones comunes sense canviar l'aspecte de Karaoke (verificació: captura de TV abans i després a 1920×1080).

## 5. Zona inferior per joc

- [x] 5.1 Bingo: portar lletres i llista de números/cançons a la zona inferior de l'adaptador (verificació: es veuen igual que abans).
- [x] 5.2 Hitster BSO: mostrar la informació de la pel·lícula a la zona inferior amb la fitxa comuna (verificació: prova manual i test de pintat).
- [x] 5.3 Hitster Custom: deixar la zona inferior reservada i buida a l'adaptador, preparada per a la lletra futura (verificació: cap error ni salt de layout; la captura de Custom revelat mostra la fitxa a dalt i la zona buida).

## 6. Refactor de densitat

- [x] 6.1 Dividir les closures de `screenView` en mòduls amb funcions petites (`qr`, `lyrics-view`, `played-grid`, `fit`) i convertir les plantilles HTML en funcions multilínia als fitxers tocats (verificació: cap línia de més de 160 caràcters als fitxers tocats; tests en verd).
- [x] 6.2 Si hi ha commits de format pur, afegir-los a `.git-blame-ignore-revs` (verificació: no n'hi ha, el format dels fitxers nous i tocats s'ha fet dins els mateixos canvis; `npm run format:check` en verd).

## 7. Tancament

- [x] 7.1 Executar tot el conjunt de tests, lint i prettier (verificació: tot en verd i `npm run lint` sense errors).
- [x] 7.2 Passada manual final a TV per a Bingo, Descobriment, Hitster BSO i Hitster Custom, més Karaoke sense canvis (verificació: checklist de lobby, en joc, pausa, revelada i finalitzada).
