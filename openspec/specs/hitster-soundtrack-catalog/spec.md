# hitster-soundtrack-catalog Specification

## Purpose

Proporciona un catálogo persistente y mantenible de canciones asociadas a películas y series para los futuros modos Hitster. El catálogo debe poder consultarse y administrarse de forma segura sin depender de los archivos JSON locales.

## Requirements

### Requirement: Catálogo persistente de entradas Hitster
El sistema SHALL almacenar cada entrada jugable en `hitster_soundtracks`, distinguiendo entre película y serie y conservando la canción de Spotify, el título audiovisual, el año, los identificadores externos, los directores y el reparto.

#### Scenario: Entrada de película
- **WHEN** se almacena una entrada de película válida
- **THEN** queda identificada como `media_type: movie` y conserva `spotify_id`, `track_title`, `title`, `release_year`, `directors`, `cast` y los metadatos externos disponibles

#### Scenario: Entrada de serie
- **WHEN** se almacena una entrada de serie válida
- **THEN** queda identificada como `media_type: series`, permite un `localized_title` nulo y conserva los arrays de directores y reparto sin crear tablas auxiliares

#### Scenario: Valores opcionales ausentes
- **WHEN** una entrada no tiene álbum, popularidad, año localizado o identificador externo
- **THEN** el registro se acepta con esos campos nulos y no se inventan valores

### Requirement: API autenticada del catálogo
El sistema SHALL exponer endpoints de mantenimiento bajo `/api/hitster/soundtracks` y exigir un organizador autenticado para cualquier lectura o modificación.

#### Scenario: Listado autenticado
- **WHEN** un organizador autenticado solicita `GET /api/hitster/soundtracks`
- **THEN** recibe las entradas normalizadas, con filtros opcionales por tipo, estado activo y texto de búsqueda

#### Scenario: Consulta individual
- **WHEN** un organizador autenticado solicita `GET /api/hitster/soundtracks/:id`
- **THEN** recibe la entrada solicitada o un 404 si no existe

#### Scenario: Petición sin autenticación
- **WHEN** se invoca cualquier endpoint del catálogo sin una sesión válida
- **THEN** responde 401 con `code: organizer_auth_required` y no expone datos

### Requirement: Alta y actualización de entradas
La API SHALL permitir crear y actualizar entradas mediante JSON normalizado, rechazando identificadores de Spotify duplicados y valores incompatibles con el catálogo.

#### Scenario: Alta correcta
- **WHEN** se envía un objeto válido a `POST /api/hitster/soundtracks`
- **THEN** responde 201 con el registro creado

#### Scenario: Alta duplicada
- **WHEN** se intenta crear una entrada con un `spotify_id` ya existente
- **THEN** responde 409 y no crea una segunda entrada

#### Scenario: Actualización correcta
- **WHEN** se envía una modificación válida a `PATCH /api/hitster/soundtracks/:id`
- **THEN** responde 200 con el registro actualizado

#### Scenario: Datos inválidos
- **WHEN** el JSON carece de `media_type`, `spotify_id`, `track_title` o `title`, o contiene un tipo no permitido
- **THEN** responde 400 con un error identificable y no modifica la base de datos

### Requirement: Importación JSON por lotes
La API SHALL aceptar un objeto o un array de objetos en `POST /api/hitster/soundtracks/import`, incluyendo los campos actuales de los JSON de películas/series, normalizar sus alias, validar todo el contenido antes de escribir y aplicar la operación de forma atómica.

#### Scenario: Importación de un objeto
- **WHEN** el organizador pega un objeto JSON válido
- **THEN** se crea una entrada y la respuesta indica el registro importado

#### Scenario: Importación de varios objetos
- **WHEN** el organizador pega un array JSON válido sin duplicados internos ni existentes
- **THEN** se crean todas las entradas y la respuesta indica cuántas se importaron

#### Scenario: Formato de los archivos existentes
- **WHEN** el organizador pega entradas con `pista`, `titulo` o `serie`, `serie_es`, `anio` o `anio_estreno`, `director` y `reparto`
- **THEN** la API las normaliza a `track_title`, `title`, `localized_title`, `release_year`, `directors` y `cast` antes de validarlas

