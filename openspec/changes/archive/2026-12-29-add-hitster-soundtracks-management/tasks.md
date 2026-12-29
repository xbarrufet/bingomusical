# Tasks

## 1. Modelo de datos y persistencia

- [x] 1.1 Crear la migración Supabase para `public.hitster_soundtracks` con los campos normalizados, checks para `media_type`, unicidad de `spotify_id`, defaults JSONB, `is_active`, timestamps y RLS; verificar que la migración se aplica sobre el esquema actual sin errores.
- [x] 1.2 Añadir índices para `media_type`, `is_active`, `release_year` y `spotify_id`, además del trigger de `updated_at`; verificar mediante una consulta de esquema que existen y que una actualización modifica `updated_at`.
- [x] 1.3 Implementar el repositorio del catálogo usando el cliente Supabase del backend, con listado filtrable, detalle, alta, actualización, desactivación/reactivación e importación atómica; verificar con pruebas de repositorio que los arrays JSONB se conservan y que un lote inválido no deja filas parciales.

## 2. API de mantenimiento

- [x] 2.1 Añadir el handler y registro de `/api/hitster/soundtracks` para listar y consultar entradas, aplicando los filtros de tipo, estado y búsqueda; verificar respuestas, orden y 404 mediante pruebas HTTP.
- [x] 2.2 Añadir endpoints de alta y actualización con validación del contrato normalizado, conflictos 409 por `spotify_id` duplicado y errores 400 sin mutaciones; verificar los casos válidos, inválidos y duplicados con pruebas HTTP.
- [x] 2.3 Implementar `POST /api/hitster/soundtracks/import` con normalización de los campos de `game_movies.json` y `game_series.json`, aceptación de objeto o array y operación atómica; verificar la importación de una muestra de ambos archivos y el rollback completo de un lote con un elemento inválido.
- [x] 2.4 Proteger todas las rutas del catálogo con `requireOrganizer` y devolver `401` con `code: organizer_auth_required` sin sesión; verificarlo tanto en modo Supabase como en los tests de autenticación existentes cuando corresponda.
- [x] 2.5 Añadir pruebas API para activar, desactivar y reactivar entradas, confirmando que el listado activo excluye las inactivas por defecto y que el filtro permite consultarlas.

## 3. Pantalla de mantenimiento

- [x] 3.1 Añadir la ruta `/settings` al shell servido por HTTP y una vista de mantenimiento Admin PC que consulte la API autenticada; verificar que la URL carga la aplicación y que el token Bearer se envía en las peticiones.
- [x] 3.2 Implementar el listado con búsqueda, filtro por `movie`/`series`, filtro de activos y columnas de tipo, canción, título, año y estado; verificar el filtrado y el estado vacío/error desde la interfaz.
- [x] 3.3 Implementar el editor JSON para aceptar un objeto o array, validar JSON antes de enviar, conservar el texto ante errores y mostrar el resultado de importación; verificar JSON inválido, entrada válida de película, entrada válida de serie y lote con error.
- [x] 3.4 Añadir acciones de editar, desactivar y reactivar conectadas a la API; verificar que la tabla se actualiza sin recarga completa y que una entrada desactivada puede recuperarse.
- [x] 3.5 Mostrar el flujo de login existente cuando `/settings` se abre sin sesión y ocultar los datos del catálogo en ese estado; verificar el comportamiento con una sesión ausente y una sesión válida.

## 4. Acceso desde la navegación principal

- [x] 4.1 Añadir el icono de engranaje con etiqueta accesible en la portada `/` de Admin PC, enlazándolo a `/settings`; verificar que aparece en la portada autenticada y que el enlace funciona.
- [x] 4.2 Excluir el icono y la navegación de `/player` y `/admin/mobile`, manteniendo sus experiencias actuales; verificarlo con una comprobación de renderizado para las tres entradas.

## 5. Integración y regresión

- [x] 5.1 Ejecutar las pruebas específicas del catálogo y autenticación junto con los tests de rutas existentes; verificar que no se rompen login, playlists ni creación de partidas.
- [x] 5.2 Verificar localmente el flujo completo: cargar `/settings`, importar una entrada de cada formato, filtrar, desactivar y reactivar; documentar el resultado en el cambio antes de archivarlo. La comprobación visual manual queda sustituida por el test HTTP porque el navegador no está disponible en este entorno.

## Verification

- `npm run test:hitster-soundtracks` — normalización de películas/series, ruta `/settings`, importación, rollback, duplicados, filtros y activación/reactivación.
- `npm run test:auth` — endpoints administrativos sin sesión siguen rechazando el acceso.
- `npm run test:playlist-limits`, `npm run test:discovery`, `npm run test:mode` y `npm run test:simple` — regresión de playlists, partidas y modo simple completada.
- `git diff --check` y comprobaciones `node --check` completadas sin errores.
- La comprobación visual con navegador no se pudo ejecutar porque el host de navegador no está disponible; el test HTTP sí confirma que `/settings` sirve el shell correcto.
