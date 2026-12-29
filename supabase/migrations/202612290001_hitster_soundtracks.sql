-- Catàleg compartit de cançons Hitster associades a pel·lícules i sèries.
create table if not exists public.hitster_soundtracks (
  id uuid primary key default gen_random_uuid(),
  media_type text not null check (media_type in ('movie', 'series')),
  spotify_id text not null unique,
  spotify_type text not null default 'track',
  track_title text not null,
  album_title text,
  popularity smallint check (popularity between 0 and 100),
  title text not null,
  localized_title text,
  release_year smallint,
  directors jsonb not null default '[]'::jsonb,
  "cast" jsonb not null default '[]'::jsonb,
  tmdb_id bigint,
  tmdb_type text,
  wikidata_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hitster_soundtracks_directors_array_check check (jsonb_typeof(directors) = 'array'),
  constraint hitster_soundtracks_cast_array_check check (jsonb_typeof("cast") = 'array')
);

create index if not exists hitster_soundtracks_media_type_idx
  on public.hitster_soundtracks (media_type);
create index if not exists hitster_soundtracks_active_idx
  on public.hitster_soundtracks (is_active);
create index if not exists hitster_soundtracks_release_year_idx
  on public.hitster_soundtracks (release_year);

alter table public.hitster_soundtracks enable row level security;

drop trigger if exists hitster_soundtracks_set_updated_at on public.hitster_soundtracks;
create trigger hitster_soundtracks_set_updated_at before update on public.hitster_soundtracks
for each row execute function public.set_updated_at();
