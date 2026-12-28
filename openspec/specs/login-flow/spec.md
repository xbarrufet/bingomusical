# login-flow Specification

## Purpose

El flux de login guia l’organitzador de manera seqüencial des de la validació del compte de Bingo Musical fins a la connexió amb Spotify necessària per iniciar una partida.

## Requirements

### Requirement: El botó Login obre el formulari d’autenticació
Quan un usuari no autenticat activa `Login`, el sistema SHALL mostrar un formulari amb camp d’usuari o correu, camp de contrasenya, acció de login normal i opció `Continuar amb Google`.

#### Scenario: Obrir login normal
- **WHEN** l’usuari no autenticat prem `Login`
- **THEN** es mostra el formulari d’usuari/contrasenya i l’opció de Google, i la portada deixa de mostrar només l’acció inicial

#### Scenario: Enviar credencials vàlides
- **WHEN** l’usuari envia un usuari/correu i una contrasenya vàlids
- **THEN** el sistema crea la sessió i passa al pas de connexió amb Spotify sense demanar encara dades de Spotify al mateix formulari

### Requirement: El login amb Google forma part del primer pas
El formulari d’autenticació SHALL permetre iniciar el flux OAuth de Google mitjançant una acció `Continuar amb Google` independent del formulari de contrasenya.

#### Scenario: Iniciar Google
- **WHEN** l’usuari prem `Continuar amb Google`
- **THEN** el sistema inicia el flux Google existent i, quan torna amb una sessió vàlida, mostra el pas de Spotify

#### Scenario: Error d’autenticació Google
- **WHEN** Google no pot completar l’autenticació
- **THEN** el formulari continua visible i mostra un missatge d’error recuperable sense marcar l’usuari com a autenticat

### Requirement: Les credencials incorrectes no avancen el flux
El sistema SHALL mantenir el formulari de login visible quan l’autenticació normal falla i SHALL mostrar el missatge retornat pel servidor de manera segura.

#### Scenario: Login rebutjat
- **WHEN** `/api/auth/login` rebutja les credencials
- **THEN** l’usuari continua al pas de login, no es mostra el pas de Spotify i pot tornar a enviar el formulari

### Requirement: La connexió amb Spotify és el segon pas
Després d’una autenticació correcta, el sistema SHALL mostrar una acció específica per connectar Spotify i SHALL mantenir l’usuari en aquest pas fins que Spotify estigui connectat o l’usuari torni enrere.

#### Scenario: Sessió validada sense Spotify
- **WHEN** `/api/auth/me` confirma la sessió i `/api/spotify/status` indica `authenticated: false`
- **THEN** es mostra el missatge de connexió amb Spotify i una acció per iniciar el flux OAuth de Spotify

#### Scenario: Spotify connectat correctament
- **WHEN** el callback de Spotify torna amb connexió correcta
- **THEN** el sistema actualitza l’estat a Spotify connectat i mostra `Nova Partida` com a acció principal

### Requirement: Una connexió Spotify existent permet continuar
El sistema SHALL detectar una connexió Spotify existent per a l’usuari autenticat i SHALL ometre la petició de connexió repetida.

#### Scenario: Usuari autenticat i Spotify ja connectat
- **WHEN** l’usuari inicia sessió i `/api/spotify/status` retorna `authenticated: true`
- **THEN** el sistema mostra directament `Nova Partida` i no mostra el pas pendent de connexió amb Spotify
