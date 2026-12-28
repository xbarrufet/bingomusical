-- Sessions de Smart TV: vinculació per codi i control limitat d'una partida.
-- `secret_hash` és el SHA-256 del secret que només coneix la TV. `pair_code` només existeix mentre la sessió
-- espera vinculació (es buida en vincular-se). `expires_at` només s'omple mentre la sessió està pendent.
create table if not exists public.tv_sessions (
  id uuid primary key,
  pair_code text,
  secret_hash text not null,
  game_id text references public.games(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create unique index if not exists tv_sessions_pair_code_idx on public.tv_sessions (pair_code) where pair_code is not null;
create index if not exists tv_sessions_game_idx on public.tv_sessions (game_id);

alter table public.tv_sessions enable row level security;
