"""Construit un corpus de développement depuis un export PubMed (format outil MCP PubMed).
Usage : python tools/seed_from_mcp.py data/seed/pubmed_neurourology_sample.json
Sert uniquement à tester l'UI avant le premier vrai moissonnage (meta.seed = true)."""
import datetime as dt
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from ingest.lille import build_corpus  # noqa: E402


def to_work(a: dict) -> dict:
    pm = a["identifiers"]["pmid"]
    y = (a.get("electronic_publication_date") or a.get("publication_date") or {}).get("year")
    authors = [{"name": f"{x.get('fore_name', '')} {x['last_name']}".strip(), "last": x["last_name"],
                "first": x.get("fore_name") or x.get("initials", ""), "orcid": None, "affs": x.get("affiliations", [])}
               for x in a["authors"] if x.get("last_name")]
    return {"id": f"pmid:{pm}", "src": "pubmed", "title": a["title"].rstrip("."), "abstract": a.get("abstract") or "",
            "year": int(y) if y else None, "venue": a["journal"]["title"], "doi": (a.get("doi") or "").lower(),
            "url": f"https://pubmed.ncbi.nlm.nih.gov/{pm}/", "kw": (a.get("keywords") or []) + (a.get("mesh_terms") or []),
            "authors": authors, "type": "article"}


if __name__ == "__main__":
    src = json.load(open(sys.argv[1]))
    c = build_corpus([to_work(a) for a in src["articles"]])
    c["meta"].update({"built": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), "seed": True,
                      "sources": {"pubmed": {"ok": True, "n": len(src["articles"]), "note": "échantillon de développement"}}})
    out = pathlib.Path("site/data/corpus.json")
    out.write_text(json.dumps(c, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(c["meta"]["n_works"], "travaux,", c["meta"]["n_researchers"], "chercheurs")
