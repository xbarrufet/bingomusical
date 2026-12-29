#!/usr/bin/env python3
"""Anade a un JSON de obras el campo `reparto` usando TMDB y Wikidata.

Uso:
  python3 -I add_reparto.py FICHERO.json [--n all]

Cada obra debe tener `wikidata` (Q-id) y, opcionalmente, `wikidata_alt` (lista de Q-ids alternativos
que se usan si el principal no tiene reparto). Modifica el fichero en sitio.
En obras animadas el "actor" es el PERSONAJE (con la voz en `voz`). Orden: primero el orden de reparto de Wikidata (P1545) si existe; luego los actores con personaje
asignado; y entre ellos los de mas enlaces a Wikipedia (proxy de fama).
Protagonistas de animacion a mano: personajes_overrides.json ({"Q-id": ["Personaje 1", "Personaje 2"]}).
Overrides manuales: reparto_overrides.json ({"Q-id": [{"actor": "...", "personaje": "..."}]}). Resultado: "reparto": [{"actor": "...", "personaje": "..."|null}].

TMDB se usa primero si existe TMDB_READ_ACCESS_TOKEN o TMDB_API_KEY en .env/config.env;
Wikidata queda como respaldo. La cache se guarda en .tmdb_cache.json.
"""
import json, os, re, sys, time, urllib.parse, urllib.request, urllib.error, collections

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TMDB_CACHE_F = os.path.join(HERE, ".tmdb_cache.json")


def load_local_env():
    """Carga claves locales sin sobreescribir variables ya exportadas."""
    for filename in (".env", "config.env"):
        path = os.path.join(ROOT, filename)
        if not os.path.exists(path):
            continue
        for line in open(path, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            if key.strip() not in os.environ:
                os.environ[key.strip()] = value.strip().strip("'\"")


load_local_env()
UA = {"User-Agent": "soundtrack-game-tools/0.1", "Accept": "application/json"}
DELAY = float(os.environ.get("REQ_DELAY", "1"))
CAST_LIMIT = 5
DEFAULT_N = CAST_LIMIT
TMDB_MIN_INTERVAL = max(0.25, float(os.environ.get("TMDB_DELAY", "1")))
TMDB_LAST_REQUEST = 0.0
TMDB_STATS = collections.Counter()


def query(q):
    for i in range(4):
        time.sleep(DELAY)
        req = urllib.request.Request("https://query.wikidata.org/sparql",
                                     urllib.parse.urlencode({"query": q}).encode(), UA)
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)["results"]["bindings"]
        except Exception as e:
            espera = 20 * (i + 1) if "429" in str(e) else 5
            print(f"  [reintento en {espera}s] {e}", file=sys.stderr)
            time.sleep(espera)
    raise RuntimeError("Wikidata no responde; relanza mas tarde")


def tmdb_get(path, params=None):
    global TMDB_LAST_REQUEST
    token = os.environ.get("TMDB_READ_ACCESS_TOKEN")
    api_key = os.environ.get("TMDB_API_KEY")
    if not token and not api_key:
        return None
    params = dict(params or {})
    if api_key and not token:
        params["api_key"] = api_key
    url = "https://api.themoviedb.org/3" + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    headers = dict(UA)
    if token:
        headers["Authorization"] = "Bearer " + token
    for attempt in range(4):
        wait = TMDB_MIN_INTERVAL - (time.monotonic() - TMDB_LAST_REQUEST)
        if wait > 0:
            time.sleep(wait)
        TMDB_LAST_REQUEST = time.monotonic()
        TMDB_STATS["requests"] += 1
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                TMDB_STATS["not_found"] += 1
                return None
            if e.code == 429 or e.code >= 500:
                TMDB_STATS["retries"] += 1
                retry_after = e.headers.get("Retry-After")
                try:
                    wait = float(retry_after) if retry_after else 5 * (attempt + 1)
                except (TypeError, ValueError):
                    wait = 5 * (attempt + 1)
                print(f"  TMDB HTTP {e.code}; reintento en {wait:g}s", file=sys.stderr)
                time.sleep(max(wait, TMDB_MIN_INTERVAL))
                continue
            TMDB_STATS["errors"] += 1
            print(f"  TMDB HTTP {e.code}; continuo con Wikidata", file=sys.stderr)
            return None
        except Exception as e:
            TMDB_STATS["errors"] += 1
            if attempt == 3:
                print(f"  TMDB no responde ({e}); continuo con Wikidata", file=sys.stderr)
                return None
            time.sleep(5)
    return None


