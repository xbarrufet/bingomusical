create extension if not exists pgcrypto;

create table if not exists public.organizers (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.spotify_connections (
  organizer_id uuid primary key references public.organizers(id) on delete cascade,
  spotify_user_id text,
  refresh_token_encrypted text not null,
  scopes text[] not null default '{}',
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.groups (
  id text primary key,
  host_id uuid references public.organizers(id) on delete set null,
  name text not null,
  status text not null default 'lobby' check (status in ('lobby', 'selecting', 'playing', 'finished')),
  created_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  group_id text not null references public.groups(id) on delete cascade,
  name text not null,
  join_token_hash text,
  connected_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id text primary key,
  group_id text not null references public.groups(id) on delete cascade,
  playlist_id text not null,
  playlist_snapshot jsonb not null,
  card_fields text[] not null default '{number,title,artist}',
  status text not null default 'playing' check (status in ('playing', 'finished')),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references public.games(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  cells jsonb not null,
  unique (game_id, participant_id)
);

create table if not exists public.draws (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references public.games(id) on delete cascade,
  playlist_number integer not null,
  song_snapshot jsonb not null,
  revealed boolean not null default false,
  drawn_at timestamptz not null default now()
);

create table if not exists public.marks (
  game_id text not null references public.games(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  cell_id text not null,
  marked_at timestamptz not null default now(),
  primary key (game_id, participant_id, cell_id)
);

alter table public.organizers enable row level security;
alter table public.spotify_connections enable row level security;
alter table public.groups enable row level security;
alter table public.participants enable row level security;
alter table public.games enable row level security;
alter table public.cards enable row level security;
alter table public.draws enable row level security;
alter table public.marks enable row level security;

create policy "organizers can read own profile" on public.organizers
  for select using (auth.uid() = id);
create policy "organizers can manage own groups" on public.groups
  for all using (auth.uid() = host_id) with check (auth.uid() = host_id);
create policy "organizers can manage group games" on public.games
  for all using (exists (select 1 from public.groups g where g.id = group_id and g.host_id = auth.uid()))
  with check (exists (select 1 from public.groups g where g.id = group_id and g.host_id = auth.uid()));
