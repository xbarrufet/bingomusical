# Fase 4 — Model de dades

Aquesta fase consolida el model de Supabase que utilitzaran les Functions. No
substitueix encara els `Map()` de l'MVP; aquesta migració correspon a la fase 5.

## Entitats

```text
organizers 1──1 spotify_connections
organizers 1──N groups 1──N participants
groups 1──N games 1──N cards
games 1──N draws
games 1──N marks N──1 participants
```

Les cançons i les dades del cartró es guarden com a snapshots JSON. Per tant,
una partida no canvia si més endavant canvia la playlist d'origen.

## Invariants

- `groups.status` només pot ser `lobby`, `selecting`, `playing` o `finished`.
- `games.status` només pot ser `playing` o `finished`.
- Un jugador té un únic nom dins d'una sala.
- Una partida no pot extreure dues vegades el mateix número de playlist.
- Un cartró és únic per combinació `game_id` + `participant_id`.
- Les marques són idempotents per `game_id` + `participant_id` + `cell_id`.
- Els participants entren amb token a través del backend; no s'exposa cap token
  en clar a Supabase.

## Aplicació i comprovació

1. Executa la migració inicial i aquesta migració des de l'SQL Editor de
   Supabase.
2. Comprova les vuit taules amb `npm run test:supabase`.
3. Revisa que les claus secretes només siguin a `config.env` local o a les
   variables de backend de Vercel.

Els índexs i les polítiques ja queden preparats per a la migració dels
repositoris de grups i partides de la fase 5. La migració següent afegeix els
dos camps d'estat que necessiten les partides persistents.
