# Spec Delta

## MODIFIED Requirements

### Requirement: El login amb Google forma part del primer pas
El formulari d'autenticació SHALL permetre iniciar el flux OAuth de Google mitjançant una acció `Continuar amb Google` independent del formulari de contrasenya. Mentre el flux s'inicia o es restaura després del retorn d'OAuth, el sistema SHALL mostrar un indicador de càrrega amb un missatge d'estat i SHALL bloquejar noves accions de login.

#### Scenario: Iniciar Google
- **WHEN** l'usuari prem `Continuar amb Google`
- **THEN** el sistema mostra immediatament feedback de càrrega, inicia el flux Google existent i, quan torna amb una sessió vàlida, mostra el pas de Spotify

#### Scenario: Retorn de Google en curs
- **WHEN** el navegador torna del proveïdor Google amb el token OAuth i l'aplicació encara està validant la sessió o carregant la portada
- **THEN** l'indicador de càrrega continua visible fins que la pantalla sigui interactiva i l'usuari no veu una pantalla aparentment bloquejada

#### Scenario: Error d’autenticació Google
- **WHEN** Google no pot completar l'autenticació o la restauració de sessió falla
- **THEN** el sistema retira l'indicador, el formulari continua visible, mostra un missatge d'error recuperable sense marcar l'usuari com a autenticat i permet tornar-ho a provar

### Requirement: Les credencials incorrectes no avancen el flux
El sistema SHALL mantenir el formulari de login visible quan l'autenticació normal falla i SHALL mostrar el missatge retornat pel servidor de manera segura. Mentre es valida un enviament, SHALL mostrar feedback de càrrega i impedir enviaments duplicats.

#### Scenario: Login rebutjat
- **WHEN** `/api/auth/login` rebutja les credencials
- **THEN** l'usuari continua al pas de login, l'indicador desapareix, no es mostra el pas de Spotify i pot tornar a enviar el formulari
