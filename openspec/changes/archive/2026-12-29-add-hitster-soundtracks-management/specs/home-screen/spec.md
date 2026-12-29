# Spec Delta

## ADDED Requirements

### Requirement: Acceso a Settings desde la portada de PC
La portada principal del organizador SHALL mostrar un icono de engranaje que abra la pantalla de mantenimiento del catálogo Hitster, sin añadir ese acceso a player ni a admin móvil.

#### Scenario: Organizador autenticado en la portada
- **WHEN** un organizador autenticado abre `/`
- **THEN** ve un icono de Settings accesible con nombre o tooltip y puede abrir la pantalla de mantenimiento

#### Scenario: Acceso desde player
- **WHEN** un participante abre `/player`
- **THEN** no ve el icono ni puede acceder al mantenimiento desde la interfaz de player

#### Scenario: Acceso desde admin móvil
- **WHEN** el organizador abre `/admin/mobile`
- **THEN** no ve el icono de Settings en esa experiencia

#### Scenario: Usuario no autenticado
- **WHEN** un usuario sin sesión pulsa el acceso directo de mantenimiento o navega a su pantalla
- **THEN** se muestra el flujo de login existente y no se exponen datos del catálogo
