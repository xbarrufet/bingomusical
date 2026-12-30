## ADDED Requirements

### Requirement: Autovinculació d'una pestanya SmartTV llençada des del panell
Quan `/smarttv?autopair=1` s'obre des del panell d'administració de la mateixa aplicació (mateix origen, amb `window.opener`), la pestanya SHALL crear la seva sessió de TV i enviar el codi de vinculació a l'opener, i l'opener SHALL vincular-lo a la partida actual amb la mateixa operació que la vinculació manual. L'opener NOMÉS SHALL acceptar el missatge si prové de la finestra que ha obert i del mateix origen.

#### Scenario: Autovinculació correcta
- **WHEN** l'organitzador prem «Llençar SmartTV» al panell d'una partida
- **THEN** s'obre una pestanya `/smarttv?autopair=1`, el panell hi vincula la partida i la pestanya mostra la vista d'aquella partida amb els controls

#### Scenario: Sense opener o error de vinculació
- **WHEN** `/smarttv?autopair=1` s'obre sense opener, o la vinculació automàtica falla
- **THEN** la pestanya mostra el codi de vinculació normal i es pot vincular amb «Vincular TV»

#### Scenario: Missatge d'una altra font
- **WHEN** l'opener rep un missatge amb codi d'un origen o d'una finestra que no és la que ha obert
- **THEN** l'ignora i no vincula res

### Requirement: La pestanya autovinculada no trepitja una altra vinculació
La pestanya oberta amb `autopair` SHALL guardar la seva sessió a `sessionStorage` i NO SHALL reutilitzar ni sobreescriure la vinculació guardada a `localStorage` per una altra TV del mateix navegador.

#### Scenario: Una TV vinculada al mateix navegador
- **WHEN** hi ha una vinculació anterior guardada a `localStorage` i s'obre una pestanya `autopair`
- **THEN** la pestanya crea una sessió nova a `sessionStorage` i la vinculació anterior no es modifica
