# Fase 5 — Persistència de grups i partides

La fase 5 connecta les rutes de grups i partides amb Supabase. Si Supabase no
està configurat, el repositori continua utilitzant els `Map()` locals perquè el
desenvolupament de l'MVP no quedi bloquejat.

## Què es persisteix

- grup i participants;
- snapshot de la playlist i camps del cartró;
- cartrons generats per participant;
- cançons extretes i estat de revelació;
- connexió i última activitat dels participants;
- estat `paused` i `revealed` de la partida.

Cada lectura de `GET /api/games/:id` reconstrueix la partida a partir de les
taules relacionades. Això permet que una nova invocació de Vercel o un segon
dispositiu vegi el mateix estat.

## Activació

Executa també `supabase/migrations/202612270003_phase5_persistent_games.sql`
després de les migracions anteriors. Aquesta afegeix els dos camps d’estat i
permet els estats `lobby` i `selecting` a `games`.

Comprova la connexió amb:

```bash
npm run test:supabase
npm run test:smoke
```
