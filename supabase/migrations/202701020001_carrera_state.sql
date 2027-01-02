create table if not exists public.carrera_game_state (
  game_id text primary key references public.games(id) on delete cascade,
  version bigint not null default 0,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.carrera_game_state enable row level security;
