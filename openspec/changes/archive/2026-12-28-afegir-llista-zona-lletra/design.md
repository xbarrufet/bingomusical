# Design

## Context

`screenView` (`public/app.js`) pinta la lletra a `#screen-lyrics`, dins `.screen-lyrics-zone`. El box s'amaga (`hidden`) quan `lyricsData?.available` és fals; `paintLyrics` s'executa cada 200 ms i en cada canvi de cançó/revelació. La llista pública existeix a `GET /api/games/:id/songs`, ja filtrada per `onlyDiscovered`.

## Decisions

### 1. Un segon box dins la mateixa zona
Es afegeix `#screen-songlist` dins `.screen-lyrics-zone`, germà de `#screen-lyrics`. Mostra la llista exactament quan `show` és cert i `#screen-lyrics` està amagat; així no cal canviar la lògica de decisió de la lletra: la llista és `hidden = !showList || !lyricsHidden`. S'actualitza al final de `paintLyrics`.

### 2. Dades
La llista es carrega de `/songs` en entrar i es refresca quan canvia el nombre de cançons revelades (si `onlyDiscovered`) o, en cas contrari, només un cop (la playlist no canvia). Reutilitza el refresc existent de 1,2 s de `refresh()`, sense peticions noves per cicle quan la llista no canvia.

### 3. Mida
La llista pot ser llarga (fins a 90 cançons): ocupa l'alçada de la zona amb `overflow:hidden` i lletra proporcional (`clamp`) en columnes (`column-width`), sense scroll a la TV. Si encara no hi cap, es retalla; no s'inventa auto-scroll.

## Risks / Trade-offs

- [Parpelleig quan la lletra apareix/desapareix] → l'alternança es decideix en un sol pas de `paintLyrics`.
- [Llista llarga il·legible a distància] → columnes i mida fluida; el QR segueix disponible per veure-la completa.

## Open Questions

- Assumit: la llista lateral «Cançons descobertes» es manté; si es vol evitar la duplicitat, es pot retirar després.
