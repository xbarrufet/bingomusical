## ADDED Requirements

### Requirement: Alta guiada des de Spotify
La pantalla `/settings` SHALL oferir un botó «+» a la capçalera de la llista que obre un modal per afegir una entrada a partir d'una cançó de Spotify, acceptant ID, URI o URL de cançó.

#### Scenario: Cançó trobada
- **WHEN** l'organitzador introdueix un codi de Spotify vàlid i continua
- **THEN** el modal mostra títol, àlbum i artista de la cançó i avança a la cerca a TMDB

#### Scenario: Codi invàlid o inexistent
- **WHEN** el codi no té format de cançó de Spotify o no existeix
- **THEN** el modal mostra un error identificable i no avança

#### Scenario: Spotify no connectat
- **WHEN** l'organitzador no té Spotify connectat
- **THEN** el modal ho indica i no permet continuar

### Requirement: Detecció d'entrades existents
Abans de cercar a TMDB, el sistema SHALL comprovar si el `spotify_id` ja és al catàleg i, si hi és, avisar l'organitzador i deixar-li triar entre actualitzar o cancel·lar.

#### Scenario: Cançó ja existent
- **WHEN** el `spotify_id` ja és al catàleg
- **THEN** el modal mostra l'entrada actual i ofereix «Actualitzar» o «Cancel·lar»

#### Scenario: Cancel·lar
- **WHEN** l'organitzador cancel·la
- **THEN** el modal es tanca i no es modifica res

### Requirement: Cerca a TMDB
El sistema SHALL cercar pel·lícules i sèries a TMDB a partir de l'àlbum de la cançó sense sufixos de banda sonora, i SHALL permetre refinar la cerca amb un text de l'organitzador quan no hi ha resultats o cap és correcte. La clau de TMDB només SHALL ser al servidor.

#### Scenario: Diversos resultats
- **WHEN** la cerca retorna més d'un resultat
- **THEN** es mostren amb tipus, títol, any i pòster perquè l'organitzador triï el correcte

#### Scenario: Sense resultats
- **WHEN** la cerca no retorna cap resultat
- **THEN** el modal permet introduir un text propi i tornar a cercar

#### Scenario: TMDB no configurat o no disponible
- **WHEN** falta la clau de TMDB o TMDB no respon
- **THEN** el modal mostra un error identificable i no es desa res

### Requirement: Confirmació i desat de l'entrada
El sistema SHALL mostrar abans de desar les dades obtingudes (tipus, títol, títol localitzat, any, director(s) i 5 actors amb personatge) i desar-les només en confirmar. Si el `spotify_id` ja existeix SHALL actualitzar la mateixa entrada en lloc de crear-ne una altra.

#### Scenario: Entrada nova
- **WHEN** l'organitzador confirma i el `spotify_id` no existeix
- **THEN** es crea l'entrada i apareix a la llista

#### Scenario: Entrada existent
- **WHEN** l'organitzador confirma i el `spotify_id` ja existia
- **THEN** s'actualitzen les dades de la mateixa entrada, sense duplicats

#### Scenario: Sèrie
- **WHEN** l'element triat és una sèrie
- **THEN** els directors són els creadors de la sèrie i el tipus queda com a sèrie

#### Scenario: Sense sessió
- **WHEN** es crida qualsevol endpoint de l'alta guiada sense organitzador autenticat
- **THEN** respon 401 i no exposa dades
