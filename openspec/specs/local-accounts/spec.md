# local-accounts Specification

## Purpose

Comptes d'usuari del mode local: registre, login i sessions amb contrasenya pròpia, alta oberta o tancada, protecció de contrasenyes i de la força bruta, i propietat de les partides per usuari.

## Requirements

### Requirement: Registre d'usuaris al mode local
En mode local el sistema SHALL permetre registrar un usuari amb un nom d'usuari i una contrasenya mitjançant `POST /api/auth/register`. El nom d'usuari SHALL ser únic sense distingir majúscules. La contrasenya SHALL tenir almenys 8 caràcters. Un registre correcte SHALL iniciar sessió i retornar un token de sessió.

#### Scenario: Registre correcte
- **WHEN** es registra un nom d'usuari lliure amb una contrasenya de 8 o més caràcters
- **THEN** es crea l'usuari i la resposta inclou un token de sessió

#### Scenario: Nom ja existent
- **WHEN** es registra un nom d'usuari ja existent, encara que amb altres majúscules
- **THEN** la resposta és un error 409 i no es crea cap usuari

#### Scenario: Contrasenya curta
- **WHEN** es registra un usuari amb una contrasenya de menys de 8 caràcters
- **THEN** la resposta és un error 400 que indica la longitud mínima

### Requirement: Alta controlada per BINGO_ALLOW_SIGNUP
El registre SHALL estar permès per defecte. Quan `BINGO_ALLOW_SIGNUP` valgui `0` o `false`, `POST /api/auth/register` SHALL respondre 403 i `GET /api/auth/config` SHALL indicar que l'alta està tancada, i el client SHALL amagar l'opció de registre.

#### Scenario: Alta oberta per defecte
- **WHEN** `BINGO_ALLOW_SIGNUP` no està definida
- **THEN** es poden registrar usuaris nous

#### Scenario: Alta tancada
- **WHEN** `BINGO_ALLOW_SIGNUP=0` i es crida `POST /api/auth/register`
- **THEN** la resposta és 403 i no es crea cap usuari

#### Scenario: Login amb l'alta tancada
- **WHEN** l'alta està tancada i un usuari existent fa login
- **THEN** el login funciona amb normalitat

### Requirement: Login i sessions al mode local
`POST /api/auth/login` SHALL validar el nom d'usuari i la contrasenya i retornar un token de sessió opac que el client envia com a `Authorization: Bearer`. El servidor SHALL desar només el hash del token, amb data de caducitat, i SHALL rebutjar tokens desconeguts o caducats. `POST /api/auth/logout` SHALL invalidar la sessió i `GET /api/auth/me` SHALL retornar l'usuari de la sessió.

#### Scenario: Login correcte
- **WHEN** es fa login amb credencials correctes
- **THEN** la resposta inclou un token que, enviat com a Bearer, identifica l'usuari a `GET /api/auth/me`

#### Scenario: Credencials incorrectes
- **WHEN** el nom d'usuari no existeix o la contrasenya és incorrecta
- **THEN** la resposta és 401 amb el mateix missatge en tots dos casos

#### Scenario: Sessió tancada
- **WHEN** es fa logout i es reutilitza el token
- **THEN** el servidor el tracta com a no autenticat

#### Scenario: Sessió caducada
- **WHEN** es fa servir un token passada la seva caducitat
- **THEN** el servidor el tracta com a no autenticat

### Requirement: Contrasenyes i tokens protegits
El sistema SHALL desar les contrasenyes només com a hash amb sal (`scrypt`) i SHALL NOT retornar ni registrar mai contrasenyes, hashes ni tokens de sessió diferents del que es lliura en fer login o registre.

#### Scenario: Cap secret a les respostes
- **WHEN** es consulta qualsevol endpoint d'autenticació
- **THEN** cap resposta conté la contrasenya ni el seu hash

### Requirement: Límit d'intents de login
El sistema SHALL limitar els intents fallits de login per nom d'usuari i adreça: després de 5 intents fallits consecutius en 15 minuts SHALL respondre 429 fins que passi la finestra.

#### Scenario: Massa intents
- **WHEN** es fan 5 logins fallits seguits d'un sisè intent
- **THEN** el sisè rep 429 encara que la contrasenya sigui correcta

### Requirement: Endpoints d'organitzador protegits al mode local
En mode local els endpoints d'organitzador (creació i control de partides, Spotify, playlists) SHALL requerir una sessió vàlida i respondre 401 amb `organizer_auth_required` en cas contrari. L'organitzador d'una partida SHALL ser l'usuari que l'ha creat; un altre usuari SHALL NOT poder controlar-la ni veure-la als seus llistats de partides obertes.

#### Scenario: Sense sessió
- **WHEN** es crea una partida al mode local sense capçalera d'autenticació
- **THEN** la resposta és 401 amb `organizer_auth_required`

#### Scenario: Partida d'un altre usuari
- **WHEN** un usuari intenta controlar la partida d'un altre
- **THEN** la petició es rebutja amb 403

#### Scenario: Els jugadors continuen sense compte
- **WHEN** un jugador entra a una partida
- **THEN** s'identifica només amb el seu nom i el seu token de jugador
