# Proposal

## Why

`public/app.js` té ~1000 línies i 32 funcions de vista barrejades amb l'entorn, l'API i els helpers; comparteix globals amb `karaoke.js`, `device-selector.js`, `lyrics-prefetch.js` i `modes/*.js`. ESLint ho confirma: 140 dels 180 *warnings* són `no-undef` perquè cap fitxer declara de què depèn. Qualsevol canvi (com l'últim, la pantalla emergent) obliga a llegir un fitxer enorme i a deduir dependències implícites.

## What Changes

- Convertir el frontend a **mòduls ES natius** (`<script type="module">`), sense *bundler* ni *build*; Vercel continua servint `public/` com a estàtic.
- Repartir `app.js` per domini sota `public/js/`: nucli (entorn i rutes, `api`/`json`, DOM i feedback, `loadScript`, PWA, `renderFinished`), `admin/`, `screen/` (pantalla i Smart TV), `player/`, `karaoke` i un `main.js` que només arrenca i enruta.
- Cada fitxer declara les seves dependències amb `import`; es parteix la cadena de globals implícits.
- Els helpers purs (`esc`, text de repartiment/solució de Hitster) van a un mòdul sense DOM per poder-los provar amb `node --test`.
- `/admin-home.js` continua servit pel servidor segons el mode, ara com a mòdul (`public/js/modes/{simple,supabase}.js`).
- Actualitzar `index.html`, les llistes d'assets i la versió de cache dels *service workers*, i `vercel.json` (`includeFiles`).
- Eliminar codi mort detectat: `legacyHostView` i el que quedi sense ús.
- Els tests que llegeixen `public/app.js` com a text passen a llegir els mòduls nous.
- Sense canvis de comportament, URLs, HTML ni CSS; sense canvis de backend/API.

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- `public/` (tots els `.js`, `index.html`, `admin-sw.js`, `player-sw.js`), `server/http.js` (ruta del mode), `vercel.json`, `eslint.config.js` (`sourceType: module` al frontend), tests `hitster-music-test`, `hitster-screen-test`, `lyrics-prefetch-test`, `lrclib-integration-test`.
- Docs: `docs/tecnic.md` (estructura del frontend i línia base d'ESLint).
- Refactor pur: no hi ha deltes d'especificació (`skip_specs: true`).
