#!/usr/bin/env python3
"""Convierte un CSV exportado de una playlist de Spotify (Exportify) en un JSON de series.

Por cada pista: spotify_id, serie, serie_es, anio_estreno, wikidata (y tipo/genero solo con --con-tipo).

Uso:
  python3 -I csv_to_series_json.py ENTRADA.csv SALIDA.json [--overrides series_overrides.json] [--con-tipo]

La serie se deduce del nombre de la pista/album con reglas simples. Para lo que no acierte,
rellena el fichero de overrides: {"<track_id>": "Nombre de la serie en ingles" | "Q123" (Q-id de Wikidata) | null
| {"serie": "...", "tipo": ["animacion"]} (fija el tipo a mano), ...}.
(null = no es una serie / no identificada). Las respuestas de Wikidata se guardan en una
cache (.wikidata_cache.json) para poder relanzar sin repetir consultas.
"""
import csv, json, os, re, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE_F = os.path.join(HERE, ".wikidata_cache.json")
UA = {"User-Agent": "soundtrack-game-tools/0.1"}
DELAY = float(os.environ.get("REQ_DELAY", "1"))

# clases de Wikidata: programa de TV (y subclases), serie, anime, serie animada / telefilm, pelicula
TV = "wd:Q15416"
FILM = "wd:Q11424"
TVFILM = "wd:Q506240"

RULES = [  # (categoria, regex sobre los generos de Wikidata)
    ("anime", r"anime|manga|shonen|shounen"),
    ("animacion", r"animat|cartoon|children|kids|family|anime"),
    ("romantica", r"romanc|romantic"),
    ("comedia", r"comed|sitcom|parody|satir"),
    ("terror", r"horror|slasher|ghost|vampire|monster|zombie"),
    ("ciencia ficcion", r"science fiction|sci-fi|dystopi|space opera|post-apocalyptic|cyberpunk"),
    ("accion", r"action|superhero|martial|spy|heist|war"),
    ("thriller", r"thriller|crime|mystery|noir|suspense|detective|police|legal"),
    ("fantasia", r"fantasy|fairy tale|adventure|epic"),
    ("musical", r"musical"),
    ("drama", r"drama|biograph|historical|coming-of-age|melodrama|soap"),
]


def http_json(url, data=None):
    time.sleep(DELAY)
    req = urllib.request.Request(url, data=data, headers={**UA, "Accept": "application/json"})
    for _ in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            espera = 20 * (_ + 1) if "429" in str(e) else 5
            print(f"  [reintento en {espera}s] {e}", file=sys.stderr)
            time.sleep(espera)
    raise RuntimeError("Wikidata no responde; relanza mas tarde (la cache conserva lo hecho)")


def search(title):
    url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode(
        {"action": "wbsearchentities", "search": title, "language": "en", "type": "item",
         "limit": 8, "format": "json"})
    d = http_json(url)
    return [x["id"] for x in d.get("search", [])]


def details(qids):
    q = f"""SELECT ?w ?sl ?es ?en ?yr ?gl ?tv ?film ?tvfilm WHERE {{
      VALUES ?w {{ {' '.join('wd:' + x for x in qids)} }}
      ?w wikibase:sitelinks ?sl .
      OPTIONAL {{ ?w rdfs:label ?es FILTER(lang(?es)="es") }}
      OPTIONAL {{ ?w rdfs:label ?en FILTER(lang(?en)="en") }}
      OPTIONAL {{ ?w wdt:P580 ?s . BIND(YEAR(?s) AS ?yr) }}
      OPTIONAL {{ ?w wdt:P577 ?p . BIND(YEAR(?p) AS ?yr) }}
      OPTIONAL {{ ?w wdt:P136 ?g . ?g rdfs:label ?gl FILTER(lang(?gl)="en") }}
      BIND(EXISTS {{ ?w wdt:P31/wdt:P279* {TV} }} AS ?tv)
      BIND(EXISTS {{ ?w wdt:P31/wdt:P279* {FILM} }} AS ?film)
      BIND(EXISTS {{ ?w wdt:P31/wdt:P279* {TVFILM} }} AS ?tvfilm)
    }}"""
    url = "https://query.wikidata.org/sparql"
    d = http_json(url, urllib.parse.urlencode({"query": q}).encode())
    items = {}
    for b in d["results"]["bindings"]:
        q_ = b["w"]["value"].rsplit("/", 1)[-1]
        it = items.setdefault(q_, {"sl": int(b["sl"]["value"]), "es": None, "en": None, "yr": None,
                                   "gen": set(), "tv": False, "film": False, "tvfilm": False})
        for k in ("es", "en"):
            if k in b: it[k] = b[k]["value"]
        if "yr" in b:
            y = int(b["yr"]["value"]); it["yr"] = min(it["yr"], y) if it["yr"] else y
        if "gl" in b: it["gen"].add(b["gl"]["value"].lower())
        for k in ("tv", "film", "tvfilm"):
            it[k] = it[k] or b[k]["value"] == "true"
    for it in items.values(): it["gen"] = sorted(it["gen"])
    return items


