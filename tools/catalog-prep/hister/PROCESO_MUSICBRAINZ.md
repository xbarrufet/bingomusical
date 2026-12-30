# Proceso para enriquecer listas HITSTER con MusicBrainz

Esta guía sirve para procesar cualquier otro CSV de HITSTER exportado desde
Spotify y obtener un JSON con el artista o grupo, la canción y el año de
publicación.

El campo `anio_publicacion` debe representar el año de publicación de la
canción original. No se debe usar el año de una reedición, remasterización,
recopilación o nueva versión cuando MusicBrainz devuelva esa fecha.

## 1. Comprobar el CSV

El fichero debe estar en:

```text
tools/catalog-prep/hister/<nombre>.csv
```

Debe conservar las columnas de la exportación de Spotify, especialmente:

- `Track URI`
- `Track Name`
- `Artist Name(s)`
- `ISRC`
- `Release Date`

## 2. Ejecutar el proceso

Desde la raíz del proyecto:

```bash
python3 tools/catalog-prep/csv_to_hister_musicbrainz_json.py \
  "tools/catalog-prep/hister/<nombre>.csv" \
  --output-dir tools/catalog-prep/hister/musicbrainz \
  --delay 2
```

Ejemplo:

```bash
python3 tools/catalog-prep/csv_to_hister_musicbrainz_json.py \
  "tools/catalog-prep/hister/HITSTER_-_Bingo_Español.csv" \
  --output-dir tools/catalog-prep/hister/musicbrainz \
  --delay 2
```

El resultado se crea en:

```text
tools/catalog-prep/hister/musicbrainz/<nombre>.json
```

## 3. Si se interrumpe

Se puede volver a ejecutar exactamente el mismo comando. El proceso utiliza
esta caché persistente:

```text
tools/catalog-prep/hister/.musicbrainz_cache.json
```

La caché evita repetir consultas ya realizadas y el JSON parcial se conserva.

## 4. Reintentar entradas sin coincidencia

Si hubo errores temporales de MusicBrainz (`429` o `503`), ejecutar:

```bash
python3 tools/catalog-prep/csv_to_hister_musicbrainz_json.py \
  "tools/catalog-prep/hister/<nombre>.csv" \
  --output-dir tools/catalog-prep/hister/musicbrainz \
  --delay 2 \
  --retry-missing
```

Este modo reutiliza las coincidencias correctas y vuelve a intentar las
entradas que quedaron sin `musicbrainz_id`.

## 5. Revisar el resultado

Cada entrada del JSON contiene, como mínimo:

```json
{
  "spotify_id": "...",
  "cancion": "...",
  "nombre": "...",
  "tipo": "grupo",
  "anio_publicacion": 1982,
  "musicbrainz_id": "...",
  "estado": "match",
  "revision_manual": false,
  "confianza": 0.95
}
```

Hay que revisar especialmente las entradas con:

- `estado: "sin_match"`
- `revision_manual: true`
- `anio_publicacion: null`
- `tipo: "desconocido"`

`revision_manual` también puede aparecer cuando MusicBrainz devuelve una
versión, reedición, remix o colaboración cuya coincidencia no es totalmente
segura.

Cuando el año devuelto sea el de una reedición o versión posterior, se debe
corregir mediante un override manual usando el año original de la canción.

Las correcciones confirmadas manualmente se guardan en:

```text
tools/catalog-prep/hister/musicbrainz_overrides.json
```

Se identifican por `spotify_id` y se reaplican automáticamente en futuras
ejecuciones. Estas entradas aparecen en el JSON con `estado: "override"` y
`fuente: "manual"`.

## Notas

- El script envía el `User-Agent` `bingoMusical/1.0 (xbarrufetm@gmail.com)`.
- El intervalo mínimo es de 1 segundo; se recomienda mantener `--delay 2`.
- No borrar `.musicbrainz_cache.json` salvo que se quiera repetir todo el
  proceso desde cero.
- El script consulta primero por ISRC y después por título y artista si es
  necesario.
