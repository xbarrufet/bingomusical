#!/usr/bin/env python3
"""Convierte el CSV de Hitster Movie & Soundtracks en un JSON enriquecido con TMDB.

Conserva una entrada por pista de Spotify y añade titulo canonico, año, director y
reparto principal. El titulo se valida buscando primero el album y despues la pista.
"""
import csv
import difflib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEFAULT_SRC = os.path.join(HERE, "hister", "Hitster_Movie_&_Soundtracks.csv")
DEFAULT_DST = os.path.join(HERE, "hister", "game_movies.json")
CACHE_F = os.path.join(HERE, ".tmdb_cache.json")
UA = {"User-Agent": "soundtrack-game-tools/0.1", "Accept": "application/json"}
MIN_INTERVAL = max(0.25, float(os.environ.get("TMDB_DELAY", "1")))
LAST_REQUEST = 0.0
STATS = {"requests": 0, "cache_hit": 0, "cache_miss": 0, "retries": 0, "errors": 0}
CAST_LIMIT = 5


def load_local_env():
    for filename in (".env", "config.env"):
        path = os.path.join(ROOT, filename)
        if not os.path.exists(path):
            continue
        for line in open(path, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("'\""))


load_local_env()


def tmdb_get(path, params=None):
    global LAST_REQUEST
    token = os.environ.get("TMDB_READ_ACCESS_TOKEN")
    api_key = os.environ.get("TMDB_API_KEY")
    if not token and not api_key:
        raise RuntimeError("Falta TMDB_READ_ACCESS_TOKEN o TMDB_API_KEY")
    params = dict(params or {})
    if not token:
        params["api_key"] = api_key
    url = "https://api.themoviedb.org/3" + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    headers = dict(UA)
    if token:
        headers["Authorization"] = "Bearer " + token
    for attempt in range(4):
        wait = MIN_INTERVAL - (time.monotonic() - LAST_REQUEST)
        if wait > 0:
            time.sleep(wait)
        LAST_REQUEST = time.monotonic()
        STATS["requests"] += 1
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code == 429 or e.code >= 500:
                STATS["retries"] += 1
                try:
                    retry = float(e.headers.get("Retry-After", 5 * (attempt + 1)))
                except (TypeError, ValueError):
                    retry = 5 * (attempt + 1)
                print(f"  TMDB HTTP {e.code}; reintento en {retry:g}s", file=sys.stderr)
                time.sleep(max(retry, MIN_INTERVAL))
                continue
            STATS["errors"] += 1
            return None
        except Exception as e:
            STATS["errors"] += 1
            if attempt == 3:
                print(f"  TMDB: {e}", file=sys.stderr)
                return None
            time.sleep(5)
    return None


def cached(cache, key, path, params=None):
    if key in cache:
        STATS["cache_hit"] += 1
        return cache[key] or None
    STATS["cache_miss"] += 1
    cache[key] = tmdb_get(path, params) or {}
    return cache[key] or None


NOISE = re.compile(
    r"\b(original|motion picture|soundtrack|score|music from|music composed and conducted|"
    r"the film|the movie|album|deluxe|edition|expanded|ost|a netflix original series)\b",
    re.I,
)


def clean(value):
    value = NOISE.sub(" ", value or "")
    value = re.sub(r"[\(\[][].*?[\)\]]", " ", value)
    value = re.sub(r"[^\w ]+", " ", value.lower())
    return re.sub(r"\s+", " ", value).strip()


def candidates(row):
    track = row["Track Name"]
    album = row["Album Name"]
    out = []
    # Los nombres entre comillas despues de From/de suelen ser el titulo real.
    for text in (track, album):
        for pattern in (
            r"(?:from|de)\s+[\"“']([^\"”']+)",
            r"(?:from|de)\s+(?:the\s+)?(.+?)(?:\s+soundtrack|\s+theme|$)",
        ):
            match = re.search(pattern, text, re.I)
            if match:
                out.append(match.group(1).strip(" .-"))
    album_title = re.split(r"\s+-\s+|\s+\(|\s+\[", album, maxsplit=1)[0].strip()
    track_title = re.split(r"\s+-\s+|\s+\(|\s+\[", track, maxsplit=1)[0].strip()
    out.extend([album_title, track_title, NOISE.sub(" ", album).strip()])
    result = []
    for item in out:
        item = re.sub(r"\s+", " ", item).strip(" -")
        if item and item not in result:
            result.append(item)
    return result


def find_match(row, cache, forced_title=None, forced_media=None, forced_year=None):
    year = str(forced_year or (row.get("Release Date") or "")[:4])
    options = []
    titles = [forced_title] if forced_title else candidates(row)[:3]
    for title in titles:
        key = f"search:multi:{title}"
        data = cached(cache, key, "/search/multi", {"query": title, "language": "en-US"})
        for item in (data or {}).get("results", []):
            media = item.get("media_type")
            if media not in {"movie", "tv"} or (forced_media and media != forced_media):
                continue
            name = item.get("title" if media == "movie" else "name", "")
            date = item.get("release_date" if media == "movie" else "first_air_date", "")
            similarity = difflib.SequenceMatcher(None, clean(title), clean(name)).ratio()
            exact = clean(title) == clean(name)
            options.append((exact, similarity, bool(year and date.startswith(year)), item, media, title))
    if not options:
        return None
    # El titulo pesa mas; el año del album solo es una señal debil porque puede
    # ser la fecha de reedicion de la banda sonora.
    return max(options, key=lambda x: (x[0], x[1], x[2], x[3].get("popularity", 0)))


