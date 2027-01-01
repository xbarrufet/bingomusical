-- Elimina Karaoke: sessions, cua de peticions i funcions. IRREVERSIBLE per a les dades que hi hagi a producció.
-- Les taules filles de `games` (participants, tv_sessions...) cauen en cascada. Si es vol conservar l'historial,
-- cal fer abans un `pg_dump -t public.karaoke_requests`. Desplegar primer el codi sense Karaoke i aplicar això després.
delete from public.games where game_type = 'karaoke';

-- Les funcions depenen del tipus de fila de la taula, així que cauen primer.
drop function if exists public.karaoke_enqueue(text, uuid, text, jsonb, integer);
drop function if exists public.karaoke_take_next(text);
drop table if exists public.karaoke_requests;
