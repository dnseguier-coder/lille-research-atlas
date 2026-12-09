"""Orchestrateur : python -m ingest.run [--sources pubmed,openalex,hal,ctgov] [--from 2015] [--to 2026]
Écrit site/data/corpus.json. Une collecte incomplète ne remplace jamais le corpus."""
import argparse
import datetime as dt
import json
import os
import pathlib
import sys
import tempfile

from .lille import build_corpus
from .sources import ctgov, hal, openalex, pubmed

SOURCES = {"pubmed": pubmed, "openalex": openalex, "hal": hal, "ctgov": ctgov}
OUT = pathlib.Path(__file__).resolve().parent.parent / "site" / "data" / "corpus.json"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sources", default="pubmed,openalex,hal,ctgov")
    ap.add_argument("--from", dest="y0", type=int, default=2015)
    ap.add_argument("--to", dest="y1", type=int, default=dt.date.today().year)
    ap.add_argument("--max-works", type=int, help="plafond par source, dépassement bloquant")
    ap.add_argument("--output", type=pathlib.Path, help="fichier de sortie local")
    ap.add_argument("--only-dated", action="store_true", help="retenir uniquement les années confirmées dans la période")
    ap.add_argument("--identity-v2", action="store_true", help="schéma expérimental sur copie")
    ap.add_argument("--probe", action="store_true", help="une petite page par source, sans écriture")
    ap.add_argument("--strict", action="store_true", help="exclut les affiliations « Lille (autre) »")
    a = ap.parse_args()

    if a.identity_v2 and (not a.output or a.output.resolve().is_relative_to(OUT.parents[1])):
        ap.error("v2 : sortie explicite hors site requise")
    output = a.output or OUT
    if output.suffix.lower() != ".json":
        ap.error("la sortie doit être un fichier JSON")
    if a.y0 > a.y1 or (a.max_works is not None and a.max_works < 1):
        ap.error("période ou plafond invalide")
    if not a.probe and "openalex" in a.sources.split(",") and not os.getenv("OPENALEX_API_KEY"):
        ap.error("OPENALEX_API_KEY requise pour la collecte complète")
    raw, report = [], {}
    for name in a.sources.split(","):
        print(f"== {name}")
        try:
            got = SOURCES[name].fetch(year_from=a.y0, year_to=a.y1, max_works=a.max_works, probe=a.probe)
            if not got and not a.probe:
                raise RuntimeError("source vide")
            raw.extend(w for w in got if not a.only_dated or (w.get("year") and a.y0 <= w["year"] <= a.y1))
            report[name] = {"ok": True, "n": len(got)}
        except Exception as e:
            print(f"  !! {name} en échec : {e}", file=sys.stderr)
            report[name] = {"ok": False}
    if not all(r["ok"] for r in report.values()):
        sys.exit("collecte incomplète : corpus non écrasé")
    if a.probe:
        for name, result in report.items():
            sample = [w for w in raw if w["src"] == name]
            result["retenues"] = build_corpus(sample, strict=a.strict)["meta"]["n_works"]
        print("Sondage terminé, notices parsées et retenues par source :", report)
        return
    if not raw:
        sys.exit("aucune source n'a répondu : corpus non écrasé")
    corpus = build_corpus(raw, strict=a.strict, identity_v2=a.identity_v2)
    covered = {s for w in corpus["works"] for s in w["srcs"]}
    if not corpus["researchers"] or covered != set(report):
        sys.exit("source sans contribution après filtrage : corpus non écrasé")
    corpus["meta"].update({"built": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
                           "sources": report, "years": [a.y0, a.y1], "seed": False})
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as f:
        tmp = pathlib.Path(f.name)
    try:
        tmp.write_text(json.dumps(corpus, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        tmp.replace(output)
    finally:
        tmp.unlink(missing_ok=True)
    print(f"OK : {corpus['meta']['n_works']} travaux, {corpus['meta']['n_researchers']} chercheurs -> {output}")


if __name__ == "__main__":
    main()
