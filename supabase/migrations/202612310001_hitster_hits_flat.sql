-- Catàleg de Hits pla: s'elimina el concepte de bloc.
-- Les taules originals es conserven com a `_legacy` per poder fer rollback; es poden eliminar en una migració posterior.
-- Per cada spotify_id guanya la cançó confirmada manualment; si no n'hi ha, la d'actualització més recent.
-- Idempotent: si `hitster_music_tracks` ja no té `block_id`, no fa res.
do $$
declare
  legacy_distinct bigint;
  migrated bigint;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'hitster_music_tracks' and column_name = 'block_id'
  ) then
    return;
  end if;

  alter table public.hitster_music_blocks rename to hitster_music_blocks_legacy;
  alter table public.hitster_music_tracks rename to hitster_music_tracks_legacy;

  -- Els noms d'índexs, triggers i constraints es mantenen a la taula legacy; es renomenen per alliberar-los.
  alter index if exists public.hitster_music_blocks_active_idx rename to hitster_music_blocks_legacy_active_idx;
  alter index if exists public.hitster_music_tracks_block_idx rename to hitster_music_tracks_legacy_block_idx;
  alter index if exists public.hitster_music_tracks_active_idx rename to hitster_music_tracks_legacy_active_idx;
  alter index if exists public.hitster_music_tracks_year_idx rename to hitster_music_tracks_legacy_year_idx;
  alter table public.hitster_music_tracks_legacy rename constraint hitster_music_tracks_block_spotify_unique to hitster_music_tracks_legacy_block_spotify_unique;
  drop trigger if exists hitster_music_blocks_set_updated_at on public.hitster_music_blocks_legacy;
  drop trigger if exists hitster_music_tracks_set_updated_at on public.hitster_music_tracks_legacy;

  create table public.hitster_music_tracks (
    id uuid primary key default gen_random_uuid(),
    spotify_id text not null unique,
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
    updated_at timestamptz not null default now()
  );

  insert into public.hitster_music_tracks
    (id, spotify_id, track_title, artist_name, artist_type, release_year, musicbrainz_id, source_status, manual_review, confidence, source, is_active, created_at, updated_at)
  select distinct on (spotify_id)
    id, spotify_id, track_title, artist_name, artist_type, release_year, musicbrainz_id, source_status, manual_review, confidence, source, is_active, created_at, updated_at
  from public.hitster_music_tracks_legacy
  order by spotify_id,
    (coalesce(manual_review, false) and source_status = 'confirmed') desc,
    updated_at desc,
    created_at asc,
    id asc;

  select count(distinct spotify_id) into legacy_distinct from public.hitster_music_tracks_legacy;
  select count(*) into migrated from public.hitster_music_tracks;
  if legacy_distinct <> migrated then
    raise exception 'Migració de Hits: s''esperaven % cançons i se n''han migrat %', legacy_distinct, migrated;
  end if;

  create index hitster_music_tracks_active_idx on public.hitster_music_tracks (is_active);
  create index hitster_music_tracks_year_idx on public.hitster_music_tracks (release_year);
  alter table public.hitster_music_tracks enable row level security;
  alter table public.hitster_music_blocks_legacy enable row level security;
  alter table public.hitster_music_tracks_legacy enable row level security;
  create trigger hitster_music_tracks_set_updated_at before update on public.hitster_music_tracks
  for each row execute function public.set_updated_at();
end $$;