def tmdb_cache_get(cache, key, path, params=None):
    if key not in cache:
        TMDB_STATS["cache_miss"] += 1
        cache[key] = tmdb_get(path, params) or {}
    else:
        TMDB_STATS["cache_hit"] += 1
    return cache[key] or None


def tmdb_match(work, cache):
    """Encuentra la película/serie TMDB usando IMDb o título y año."""
    is_tv = work.get("tmdb_tipo") == "tv" or "anio_estreno" in work or "serie" in work
    year = work.get("anio_estreno", work.get("anio"))
    title = work.get("serie") or work.get("titulo") or work.get("titulo_en") or work.get("titulo_es")
    if work.get("tmdb_id"):
        return {"id": work["tmdb_id"]}
    candidates = []
    imdb = work.get("imdb") or ""
    imdb_id = re.search(r"tt\d+", imdb)
    if imdb_id:
        found = tmdb_cache_get(cache, "find:" + imdb_id.group(), "/find/" + imdb_id.group(),
                               {"external_source": "imdb_id", "language": "en-US"})
        candidates = found.get("tv_results" if is_tv else "movie_results", []) if found else []
        if not candidates and found:
            candidates = found.get("movie_results", []) + found.get("tv_results", [])
    if not candidates and title:
        endpoint = "/search/tv" if is_tv else "/search/movie"
        params = {"query": title, "language": "en-US", "include_adult": "false"}
        if year:
            params["first_air_date_year" if is_tv else "year"] = int(year)
        key = "search:" + endpoint + ":" + str(title) + ":" + str(year)
        found = tmdb_cache_get(cache, key, endpoint, params)
        candidates = found.get("results", []) if found else []
    if not candidates:
        return None
    # El año exacto pesa más que popularidad, para distinguir remakes.
    def score(item):
        date = item.get("first_air_date" if is_tv else "release_date", "")
        return (bool(year and date.startswith(str(year))), item.get("popularity", 0))
    return max(candidates, key=score)


def tmdb_reparto(work, n, cache):
    """Obtiene reparto y responsables de TMDB con el formato común del juego."""
    match = tmdb_match(work, cache)
    if not match or not match.get("id"):
        return [], []
    is_tv = work.get("tmdb_tipo") == "tv" or "anio_estreno" in work or "serie" in work
    endpoint = f"/tv/{match['id']}" if is_tv else f"/movie/{match['id']}"
    append = "aggregate_credits" if is_tv else "credits"
    key = f"details:{'tv' if is_tv else 'movie'}:{match['id']}"
    details = tmdb_cache_get(cache, key, endpoint, {"language": "en-US", "append_to_response": append})
    if not details:
        return [], []
    credits = details.get(append, {})
    cast = credits.get("cast", [])
    animated = any(g.get("name") == "Animation" or g.get("id") == 16 for g in details.get("genres", []))
    rows = []
    for item in cast:
        name = item.get("name")
        if not name:
            continue
        if is_tv:
            roles = item.get("roles") or []
            role = max(roles, key=lambda x: x.get("total_episode_count", 0), default={})
            character = role.get("character")
            order = item.get("order", 9999)
            episodes = role.get("total_episode_count", 0)
        else:
            character = item.get("character")
            order = item.get("order", 9999)
            episodes = 0
        rows.append((order, -episodes, name, character))
    rows.sort(key=lambda x: (x[0], x[1], x[2]))
    result, seen = [], set()
    for _, _, name, character in rows:
        if animated:
            if not character or character in seen:
                continue
            seen.add(character)
            result.append({"actor": character, "personaje": character, "voz": name})
        else:
            key = (name, character)
            if key in seen:
                continue
            seen.add(key)
            result.append({"actor": name, "personaje": character or None})
        if n is not None and len(result) >= n:
            break
    directors = []
    if is_tv:
        directors = [item.get("name") for item in details.get("created_by", []) if item.get("name")]
    return result, directors


