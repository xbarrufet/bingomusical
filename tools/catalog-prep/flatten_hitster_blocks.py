#!/usr/bin/env python3
"""Aplana JSON antics per blocs (``Hitster_bloque`` + ``canciones``) a l'array pla que accepta la importació de Hits.

Si un mateix ``spotify_id`` apareix en diversos documents, es conserva la primera aparició.

Exemple:
  python3 tools/catalog-prep/flatten_hitster_blocks.py \
      tools/catalog-prep/hister/musicbrainz/*.json --output hits.json
"""

import argparse
import json


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("files", nargs="+", help="JSON amb el format antic per blocs")
    parser.add_argument("--output", required=True, help="Fitxer JSON pla de sortida")
    args = parser.parse_args()

    tracks = {}
    for path in args.files:
        with open(path, encoding="utf-8") as handle:
            document = json.load(handle)
        for track in document.get("canciones", []):
            tracks.setdefault(track["spotify_id"], track)

    with open(args.output, "w", encoding="utf-8") as handle:
        json.dump(list(tracks.values()), handle, ensure_ascii=False, indent=2)
    print(f"{len(tracks)} cançons escrites a {args.output}")


if __name__ == "__main__":
    main()
