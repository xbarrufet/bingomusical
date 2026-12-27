-- Tipus de joc i configuració per partida (wizard de creació).
alter table public.games add column if not exists game_type text not null default 'bingo';
alter table public.games add column if not exists game_config jsonb not null default '{}'::jsonb;
