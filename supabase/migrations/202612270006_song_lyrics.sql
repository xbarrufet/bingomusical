-- Cache de lletres de cançons (LRCLIB) compartida entre partides.
create table if not exists public.song_lyrics (
  key text primary key,
  status text not null check (status in ('found', 'not_found')),
  synced_lrc text,
  plain text,
  source text not null default 'lrclib',
  duration_seconds numeric,
  fetched_at timestamptz not null default now()
);

-- Només el backend (service role) hi accedeix.
alter table public.song_lyrics enable row level security;

-- Estat de reproducció per sincronitzar la lletra a la TV.
alter table public.games add column if not exists playback jsonb;