def norm(t):
    return re.sub(r"[^\w]+", " ", (t or "").lower()).strip()


def resolve(title, cache):
    """Busca en Wikidata y elige: serie de TV > nombre exacto > con fecha > telefilm/pelicula > mas sitelinks."""
    if not cache.get(title):
        if re.fullmatch(r"Q\d+", title):          # override directo por Q-id de Wikidata
            qids = [title]
        else:
            qids = list(dict.fromkeys(search(title) + search(title + " TV series")))
        found = details(qids) if qids else {}
        if found:                      # no se cachean resultados vacios (pueden ser fallos temporales)
            cache[title] = found
    items = cache.get(title, {})
    best, rank = None, None
    for qid, it in items.items():
        r = (it["tv"], norm(it["en"]) == norm(title) or norm(it["es"]) == norm(title), it["yr"] is not None, it["sl"])
        if rank is None or r > rank: best, rank = qid, r
    if not best:
        return None
    it = items[best]
    return {"wikidata": best, "serie_es": it["es"], "serie_en": it["en"], "anio_estreno": it["yr"],
            "generos": it["gen"], "es_serie_tv": it["tv"]}


def categorias(generos):
    txt = " | ".join(generos)
    return [n for n, rx in RULES if re.search(rx, txt)]


def guess(track, album):
    """Deduce el nombre de la serie a partir de pista/album (heuristica simple)."""
    for s in (track, album):
        m = re.search(r'(?:from|de|from the (?:tv|television) series|from the .*? series)\s*["“\']([^"”\']+)["”\']', s, re.I) \
            or re.search(r'\((?:from|de|theme from)\s+(?:the\s+)?([^)"]+)\)', s, re.I)
        if m: return m.group(1).strip()
    t = re.sub(r"\s*[\(\[].*?[\)\]]", "", track)
    t = re.sub(r"(?i)\b(main|opening|theme|title|song|soundtrack|tv|from|extended|version|instrumental)\b", " ", t)
    t = re.sub(r"\s*[-–:].*$", "", t)
    return re.sub(r"\s+", " ", t).strip()


def main():
    args = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith("--") and sys.argv[i - 1] != "--overrides"]
    if len(args) != 2:
        sys.exit(__doc__)
    src, dst = args
    ov_path = os.path.join(HERE, "series_overrides.json")
    if "--overrides" in sys.argv:
        ov_path = sys.argv[sys.argv.index("--overrides") + 1]
    overrides = json.load(open(ov_path)) if os.path.exists(ov_path) else {}
    cache = json.load(open(CACHE_F)) if os.path.exists(CACHE_F) else {}

    out, dudosas = [], []
    with open(src, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    for i, r in enumerate(rows, 1):
        tid = r["Track URI"].rsplit(":", 1)[-1]
        tipo_manual = None
        if tid in overrides:
            name, fuente = overrides[tid], "override"
            if isinstance(name, dict):            # {"serie": "...", "tipo": ["animacion", ...]}
                tipo_manual, name = name.get("tipo"), name.get("serie")
        else:
            name, fuente = guess(r["Track Name"], r["Album Name"]), "heuristica"
        rec = {"spotify_id": tid, "pista": r["Track Name"], "serie": None, "serie_es": None,
               "tipo": [], "anio_estreno": None, "wikidata": None, "fuente": fuente}
        if name:
            res = resolve(name, cache)
            json.dump(cache, open(CACHE_F, "w"), ensure_ascii=False)
            if res:
                rec.update(serie=res["serie_en"] or name, serie_es=res["serie_es"], tipo=categorias(res["generos"]),
                           anio_estreno=res["anio_estreno"], wikidata=res["wikidata"])
                if not res["es_serie_tv"]:
                    rec["aviso"] = "no es serie de TV en Wikidata (pelicula/telefilm)"
            else:
                rec["serie"] = name
        if tipo_manual is not None:
            rec["tipo"] = tipo_manual
        if not rec["wikidata"] or fuente == "heuristica":
            dudosas.append(rec)
        out.append(rec)
        print(f"[{i}/{len(rows)}] {r['Track Name'][:40]!r} -> {rec['serie']} ({rec['anio_estreno']}) {rec['tipo']}", flush=True)
    if "--con-tipo" not in sys.argv:              # por defecto sin genero (es muy relativo)
        for o in out: o.pop("tipo", None)
    json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"\n{len(out)} pistas -> {dst} | sin Wikidata: {sum(1 for o in out if not o['wikidata'])} "
          f"| por heuristica (revisar): {sum(1 for o in out if o['fuente'] == 'heuristica')}")


if __name__ == "__main__":
    main()
