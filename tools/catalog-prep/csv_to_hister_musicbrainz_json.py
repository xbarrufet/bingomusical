#!/usr/bin/env python3
"""Enriquece listas CSV de Hitster con metadatos de MusicBrainz.

El CSV debe ser una exportación de Spotify (Exportify), con estas columnas:
``Track URI``, ``Track Name``, ``Artist Name(s)``, ``ISRC`` y ``Release Date``.

Ejemplos:
  python3 tools/catalog-prep/csv_to_hister_musicbrainz_json.py \
      tools/catalog-prep/hister/HITSTER_-_Español.csv
  python3 tools/catalog-prep/csv_to_hister_musicbrainz_json.py \
      tools/catalog-prep/hister --output-dir tools/catalog-prep/hister/musicbrainz --delay 2

La caché se guarda junto al primer CSV salvo que se indique ``--cache``. Se
guarda después de cada pista para que el proceso se pueda interrumpir y
reanudar sin volver a consultar las pistas ya procesadas.
"""

import argparse
import csv
import difflib
import glob
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request


HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OVERRIDES = os.path.join(HERE, "hister", "musicbrainz_overrides.json")
API = "https://musicbrainz.org/ws/2"
USER_AGENT = "bingoMusical/1.0 (xbarrufetm@gmail.com)"
DEFAULT_DELAY = 2.0
RETRYABLE = {429, 500, 502, 503, 504}
TRANSIENT_ERROR = object()


