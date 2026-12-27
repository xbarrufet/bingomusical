## 1. Backend

- [x] 1.1 A `listOpenGames` (`server/db/repositories.js`), filtrar només `status = playing` en Supabase i en memòria

## 2. Frontend

- [x] 2.1 A `home()` (`public/app.js`), fer que Recuperar navegui sempre a `?admin=<id>` i eliminar la branca `?setup=`

## 3. Tests i verificació

- [x] 3.1 Provar que `GET /api/games` no retorna sales en `lobby` ni tancades i sí les `playing` (afegir-ho a `scripts/finished-game-test.js` o a un test nou)
- [x] 3.2 Comprovar al navegador: crear una sala sense iniciar-la no la fa aparèixer a l'inici; iniciar-la sí, i Recuperar porta al control
