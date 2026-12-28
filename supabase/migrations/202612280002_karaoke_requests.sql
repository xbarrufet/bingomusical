-- Cua de peticions del mode Karaoke. Només hi accedeix el backend (RLS activada, sense polítiques).
-- `participant_id` és null per a les peticions de l'organitzador (sense límit per persona).
create table if not exists public.karaoke_requests (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references public.games(id) on delete cascade,
  participant_id uuid references public.participants(id) on delete cascade,
  requester_name text not null,
  song_snapshot jsonb not null,
  position bigint not null,
  status text not null default 'pending' check (status in ('pending', 'playing', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists karaoke_requests_queue_idx on public.karaoke_requests (game_id, position) where status = 'pending';
-- Una petició pendent per jugador, garantida per la base de dades.
create unique index if not exists karaoke_requests_one_pending_uidx
  on public.karaoke_requests (game_id, participant_id) where status = 'pending' and participant_id is not null;

alter table public.karaoke_requests enable row level security;

-- Afegeix al final de la cua si hi ha lloc (màxim `p_max` pendents) i el jugador no en té cap de pendent.
-- Serialitzat per partida perquè dues peticions simultànies no passin del límit.
create or replace function public.karaoke_enqueue(p_game_id text, p_participant_id uuid, p_name text, p_song jsonb, p_max integer)
returns jsonb language plpgsql as $$
declare
  v_position bigint;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('karaoke:' || p_game_id));
  if p_participant_id is not null and exists (
    select 1 from public.karaoke_requests where game_id = p_game_id and participant_id = p_participant_id and status = 'pending'
  ) then
    return jsonb_build_object('status', 'duplicate');
  end if;
  if (select count(*) from public.karaoke_requests where game_id = p_game_id and status = 'pending') >= p_max then
    return jsonb_build_object('status', 'full');
  end if;
  select coalesce(max(position), 0) + 1 into v_position from public.karaoke_requests where game_id = p_game_id;
  insert into public.karaoke_requests (game_id, participant_id, requester_name, song_snapshot, position)
    values (p_game_id, p_participant_id, p_name, p_song, v_position) returning id into v_id;
  return jsonb_build_object('status', 'ok', 'id', v_id, 'position', v_position);
end $$;

-- Pren la primera petició pendent i la marca com a «sonant»; si dues ordres arriben alhora, només una la rep.
create or replace function public.karaoke_take_next(p_game_id text)
returns public.karaoke_requests language plpgsql as $$
declare
  v_row public.karaoke_requests;
begin
  update public.karaoke_requests set status = 'playing'
    where id = (
      select id from public.karaoke_requests where game_id = p_game_id and status = 'pending'
      order by position limit 1 for update skip locked
    )
    returning * into v_row;
  return v_row;
end $$;
