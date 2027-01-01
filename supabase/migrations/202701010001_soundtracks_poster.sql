-- Ruta parcial del pòster de TMDB (p. ex. `/abc123.jpg`); la URL completa es construeix en mostrar-lo.
alter table public.hitster_soundtracks add column if not exists poster_path text;
