# Fase 9 — Desplegament a Vercel

La configuració del repositori és compatible amb Vercel: `public/` és el
frontend estàtic i `api/index.js` és l’entrada de la Function que reutilitza
les mateixes rutes HTTP del servidor local.

## Variables de Vercel

Configura-les a Preview i Production, sense posar-les al repositori:

```text
SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
SPOTIFY_TOKEN_ENCRYPTION_KEY
SPOTIFY_STATE_SECRET
SPOTIFY_REDIRECT_URI
```

`SPOTIFY_CLIENT_ID` i `SPOTIFY_CLIENT_SECRET` ja no s’hi posen: cada organitzador
introdueix les seves credencials a l’aplicació (vegeu `docs/fase-7-spotify-per-organitzador.md`).
`SPOTIFY_TOKEN_ENCRYPTION_KEY` i `SPOTIFY_STATE_SECRET` són obligatòries i `npm run deploy:check`
falla si en falta alguna.

La `SPOTIFY_REDIRECT_URI` ha de coincidir exactament amb l’entorn:

```text
Preview:    https://<preview-domain>/api/spotify/callback
Production: https://<production-domain>/api/spotify/callback
```

Per a la versió PWA no cal comprar cap domini: el mateix domini gratuït de
Vercel pot servir `https://<projecte>.vercel.app/admin` i
`https://<projecte>.vercel.app/player`. La redirect URI d’Spotify és
`https://<projecte>.vercel.app/api/spotify/callback`. Les dues rutes comparteixen
les rutes `/api/*`, però Admin i Player tenen manifests i service workers
independents.

## Validació local

```bash
npm run deploy:check
npm run test:vercel-health
npm run test:supabase
npm run test:auth
npm run test:persistence
npm run test:smoke
```

`deploy:check` no imprimeix cap secret; només valida que les variables i els
fitxers necessaris existeixen. El test de salut comprova la Function local.

## Deploy

1. Importa el repositori a Vercel.
2. Afegeix les variables de Preview.
3. Executa les migracions de Supabase abans de provar la Preview.
4. Fes deploy Preview i comprova `/api/health`.
5. Registra la redirect URI de Preview a Spotify i prova login, OAuth i una
   partida completa.
6. Afegeix les variables de Production i la redirect URI definitiva.
7. Fes deploy Production i repeteix el smoke funcional.

## Rollback

Si una Preview o Production falla, torna al deployment anterior des de Vercel.
No reverteixis migracions de Supabase de manera destructiva: les migracions són
append-only i el servidor local continua disponible amb `npm start`.
