## ADDED Requirements

### Requirement: Lletra en desar una BSO nova
En desar una entrada BSO nova des de l'alta guiada, el sistema SHALL cercar la lletra de la cançó a LRCLIB i desar-la a `song_lyrics` amb la clau de Spotify de l'entrada. La cerca NO SHALL retardar ni fer fallar el desat de l'entrada.

#### Scenario: Entrada nova amb lletra
- **WHEN** l'organitzador desa una entrada BSO nova i LRCLIB té la lletra de la cançó
- **THEN** l'entrada es desa i la lletra queda a `song_lyrics` amb la clau de Spotify

#### Scenario: Cançó sense lletra
- **WHEN** l'organitzador desa una entrada BSO nova i LRCLIB no té la lletra
- **THEN** l'entrada es desa igualment i la cançó queda registrada com a sense lletra

#### Scenario: LRCLIB no respon
- **WHEN** LRCLIB falla o limita mentre es desa una entrada BSO nova
- **THEN** l'entrada es desa correctament i la resposta no porta cap error de lletra

### Requirement: Estat de la lletra a la llista de BSO
La llista del catàleg BSO de Settings SHALL mostrar per a cada entrada l'estat de la seva lletra (amb lletra, sincronitzada o en text pla; sense lletra; o pendent si no té registre) i SHALL permetre filtrar per aquest estat.

#### Scenario: Columna d'estat
- **WHEN** l'organitzador obre el catàleg BSO a Settings
- **THEN** cada fila mostra si la seva cançó té lletra, no en té o està pendent

#### Scenario: Filtre per estat
- **WHEN** l'organitzador filtra per «pendents»
- **THEN** la llista només mostra les entrades sense registre de lletra

### Requirement: Cerca manual de la lletra d'una BSO
Des de cada fila del catàleg BSO, l'organitzador SHALL poder obrir un panell que cerca candidats a LRCLIB per un títol i un artista editables, mostra cada candidat (títol, artista, àlbum, durada, si és sincronitzat) amb una vista prèvia de la lletra, i en deixa triar un.

#### Scenario: Cerca amb dades editables
- **WHEN** l'organitzador obre el panell d'una entrada
- **THEN** el títol i l'artista apareixen omplerts amb els de Spotify i es poden modificar abans de cercar

#### Scenario: Triar un candidat
- **WHEN** l'organitzador tria un candidat
- **THEN** la seva lletra es desa per a la cançó amb la clau de Spotify i l'estat de la fila passa a «amb lletra»

#### Scenario: LRCLIB no respon
- **WHEN** LRCLIB falla o limita durant la cerca manual
- **THEN** el panell mostra l'error i no modifica cap registre

### Requirement: Marcar sense lletra i esborrar la lletra d'una BSO
L'organitzador SHALL poder marcar una entrada BSO com a sense lletra i esborrar-ne la lletra desada. Aquestes accions SHALL requerir un organitzador autenticat.

#### Scenario: Marcar sense lletra
- **WHEN** l'organitzador marca una entrada com a sense lletra
- **THEN** el registre queda com a sense lletra, no caduca i la TV no en mostra

#### Scenario: Esborrar una lletra falsa
- **WHEN** l'organitzador esborra la lletra d'una entrada
- **THEN** el registre desapareix, l'entrada torna a «pendent» i la TV no mostra la lletra anterior

#### Scenario: Sense sessió d'organitzador
- **WHEN** es crida qualsevol endpoint de lletra d'una BSO sense organitzador autenticat
- **THEN** respon amb error d'autenticació i no modifica res
