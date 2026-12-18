"""Observatoire lillois. Titres publics, sans noms d’auteurs ni résumés."""
import argparse
import datetime
import json
from pathlib import Path
import re
import tempfile

from .netget import get
from .sources.hal import DOMAINS, URL


def fetch_year(year):
    cursor = "*"
    records = {}
    seen = set()
    while cursor not in seen:
        seen.add(cursor)
        page = get(URL, {
            "q": "structName_t:Lille", "fq": f"producedDateY_i:{year}",
            "fl": "halId_s,title_s,domain_s,producedDateY_i,docType_s",
            "rows": 2000, "cursorMark": cursor, "sort": "docid asc", "wt": "json",
        })
        result = page["response"]
        for doc in result["docs"]:
            if doc["producedDateY_i"] != year:
                raise ValueError("Année incohérente")
            fields = sorted({d.split(".")[1] for d in doc.get("domain_s", []) if "." in d})
            key = doc["halId_s"]
            title = (doc.get("title_s") or [""])[0].strip()
            records[key] = [year, key, title, fields, doc.get("docType_s", "")]
        print(year, len(records), "/", result["numFound"], flush=True)
        if page["nextCursorMark"] == cursor:
            if not records or len(records) != result["numFound"]:
                raise ValueError(f"Décompte HAL incomplet pour {year}")
            return [record for record in records.values() if record[2]]
        cursor = page["nextCursorMark"]
    raise ValueError("Cycle de curseurs HAL")


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    Path(f.name).replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--start", type=int, default=2020)
    parser.add_argument("--end", type=int, default=2025)
    parser.add_argument("--cache", type=Path, required=True, help="Dossier privé de reprise par année")
    parser.add_argument("--pubmed", type=Path, help="Corpus Atlas historique, facultatif")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if args.start >= args.end or args.end >= datetime.date.today().year:
        parser.error("Choisir au moins deux années civiles terminées")
    data = {"domains": DOMAINS, "hal": [], "dates": {}}
    for year in range(args.start, args.end + 1):
        path = args.cache / f"hal-{year}.json"
        if not path.exists():
            write(path, {"date": datetime.date.today().isoformat(), "rows": fetch_year(year)})
        snapshot = json.loads(path.read_text(encoding="utf-8"))
        data["dates"][year] = snapshot["date"]
        data["hal"].extend(snapshot["rows"])
    if args.pubmed:
        corpus = json.loads(args.pubmed.read_text(encoding="utf-8"))
        data["pubmed"] = [
            [w["year"], w["id"][5:], w["title"]]
            for w in corpus["works"]
            if re.fullmatch(r"pmid:\d+", w["id"]) and args.start <= (w["year"] or 0) <= args.end
        ]
        data["pubmedDate"] = corpus["meta"]["built"][:10]
    write(args.output, data)


if __name__ == "__main__":
    main()