def details(match, cache):
    _, _, _, item, media, query = match
    ident = item["id"]
    append = "aggregate_credits" if media == "tv" else "credits"
    key = f"details:{media}:{ident}"
    data = cached(cache, key, f"/{media}/{ident}", {"language": "en-US", "append_to_response": append})
    if not data:
        return None
    return data, media, query


def enrich(row, cache, forced_title=None, forced_media=None, forced_year=None):
    match = find_match(row, cache, forced_title, forced_media, forced_year)
    if not match:
        return None, "sin_match"
    data = details(match, cache)
    if not data:
        return None, "sin_detalles"
    details_, media, query = data
    item = match[3]
    credits = details_.get("aggregate_credits" if media == "tv" else "credits", {})
    cast = credits.get("cast", [])
    animated = any(g.get("id") == 16 or g.get("name") == "Animation" for g in details_.get("genres", []))
    reparto = []
    seen = set()
    for person in cast:
        actor = person.get("name")
        if not actor:
            continue
        if media == "tv":
            roles = person.get("roles") or []
            role = max(roles, key=lambda x: x.get("total_episode_count", 0), default={})
            character = role.get("character")
        else:
            character = person.get("character")
        key = character if animated else (actor, character)
        if key in seen:
            continue
        seen.add(key)
        reparto.append({"actor": character if animated and character else actor,
                        "personaje": character,
                        **({"voz": actor} if animated and character else {})})
        if len(reparto) >= CAST_LIMIT:
            break
    if media == "tv":
        # TMDB representa a los responsables de una serie en `created_by`.
        directors = [x.get("name") for x in details_.get("created_by", []) if x.get("name")]
    else:
        directors = [x["name"] for x in details_.get("credits", {}).get("crew", [])
                     if x.get("job") == "Director"]
    title = item.get("title" if media == "movie" else "name")
    date = item.get("release_date" if media == "movie" else "first_air_date") or ""
    confidence = forced_title is not None or max(match[0], match[1] >= 0.8)
    return {
        "titulo": title,
        "anio": int(date[:4]) if date[:4].isdigit() else None,
        "director": directors or None,
        "reparto": reparto,
        "tmdb_id": item["id"],
        "tmdb_tipo": media,
        "match": {"consulta": query, "confianza": round(match[1], 3), "revision": not confidence},
    }, "tmdb"


def main():
    src, dst = sys.argv[1:3] if len(sys.argv) >= 3 else (DEFAULT_SRC, DEFAULT_DST)
    rows = list(csv.DictReader(open(src, encoding="utf-8-sig", newline="")))
    cache = json.load(open(CACHE_F, encoding="utf-8")) if os.path.exists(CACHE_F) else {}
    overrides_path = os.path.join(HERE, "hister_movie_overrides.json")
    overrides = json.load(open(overrides_path, encoding="utf-8")) if os.path.exists(overrides_path) else {}
    out = []
    for index, row in enumerate(rows, 1):
        spotify_id = row["Track URI"].rsplit(":", 1)[-1]
        forced_title = overrides.get(spotify_id)
        forced_media = forced_year = None
        if isinstance(forced_title, dict):
            forced_media = forced_title.get("tipo")
            forced_year = forced_title.get("anio")
            forced_title = forced_title.get("titulo")
        result, status = enrich(row, cache, forced_title, forced_media, forced_year)
        record = {
            "spotify_id": spotify_id,
            "pista": row["Track Name"],
            "album": row["Album Name"],
            "popularidad": int(row["Popularity"] or 0),
        }
        if result:
            record.update(result)
        else:
            record.update({"titulo": None, "anio": None, "director": None, "reparto": [],
                           "match": {"revision": True, "estado": status}})
        out.append(record)
        title = record["titulo"] or "SIN MATCH"
        print(f"[{index}/{len(rows)}] {row['Track Name'][:42]!r} -> {title!r} "
              f"({len(record['reparto'])} actores, {status})", flush=True)
        if index % 10 == 0:
            json.dump(cache, open(CACHE_F, "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(cache, open(CACHE_F, "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"\n{len(out)} pistas -> {dst}")
    print(f"TMDB: {STATS['requests']} peticiones, {STATS['cache_hit']} cache hits, "
          f"{STATS['retries']} reintentos, {STATS['errors']} errores")
    print(f"Revisar: {sum(1 for x in out if x.get('match', {}).get('revision'))} entradas")


if __name__ == "__main__":
    if len(sys.argv) not in (1, 3):
        raise SystemExit("Uso: csv_to_hister_movies_json.py [ENTRADA.csv SALIDA.json]")
    main()
