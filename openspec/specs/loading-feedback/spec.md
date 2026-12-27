# loading-feedback Specification

## Purpose

L'organitzador veu feedback visual clar mentre el sistema crea la partida i carrega les playlists de Spotify, de manera que sap que l'aplicació està treballant.

## Requirements

### Requirement: Indicador de càrrega en crear una partida
En prémer "Nova Partida", el sistema SHALL mostrar immediatament un indicador de càrrega amb el text "Carregant dades de Spotify..." que cobreixi la pantalla i bloquegi més interaccions fins que la pantalla de selecció de playlists estigui visible.

#### Scenario: Creació de partida en curs
- **WHEN** l'organitzador prem "Nova Partida" amb sessió i Spotify connectats
- **THEN** es mostra l'indicador de càrrega abans que acabi la petició de creació i el botó no es pot tornar a activar

#### Scenario: Navegació a la selecció de playlists
- **WHEN** la partida s'ha creat i es carrega la pantalla de selecció de playlists
- **THEN** l'indicador continua visible mentre es carreguen la partida i les playlists, i desapareix quan la llista de playlists s'ha renderitzat

### Requirement: L'indicador desapareix en cas d'error
Si la creació de la partida o la càrrega de playlists falla, el sistema SHALL retirar l'indicador de càrrega i mostrar el missatge d'error.

#### Scenario: Error en crear la partida
- **WHEN** la petició de creació de partida retorna un error
- **THEN** l'indicador desapareix, es mostra l'error i el botó "Nova Partida" torna a estar disponible

#### Scenario: Error en carregar les playlists
- **WHEN** la petició de playlists falla a la pantalla de selecció
- **THEN** l'indicador desapareix i es mostra el missatge de playlists no carregades

### Requirement: L'indicador funciona en tots els dispositius d'administració
L'indicador de càrrega SHALL mostrar-se i comportar-se igual a l'administració d'escriptori i a l'administració mòbil (incloent-hi la PWA instal·lada), i SHALL ser llegible i ocupar tota la pantalla sense desbordament horitzontal en pantalles estretes.

#### Scenario: Nova partida des del mòbil
- **WHEN** l'organitzador prem "Nova Partida" des de l'administració mòbil, on no s'obre cap finestra de pantalla
- **THEN** es mostra l'indicador de càrrega durant la creació de la partida i la càrrega de playlists, igual que a l'escriptori

#### Scenario: Pantalla estreta o amb osques
- **WHEN** l'indicador es visualitza en una pantalla de 760px d'amplada o menys, o en un dispositiu amb àrees segures (notch)
- **THEN** el spinner i el text queden centrats, sense tallar-se ni provocar scroll horitzontal
