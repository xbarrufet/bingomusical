# Design

## Context

El proyecto usa migraciones SQL para Supabase, rutas HTTP en `server/routes`, autenticación de organizador mediante `requireOrganizer` y una aplicación frontend común en `public/app.js`. La portada `/` es la entrada de Admin PC; `/admin/mobile` y `/player` reutilizan el shell pero tienen experiencias distintas. Los catálogos actuales de películas y series son JSON locales con campos parcialmente diferentes.

## Goals / Non-Goals

**Goals:**

- Persistir un catálogo Hitster común para películas y series.
- Importar directamente objetos de los JSON existentes y también objetos normalizados.
- Proporcionar CRUD de mantenimiento protegido por el organizador.
- Permitir consultar, filtrar, desactivar y reactivar entradas desde una pantalla accesible desde la portada de PC.
- Mantener la operación por lotes atómica y los errores accionables.

**Non-Goals:**

- No crear tablas separadas para películas, series, directores o reparto.
- No importar `source`, `match` ni `playlist_id`/`playlist_name`.
- No implementar todavía la partida Hitster, su selección aleatoria, reproducción ni la integración con las partidas existentes.
- No añadir el mantenimiento a player, Smart TV o Admin móvil.

## Decisions

### Modelo de datos único

Se creará `public.hitster_soundtracks` con estas columnas principales:

- `id uuid` como clave primaria.
- `media_type` con `movie` o `series`.
- `spotify_id text unique` y `spotify_type text`.
- `track_title`, `album_title`, `popularity`.
- `title`, `localized_title` y `release_year`, unificando `titulo`/`serie`, `serie_es` y `anio`/`anio_estreno`.
- `directors jsonb` como array de nombres y `cast jsonb` como array de objetos `{ actor, personaje }`.
- `tmdb_id`, `tmdb_type` y `wikidata_id` como identificadores opcionales.
- `is_active`, `created_at` y `updated_at`.

Se usarán `jsonb` para los campos múltiples porque conserva la forma actual de los archivos sin tablas auxiliares y deja margen para añadir atributos al reparto. `spotify_id` será único porque representa la entrada musical jugable y evita duplicados durante importaciones.

### Normalización de entrada

La API de importación aceptará una entrada o un array. Antes de validar se transformarán los nombres del JSON actual:

- `pista` → `track_title`.
- `album` → `album_title`.
- `popularidad` → `popularity`.
- `titulo` o `serie` → `title`.
- `serie_es` → `localized_title`.
- `anio` o `anio_estreno` → `release_year`.
- `director` → `directors`.
- `reparto` → `cast`.
- `spotify_id`, `spotify_tipo`, `tmdb_id`, `tmdb_tipo` y `wikidata` → sus equivalentes normalizados.

Las altas y actualizaciones individuales usarán el contrato normalizado; la ruta `/import` será la que acepte los alias de los archivos. La validación se realizará en memoria y la inserción por lote se ejecutará dentro de una transacción o función RPC para garantizar que un error no deje un lote a medias.

### API y seguridad

Se añadirá un handler para `/api/hitster/soundtracks` con:

- `GET /api/hitster/soundtracks` para listado y filtros.
- `GET /api/hitster/soundtracks/:id` para detalle.
- `POST /api/hitster/soundtracks` para alta individual.
- `PATCH /api/hitster/soundtracks/:id` para actualización y activación/desactivación.
- `POST /api/hitster/soundtracks/import` para importación por lotes.

Todas las operaciones pasarán por `requireOrganizer`. El acceso a Supabase se realizará desde el backend con el cliente de service role ya existente; la tabla tendrá RLS habilitada y no tendrá políticas públicas de escritura. La autorización de la API seguirá siendo la frontera de acceso, igual que en los recursos administrativos actuales.

### Pantalla y navegación

Se añadirá una ruta de shell `/settings` que renderiza la vista de mantenimiento solo como Admin PC. `public/app.js` reconocerá esa ruta antes de iniciar la pantalla principal y enviará el Bearer token mediante el helper API existente. La vista tendrá:

- tabla o listado con búsqueda, filtro por tipo y filtro de activos;
- editor de texto para un objeto o array JSON;
- botón de importación y resultado de la operación;
- mensajes de validación sin perder el contenido pegado;
- acciones de editar/desactivar/reactivar usando la misma API.

La portada mostrará el engranaje únicamente en la experiencia Admin PC y lo enlazará a `/settings`. La ruta seguirá estando protegida: si no hay sesión, mostrará el login existente.

### Índices y consistencia

Además de la unicidad de `spotify_id`, se crearán índices para `media_type`, `is_active` y `release_year`, que son filtros naturales del catálogo. Un trigger reutilizará `set_updated_at()` para mantener `updated_at`.

## Risks / Trade-offs

- [Riesgo] `game_series.json` mezcla dos formas de datos y contiene campos ausentes → Mitigación: normalizador explícito con valores opcionales y validación del resultado normalizado.
- [Riesgo] Un lote grande puede superar límites de payload o tiempo → Mitigación: imponer un límite de tamaño/cantidad en la API y mostrar el índice del error; el catálogo inicial de 215 entradas queda dentro del límite previsto.
- [Riesgo] La API usa service role en backend → Mitigación: RLS habilitada, sin acceso directo desde el navegador, y `requireOrganizer` obligatorio en cada operación.
- [Riesgo] La ruta `/settings` podría confundirse con Admin móvil → Mitigación: tratarla explícitamente como Admin PC y añadir pruebas de exclusión para `/player` y `/admin/mobile`.

## Migration Plan

1. Aplicar la migración de la tabla e índices en Supabase.
2. Desplegar la ruta API y el normalizador sin cambiar las partidas existentes.
3. Desplegar la vista `/settings` y el enlace desde la portada.
4. Importar los JSON iniciales desde la pantalla o mediante la misma API.
5. Si fuera necesario revertir, retirar el acceso de la UI y la ruta sin borrar los registros; la migración de tabla se revierte separadamente con una operación explícita.
