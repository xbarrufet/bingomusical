-- Correcció de la pista de Star Trek: The Original Series.
update public.hitster_soundtracks
set spotify_id = '1LaQ3RGV5wfIGEAsdUlkWA'
where media_type = 'series'
  and title = 'Star Trek: The Original Series'
  and spotify_id = '6fVX8mF9ZqS1V8G2ZFCbLQ';