def cast(qids):
    q = """SELECT ?w ?a ?al ?asl ?rl ?rsl ?anim ?ord WHERE { VALUES ?w { %s }
      { ?w p:P161 ?st . ?st ps:P161 ?a } UNION { ?w p:P725 ?st . ?st ps:P725 ?a } . ?a wikibase:sitelinks ?asl . ?a rdfs:label ?al FILTER(lang(?al)="en")
      OPTIONAL { ?st pq:P453 ?role . ?role rdfs:label ?rl FILTER(lang(?rl)="en") FILTER EXISTS { ?role wdt:P31/wdt:P279* wd:Q95074 } OPTIONAL { ?role wikibase:sitelinks ?rsl } }
      BIND(EXISTS { ?w wdt:P31/wdt:P279* ?c . VALUES ?c { wd:Q202866 wd:Q581714 wd:Q1107 wd:Q20650540 } } AS ?anim)
      OPTIONAL { ?st pq:P1545 ?ord } }""" % " ".join("wd:" + x for x in qids)
    res = collections.defaultdict(dict)
    for b in query(q):
        w = b["w"]["value"].rsplit("/", 1)[-1]
        a = b["a"]["value"].rsplit("/", 1)[-1]
        e = res[w].setdefault(a, {"actor": b["al"]["value"], "sl": int(b["asl"]["value"]), "ord": None, "roles": [],
                                  "rsl": 0, "anim": b["anim"]["value"] == "true"})
        if "rsl" in b: e["rsl"] = max(e["rsl"], int(b["rsl"]["value"]))
        if "ord" in b:
            try: e["ord"] = min(e["ord"] or 10**6, int(float(b["ord"]["value"])))
            except ValueError: pass
        if "rl" in b and b["rl"]["value"] not in e["roles"]:
            e["roles"].append(b["rl"]["value"])
    return res


def years(qids):
    """Devuelve los años de estreno/emision conocidos para cada entidad."""
    q = """SELECT ?w ?date WHERE { VALUES ?w { %s }
      { ?w wdt:P577 ?date } UNION { ?w wdt:P580 ?date }
    }""" % " ".join("wd:" + x for x in qids)
    res = collections.defaultdict(set)
    for b in query(q):
        qid = b["w"]["value"].rsplit("/", 1)[-1]
        value = b["date"]["value"]
        try:
            res[qid].add(int(value[:4]))
        except (ValueError, TypeError):
            pass
    return res


def source_qid(work, allc, work_years):
    """Elige la entidad con reparto que mejor encaja con el año de la obra."""
    qids = [q for q in [work.get("wikidata"), *work.get("wikidata_alt", [])] if q]
    expected = work.get("anio", work.get("anio_estreno"))
    try:
        expected = int(expected) if expected is not None else None
    except (TypeError, ValueError):
        expected = None
    if expected is not None:
        for qid in qids:
            if allc.get(qid) and expected in work_years.get(qid, set()):
                return qid
    return next((qid for qid in qids if allc.get(qid)), None)


def merge_reparto(manual, automatic, n):
    """Conserva los datos manuales y los completa con el reparto automatico."""
    result, seen = [], set()
    for item in [*manual, *automatic]:
        key = (item.get("actor"), item.get("personaje"), item.get("voz"))
        if key in seen:
            continue
        seen.add(key)
        result.append(item)
        if n is not None and len(result) >= n:
            break
    return result


def top(actors, n):
    es = list(actors.values())
    if es and es[0]["anim"]:
        # Animacion: se muestran los PERSONAJES (sin repetir) y la voz queda en "voz".
        res, vistos = [], set()
        ordered = sorted(es, key=lambda e: (e["ord"] is None, e["ord"] or 0,
                                             not e["roles"], -e["rsl"], -e["sl"]))
        for e in ordered:
            if not e["roles"]: continue
            p = e["roles"][0]
            if p in vistos: continue
            vistos.add(p); res.append({"actor": p, "personaje": p, "voz": e["actor"]})
            if n is not None and len(res) == n: return res
        for e in ordered:  # si faltan personajes, se conserva la voz como fallback
            if n is None or len(res) == n: break
            if not e["roles"]: res.append({"actor": e["actor"], "personaje": None})
        return res
    ranked = sorted(es, key=lambda e: (e["ord"] is None, e["ord"] or 0, not e["roles"], -e["sl"]))
    if n is None:
        # Sin límite: el orden explícito de reparto es la mejor señal de personajes
        # principales. Si no existe, nos quedamos con quienes tienen personaje.
        ordered = [e for e in ranked if e["ord"] is not None]
        ranked = ordered or [e for e in ranked if e["roles"]] or ranked[:5]
    else:
        ranked = ranked[:n]
    return [{"actor": e["actor"], "personaje": e["roles"][0] if e["roles"] else None} for e in ranked]


