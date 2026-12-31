# Proposal

## Why

El catàleg de BSO (`/settings`) només permet importar JSON. No hi ha manera de treure les dades per fer-ne còpia, editar-les en bloc o moure-les entre entorns. L'organitzador necessita exportar el catàleg en el mateix format que accepta l'import perquè el resultat es pugui tornar a importar sense transformacions.

## What Changes

- Afegir a la pantalla de catàleg BSO un botó «Exportar JSON» al costat del botó «Importar JSON». Descarrega un fitxer `.json` amb un array d'entrades en el format d'import normalitzat (`media_type`, `spotify_id`, `track_title`, …).
- L'export respecta els filtres actius de la llista (cerca, tipus, estat).
- Un JSON exportat s'ha de poder importar de nou sense errors de validació.

## Capabilities

### New Capabilities

### Modified Capabilities

- `hitster-soundtrack-catalog`: afegeix l'exportació JSON del catàleg BSO en el format d'import.

## Impact

- Frontend: `public/js/admin/settings.js` (vista BSO), estils mínims si cal.
- L'export de Hits es fa al canvi `simplificar-cataleg-hits-taula-plana`, que elimina els blocs.
- Backend: cap endpoint nou previst; es reutilitzen els endpoints de llistat existents (`/api/hitster/soundtracks`).
- Sense canvis de base de dades.
