"""Orchestrateur : python -m ingest.run [--sources pubmed,openalex,hal,ctgov] [--from 2015] [--to 2026]
Écrit site/data/corpus.json. Une source en échec n'arrête pas le run (signalée, corpus partiel)."""
import argparse
import datetime as dt
import json
import pathlib
import sys

from .lille import build_corpus
from .sources import ctgov, hal, openalex, pubmed

SOURCES = {"pubmed": pubmed, "openalex": openalex, "hal": hal, "ctgov": ctgov}
OUT = pathlib.Path(__file__).resolve().parent.parent / "site" / "data" / "corpus.json"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sources", default="pubmed,openalex,hal,ctgov")
    ap.add_argument("--from", dest="y0", type=int, default=2015)
    ap.add_argument("--to", dest="y1", type=int, default=dt.date.today().year)
    ap.add_argument("--max-works", type=int, default=30000)
    ap.add_argument("--strict", action="store_true", help="exclut les affiliations « Lille (autre) »")
    a = ap.parse_args()

    raw, report = [], {}
    for name in a.sources.split(","):
        print(f"== {name}")
        try:
            got = SOURCES[name].fetch(year_from=a.y0, year_to=a.y1, max_works=a.max_works)
            raw += got
            report[name] = {"ok": True, "n": len(got)}
        except Exception as e:  # noqa: BLE001 - on veut continuer avec les autres sources
            print(f"  !! {name} en échec : {e}", file=sys.stderr)
            report[name] = {"ok": False, "error": str(e)[:300]}
    if not raw:
        sys.exit("aucune source n'a répondu : corpus non écrasé")
    corpus = build_corpus(raw, strict=a.strict)
    corpus["meta"].update({"built": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
                           "sources": report, "years": [a.y0, a.y1], "seed": False})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(corpus, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"OK : {corpus['meta']['n_works']} travaux, {corpus['meta']['n_researchers']} chercheurs -> {OUT}")


if __name__ == "__main__":
    main()
