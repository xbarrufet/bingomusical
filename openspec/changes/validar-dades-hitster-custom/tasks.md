# Tasks

## 1. Catàleg Custom i validació de dades

- [x] 1.1 Afegir la normalització del payload de revisió (`solista/grup`, nom de grup i any) amb errors de camp per any no numèric o no exacte de quatre dígits; verificar-ho amb proves unitàries de casos vàlids i invàlids.
- [x] 1.2 Implementar al repositori musical la resolució/creació del bloc reservat `Custom` i un upsert idempotent per `spotify_id` que funcioni amb memòria/SQLite i Supabase; verificar primera inserció, actualització i absència de duplicats.
- [x] 1.3 Conservar els camps `manual_review` i `source_status: confirmed` en el registre públic i assegurar que només les pistes actives i confirmades es poden usar com a font prioritària; verificar la lectura i el filtratge.

## 2. API i permisos

- [x] 2.1 Afegir l’endpoint autenticat per obtenir l’estat de revisió de la ronda actual i l’endpoint per editar i confirmar dades de la cançó; verificar resposta, errors 400 i que una confirmació retorna l’estat de partida actualitzat.
- [x] 2.2 Autoritzar les operacions d’administració amb la sessió d’organitzador i les de TV amb el token de sessió vinculat a la mateixa partida; verificar 401 sense sessió i 403 amb una TV d’una altra sala.
- [x] 2.3 Fer que Hitster Custom consulti primer el bloc `Custom` per `spotify_id` durant el prepare i només invoqui MusicBrainz si no hi ha una confirmació vàlida; verificar-ho amb un test de prepare que intercepti les consultes externes.

## 3. Interfície d’administració i TV

- [x] 3.1 Afegir a l’administració els botons «Editar dades» i «Dades OK», el formulari de Solista/Grup, Grup i Any preomplert amb les dades resoltes de l’API i Spotify, i els estats de guardat/validació; verificar el flux de teclat, errors i repintat després de guardar.
- [x] 3.2 Afegir els mateixos controls a la TV vinculada, amb el formulari preomplert amb les dades de l’API/Spotify, focus navegable i sense mostrar controls d’escriptura a una pantalla pública no vinculada; verificar el flux amb headers de TV i el cas sense permisos.
- [x] 3.3 Mostrar l’estat confirmat a administració i TV i mantenir els controls bloquejats mentre la petició és en curs; verificar que el polling no trepitja una edició o confirmació activa.

## 4. Integració i regressió

- [x] 4.1 Afegir una prova HTTP completa: preparar una cançó Custom, editar-la, confirmar-la, comprovar el registre del bloc `Custom` i preparar-la una segona vegada sense consultar MusicBrainz; verificar també el flux de TV vinculada.
- [x] 4.2 Executar les proves de persistència SQLite i Supabase/mode simple, els tests de Hitster Custom, Hitster Musical i BSO, i comprovar que cap bloc ni partida existent canvia de comportament.
- [x] 4.3 Executar `openspec validate "validar-dades-hitster-custom" --strict` i `npm test`; revisar els escenaris de permisos, validació de quatre dígits, idempotència i prioritat del bloc `Custom`.
