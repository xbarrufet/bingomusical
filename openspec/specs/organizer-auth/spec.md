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

### Requirement: Login només amb Google
L'accés d'organitzador SHALL fer-se únicament amb Google OAuth via Supabase Auth. El botó de login de la pantalla d'inici SHALL mostrar el logo de Google i el text "Login amb Google", i en prémer-lo SHALL iniciar directament el flux OAuth, sense formularis intermedis.

#### Scenario: Botó de login
- **WHEN** l'usuari no té sessió i veu la pantalla d'inici
- **THEN** el botó principal mostra el logo de Google i el text "Login amb Google"

#### Scenario: Inici directe de l'OAuth
- **WHEN** l'usuari prem el botó de login
- **THEN** el navegador és redirigit a Google sense mostrar cap formulari ni panell intermedi

#### Scenario: Sense formulari de correu
- **WHEN** l'usuari no té sessió
- **THEN** la pantalla d'inici no mostra cap camp de correu ni de contrasenya, ni botons "Entrar" o "Crear compte"

#### Scenario: Google no configurat
- **WHEN** Supabase Auth no està configurat i l'usuari prem el botó
- **THEN** es mostra un missatge d'error visible a la pantalla d'inici i no hi ha redirecció

#### Scenario: Retorn de Google
- **WHEN** Google retorna l'usuari a l'aplicació amb un token d'accés
- **THEN** la sessió es desa i es torna a la pantalla d'inici; si Spotify no està connectat, es mostra el pas de connexió a Spotify

#### Scenario: El login no crea partides
- **WHEN** l'usuari acaba el login amb Google
- **THEN** no es crea cap partida; només es crea en prémer "Nova Partida"

#### Scenario: Accés a Spotify sense sessió
- **WHEN** l'usuari sense sessió prem el botó de Spotify de la barra superior
- **THEN** s'inicia directament el login amb Google
