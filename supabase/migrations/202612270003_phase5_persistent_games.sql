-- Fase 5: estat necessari per reconstruir una partida entre invocacions.

alter table public.games add column if not exists paused boolean not null default false;
alter table public.games add column if not exists revealed boolean not null default false;

alter table public.games drop constraint if exists games_status_check;
alter table public.games add constraint games_status_check
  check (status in ('lobby', 'selecting', 'playing', 'finished'));
