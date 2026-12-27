-- Fase 4: model de dades executable i polítiques d'accés.
-- La migració és idempotent perquè es pugui aplicar després de la inicial.

create index if not exists participants_group_id_idx on public.participants (group_id);
create index if not exists games_group_id_idx on public.games (group_id);
create index if not exists cards_game_id_idx on public.cards (game_id);
create index if not exists draws_game_id_drawn_at_idx on public.draws (game_id, drawn_at);
create index if not exists marks_participant_id_idx on public.marks (participant_id);

create unique index if not exists draws_game_playlist_number_uidx
  on public.draws (game_id, playlist_number);
create unique index if not exists participants_group_name_uidx
  on public.participants (group_id, lower(name));

alter table public.groups add column if not exists updated_at timestamptz not null default now();
alter table public.participants add column if not exists last_seen_at timestamptz;
alter table public.games add column if not exists updated_at timestamptz not null default now();
alter table public.cards add column if not exists updated_at timestamptz not null default now();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists groups_set_updated_at on public.groups;
create trigger groups_set_updated_at before update on public.groups
for each row execute function public.set_updated_at();
drop trigger if exists games_set_updated_at on public.games;
create trigger games_set_updated_at before update on public.games
for each row execute function public.set_updated_at();
drop trigger if exists cards_set_updated_at on public.cards;
create trigger cards_set_updated_at before update on public.cards
for each row execute function public.set_updated_at();

drop policy if exists "organizers can manage own spotify connection" on public.spotify_connections;
create policy "organizers can manage own spotify connection" on public.spotify_connections
  for all using (auth.uid() = organizer_id) with check (auth.uid() = organizer_id);

drop policy if exists "organizers can manage group participants" on public.participants;
create policy "organizers can manage group participants" on public.participants
  for all using (exists (select 1 from public.groups g where g.id = group_id and g.host_id = auth.uid()))
  with check (exists (select 1 from public.groups g where g.id = group_id and g.host_id = auth.uid()));

drop policy if exists "organizers can manage game cards" on public.cards;
create policy "organizers can manage game cards" on public.cards
  for all using (exists (select 1 from public.games ga join public.groups g on g.id = ga.group_id
    where ga.id = game_id and g.host_id = auth.uid()))
  with check (exists (select 1 from public.games ga join public.groups g on g.id = ga.group_id
    where ga.id = game_id and g.host_id = auth.uid()));

drop policy if exists "organizers can manage game draws" on public.draws;
create policy "organizers can manage game draws" on public.draws
  for all using (exists (select 1 from public.games ga join public.groups g on g.id = ga.group_id
    where ga.id = game_id and g.host_id = auth.uid()))
  with check (exists (select 1 from public.games ga join public.groups g on g.id = ga.group_id
    where ga.id = game_id and g.host_id = auth.uid()));

drop policy if exists "organizers can manage game marks" on public.marks;
create policy "organizers can manage game marks" on public.marks
  for all using (exists (select 1 from public.games ga join public.groups g on g.id = ga.group_id
    where ga.id = game_id and g.host_id = auth.uid()))
  with check (exists (select 1 from public.games ga join public.groups g on g.id = ga.group_id
    where ga.id = game_id and g.host_id = auth.uid()));
