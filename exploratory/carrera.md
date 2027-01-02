# POC Carrera

## Arrencar una prova

1. Aplicar les migracions de Supabase del repositori, inclosa `202701020001_carrera_state.sql`.
2. Iniciar l’app i entrar amb un compte d’organitzador amb Spotify connectat.
3. Obrir `/admin/carrera`, triar una playlist i crear la sala.
4. Obrir l’enllaç `/player?room=<codi>` en diversos mòbils.
5. Iniciar la cursa des de la pantalla d’administrador.

Carrera queda fora del wizard de producció. La ruta `/admin/carrera` és l’entrada exploratòria del POC.

## Comportament provat

- El primer jugador que prem pausa la cançó i rep el torn.
- Els altres jugadors poden continuar prement mentre la cançó és pausada; els torns segueixen l’ordre de recepció del servidor.
- Una errada exclou el jugador d’aquella cançó i dona el torn al següent de la cua. Si no queda ningú, la cançó reprèn.
- Un encert suma 5 punts abans dels 10 segons, 3 punts dels 10 als 25 segons i 1 punt després. El temps d’adjudicació pausat no compta.
- Després d’un encert, l’administrador prem «Nova cançó».

## Comparació de latència

Obrir una segona pestanya d’administrador per la mateixa sala amb `?game=<codi>&polling=1`. La pestanya sense `polling=1` escolta Supabase Realtime; l’altra consulta cada 2,5 segons. Cada vista mostra el temps des que el servidor ha confirmat l’última transició fins que aquella vista l’ha detectat.

El POC necessita Supabase Realtime configurat per veure el canal en directe. Si no està disponible, el polling de seguretat manté les pantalles sincronitzades.
