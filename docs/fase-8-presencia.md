# Fase 8 — Presència i polling

La primera versió de temps real manté el polling, però ara la presència dels
participants és persistent i es pot detectar després d’una nova invocació.

## Funcionament

- En unir-se, el participant rep un token de sessió aleatori.
- Només es guarda el hash del token a `participants.join_token_hash`.
- El mòbil envia `POST /api/games/:id/heartbeat` cada 10 segons.
- El backend actualitza `last_seen_at` només si el token és vàlid.
- Un participant es considera connectat durant 30 segons des de l’últim
  heartbeat.

Les pantalles d’administració i pantalla continuen consultant l’estat amb
polling. Supabase Realtime queda com una optimització posterior, quan el flux
persistent i la presència ja siguin estables.

## Activació

Executa `supabase/migrations/202612270004_phase8_presence.sql` al SQL Editor i
valida amb `npm run test:supabase`.
