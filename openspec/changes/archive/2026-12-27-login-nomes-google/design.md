# Design

## Context
`home()` mostra el botó `#home-action` ("Login" sense sessió) que obre un panell (`#login-step`) amb el formulari de correu i un botó secundari de Google. `signInWithGoogle()` ja fa l'OAuth implícit amb Supabase i `restoreOAuthSession()` desa el token en tornar. `pending-login-flow` (sessionStorage) ja continua el flux després del retorn.

## Decisions
- **Botó únic**: `#home-action` sense sessió passa a contenir un SVG inline del logo de Google i "Login amb Google". Sense recurs extern ni fitxer nou. Segueix les pautes de marca de Google (logo en quatre colors sobre fons clar).
- **Crida directa**: el handler de `#home-action` i de `#spotify-top` sense sessió fixa `pending-login-flow` i crida `signInWithGoogle()`, sense `setStep('login')`.
- **Errors**: un `<small id="home-auth-status">` sota el botó mostra el missatge si `signInWithGoogle()` falla (p. ex. Supabase no configurat).
- **Panell de login**: `#login-step` només es renderitza amb sessió activa (nom + "Tancar sessió"). S'eliminen el formulari, el handler `submit` i `#google-auth`. `setStep('login')` deixa de tenir ús.
- **Backend**: s'eliminen les rutes `login` i `signup` de `server/routes/auth.js`; es conserven `config` i `me`. Assumpció: es retiren també al servidor perquè Google sigui realment l'únic mètode. Si es vol mantenir l'API per compatibilitat, n'hi ha prou de no fer la tasca 2.1.

- **Retorn del login**: `pending-login-flow` només decideix si cal mostrar el pas de Spotify; ja no crida `createLobby()`.

## Risks
- Comptes existents de correu/contrasenya queden sense accés (si l'adreça coincideix amb un compte Google, Supabase pot enllaçar-los segons la configuració del projecte).
- Cal verificar que el proveïdor Google i la URL de redirecció (`/` i `/admin/mobile`) estiguin permesos a Supabase.
