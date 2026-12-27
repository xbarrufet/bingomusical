-- Fase 8: presència eficient de participants durant el polling.
create index if not exists participants_group_last_seen_idx
  on public.participants (group_id, last_seen_at);
