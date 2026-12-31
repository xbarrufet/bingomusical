# Design

## Context

Les vistes d’administració es troben a `host.js`, `hitster-admin.js` i `karaoke.js`. Les tres construeixen per separat capçaleres i controls de sala, mentre que la vista de contingut i les accions varien segons el joc. Admin PC i Admin mòbil comparteixen aquestes vistes amb diferències en els controls de TV.

## Goals / Non-Goals

**Goals:**

- Compartir l’estructura visual i els controls repetits de la consola.
- Deixar que cada vista de joc proporcioni la informació de la cançó, l’acció principal i el contingut específic que li pertoca.
- Mantenir les consoles utilitzables a Admin PC i Admin mòbil.

**Non-Goals:**

- Canviar endpoints, estats de partida o regles de Bingo, Descobriment, Hitster o Karaoke.
- Unificar el comportament intern de les accions de cada joc.

## Decisions

### Compartir el marc de la consola i deixar les rondes a cada joc

Afegir a `public/js/admin/console.js` la capçalera compartida, la fitxa de cançó i el botó «Següent». La fitxa comuna renderitzarà portada quan n’hi hagi, títol, artista i any quan estigui disponible, amb els mateixos selectors i estructura a totes les consoles. El botó tindrà el mateix text, estil i estat visual, i cada vista li connectarà el callback del seu joc.

Les vistes de joc deixaran sota aquests elements el seu contingut específic. Hitster hi mostrarà pregunta, temporitzador, respostes i revisió de dades. Bingo hi mantindrà «Revela», pausa, represa, informació de cartrons i historial. Karaoke hi mantindrà pausa, represa, sincronització de lletra, cerca i cua.

Aquesta opció comparteix la disposició sense forçar que Bingo, Hitster i Karaoke tinguin el mateix flux. Mantenir cada consola completament independent conservaria duplicació. Reescriure tota la lògica en una única vista genèrica barrejaria fluxos que avui tenen diferències importants.

### Cada joc defineix el callback del botó compartit

El botó comú conserva el text «Següent». Cada vista decideix quan està habilitat i quin endpoint executa, sense duplicar-ne el HTML ni barrejar rutes d’API. Bingo l’usa per extreure, Hitster per iniciar o continuar una pregunta, i Karaoke per reproduir la següent petició.

### Conservar les fonts d’estat i els controls específics

Les vistes maparan els seus camps actuals de cançó a la interfície compartida. Karaoke exposarà títol, artista, any i imatge a la vista d’Admin. El temporitzador, les respostes, la cua, la validació i la revisió de dades continuaran llegint-se dels estats que ja exposa cada vista. Els controls de SmartTV continuaran condicionats a Admin PC, i el selector de dispositiu conservarà el comportament actual a les dues variants d’Admin.

### Adaptar el CSS compartit sense canviar el model de dades

Reutilitzar els estils actuals de `admin-page`, `admin-head`, `admin-dashboard` i `admin-main` quan encaixin, i afegir estils al marc comú només per als elements que avui es dupliquen. No cal modificar APIs ni persistència perquè la proposta reorganitza la presentació de dades ja disponibles.

Incloure `public/js/admin/console.js` als inventaris de recursos precalregats d’Admin i Player perquè les consoles puguin obrir-se des d’una instal·lació PWA.

## Risks / Trade-offs

- [Risc] Els estils particulars de Hitster o Karaoke poden dependre de l’estructura HTML actual. → Integrar les vistes per separat i verificar cada joc a Admin PC i mòbil.
- [Risc] Una abstracció massa genèrica pot complicar el flux de cada joc. → Limitar el marc compartit a la composició i els controls comuns, deixant renderitzat i accions particulars a les vistes de joc.

## Migration Plan

Extreure primer el marc compartit i migrar-hi les vistes de Bingo/Descobriment, Hitster i Karaoke per blocs. No hi ha migració de dades ni canvis de contracte d’API. Si la integració visual falla, es pot revertir cada vista al seu renderitzat anterior mentre es corregeix l’estructura compartida.
