# Spec Delta

## Purpose

Proporciona un catàleg persistent de música Hitster agrupat en blocs seleccionables, amb importació segura dels JSON existents i dades suficients per validar les preguntes Basic i Expert.

## ADDED Requirements

### Requirement: Blocs musicals persistents
El sistema SHALL conservar els blocs musicals com a entitats actives seleccionables i SHALL mantenir el seu nom separat de les cançons que contenen.

#### Scenario: Crear un bloc des de JSON
- **WHEN** s’importa un JSON amb `Hitster_bloque: "Temazos"`
- **THEN** el sistema crea o reutilitza el bloc «Temazos» i associa-hi les cançons importades

#### Scenario: Llistat de blocs
- **WHEN** un organitzador consulta els blocs musicals
- **THEN** rep els blocs actius amb el seu nom i el nombre de cançons actives

### Requirement: Entrades musicals normalitzades
Cada cançó musical SHALL conservar l’identificador Spotify, el títol, l’intèrpret, el tipus d’intèrpret, l’any de publicació i les metadades MusicBrainz disponibles.

#### Scenario: Entrada vàlida
- **WHEN** una cançó conté `spotify_id`, `cancion`, `nombre`, `tipo` i `anio_publicacion`
- **THEN** queda disponible com una entrada musical normalitzada amb el bloc corresponent

#### Scenario: Metadades opcionals
- **WHEN** una cançó no té `musicbrainz_id`, `estado`, `confianza` o `fuente`
- **THEN** s’importa sense inventar aquests valors i conserva nuls o valors absents segons el contracte

### Requirement: Importació del format Hitster musical
La importació SHALL acceptar un objecte amb `Hitster_bloque` i `canciones`, validar tot el lot abans d’escriure i informar de l’índex de qualsevol entrada invàlida.

#### Scenario: Importació correcta
- **WHEN** l’organitzador importa un JSON vàlid de «Bingo Español»
- **THEN** el sistema crea el bloc, importa totes les cançons i retorna el recompte importat

#### Scenario: Camp obligatori absent
- **WHEN** una cançó no té `spotify_id`, títol, intèrpret, tipus o any
- **THEN** la importació és rebutjada amb un error identificable i no insereix cap cançó del lot

#### Scenario: Spotify duplicat al lot
- **WHEN** dues cançons del mateix lot tenen el mateix `spotify_id`
- **THEN** la importació és rebutjada de forma atòmica i identifica el conflicte

### Requirement: Unicitat i reutilització de cançons
El catàleg SHALL impedir duplicats del mateix `spotify_id` dins d’un bloc i SHALL permetre conservar la mateixa cançó en blocs diferents si el JSON ho requereix.

#### Scenario: Duplicat dins del mateix bloc
- **WHEN** s’intenta importar una cançó ja existent al mateix bloc
- **THEN** el sistema retorna un conflicte i no crea una segona entrada

#### Scenario: Cançó en dos blocs
- **WHEN** el mateix `spotify_id` apareix en dos blocs diferents
- **THEN** cada associació de bloc es conserva sense barrejar els catàlegs

### Requirement: Administració protegida del catàleg musical
Les operacions de consulta, importació, activació i desactivació del catàleg SHALL requerir autenticació d’organitzador.

#### Scenario: Organitzador autenticat
- **WHEN** un organitzador consulta o importa el catàleg musical
- **THEN** l’operació s’executa i retorna dades normalitzades

#### Scenario: Petició sense autenticació
- **WHEN** un client no autenticat consulta o modifica el catàleg
- **THEN** rep 401 i no rep dades del catàleg

### Requirement: Desactivació reversible
El sistema SHALL permetre desactivar blocs i cançons sense eliminar-los físicament i SHALL excloure’ls de les seleccions actives per defecte.

#### Scenario: Bloc desactivat
- **WHEN** un organitzador desactiva un bloc
- **THEN** el bloc no apareix entre les opcions seleccionables però les seves dades es conserven

#### Scenario: Reactivació
- **WHEN** un organitzador reactiva un bloc o una cançó
- **THEN** torna a estar disponible per a consultes i partides noves
