## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Login i registre amb correu i contrasenya
**Reason**: Google passa a ser l'únic mètode d'accés d'organitzador.
**Migration**: Els organitzadors han d'entrar amb Google. `POST /api/auth/login` i `POST /api/auth/signup` deixen d'existir i responen 404.
