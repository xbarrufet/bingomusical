## ADDED Requirements

### Requirement: Esdeveniments de rebuig d'autenticació
El sistema SHALL registrar `auth.unauthorized` (401) i `auth.forbidden` (403) a nivell `warn` quan una petició d'organitzador es rebutja, i `auth.token_rejected` quan Supabase rebutja un token.

#### Scenario: Accés d'organitzador denegat
- **WHEN** una petició d'organitzador es rebutja per falta de sessió o de permisos sobre la partida
- **THEN** es registra `auth.unauthorized` (401) o `auth.forbidden` (403) a nivell `warn` amb `gameId` i, si es coneix, `organizerId`

#### Scenario: Token rebutjat
- **WHEN** Supabase rebutja el token d'una petició
- **THEN** es registra `auth.token_rejected` a nivell `warn`

## REMOVED Requirements

### Requirement: Esdeveniments d'autenticació
**Reason**: Els esdeveniments `auth.register`, `auth.login`, `auth.login_failed`, `auth.login_blocked` i `auth.logout` només existien al mode local, que s'elimina; el rebuig d'accés es cobreix al nou requisit «Esdeveniments de rebuig d'autenticació».
**Migration**: Els inicis de sessió els gestiona Supabase Auth; el servidor només registra els rebutjos d'accés.
