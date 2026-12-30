# Design

## Context

Estat observat: `index.html` carrega 5 scripts clàssics (`admin-home.js`, `lyrics-prefetch.js`, `device-selector.js`, `karaoke.js`, `app.js`) que comparteixen l'àmbit global. `app.js` (1008 línies) conté l'entorn (`isAdminPc`, `isPlayerEntry`…), `api`/`json`, helpers de DOM, totes les vistes i l'arrencada (`start()`, IIFE final que enruta per `pathname`/`params`). `modes/{simple,supabase}.js` el serveix `server/http.js` com a `/admin-home.js` segons `BINGO_MODE` (a Vercel, via rewrite a `api/index`, amb `includeFiles: public/modes/**`); defineixen `adminAuthToken`, `authLoadingEnabled`, `hasOrganizerSession`, `restoreOAuthSession`, `ensureAdminReady` i `home()`, i usen `api`, `params`, `homeUrl`, `startKaraoke`… d'`app.js`; alhora `api` crida `adminAuthToken()` del mode. `lyrics-prefetch.js` exporta amb `module.exports` per a tests de Node. No hi ha cap `onclick=` inline; l'única global explícita és `window.deviceSelectorUpdate`. Dos tests llegeixen `public/app.js` com a text (`hitster-music-test`, `hitster-screen-test`). Els *service workers* precarreguen una llista fixa d'assets (`cache.addAll` falla si un hi és 404).

## Goals / Non-Goals

**Goals:**
- Un fitxer per responsabilitat, amb dependències explícites (`import`), sense *build*.
- Mantenir el desplegament estàtic a Vercel i el mecanisme `/admin-home.js` per mode.
- Comportament idèntic.

**Non-Goals:**
- Introduir *bundler*, TypeScript o un framework.
- Reescriure les vistes o canviar HTML/CSS (les plantilles de text es mouen tal com són).
- Aplicar Prettier a `public/` (continua exclòs).

## Decisions

- **ES modules natius amb imports absoluts (`/js/...`).** `/admin-home.js` s'executa des d'una URL diferent de la del fitxer, i els imports relatius es resoldrien malament; amb rutes absolutes tots els mòduls es resolen igual.
- **Estructura:** `public/js/main.js` (arrencada), `core/` (`env.js`, `api.js`, `dom.js`, `format.js` pur, `pwa.js`), `admin/` (`settings`, `wizard`, `host`, `hitster-admin`, `home-links`), `screen/` (`screen`, `hitster-screen`, `smarttv`, `tv-controls`, `pairing`), `player/` (`mobile`, `card`, `hitster-player`, `scan-qr`, `song-panel`), `karaoke.js`, `device-selector.js`, `lyrics-prefetch.js` i `modes/`.
- **Dependències en una sola direcció:** `core` ← vistes ← `main`. Si dues vistes es necessiten mútuament es mou el tros comú a `core` o es fa servir import dinàmic en cridar-se; es comprova que no hi ha cicles d'inicialització.
- **Mode ↔ nucli sense cicle:** `core/api.js` no importa el mode; exposa `setAuthTokenProvider(fn)` i el mòdul del mode el registra en carregar-se. `main.js` importa `/admin-home.js` abans d'enrutar i en pren `home`, `restoreOAuthSession`, `ensureAdminReady`, `authLoadingEnabled`.
- **Mode servit com a mòdul:** `server/http.js` i `vercel.json` (`includeFiles`) apunten a `public/js/modes/`. El fitxer del mode conserva la URL `/admin-home.js`.
- **`window.deviceSelectorUpdate`** es manté (és l'únic contracte global real); la resta de globals desapareixen.
- **`lyrics-prefetch.js` a ESM** amb `export`; `public/js/package.json` amb `"type": "module"` perquè Node el tracti com a ESM als tests (`import()` des dels tests CommonJS). Alternativa descartada: doble format (`module.exports` + global), que és el que provoca el `typeof module` actual.
- **Tests que llegeixen text:** passen a llegir el mòdul on viu cada tros (`screen/hitster-screen.js`, `player/hitster-player.js`); les asserts no canvien.
- **Service workers:** llista d'assets actualitzada i *cache name* pujat (`v9`); un test nou comprova que tots els fitxers de les llistes existeixen.
- **ESLint:** `sourceType: 'module'` per a `public/js/**`; es manté `script` per als SW. `no-undef` passa a `error` si queda en 0 *warnings*.
- **Ordre d'execució:** el grup 1 (nucli + `main.js` + mode + `index.html`) fa funcionar tota l'app amb les vistes encara en un `legacy-views.js` temporal; cada grup posterior en mou un domini. Així l'app és executable i provable en cada commit.

## Risks / Trade-offs

- **Mode estricte implícit** dels mòduls: una assignació a una variable no declarada deixaria de funcionar. `no-undef` ho detecta; es revisa abans de cada commit.
- **Cache dels SW**: un SW antic podria servir `app.js` obsolet; pujar la versió de cache i mantenir `app.js` retirat evita barreges (l'activació esborra les caches `bingo-*-shell-` velles).
- **`cache.addAll` falla amb un 404**: cobert pel test d'assets.
- **Cost de càrrega**: més peticions HTTP (HTTP/2 a Vercel) i *waterfall* d'imports; acceptable per a una app d'aquesta mida. Si fos problema, es pot afegir `modulepreload` a `index.html`.
- **Sense proves de navegador**: la verificació és `npm test`, lint i una passada manual per totes les vistes (admin PC i mòbil, player, `/smarttv`, Karaoke, Hitster BSO/musical/Custom, Descobriment).
