# Proposal

## Why

Ara l'organitzador només pot entrar amb Google. Cal oferir també l'accés amb correu i contrasenya perquè qui no vulgui o no pugui usar Google pugui crear-se un compte i entrar, des d'ordinador i des del mòbil.

## What Changes

- Afegir a la pantalla d'inici un botó "Login" a l'esquerra del botó "Login amb Google".
- El botó "Login" obre un diàleg modal amb camps de correu i contrasenya i els botons "Cancel·la", "Sign up" i "OK".
- "OK" inicia sessió amb correu i contrasenya; "Sign up" crea un usuari nou amb correu i contrasenya.
- El diàleg i els botons són utilitzables en pantalles d'ordinador i de mòbil (responsive, tàctil).
- **BREAKING**: deixa de ser cert que l'accés sigui "només amb Google" i que la pantalla d'inici no mostri cap camp de correu/contrasenya (els camps només apareixen dins el modal).

## Capabilities

### New Capabilities

### Modified Capabilities
- `organizer-auth`: el requisit "Login només amb Google" passa a admetre també login i alta amb correu i contrasenya mitjançant un modal.

## Impact

- Frontend: [public/app.js](public/app.js) (pantalla d'inici, modal, crida a Supabase Auth) i [public/styles.css](public/styles.css) (estils del modal i de la fila de botons, responsive).
- Backend: cap canvi previst; `/api/auth/config` i la validació per Bearer token ja serveixen per a sessions de Supabase.
- Supabase: el provider Email ha d'estar activat; si hi ha confirmació de correu, l'alta no inicia sessió fins confirmar.
- Documentació: [docs/fase-6-autenticacio.md](docs/fase-6-autenticacio.md).
