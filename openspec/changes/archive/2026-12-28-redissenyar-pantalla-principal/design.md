# Design

## Context

La ruta inicial es renderitzada per `home()` a `public/app.js`, mentre que `public/index.html` conté una top bar estàtica. El client ja disposa de `/api/auth/me`, `/api/spotify/status`, `signInWithGoogle()`, el login per correu i `connectSpotify()`. La resta de rutes (`admin`, `screen` i `room`) han de conservar el seu renderitzat actual.

## Goals / Non-Goals

**Goals:**

- Fer que la portada sigui una pantalla d’entrada visual, no el formulari de creació immediat.
- Centralitzar el càlcul de l’estat d’autenticació i Spotify per pintar la top bar i l’acció principal de manera consistent.
- Reutilitzar els fluxos d’autenticació, OAuth i creació de partida ja existents.
- Mantenir els assets locals i el comportament responsive sense afegir dependències.

**Non-Goals:**

- No canviar els endpoints, l’esquema de Supabase ni el flux OAuth del servidor.
- No modificar les vistes de jugador, pantalla pública o administrador.
- No afegir un nou sistema d’usuaris ni un nou estat persistent de Spotify.

## Decisions

### Renderitzat de la portada dins de `home()`

`home()` consultarà els dos estats abans de construir la portada i generarà una top bar i un hero central amb un únic botó contextual. El formulari d’autenticació i el formulari de nova partida es conservaran com a contingut secundari que es revela quan l’usuari activa `Login` o `Nova Partida`; així no es duplica cap flux existent.

Alternativa considerada: mantenir el formulari sempre visible i afegir-hi el hero. Es descarta perquè no compleix la intenció d’una pantalla principal neta i centrada en una sola acció.

### Estat de Spotify com a estat visual i d’acció

El valor `spotify.authenticated` serà la font de veritat del color verd/gris del botó i del text/acció central. Si no hi ha sessió d’usuari, el botó es mantindrà visible però conduirà a login en lloc d’intentar OAuth, d’acord amb la protecció existent de `/api/spotify/login`.

Alternativa considerada: ocultar Spotify quan no hi ha sessió. Es descarta perquè l’usuari ha demanat que el botó sigui present i mostri l’estat de connexió.

### Logo i fons locals

El logo gran usarà `/imgs/bingo_logo.png` i el logo petit `/imgs/bingo_logo_icon.png` o la variant horitzontal si les dimensions del fitxer ho fan més adequat. El fons usarà `/imgs/bingo_background.jpeg` amb una capa de contrast perquè el contingut i els estats siguin llegibles.

Alternativa considerada: replicar els logos amb text i símbols CSS. Es descarta perquè ja existeixen assets de marca al repositori.

### Separació de la top bar estàtica

La top bar genèrica de `index.html` es convertirà en un contenidor base mínim i la portada podrà renderitzar-hi el contingut contextual. Les altres vistes conservaran una marca equivalent o la seva estructura actual per evitar regressions fora de la home.

## Risks / Trade-offs

- [El fons pot reduir el contrast en algunes zones] → aplicar una capa fosca/gradient i contrastar els botons amb colors sòlids.
- [Els endpoints poden fallar en carregar la portada] → assumir estat no autenticat/no connectat, mostrar una acció recuperable i evitar errors tècnics al hero.
- [El flux existent de creació és extens] → encapsular-lo com a vista secundària dins del mateix renderitzat, reutilitzant els listeners actuals i sense duplicar lògica de playlists.
- [El nom d’usuari pot ser llarg] → limitar l’amplada visual i permetre truncament o salt de línia sense trencar la top bar.

## Migration Plan

1. Actualitzar la shell de la portada i el renderitzat de `home()`.
2. Afegir les regles d’estil i els estats verd/gris/responsive.
3. Verificar la sintaxi del client i provar manualment els tres estats: no autenticat, autenticat sense Spotify i autenticat amb Spotify.
4. Si hi ha regressió, revertir només els canvis de la home i dels estils, sense cap migració de dades ni canvi de servidor.