#### Scenario: Error en un lote
- **WHEN** un elemento del array no es válido o duplica un `spotify_id`
- **THEN** responde 400 o 409 con el índice afectado y no crea ninguna entrada del lote

### Requirement: Desactivación reversible
El sistema SHALL permitir desactivar una entrada sin borrarla físicamente y excluir las entradas inactivas de los listados activos por defecto.

#### Scenario: Desactivar entrada
- **WHEN** el organizador actualiza `is_active` a `false` o usa el endpoint de desactivación
- **THEN** la entrada queda conservada, deja de aparecer en el listado activo y puede recuperarse posteriormente

#### Scenario: Reactivar entrada
- **WHEN** el organizador actualiza una entrada inactiva a `is_active: true`
- **THEN** vuelve a aparecer en los listados activos

### Requirement: Pantalla de mantenimiento Hitster
El sistema SHALL ofrecer una pantalla autenticada que muestre el catálogo en una tabla y permita añadir entradas pegando un objeto o array JSON válido.

#### Scenario: Consulta del catálogo
- **WHEN** el organizador abre la pantalla de mantenimiento
- **THEN** ve las entradas con tipo, canción, título audiovisual, año y estado, y puede filtrar por tipo o texto

#### Scenario: Importación desde la pantalla
- **WHEN** el organizador pega JSON válido y confirma la importación
- **THEN** la pantalla muestra el resultado y actualiza la tabla sin recargar toda la aplicación

#### Scenario: JSON inválido en la pantalla
- **WHEN** el texto no es JSON válido o no cumple el contrato del catálogo
- **THEN** se muestra un error junto al editor y no se envía ni inserta ningún dato

#### Scenario: Acceso sin sesión
- **WHEN** un usuario sin sesión abre la pantalla de mantenimiento
- **THEN** se muestra el flujo de login existente y no se muestra el catálogo ni el editor operativo

### Requirement: Edició d'entrades BSO des de Settings
La pantalla `/settings` SHALL permetre editar en línia `track_title`, `title`, `localized_title`, `release_year` i `is_active` de cada entrada. `spotify_id` i `media_type` SHALL romandre immutables des d'aquesta pantalla.

#### Scenario: Edició correcta
- **WHEN** l'organitzador modifica el títol d'una entrada i la desa
- **THEN** la fila s'actualitza, la llista mostra el nou valor i la resta de camps no canvia

#### Scenario: Valors opcionals buits
- **WHEN** es desa l'edició amb el títol localitzat o l'any buits
- **THEN** es desen com a nuls

#### Scenario: Dades invàlides
- **WHEN** es desa una edició amb la cançó o el títol buits
- **THEN** es mostra l'error identificable a la fila i no es modifica cap dada

#### Scenario: Cancel·lació
- **WHEN** l'organitzador cancel·la l'edició
- **THEN** no es modifica res

#### Scenario: Importació
- **WHEN** l'organitzador vol afegir entrades noves
- **THEN** ho fa enganxant JSON al panell d'importació, que no s'utilitza per editar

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

### Requirement: Reproducció de cançons des de la llista BSO
Cada fila de la llista de `/settings` SHALL tenir un botó Play que reprodueixi la cançó al dispositiu Spotify de l'organitzador i es converteixi en Pausa mentre sona. Només una cançó SHALL sonar alhora.

#### Scenario: Reproduir
- **WHEN** l'organitzador prem Play en una fila
- **THEN** la cançó sona i el botó d'aquella fila mostra Pausa

#### Scenario: Pausar
- **WHEN** prem Pausa en la fila que sona
- **THEN** la reproducció s'atura i el botó torna a Play

#### Scenario: Canvi de cançó
- **WHEN** prem Play en una altra fila mentre en sona una
- **THEN** sona la nova i només aquesta fila mostra Pausa

#### Scenario: No es pot reproduir
- **WHEN** Spotify no està connectat o no hi ha cap dispositiu disponible
- **THEN** la fila mostra l'avís corresponent, el botó torna a Play i la resta de la pantalla no es veu afectada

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