def main():
    args = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith("--") and sys.argv[i - 1] != "--n"]
    if len(args) != 1: sys.exit(__doc__)
    if "--n" in sys.argv:
        raw_n = sys.argv[sys.argv.index("--n") + 1].lower()
        n = None if raw_n in {"all", "todos"} else int(raw_n)
    else:
        n = DEFAULT_N
    path = args[0]
    data = json.load(open(path, encoding="utf-8"))
    tmdb_cache = json.load(open(TMDB_CACHE_F, encoding="utf-8")) if os.path.exists(TMDB_CACHE_F) else {}
    use_tmdb = bool(os.environ.get("TMDB_READ_ACCESS_TOKEN") or os.environ.get("TMDB_API_KEY"))
    print(f"TMDB: {'activo' if use_tmdb else 'sin credenciales; solo Wikidata'} | "
          f"intervalo minimo: {TMDB_MIN_INTERVAL:g}s | cache: {len(tmdb_cache)} entradas", flush=True)
    ids = sorted({q for o in data for q in [o.get("wikidata"), *o.get("wikidata_alt", [])] if q})
    all_years = {}
    allc = {}
    for i in range(0, len(ids), 60):
        batch = ids[i:i + 60]
        all_years.update(years(batch))
        allc.update(cast(batch))
        print(f"  consultadas {min(i + 60, len(ids))}/{len(ids)} obras", flush=True)
    ov_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reparto_overrides.json")
    ov = {k: v for k, v in json.load(open(ov_path, encoding="utf-8")).items() if not k.startswith("_")} if os.path.exists(ov_path) else {}
    pp = os.path.join(os.path.dirname(os.path.abspath(__file__)), "personajes_overrides.json")
    pers = {k: v for k, v in json.load(open(pp, encoding="utf-8")).items() if not k.startswith("_")} if os.path.exists(pp) else {}
    con = 0
    for index, o in enumerate(data, 1):
        q = source_qid(o, allc, all_years) if o.get("wikidata") else None
        tmdb, tmdb_directors = tmdb_reparto(o, n, tmdb_cache) if use_tmdb else ([], [])
        wikidata = top(allc[q], n) if q else []
        automatic = merge_reparto(tmdb, wikidata, n)
        if use_tmdb:
            json.dump(tmdb_cache, open(TMDB_CACHE_F, "w", encoding="utf-8"), ensure_ascii=False)
        if o.get("wikidata") in pers:       # protagonistas fijados a mano (solo animacion); la voz sale de Wikidata si se encuentra
            manual = []
            for nombre in pers[o["wikidata"]]:
                voz = next((e["actor"] for q in [o.get("wikidata"), *o.get("wikidata_alt", [])] if q for e in allc.get(q, {}).values()
                            if any(nombre.lower() == x.lower() for x in e["roles"])), None)
                manual.append({"actor": nombre, "personaje": nombre, "voz": voz})
        else:
            manual = ov.get(o.get("wikidata")) or []
        r = merge_reparto(manual, automatic, n)
        o["reparto"] = r
        if use_tmdb:
            o["director"] = tmdb_directors or None
        con += bool(r)
        title = (o.get("titulo_en") or o.get("serie") or o.get("titulo_es") or
                 o.get("titulo") or o.get("pista") or o.get("wikidata") or "sin título")
        sources = []
        if tmdb: sources.append(f"TMDB:{len(tmdb)}")
        if wikidata: sources.append(f"Wikidata:{len(wikidata)}")
        if manual: sources.append(f"manual:{len(manual)}")
        print(f"[{index}/{len(data)}] {title[:48]!r} -> {len(r)} entradas "
              f"({', '.join(sources) or 'sin reparto'})", flush=True)
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":") if path.endswith("juego.json") else None, indent=None if path.endswith("juego.json") else 1)
    print(f"{con}/{len(data)} obras con reparto -> {path}")
    if use_tmdb:
        print("TMDB resumen: "
              f"{TMDB_STATS['requests']} peticiones, "
              f"{TMDB_STATS['cache_hit']} cache hits, "
              f"{TMDB_STATS['cache_miss']} cache misses, "
              f"{TMDB_STATS['retries']} reintentos, "
              f"{TMDB_STATS['errors']} errores", flush=True)


if __name__ == "__main__":
    main()
