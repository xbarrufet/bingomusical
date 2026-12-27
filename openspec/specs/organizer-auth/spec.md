# organizer-auth Specification

## Purpose

Autenticació de l’organitzador mitjançant Supabase Auth i protecció dels endpoints que només ell pot usar.

## Requirements

### Requirement: Configuració pública d’autenticació
El sistema SHALL exposar a `GET /api/auth/config` si Supabase Auth està configurat, juntament amb la URL i la clau publicable necessàries al client.

#### Scenario: Supabase configurat
- **WHEN** `SUPABASE_URL` i la clau publicable estan definides
- **THEN** la resposta indica `configured: true` i inclou `url` i `publishableKey`

#### Scenario: Supabase no configurat
- **WHEN** falta la URL o la clau publicable
- **THEN** la resposta indica `configured: false`

### Requirement: Login i registre amb correu i contrasenya
El sistema SHALL oferir `POST /api/auth/login` i `POST /api/auth/signup` que deleguen a Supabase Auth i retornen la seva resposta en cas d’èxit.

#### Scenario: Credencials correctes
- **WHEN** s’envien un correu i una contrasenya vàlids
- **THEN** el sistema respon 200 amb la sessió retornada per Supabase

#### Scenario: Falten dades
- **WHEN** falta el correu o la contrasenya
- **THEN** el sistema respon 400 amb un missatge que demana ambdós camps

#### Scenario: Supabase Auth no configurat
- **WHEN** es fa login o signup sense Supabase configurat
- **THEN** el sistema respon 503

#### Scenario: Error d’autenticació
- **WHEN** Supabase rebutja la petició
- **THEN** el sistema respon 400 si Supabase ha respost 400, o 502 en cas contrari, amb el missatge d’error disponible

### Requirement: Identificació de l’organitzador per Bearer token
El sistema SHALL identificar l’organitzador a partir de la capçalera `Authorization: Bearer <token>` validada amb Supabase, i SHALL crear o actualitzar el seu perfil a `organizers`.

#### Scenario: Token vàlid
- **WHEN** una petició porta un token vàlid
- **THEN** es considera autenticada i `GET /api/auth/me` retorna `authenticated: true` amb id, correu i nom visible

#### Scenario: Sense token o token invàlid
- **WHEN** no hi ha token, no és vàlid o Supabase no està configurat
- **THEN** `GET /api/auth/me` retorna `authenticated: false`

### Requirement: Endpoints d’organitzador protegits
Els endpoints de creació i control de partides, de Spotify i d’importació de playlists SHALL respondre 401 amb `code: organizer_auth_required` quan no hi ha organitzador autenticat.

#### Scenario: Petició sense sessió
- **WHEN** es crida un endpoint d’organitzador sense autenticar
- **THEN** el sistema respon 401 amb `code: organizer_auth_required`

### Requirement: Bypass d’autenticació només per a tests
El sistema SHALL acceptar un organitzador fictici només quan `NODE_ENV=test` i `BINGO_TEST_AUTH_BYPASS=1`.

#### Scenario: Entorn de producció
- **WHEN** `NODE_ENV` no és `test`
- **THEN** el bypass no s’aplica encara que `BINGO_TEST_AUTH_BYPASS` estigui definit
