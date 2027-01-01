#!/usr/bin/env python3
"""Omple `poster_path` a hitster_soundtracks a partir de TMDB (per tmdb_id + tmdb_type).

Toca les files actives sense poster_path. Si tenen tmdb_id, consulta TMDB directament; si no, cerca
per títol (en-US i localitzat) i tria el candidat amb l'any coincident (±1) i el títol idèntic (el més popular si n'hi ha diversos);
en aquest cas també desa tmdb_id i tmdb_type. Les dubtoses s'informen i no s'escriuen.
Per defecte és un simulacre; cal passar --apply per escriure. Necessita TMDB_API_KEY, SUPABASE_URL i SUPABASE_SECRET_KEY
(a l'entorn, .env o config.env de l'arrel).
"""
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for name in (".env", "config.env"):
    path = os.path.join(ROOT, name)
    if os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip("'\""))

APPLY = "--apply" in sys.argv
TMDB_KEY = os.environ.get("TMDB_API_KEY", "")
SB_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SB_KEY = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
if not (TMDB_KEY and SB_URL and SB_KEY):
    sys.exit("Falten TMDB_API_KEY, SUPABASE_URL o SUPABASE_SECRET_KEY")


def request(url, headers=None, method="GET", body=None):
    req = urllib.request.Request(url, headers=headers or {}, method=method, data=body)
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.loads(response.read() or b"null")


def tmdb_get(path, **extra):
    params = dict(extra)
    headers = {"Accept": "application/json"}
    if TMDB_KEY.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {TMDB_KEY}"
    else:
        params["api_key"] = TMDB_KEY
    time.sleep(0.3)
    return request(f"https://api.themoviedb.org/3{path}?{urllib.parse.urlencode(params)}", headers)


def year_of(value):
    try:
        return int(str(value or "")[:4])
    except ValueError:
        return None


def norm(text):
    """Títol comparable: minúscules, sense accents ni puntuació."""
    text = unicodedata.normalize("NFKD", str(text or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def find_by_title(row):
    """Retorna (tmdb_type, tmdb_id, poster_path) del millor candidat, o None si no n'hi ha cap de fiable.

    Exigeix any coincident (±1). Entre els candidats guanya el de títol idèntic (en qualsevol idioma);
    si en queden diversos, el d'any exacte i, després, el més popular. Sense cap títol idèntic només
    s'accepta si el candidat és únic.
    """
    tmdb_type = "tv" if row["media_type"] == "series" else "movie"
    year = row.get("release_year")
    wanted = {norm(t) for t in (row.get("title"), row.get("localized_title")) if t}
    candidates = {}
    for title in {t for t in (row.get("title"), row.get("localized_title")) if t}:
        for language in ("en-US", "es-ES"):
            data = tmdb_get(f"/search/{tmdb_type}", query=title, language=language, include_adult="false")
            for item in data.get("results", []):
                item_year = year_of(item.get("release_date") or item.get("first_air_date"))
                if not (year and item_year and abs(item_year - year) <= 1):
                    continue
                entry = candidates.setdefault(item["id"], {"item": item, "names": set(), "year": item_year})
                entry["names"] |= {norm(item.get(k)) for k in ("title", "name", "original_title", "original_name")}
    if not candidates:
        return None
    exact = [c for c in candidates.values() if c["names"] & wanted]
    pool = exact or (list(candidates.values()) if len(candidates) == 1 else [])
    if not pool:
        return None
    best = max(pool, key=lambda c: (c["year"] == year, c["item"].get("popularity", 0)))
    return tmdb_type, best["item"]["id"], best["item"].get("poster_path")


sb = {"apikey": SB_KEY, "Authorization": f"Bearer {SB_KEY}", "Content-Type": "application/json"}
rows = request(
    f"{SB_URL}/rest/v1/hitster_soundtracks?select=id,media_type,title,localized_title,release_year,tmdb_id,tmdb_type"
    "&is_active=eq.true&poster_path=is.null&limit=5000",
    sb,
)
with_id = [r for r in rows if r["tmdb_id"] and r["tmdb_type"] in ("movie", "tv")]
without_id = [r for r in rows if r not in with_id]
print(f"{len(rows)} entrades sense pòster: {len(with_id)} amb tmdb_id, {len(without_id)} per cercar per títol"
      f"{'' if APPLY else ' (simulacre, usa --apply)'}")


def patch(row, body):
    if APPLY:
        request(f"{SB_URL}/rest/v1/hitster_soundtracks?id=eq.{row['id']}", sb, method="PATCH", body=json.dumps(body).encode())


# Moltes cançons comparteixen pel·lícula: una sola consulta a TMDB per (tipus, id) o per (tipus, títol, any).
cache = {}
updated = no_poster = 0
unmatched = []
for row in with_id:
    key = (row["tmdb_type"], row["tmdb_id"])
    if key not in cache:
        try:
            cache[key] = tmdb_get(f"/{key[0]}/{key[1]}").get("poster_path")
        except urllib.error.HTTPError as error:
            print(f"  TMDB {key}: HTTP {error.code}")
            cache[key] = None
    if not cache[key]:
        no_poster += 1
        continue
    patch(row, {"poster_path": cache[key]})
    updated += 1

found_cache = {}
for row in without_id:
    key = (row["media_type"], row["title"], row["release_year"])
    if key not in found_cache:
        try:
            found_cache[key] = find_by_title(row)
        except urllib.error.HTTPError as error:
            print(f"  TMDB cerca {key}: HTTP {error.code}")
            found_cache[key] = None
    match = found_cache[key]
    if not match:
        unmatched.append(f"{row['title']} ({row['release_year']})")
        continue
    tmdb_type, tmdb_id, poster = match
    if not poster:
        no_poster += 1
        continue
    patch(row, {"poster_path": poster, "tmdb_id": tmdb_id, "tmdb_type": tmdb_type})
    updated += 1

print(f"{'Actualitzades' if APPLY else 'S’actualitzarien'}: {updated} · sense pòster a TMDB: {no_poster} · sense coincidència segura: {len(unmatched)}")
for name in sorted(set(unmatched)):
    print(f"  - {name}")
