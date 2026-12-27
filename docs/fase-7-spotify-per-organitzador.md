# Fase 7 — Spotify per organitzador

Spotify ja no utilitza una sessió global del procés. Cada connexió queda
associada a l’usuari autenticat de Supabase.

## Flux

1. L’organitzador inicia sessió.
2. `GET /api/spotify/login` crea un `state` signat amb l’identificador de
   l’organitzador.
3. Spotify torna a `/api/spotify/callback`.
4. El `refresh_token` es xifra amb AES-256-GCM i es guarda a
   `spotify_connections`.
5. Cada petició refresca el token del seu propi organitzador i mai retorna el
   `refresh_token` al navegador.

L’estat OAuth caduca al cap de deu minuts i es valida amb una signatura HMAC.
Els access tokens només es mantenen en memòria del procés i estan indexats per
`organizer_id`.

## Configuració

Registra aquesta Redirect URI a Spotify:

```text
http://127.0.0.1:3000/api/spotify/callback
```

Configura també `SPOTIFY_TOKEN_ENCRYPTION_KEY` amb una clau estable i aleatòria.
Si no existeix, el backend deriva una clau de la secret key de Supabase per
facilitar el desenvolupament local; en producció és recomanable declarar-la
explícitament a Vercel.
