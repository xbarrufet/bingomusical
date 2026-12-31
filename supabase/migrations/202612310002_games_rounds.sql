-- Les rondes (cançons extretes o preguntes Hitster) es desen com un sol document a `games.rounds`, només per poder
-- recuperar partides obertes. Substitueix la taula `draws`, que no podia representar les rondes de Hitster.
-- Migració additiva: el codi anterior ignora la columna i continua usant `draws`, així que es pot aplicar abans
-- de desplegar. La neteja de `draws` és a la migració següent, que només s'ha d'aplicar quan no quedi cap
-- instància del codi anterior.
alter table public.games add column if not exists rounds jsonb not null default '[]'::jsonb;
