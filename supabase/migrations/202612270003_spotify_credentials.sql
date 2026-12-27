-- Credencials de l'aplicació de Spotify per organitzador.
-- El client_secret es guarda xifrat (AES-256-GCM) pel backend. RLS activada
-- sense cap política: només la service role (backend) hi pot accedir.

create table if not exists public.spotify_credentials (
  organizer_id uuid primary key references public.organizers(id) on delete cascade,
  client_id text not null,
  client_secret_encrypted text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.spotify_credentials enable row level security;

drop trigger if exists spotify_credentials_set_updated_at on public.spotify_credentials;
create trigger spotify_credentials_set_updated_at before update on public.spotify_credentials
for each row execute function public.set_updated_at();
