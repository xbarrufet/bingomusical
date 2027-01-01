-- Hitster Custom passa a dir-se Hitster Hits: el tipus de joc `hitster-custom` és ara `hitster-hits` i el catàleg
-- de cançons `hitster_music_tracks` és `hitster_hits_tracks`. Idempotent: repetir-la no canvia res.
-- Aplicar DESPRÉS de desplegar el codi nou: el codi antic no coneix `hitster-hits` i tractaria la partida com un Bingo.
-- Les taules `hitster_music_*_legacy` (rollback de la migració de Hits plana) conserven el seu nom.
update public.games set game_type = 'hitster-hits' where game_type = 'hitster-custom';

do $$
begin
  if to_regclass('public.hitster_music_tracks') is not null and to_regclass('public.hitster_hits_tracks') is null then
    alter table public.hitster_music_tracks rename to hitster_hits_tracks;
  end if;
  if to_regclass('public.hitster_music_tracks_active_idx') is not null then
    alter index public.hitster_music_tracks_active_idx rename to hitster_hits_tracks_active_idx;
  end if;
  if to_regclass('public.hitster_music_tracks_year_idx') is not null then
    alter index public.hitster_music_tracks_year_idx rename to hitster_hits_tracks_year_idx;
  end if;
  if exists (
    select 1 from pg_trigger
    where tgrelid = to_regclass('public.hitster_hits_tracks') and tgname = 'hitster_music_tracks_set_updated_at'
  ) then
    alter trigger hitster_music_tracks_set_updated_at on public.hitster_hits_tracks rename to hitster_hits_tracks_set_updated_at;
  end if;
end $$;
