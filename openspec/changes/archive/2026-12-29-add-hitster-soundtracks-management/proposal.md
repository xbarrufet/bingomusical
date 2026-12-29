# Proposal

## Why

El juego Hitster necesita un catálogo persistente de canciones asociadas a películas y series, independiente de las playlists de Spotify y reutilizable por los futuros modos de juego. Ahora esos datos viven únicamente en archivos JSON locales, por lo que no existe una forma autenticada de consultarlos, corregirlos o añadir nuevas entradas desde la aplicación.

## What Changes

- Crear la tabla Supabase `hitster_soundtracks` para almacenar entradas de películas y series, incluyendo la canción de Spotify, el título audiovisual, año, identificadores externos, directores y reparto.
- Añadir una API autenticada para listar, consultar, crear, actualizar y desactivar entradas del catálogo.
- Añadir una pantalla de mantenimiento para consultar el catálogo y añadir nuevas entradas pegando un JSON válido.
- Validar el JSON de entrada y devolver errores de campo comprensibles sin insertar registros parciales.
- Añadir un icono de Settings (engranaje) en la pantalla principal de PC para abrir el mantenimiento.
- Mantener fuera de alcance la pantalla `/player` y la experiencia `/admin/mobile`.

## Capabilities

### New Capabilities

- `hitster-soundtrack-catalog`: Catálogo persistente de canciones de Hitster para películas y series, con API autenticada y pantalla de consulta/mantenimiento mediante JSON.

### Modified Capabilities

- `home-screen`: La portada de PC incorpora un acceso visible a la pantalla de mantenimiento del catálogo; no se añade a player ni a admin móvil.

## Impact

- Supabase: nueva migración y tabla `public.hitster_soundtracks`, con RLS y acceso de mantenimiento limitado al organizador autenticado.
- Backend: nueva ruta API y validación/importación de entradas JSON, integrada en el router existente.
- Frontend: nueva vista de mantenimiento y navegación desde la portada principal.
- No se modifican las partidas existentes, las playlists de Spotify, el flujo de jugadores ni la pantalla de Smart TV.
