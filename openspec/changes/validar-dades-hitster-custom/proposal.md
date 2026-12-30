# Proposal

## Why

Hitster Custom depèn ara de la resolució automàtica de MusicBrainz, però les coincidències poden necessitar una correcció manual abans de jugar. L’organitzador necessita poder confirmar les dades visibles de la cançó i reutilitzar-les en futures partides, sense perdre l’edició ni haver de validar-la de nou.

## What Changes

- Afegir als panells d’administració i de TV vinculada el botó «Dades OK» per confirmar les dades de la cançó actual.
- Afegir el botó «Editar dades» amb un formulari per editar el tipus d’intèrpret (solista o grup), el nom del grup i l’any de quatre dígits.
- Obrir el formulari preomplert amb els valors disponibles de Spotify i de l’API de metadades; deixar buits només els camps sense cap valor resolt.
- Validar els camps abans de desar: el tipus d’intèrpret és obligatori, el nom del grup és obligatori quan és grup i l’any ha de tenir exactament quatre dígits.
- Guardar la cançó confirmada al bloc musical persistent `Custom`, tant en Supabase com en SQLite/mode local, identificant-la pel `spotify_id`.
- Fer que una dada ja confirmada del bloc `Custom` sigui prioritària en futures preparacions de Hitster Custom i no requereixi una nova resolució automàtica.
- Mostrar l’estat de confirmació i errors de validació de manera coherent a administració i TV.

## Capabilities

### New Capabilities

- `hitster-custom-data-review`: Revisió manual, edició, confirmació i persistència de les dades de cançons de Hitster Custom.
- `hitster-custom-game`: Les rondes de Hitster Custom consulten primer les dades confirmades del bloc `Custom` i permeten completar-les manualment des de l’administració o una TV vinculada.

### Modified Capabilities

<!-- No hi ha cap especificació principal de Hitster Custom arxivada encara; les dues capacitats es creen com a contracte nou. -->

## Impact

- Backend: nous endpoints autenticats per consultar/editar/confirmar la cançó actual i reutilitzar el catàleg `Custom`; validació comuna per Supabase i SQLite.
- Persistència: ús del repositori de blocs i pistes musicals existent, amb el bloc reservat `Custom`, `artist_type`, `artist_name`, `release_year` i marca de revisió manual.
- Frontend: `public/js/admin/hitster-admin.js` i `public/js/screen/hitster-screen.js`, amb formulari accessible i controls per comandament de TV vinculada.
- Tests: cobertura d’edició, validació, confirmació, duplicitat per `spotify_id`, persistència local/Supabase i ús posterior a Hitster Custom.
