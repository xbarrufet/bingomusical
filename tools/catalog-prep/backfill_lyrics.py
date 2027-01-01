#!/usr/bin/env python3
"""Precarrega a `song_lyrics` la lletra de les cançons actives del catàleg BSO (hitster_soundtracks).

Per a cada cançó obté artista i durada de Spotify (client-credentials, sense login), cerca la lletra a LRCLIB amb els
mateixos criteris que el servidor (títol net, títol idèntic, durada propera) i la desa amb la clau `spotify:<spotify_id>`,
que és la que fa servir la partida en revelar una ronda de Hitster.

Salta les cançons que ja tenen registre a `song_lyrics`: les lletres de Hitster (clau `spotify:<id>`) no caduquen, tampoc les
sense lletra. Amb --retry-missing es tornen a cercar les marcades com a sense lletra.
Per defecte és un simulacre; cal passar --apply per escriure. Les coincidències dubtoses (mateix títol però durada
diferent) s'informen i no s'escriuen.
Necessita SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SUPABASE_URL i SUPABASE_SECRET_KEY (a l'entorn, .env o config.env de l'arrel).
Opcional: LRCLIB_CONTACT (s'afegeix al User-Agent).

Ús:  python3 -I tools/catalog-prep/backfill_lyrics.py [--apply] [--limit N] [--retry-missing]
"""
import base64
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LRCLIB = "https://lrclib.net"
DURATION_TOLERANCE = 8  # segons, cerca per títol i artista
LOOSE_DURATION_TOLERANCE = 5  # segons, cerca només per títol


def load_env():
    for name in (".env", "config.env"):
        path = os.path.join(ROOT, name)
        if os.path.exists(path):
            for line in open(path, encoding="utf-8"):
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip("'\""))


