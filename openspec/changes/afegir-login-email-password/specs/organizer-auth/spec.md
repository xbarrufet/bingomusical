# Spec Delta

## MODIFIED Requirements

### Requirement: Login només amb Google
L'accés d'organitzador SHALL poder fer-se amb Google OAuth o amb correu i contrasenya, ambdós via Supabase Auth. La pantalla d'inici SHALL mostrar dos botons de login en una mateixa fila: "Login" (correu i contrasenya) a l'esquerra i "Login amb Google" (amb el logo de Google) a la dreta. El botó "Login amb Google" SHALL iniciar directament el flux OAuth, sense formularis intermedis.

#### Scenario: Botó de login
- **WHEN** l'usuari no té sessió i veu la pantalla d'inici
- **THEN** veu el botó "Login" a l'esquerra del botó "Login amb Google"

#### Scenario: Inici directe de l'OAuth
- **WHEN** l'usuari prem el botó "Login amb Google"
- **THEN** el navegador és redirigit a Google sense mostrar cap formulari ni panell intermedi

#### Scenario: Sense formulari de correu
- **WHEN** l'usuari no té sessió i el modal és tancat
- **THEN** la pantalla d'inici no mostra cap camp de correu ni de contrasenya

#### Scenario: Google no configurat
- **WHEN** Supabase Auth no està configurat i l'usuari prem "Login amb Google"
- **THEN** es mostra un missatge d'error visible a la pantalla d'inici i no hi ha redirecció

#### Scenario: Retorn de Google
- **WHEN** Google retorna l'usuari a l'aplicació amb un token d'accés
- **THEN** la sessió es desa i es torna a la pantalla d'inici; si Spotify no està connectat, es mostra el pas de connexió a Spotify

#### Scenario: El login no crea partides
- **WHEN** l'usuari acaba qualsevol login
- **THEN** no es crea cap partida; només es crea en prémer "Nova Partida"

#### Scenario: Accés a Spotify sense sessió
- **WHEN** l'usuari sense sessió prem el botó de Spotify de la barra superior
- **THEN** s'inicia directament el login amb Google

## ADDED Requirements

### Requirement: Modal de login amb correu i contrasenya
En prémer "Login", el sistema SHALL obrir un diàleg modal amb un camp de correu, un camp de contrasenya i els botons "Cancel·la", "Sign up" i "OK". El modal SHALL ser utilitzable en ordinador i en mòbil: ocupar l'amplada disponible sense desbordar la pantalla, amb camps i botons de mida tàctil, i tancar-se amb "Cancel·la" o amb la tecla Escape.

#### Scenario: Obertura del modal
- **WHEN** l'usuari sense sessió prem "Login"
- **THEN** s'obre el modal amb els camps de correu i contrasenya i els botons "Cancel·la", "Sign up" i "OK"

#### Scenario: Cancel·lació
- **WHEN** l'usuari prem "Cancel·la" o Escape
- **THEN** el modal es tanca, els camps s'esborren i no es fa cap petició d'autenticació

#### Scenario: Ús en mòbil
- **WHEN** el modal s'obre en una pantalla estreta (mòbil)
- **THEN** el contingut cap a l'amplada de la pantalla, sense scroll horitzontal, i els botons es poden prémer amb el dit

### Requirement: Login amb correu i contrasenya
En prémer "OK" (o Enter als camps), el sistema SHALL iniciar sessió amb el correu i la contrasenya indicats via Supabase Auth.

#### Scenario: Credencials correctes
- **WHEN** l'usuari introdueix un correu i contrasenya vàlids i prem "OK"
- **THEN** el modal es tanca, la sessió es desa i es torna a la pantalla d'inici; si Spotify no està connectat, es mostra el pas de connexió a Spotify

#### Scenario: Credencials incorrectes
- **WHEN** Supabase rebutja les credencials
- **THEN** el modal roman obert i mostra un missatge d'error visible, sense esborrar el correu

#### Scenario: Camps buits
- **WHEN** el correu o la contrasenya estan buits en prémer "OK" o "Sign up"
- **THEN** no es fa cap petició i es mostra un missatge que indica que cal omplir els dos camps

#### Scenario: Auth no configurat
- **WHEN** Supabase Auth no està configurat
- **THEN** el modal mostra un missatge d'error i no s'intenta cap autenticació

### Requirement: Alta d'usuari amb correu i contrasenya
En prémer "Sign up", el sistema SHALL crear un usuari nou amb el correu i la contrasenya indicats via Supabase Auth.

#### Scenario: Alta correcta amb sessió immediata
- **WHEN** l'alta es completa i Supabase retorna una sessió
- **THEN** l'usuari queda autenticat, el modal es tanca i es torna a la pantalla d'inici

#### Scenario: Alta pendent de confirmació
- **WHEN** l'alta es completa però Supabase requereix confirmar el correu
- **THEN** el modal roman obert i informa que cal confirmar el correu abans d'entrar

#### Scenario: Alta rebutjada
- **WHEN** Supabase rebutja l'alta (correu ja registrat, contrasenya feble o correu invàlid)
- **THEN** el modal mostra el motiu de l'error i no inicia sessió
