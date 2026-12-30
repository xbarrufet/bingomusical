# Design

## Context

El client actual concentra els renderitzats de les superfícies a `public/app.js` i els estils a `public/styles.css`/`public/style-refinements.css`. Les captures mostren una marca neon sobre fons fosc que es pot conservar, però els components no comparteixen encara una jerarquia d’estats prou explícita. El canvi ha de conviure amb polling, sessions de jugador, vinculació de TV i els fluxos específics de cada mode.

## Goals / Non-Goals

**Goals:**

- Crear un llenguatge d’interacció comú per a lobby, joc actiu, pausa, revelació, reconexió i final.
- Fer que administrador, jugador i TV tinguin composicions diferents segons la distància, el rol i el mètode d’entrada.
- Reutilitzar els endpoints i la lògica de domini actuals, reduint regressions.
- Fer que el feedback de mutacions i errors sigui immediat, recuperable i accessible.

**Non-Goals:**

- No canviar regles de puntuació, generació de cartrons, autenticació, permisos ni tokens.
- No substituir els assets de marca ni introduir una llibreria de components externa.
- No convertir la TV pública en una superfície de configuració.

## Decisions

### 1. Model d’estat visual compartit

Definir una capa petita de classes/atributs d’estat (`data-game-state`, `data-loading`, `aria-live`) que cada vista actualitzi a partir de la resposta existent del joc. Els textos i colors es resolen en una funció de presentació comuna, però les accions disponibles continuen sent específiques de cada rol.

Alternativa considerada: corregir cada pantalla amb CSS independent. Es descarta perquè produiria estats inconsistents entre TV, admin i mòbil.

### 2. Layout per rol, no layout únic responsive

L’administrador tindrà una estructura de control orientada a tasques; el jugador tindrà un flux vertical curt i un cartró persistent; la TV tindrà zones fixes amb tipografia gran. El responsive adapta cada rol, però no intenta convertir la pantalla TV en una versió gran del mòbil.

Alternativa considerada: una sola graella responsive per a totes les rutes. Es descarta perquè les distàncies de lectura, els dispositius d’entrada i les responsabilitats són diferents.

### 3. Patró de feedback per mutacions

Cada acció de xarxa seguirà el patró `idle → pending → success/error`: desactivar el control concret, canviar el text a una acció en curs, actualitzar l’estat en èxit i mostrar un missatge local en error. El polling no ha de sobreescriure una acció mentre està pendent.

Alternativa considerada: `alert()` per a tots els errors. Es descarta perquè interromp el joc i no explica on recuperar-se.

### 4. QR i codi com a affordance principal

Al lobby del jugador i de la TV, el QR serà l’acció principal i el codi manual quedarà com a alternativa. La URL completa només es mostrarà com a suport secundari o per a depuració, no com a instrucció principal.

### 5. Tokens visuals i accessibilitat

Conservar la paleta neon, però fixar tokens de contrast, focus, superfícies, text secundari i estats. Els estats que avui es comuniquen amb verd/lime o vermell també tindran text, icona o etiqueta. Els controls TV tindran focus ordenat i mides adequades al comandament.

## Risks / Trade-offs

- [El fons decoratiu pot reduir el contrast] → aplicar capes sòlides per als panells crítics i revisar contrast en cada rol.
- [El polling pot trepitjar feedback local] → ignorar actualitzacions mentre hi ha una mutació activa i refrescar en acabar.
- [Una jerarquia nova pot fer variar snapshots visuals] → validar fluxos per estat, no només captures de píxels.
- [El cartró té molta informació en pantalles petites] → prioritzar cançó actual i marcatge, mantenint el detall de títol/artista dins de les caselles.

## Migration Plan

1. Afegir tokens, estats i components visuals sense eliminar els selectors actuals.
2. Redissenyar la shell i el lobby de jugador/TV.
3. Redissenyar el wizard i el panell de control de l’organitzador.
4. Ajustar cartró, Hitster, Descobriment i Karaoke als mateixos estats de feedback.
5. Fer proves de flux amb tres rols, reconexió, error de xarxa i finalització.
6. Fer rollback revertint només la capa de presentació si apareix una regressió funcional.
