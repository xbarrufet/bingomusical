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
