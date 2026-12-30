# Proposal

## Why

Després de prémer el login amb Google, l'aplicació pot quedar uns segons sense cap indicació mentre obre el flux OAuth, recupera la sessió i carrega la portada. L'usuari no sap si el login continua en curs o si l'aplicació s'ha bloquejat, especialment en tornar de Google quan encara s'han de consultar diverses dades.

## What Changes

- Mostrar immediatament l'indicador de càrrega existent quan comença el login amb Google, amb un missatge que expliqui que s'està iniciant la sessió.
- Mantenir feedback visible durant el retorn OAuth, la restauració del token i la càrrega inicial de la portada fins que la pantalla sigui interactiva.
- Retirar l'indicador tant en completar correctament el flux com en cas d'error, deixant un missatge recuperable i permetent tornar-ho a provar.
- Evitar que les accions de login es puguin activar repetidament mentre el flux està en curs, també en el login per correu si comparteix la mateixa espera de càrrega.

## Capabilities

### New Capabilities

Cap.

### Modified Capabilities

- `login-flow`: el flux de login amb Google ha d'informar de l'estat de càrrega i recuperar-se visualment dels errors durant l'autenticació i la restauració de sessió.
- `loading-feedback`: l'indicador existent també cobreix l'autenticació i la càrrega de la portada, no només la creació de partides i les playlists.

## Impact

- `public/modes/supabase.js`: inici del login amb Google/correu i restauració de la sessió OAuth.
- `public/app.js`: arrencada de l'aplicació, coordinació de l'overlay i retirada segura en èxit o error.
- `public/styles.css`: només si cal ajustar el missatge o els estats existents de l'overlay.
- Sense canvis de backend, API ni dependències.
