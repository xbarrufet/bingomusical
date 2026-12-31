# Tasks

## 1. Marc compartit de l’Admin

- [x] 1.1 Crear en un únic mòdul la fitxa comuna de cançó i el botó «Següent» amb markup, text i estil compartits; verificar amb `node scripts/admin-console-test.js` que totes les consoles els renderitzen des d’aquell mòdul.
- [x] 1.2 Aplicar l’estil compartit a Admin PC i mòbil i assegurar que les seccions específiques apareixen sota la fitxa i el botó; verificar amb el test de mòduls del frontend i els estils responsive.

## 2. Integració de Bingo i Descobriment

- [x] 2.1 Migrar Bingo i Descobriment a la fitxa comuna i connectar-hi «Següent» per extreure; mantenir «Revela», pausa, represa i historial a sota; verificar amb `npm run test:discovery` i `npm run test:smoke`.

## 3. Integració de Hitster

- [x] 3.1 Migrar Hitster BSO, Musical i Custom a la fitxa comuna i connectar-hi «Següent» per iniciar o continuar una pregunta; posar pregunta, temporitzador, respostes, validació i revisió Custom a sota; verificar amb els tests de Hitster BSO, Musical i Custom.

## 4. Integració de Karaoke i comprovació conjunta

- [x] 4.1 Migrar Karaoke a la fitxa comuna i connectar-hi «Següent» per reproduir la cua; mantenir pausa, represa, cerca, cua i sincronització de lletra a sota; verificar amb `npm run test:karaoke`.
- [x] 4.2 Comprovar que totes les consoles generen la fitxa, «Pausa» i «Següent» des del mateix lloc, que «Pausa» alterna amb «Play» i que Hitster conserva el temps restant; verificar amb `node scripts/admin-console-test.js` i `npm run test:local`.
- [ ] 4.3 Revisar visualment les consoles a Admin PC i Admin mòbil.
