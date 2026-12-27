# Fase 3 — Preparació de Supabase

Aquesta fase deixa preparada la persistència, però conserva el repositori en memòria com a fallback perquè `npm start` continuï funcionant sense credencials.

## Configuració

Afegir a `config.env` local i a Vercel:

```text
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_<només-backend>
```

La `SUPABASE_SECRET_KEY` no pot anar al frontend ni al repositori. Supabase anomena ara les claus antigues `anon` i `service_role` com a `publishable` i `secret`; el codi encara accepta els noms antics per compatibilitat.

## Migració

Executar `supabase/migrations/202612270001_initial.sql` des del SQL Editor de Supabase. La migració crea organitzadors, connexions Spotify, grups, participants, partides, cartrons, extraccions i marques, amb RLS activat.

La connexió de l’aplicació encara no substitueix automàticament els `Map()` de l’MVP. La fase 4 consolida el model amb `supabase/migrations/202612270002_phase4_data_model.sql`; la migració dels repositoris i la persistència entre invocacions corresponen a la fase 5.