def norm(text):
    """Text comparable: minúscules, sense accents ni puntuació (igual que `normalizeText` del servidor)."""
    text = unicodedata.normalize("NFD", str(text or ""))
    text = "".join(c for c in text if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def clean_title(title):
    """Treu sufixos habituals de Spotify: «- Remastered 2011», «(Live)», «- From "Pel·lícula" Soundtrack»."""
    title = re.sub(
        r"\s+-\s+(remaster(ed)?|\d{4}\s+remaster|live|mono|stereo|single version|radio edit|from\b).*$", "", str(title or ""), flags=re.I
    )
    title = re.sub(r"\s*\((remaster(ed)?|\d{4} remaster|live|mono|stereo|from\b)[^)]*\)\s*$", "", title, flags=re.I)
    return title.strip()


def usable(item):
    return bool(item) and not item.get("instrumental") and bool(item.get("syncedLyrics") or item.get("plainLyrics"))


def pick_match(results, title, duration):
    """Tria el candidat de `results` (cerca per títol i artista): amb durada dins la tolerància i millor si és sincronitzat."""
    candidates = [r for r in results if usable(r) and (not duration or abs(float(r.get("duration") or 0) - duration) <= DURATION_TOLERANCE)]
    return next((r for r in candidates if r.get("syncedLyrics")), candidates[0] if candidates else None)


def pick_loose(results, title, duration):
    """Cerca només per títol: exigeix el mateix títol i una durada molt propera."""
    candidates = [
        r
        for r in results
        if usable(r) and norm(r.get("trackName")) == norm(title) and abs(float(r.get("duration") or 0) - duration) <= LOOSE_DURATION_TOLERANCE
    ]
    return next((r for r in candidates if r.get("syncedLyrics")), candidates[0] if candidates else None)


def is_doubtful(results, title):
    """Hi ha lletra amb el mateix títol però la durada no quadra: cal mirar-ho a mà."""
    return any(usable(r) and norm(r.get("trackName")) == norm(title) for r in results)


def classify(title, artist, duration, search, get_exact):
    """Retorna (estat, candidat): 'found', 'not_found' o 'doubtful'. `search` i `get_exact` fan les peticions a LRCLIB."""
    title = clean_title(title)
    if duration:
        exact = get_exact(title, artist, duration)
        if usable(exact):
            return "found", exact
    results = search({"track_name": title, "artist_name": artist}) or []
    match = pick_match(results, title, duration)
    if match:
        return "found", match
    if duration:
        loose_results = search({"track_name": title}) or []
        match = pick_loose(loose_results, title, duration)
        if match:
            return "found", match
        if is_doubtful(results + loose_results, title):
            return "doubtful", None
    return "not_found", None


def http_json(url, headers=None, method="GET", body=None, retries=3):
    for attempt in range(retries):
        req = urllib.request.Request(url, headers=headers or {}, method=method, data=body)
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                return json.loads(response.read() or b"null")
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            if error.code == 429 and attempt < retries - 1:
                wait = int(error.headers.get("Retry-After") or 10)
                print(f"  LRCLIB limita; espero {wait} s", file=sys.stderr)
                time.sleep(min(wait, 120))
                continue
            raise
    return None


def main():
    load_env()
    apply = "--apply" in sys.argv
    retry_missing = "--retry-missing" in sys.argv
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    client_id = os.environ.get("SPOTIFY_CLIENT_ID", "")
    client_secret = os.environ.get("SPOTIFY_CLIENT_SECRET", "")
    sb_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    sb_key = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not (client_id and client_secret and sb_url and sb_key):
        sys.exit("Falten SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SUPABASE_URL o SUPABASE_SECRET_KEY")
    contact = os.environ.get("LRCLIB_CONTACT", "").strip()
    lrclib_headers = {"User-Agent": "BingoMusical-backfill" + (f" ({contact})" if contact else "")}
    sb_headers = {"apikey": sb_key, "Authorization": f"Bearer {sb_key}"}

    def supabase_get(path):
        rows, start = [], 0
        while True:
            headers = {**sb_headers, "Range": f"{start}-{start + 999}"}
            page = http_json(f"{sb_url}/rest/v1/{path}", headers) or []
            rows += page
            if len(page) < 1000:
                return rows
            start += 1000

    entries = supabase_get("hitster_soundtracks?select=spotify_id,track_title,title&is_active=eq.true&order=title.asc")
    existing = {r["key"]: r for r in supabase_get("song_lyrics?select=key,status,source&key=like.spotify:%25")}

    def pending(entry):
        record = existing.get(f"spotify:{entry['spotify_id']}")
        if not record:
            return True
        return retry_missing and record["status"] == "not_found" and record.get("source") != "instrumental"

    todo = [e for e in entries if pending(e)]
    if limit:
        todo = todo[:limit]
    print(f"{len(entries)} BSO actives; {len(todo)} per cercar" + ("" if apply else " (simulacre: no s'escriu res)"))
    if not todo:
        return

    token = http_json(
        "https://accounts.spotify.com/api/token",
        {
            "Authorization": "Basic " + base64.b64encode(f"{client_id}:{client_secret}".encode()).decode(),
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
        body=b"grant_type=client_credentials",
    )["access_token"]
    tracks = {}
    for start in range(0, len(todo), 50):
        ids = ",".join(e["spotify_id"] for e in todo[start : start + 50])
        data = http_json(f"https://api.spotify.com/v1/tracks?ids={ids}", {"Authorization": f"Bearer {token}"}) or {}
        for track in data.get("tracks") or []:
            if track:
                tracks[track["id"]] = track

    def search(params):
        time.sleep(0.4)
        return http_json(f"{LRCLIB}/api/search?{urllib.parse.urlencode(params)}", lrclib_headers)

    def get_exact(title, artist, duration):
        time.sleep(0.4)
        params = {"track_name": title, "artist_name": artist, "duration": str(duration)}
        return http_json(f"{LRCLIB}/api/get?{urllib.parse.urlencode(params)}", lrclib_headers)

    counts = {"found": 0, "not_found": 0, "doubtful": 0, "no_spotify": 0}
    rows = []
    for entry in todo:
        track = tracks.get(entry["spotify_id"])
        if not track:
            counts["no_spotify"] += 1
            print(f"  ? {entry['title']} · {entry['track_title']}: Spotify no el troba")
            continue
        artist = (track.get("artists") or [{}])[0].get("name", "")
        duration = round((track.get("duration_ms") or 0) / 1000) or None
        state, match = classify(track["name"], artist, duration, search, get_exact)
        counts[state] += 1
        label = {"found": "✓ lletra", "not_found": "· sense lletra", "doubtful": "? dubtosa"}[state]
        kind = "" if not match else (" sincronitzada" if match.get("syncedLyrics") else " text pla")
        print(f"  {label}{kind}  {entry['title']} · {track['name']} ({artist})")
        if state == "doubtful":
            continue
        rows.append(
            {
                "key": f"spotify:{entry['spotify_id']}",
                "status": state,
                "synced_lrc": match.get("syncedLyrics") if match else None,
                "plain": match.get("plainLyrics") if match else None,
                "source": "lrclib",
                "duration_seconds": (float(match["duration"]) if match and match.get("duration") else duration),
                "fetched_at": datetime.now(timezone.utc).isoformat(),
            }
        )
    print(f"Trobades {counts['found']} · sense lletra {counts['not_found']} · dubtoses {counts['doubtful']} · sense Spotify {counts['no_spotify']}")
    if apply and rows:
        for start in range(0, len(rows), 100):
            http_json(
                f"{sb_url}/rest/v1/song_lyrics?on_conflict=key",
                {**sb_headers, "Content-Type": "application/json", "Prefer": "resolution=merge-duplicates,return=minimal"},
                method="POST",
                body=json.dumps(rows[start : start + 100]).encode(),
            )
        print(f"Desades {len(rows)} files a song_lyrics")
    elif not apply:
        print("Simulacre: torna a executar amb --apply per escriure.")


if __name__ == "__main__":
    main()
