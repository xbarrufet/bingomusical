# Design

## Context

La vista BSO viu a `public/js/admin/settings.js` i ja tenen a memòria les files carregades (`view.items`). La vista BSO ja té una funció `normalized(item)` que genera exactament el format d'import. 

## Goals / Non-Goals

**Goals:**
- Export 100% en client, reutilitzant les dades ja carregades.
- Format idèntic al d'import, reimportable.

**Non-Goals:**
- L'export de Hits (a `simplificar-cataleg-hits-taula-plana`).
- Exportació CSV o endpoints nous.
- Canvis a la importació.

## Decisions

- **Client-side amb Blob + `<a download>`**: les dades ja són al navegador i el llistat ja és autenticat; evita backend nou. Alternativa (endpoint d'export) descartada per no aportar res amb catàlegs d'aquesta mida.
- **BSO exporta la llista filtrada** (consistent amb el que veu l'usuari). Es reutilitza `normalized`, afegint-hi `spotify_type` etc. ja inclosos.
- Nom de fitxer: `bso-YYYY-MM-DD.json`.

## Risks / Trade-offs

- [Filtre d'estat exclou cançons inactives] → l'export segueix el filtre visible; documentat a l'spec. L'usuari pot triar «Totes».
- [Llistes grans carregades al client] → el llistat ja carrega tot; sense impacte nou.
