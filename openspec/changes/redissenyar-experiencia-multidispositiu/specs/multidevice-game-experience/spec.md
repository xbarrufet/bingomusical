# Spec Delta

## Purpose

Defineix una experiència coherent entre el panell de l’organitzador, el mòbil del jugador i la pantalla TV, fent que cada rol entengui què passa, què ha de fer i quin és el resultat de la seva acció durant una partida en directe.

## ADDED Requirements

### Requirement: Cada superfície prioritza una acció principal
La interfície SHALL mostrar una acció principal contextual per a l’estat actual i SHALL separar visualment les accions secundàries o destructives.

#### Scenario: Organitzador prepara una partida
- **WHEN** l’organitzador és al wizard o al lobby
- **THEN** veu una única acció de continuació o inici clarament destacada, mentre les opcions de configuració i tancament queden en segon pla

#### Scenario: Jugador entra a una sala
- **WHEN** el jugador obre la vista d’entrada
- **THEN** la pantalla prioritza escanejar el QR o introduir el codi, després el nom i finalment l’acció d’entrar

#### Scenario: TV mostra una partida
- **WHEN** la TV està al lobby o en joc
- **THEN** la informació de la partida ocupa la zona principal i els controls només apareixen com a controls de TV vinculada o en una barra diferenciada

### Requirement: Els estats de partida són visibles i consistents
Les tres superfícies SHALL mostrar l’estat actual amb text comprensible i SHALL distingir com a mínim preparant, esperant jugadors, en joc, pausada, resposta/revelació, reconectant i finalitzada.

#### Scenario: La partida està esperant
- **WHEN** encara no es pot començar a jugar
- **THEN** l’organitzador, el jugador i la TV veuen una instrucció d’espera específica i no una pantalla buida o un botó sense context

#### Scenario: La connexió es perd
- **WHEN** una superfície no pot actualitzar l’estat de la partida
- **THEN** mostra un indicador de reconexió, conserva la informació ja disponible i ofereix una recuperació sense perdre la sessió local

#### Scenario: La partida acaba
- **WHEN** l’estat passa a finalitzat
- **THEN** totes les superfícies mostren el resultat final i una acció clara per sortir o tornar a l’inici

### Requirement: L’entrada al joc confirma el progrés del jugador
La vista del jugador SHALL confirmar cada pas de l’entrada: sala identificada, nom validat, jugador registrat i espera de l’inici.

#### Scenario: QR de sala vàlid
- **WHEN** el jugador obre un QR o enllaç amb una sala vàlida
- **THEN** el codi queda identificat i només es demana la informació que falta

#### Scenario: Error d’entrada
- **WHEN** el codi és invàlid, el nom està duplicat o la petició falla
- **THEN** es mostra un missatge proper al camp afectat, es manté el formulari i es pot corregir sense reiniciar el flux

#### Scenario: Jugador registrat
- **WHEN** el servidor confirma la incorporació
- **THEN** el jugador veu el seu nom, l’estat de connexió i una instrucció explícita sobre què ha de fer mentre espera

### Requirement: El cartró prioritza la cançó actual i el marcatge
La pantalla del jugador SHALL mantenir visible la cançó o número actual, SHALL diferenciar clarament caselles marcades, no marcades i lliures, i SHALL permetre marcar amb un objectiu tàctil mínim de 44 CSS px.

#### Scenario: Sona una cançó
- **WHEN** l’organitzador extreu una cançó
- **THEN** el mòbil mostra la cançó actual abans o al mateix nivell visual que el cartró i indica si la casella corresponent està marcada

#### Scenario: El jugador marca una casella
- **WHEN** el jugador toca una casella vàlida
- **THEN** la casella canvia d’estat de forma immediata, amb feedback visual i accessible, sense desplaçar el cartró

### Requirement: El lobby de TV és llegible a distància
La TV SHALL mostrar el codi i el QR de la sala amb contrast alt, instrucció curta i recompte de participants, i SHALL reservar una zona estable per a l’estat de la partida.

#### Scenario: TV sense jugadors
- **WHEN** la sala està creada i encara no hi ha participants
- **THEN** la TV mostra què s’ha d’escanejar, el codi de sala i que encara no hi ha jugadors connectats

#### Scenario: Jugadors s’uneixen
- **WHEN** un jugador entra a la sala
- **THEN** el recompte i la llista de jugadors s’actualitzen sense moure el QR ni la instrucció principal

### Requirement: Els controls de l’organitzador donen feedback d’acció
El panell de l’organitzador SHALL desactivar temporalment una acció en curs, indicar-ne el resultat i mostrar un error recuperable si la mutació falla.

#### Scenario: S’inicia o s’extreu una cançó
- **WHEN** l’organitzador activa un control de partida
- **THEN** el control mostra un estat de càrrega, evita dobles activacions i després reflecteix l’estat resultant

#### Scenario: Acció rebutjada
- **WHEN** el servidor rebutja una acció
- **THEN** el panell torna a habilitar el control, explica el problema en llenguatge d’usuari i conserva la resta de la partida

### Requirement: L’experiència és accessible en els tres rols
Les superfícies SHALL mantenir contrast suficient, focus visible, noms accessibles per als controls, missatges de canvi d’estat anunciables i no SHALL dependre només del color per comunicar l’estat.

#### Scenario: Navegació per teclat o comandament
- **WHEN** l’usuari navega per una pantalla d’administració o TV sense tocar-la
- **THEN** el focus segueix un ordre lògic, és visible i cada control mostra el seu nom i estat

#### Scenario: Estat comunicat per color
- **WHEN** una casella, jugador o resposta canvia d’estat
- **THEN** també apareix text, icona o patró que permet entendre’l sense distingir colors
