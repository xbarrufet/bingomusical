-- Catàleg musical Hitster agrupat per blocs.
create table if not exists public.hitster_music_blocks (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hitster_music_tracks (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.hitster_music_blocks(id) on delete restrict,
  spotify_id text not null,
  track_title text not null,
  artist_name text not null,
  artist_type text not null check (artist_type in ('artista', 'grupo', 'desconocido')),
  release_year smallint not null check (release_year between 1800 and 2200),
  musicbrainz_id text,
  source_status text,
  manual_review boolean,
  confidence numeric,
  source text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hitster_music_tracks_block_spotify_unique unique (block_id, spotify_id)
);

create index if not exists hitster_music_blocks_active_idx on public.hitster_music_blocks (is_active);
create index if not exists hitster_music_tracks_block_idx on public.hitster_music_tracks (block_id);
create index if not exists hitster_music_tracks_active_idx on public.hitster_music_tracks (is_active);
create index if not exists hitster_music_tracks_year_idx on public.hitster_music_tracks (release_year);

alter table public.hitster_music_blocks enable row level security;
alter table public.hitster_music_tracks enable row level security;

drop trigger if exists hitster_music_blocks_set_updated_at on public.hitster_music_blocks;
create trigger hitster_music_blocks_set_updated_at before update on public.hitster_music_blocks
for each row execute function public.set_updated_at();
drop trigger if exists hitster_music_tracks_set_updated_at on public.hitster_music_tracks;
create trigger hitster_music_tracks_set_updated_at before update on public.hitster_music_tracks
for each row execute function public.set_updated_at();
