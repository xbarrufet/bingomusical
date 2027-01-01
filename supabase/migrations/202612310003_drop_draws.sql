-- Neteja posterior a `202612310002_games_rounds.sql`: elimina la taula `draws`, ja substituïda per `games.rounds`.
-- NO es pot desfer. Aplicar-la només quan tot el codi desplegat ja usi `games.rounds`; el codi anterior
-- deixa de poder llegir ni desar partides sense aquesta taula.
-- Les files de `draws` no es migren: les partides obertes en el moment del canvi es perden.
drop table if exists public.draws;