def atomic_json(path, value):
    """Escribe JSON sin dejar un fichero parcialmente escrito."""
    tmp = f"{path}.tmp"
    with open(tmp, "w", encoding="utf-8") as handle:
        json.dump(value, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    os.replace(tmp, path)


def normalize(value):
    value = (value or "").casefold()
    value = re.sub(r"\([^)]*\)|\[[^]]*\]", " ", value)
    return re.sub(r"[^\w]+", " ", value, flags=re.UNICODE).strip()


def year_from(value):
    match = re.search(r"\b(\d{4})\b", value or "")
    return int(match.group(1)) if match else None


def compact_query_value(value):
    # Lucene admite comillas escapadas con backslash.
    return (value or "").replace("\\", " ").replace('"', '\\"').strip()


def artist_credit_parts(credit):
    names = []
    for item in credit or []:
        artist = item.get("artist") or {}
        name = artist.get("name") or item.get("name")
        if name:
            names.append({
                "id": artist.get("id"),
                "name": name,
                "type": artist.get("type"),
            })
    return names


def credit_text(credit):
    result = []
    for item in credit or []:
        artist = item.get("artist") or {}
        result.append(artist.get("name") or item.get("name") or "")
        result.append(item.get("joinphrase") or "")
    return "".join(result).strip()


class MusicBrainzClient:
    def __init__(self, cache, delay=DEFAULT_DELAY, timeout=60):
        self.cache = cache
        self.delay = max(1.0, float(delay))
        self.timeout = timeout
        self.last_request = 0.0
        self.stats = {"requests": 0, "cache_hits": 0, "retries": 0, "errors": 0}

    def get(self, path, params):
        """GET con limitador, User-Agent obligatorio y reintentos prudentes."""
        query = dict(params or {})
        query["fmt"] = "json"
        url = f"{API}{path}?{urllib.parse.urlencode(query)}"
        for attempt in range(5):
            wait = self.delay - (time.monotonic() - self.last_request)
            if wait > 0:
                time.sleep(wait)
            self.last_request = time.monotonic()
            self.stats["requests"] += 1
            request = urllib.request.Request(url, headers={
                "Accept": "application/json",
                "User-Agent": USER_AGENT,
            })
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    return json.load(response)
            except urllib.error.HTTPError as error:
                if error.code == 404:
                    return None
                if error.code not in RETRYABLE or attempt == 4:
                    self.stats["errors"] += 1
                    print(f"  MusicBrainz HTTP {error.code}: {url}", file=sys.stderr)
                    return TRANSIENT_ERROR if error.code in RETRYABLE else None
                retry_after = error.headers.get("Retry-After")
                try:
                    pause = float(retry_after) if retry_after else 5 * (attempt + 1)
                except ValueError:
                    pause = 5 * (attempt + 1)
                self.stats["retries"] += 1
                print(f"  MusicBrainz HTTP {error.code}; reintento en {pause:g}s", file=sys.stderr)
                time.sleep(max(pause, self.delay))
            except (urllib.error.URLError, TimeoutError, OSError) as error:
                if attempt == 4:
                    self.stats["errors"] += 1
                    print(f"  MusicBrainz: {error}", file=sys.stderr)
                    return TRANSIENT_ERROR
                self.stats["retries"] += 1
                pause = 5 * (attempt + 1)
                print(f"  MusicBrainz sin respuesta; reintento en {pause}s", file=sys.stderr)
                time.sleep(max(pause, self.delay))
        return None

    def cached_get(self, key, path, params):
        if key in self.cache:
            self.stats["cache_hits"] += 1
            return self.cache[key]
        value = self.get(path, params)
        # También se cachean los no encontrados para no martillear la API al
        # relanzar el script. Se pueden borrar manualmente de la caché si hace
        # falta probar de nuevo una entrada concreta.
        if value is TRANSIENT_ERROR:
            return None
        self.cache[key] = value
        return value

    def recording(self, row):
        title = row.get("Track Name", "").strip()
        artist = row.get("Artist Name(s)", "").strip()
        isrc = row.get("ISRC", "").strip()
        if isrc:
            data = self.cached_get(
                f"recording:isrc:{isrc.casefold()}",
                "/recording",
                {"query": f"isrc:{compact_query_value(isrc)}", "limit": 10},
            )
            recordings = (data or {}).get("recordings", [])
            if recordings:
                return choose_recording(recordings, row)

        query = f'recording:"{compact_query_value(title)}" AND artist:"{compact_query_value(artist)}"'
        data = self.cached_get(
            f"recording:search:{normalize(title)}|{normalize(artist)}",
            "/recording",
            {"query": query, "limit": 10},
        )
        return choose_recording((data or {}).get("recordings", []), row)

    def artist_type(self, artist_id):
        if not artist_id:
            return None
        data = self.cached_get(
            f"artist:{artist_id}", f"/artist/{artist_id}", {},
        )
        return (data or {}).get("type")


def choose_recording(recordings, row):
    if not recordings:
        return None
    wanted_title = normalize(row.get("Track Name"))
    wanted_artist = normalize(row.get("Artist Name(s)"))
    wanted_year = year_from(row.get("Release Date"))
    wanted_duration = int(row.get("Duration (ms)") or 0)
    ranked = []
    for recording in recordings:
        title_score = difflib.SequenceMatcher(
            None, wanted_title, normalize(recording.get("title"))
        ).ratio() if wanted_title else 0
        credited = normalize(credit_text(recording.get("artist-credit")))
        artist_score = difflib.SequenceMatcher(None, wanted_artist, credited).ratio() if wanted_artist else 0
        length = int(recording.get("length") or 0)
        duration_score = 1.0 - min(abs(length - wanted_duration) / 120000, 1.0) if length and wanted_duration else 0
        release_year = year_from(recording.get("first-release-date"))
        year_match = int(bool(wanted_year and release_year and wanted_year == release_year))
        score = title_score * 0.55 + artist_score * 0.35 + duration_score * 0.10
        ranked.append((score, title_score, artist_score, year_match, recording))
    return max(ranked, key=lambda item: (item[0], item[3]))


def enrich(row, client):
    selected = client.recording(row)
    base = {
        "spotify_id": row.get("Track URI", "").rsplit(":", 1)[-1],
        "cancion": row.get("Track Name", "").strip(),
        "nombre": row.get("Artist Name(s)", "").strip(),
        "tipo": "desconocido",
        "anio_publicacion": None,
        "musicbrainz_id": None,
        "estado": "sin_match",
        "revision_manual": True,
    }
    if not selected:
        return base

    score, title_score, artist_score, _, recording = selected
    parts = artist_credit_parts(recording.get("artist-credit"))
    if parts:
        base["nombre"] = credit_text(recording.get("artist-credit"))
        types = [client.artist_type(part["id"]) or part["type"] for part in parts]
        primary_type = types[0] if types else None
        base["tipo"] = "grupo" if primary_type == "Group" else "artista" if primary_type else "desconocido"
    release_year = year_from(recording.get("first-release-date"))
    base.update({
        "cancion": recording.get("title") or base["cancion"],
        "anio_publicacion": release_year,
        "musicbrainz_id": recording.get("id"),
        "estado": "match",
        "revision_manual": score < 0.78 or title_score < 0.72 or artist_score < 0.60 or not release_year,
        "confianza": round(score, 3),
    })
    return base


def input_files(inputs):
    paths = []
    for item in inputs:
        if os.path.isdir(item):
            paths.extend(glob.glob(os.path.join(item, "*.csv")))
        else:
            paths.append(item)
    return sorted(dict.fromkeys(os.path.abspath(path) for path in paths))


def apply_override(record, overrides):
    override = overrides.get(record.get("spotify_id"))
    if not override:
        return record
    updated = dict(record)
    updated.update(override)
    updated.update({"estado": "override", "revision_manual": False, "fuente": "manual"})
    return updated


def convert(path, output_dir, client, cache_path, retry_missing=False, overrides=None):
    with open(path, encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    destination = os.path.join(output_dir, f"{os.path.splitext(os.path.basename(path))[0]}.json")
    previous = []
    if retry_missing and os.path.exists(destination):
        with open(destination, encoding="utf-8") as handle:
            previous = json.load(handle)
    records = []
    for index, row in enumerate(rows, 1):
        old_record = previous[index - 1] if index <= len(previous) else None
        if old_record and old_record.get("estado") == "match" and old_record.get("musicbrainz_id"):
            record = old_record
        else:
            record = enrich(row, client)
        record = apply_override(record, overrides or {})
        records.append(record)
        atomic_json(destination, records)
        if index % 10 == 0:
            atomic_json(cache_path, client.cache)
        marker = "REVISAR" if record["revision_manual"] else "ok"
        print(f"[{os.path.basename(path)} {index}/{len(rows)}] {record['cancion'][:42]!r} -> "
              f"{record['nombre'][:32]!r} ({record['anio_publicacion']}, {marker})", flush=True)
    return destination, len(records)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("inputs", nargs="*", help="CSV o directorio con CSV (por defecto tools/catalog-prep/hister)")
    parser.add_argument("--output-dir", help="Directorio de salida (por defecto, junto a cada CSV)")
    parser.add_argument("--cache", help="Fichero de caché JSON persistente")
    parser.add_argument("--delay", type=float, default=DEFAULT_DELAY,
                        help="Segundos mínimos entre peticiones (mínimo 1; por defecto 2)")
    parser.add_argument("--retry-missing", action="store_true",
                        help="Reintenta las respuestas vacías guardadas en la caché")
    parser.add_argument("--overrides", default=DEFAULT_OVERRIDES,
                        help="JSON de correcciones manuales (por defecto, musicbrainz_overrides.json)")
    args = parser.parse_args()
    sources = input_files(args.inputs or [os.path.join(os.path.dirname(__file__), "hister")])
    if not sources:
        parser.error("no se han encontrado CSV")
    output_dir = os.path.abspath(args.output_dir) if args.output_dir else None
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
    cache_path = args.cache or os.path.join(os.path.dirname(sources[0]), ".musicbrainz_cache.json")
    os.makedirs(os.path.dirname(os.path.abspath(cache_path)), exist_ok=True)
    if os.path.exists(cache_path):
        with open(cache_path, encoding="utf-8") as handle:
            cache = json.load(handle)
    else:
        cache = {}
    if os.path.exists(args.overrides):
        with open(args.overrides, encoding="utf-8") as handle:
            overrides = json.load(handle)
    else:
        overrides = {}
    if args.retry_missing:
        cache = {key: value for key, value in cache.items() if value is not None}
    client = MusicBrainzClient(cache, delay=args.delay)
    try:
        for source in sources:
            target_dir = output_dir or os.path.dirname(source)
            os.makedirs(target_dir, exist_ok=True)
            convert(source, target_dir, client, cache_path, args.retry_missing, overrides)
            atomic_json(cache_path, cache)
    except KeyboardInterrupt:
        print("\nInterrumpido; guardando la caché para poder reanudar.", file=sys.stderr)
    finally:
        atomic_json(cache_path, cache)
    print(f"\nCaché: {cache_path}")
    print("MusicBrainz: " + ", ".join(f"{key}={value}" for key, value in client.stats.items()))


if __name__ == "__main__":
    main()
