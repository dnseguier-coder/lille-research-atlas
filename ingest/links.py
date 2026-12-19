"""Historique privé des signatures locales. Cache par année et par source."""
import argparse
from collections import Counter, defaultdict
from pathlib import Path
import json
import re

from .lille import _tokens, lille_codes, valid_orcid
from .netget import get
from .observatory import write
from .sources import hal, pubmed


def hal_year(year):
    fields = "halId_s,title_s,authFullName_s,authIdHasStructure_fs,producedDateY_i,doiId_s"
    cursor = "*"
    seen = set()
    records = {}
    while cursor not in seen:
        seen.add(cursor)
        page = get(hal.URL, {
            "q": "structName_t:Lille", "fq": f"producedDateY_i:{year}",
            "fl": fields, "rows": 1000, "cursorMark": cursor, "sort": "docid asc", "wt": "json",
        })
        result = page["response"]
        for doc in result["docs"]:
            records[doc["halId_s"]] = hal.parse(doc)
        print(year, len(records), "/", result["numFound"], flush=True)
        if page["nextCursorMark"] == cursor:
            if not records or len(records) != result["numFound"]:
                raise ValueError(f"Décompte HAL incomplet pour {year}")
            return [record for record in records.values() if record]
        cursor = page["nextCursorMark"]
    raise ValueError("Cycle de curseurs HAL")


def full_name(value):
    tokens = _tokens(value)
    if len(tokens) < 2 or len(tokens[0]) < 2 or len(tokens[-1]) < 2:
        return ""
    return " ".join(tokens)


def signatures(records, year):
    for record in records:
        if record["year"] != year:
            continue
        authors = []
        for author in record["authors"]:
            if not any(set(lille_codes(aff)) - {"other"} for aff in author["affs"]):
                continue
            name = full_name(author["name"])
            oid = valid_orcid(author.get("orcid"))
            if name or oid:
                authors.append([name, oid])
        if authors:
            yield [record["id"], record["doi"], authors]


def attach(data, history, folder):
    """Relier des signatures aux fiches actuelles sans fusionner les fiches."""
    people = data["researchers"]
    by_orcid = {p["orcid"]: p["id"] for p in people if p.get("orcid")}
    names = defaultdict(set)
    for p in people:
        name = full_name(p["name"])
        if name:
            names[name].add(p["id"])
    sources = {}
    identifiers = defaultdict(set)
    for path in sorted(folder.glob("*.json")):
        if not re.fullmatch(r"(hal|pubmed)-[0-9]{4}", path.stem):
            continue
        source, year = path.stem.split("-")
        year = int(year)
        if source not in history or year >= data["meta"]["years"][0]:
            continue
        records = json.loads(path.read_text(encoding="utf-8"))
        if not records:
            raise ValueError(f"Cache vide pour {source} {year}")
        sources[source, year] = records
        for _, _, authors in records:
            for name, oid in authors:
                if name and oid:
                    identifiers[name].add(oid)

    rows = []
    coverage = defaultdict(list)
    for (source, year), records in sources.items():
        positions = {str(r[1]): i for i, r in enumerate(history[source]) if r[0] == year}
        if not positions:
            continue
        coverage[source].append(year)
        for key, _, authors in records:
            if not key.startswith("hal:" if source == "hal" else "pmid:"):
                raise ValueError(f"Identifiant étranger au cache {source} {year}")
            pos = positions.get(key.split(":", 1)[1])
            if pos is None:
                continue
            matches = {}
            duplicates = Counter(name for name, _ in authors)
            for name, oid in authors:
                if oid:
                    if oid in by_orcid:
                        matches[by_orcid[oid]] = True
                    continue
                if duplicates[name] != 1 or len(names[name]) != 1 or len(identifiers[name]) > 1:
                    continue
                rid = next(iter(names[name]))
                if identifiers[name] and rid.startswith("o") and rid[1:] not in identifiers[name]:
                    continue
                matches.setdefault(rid, False)
            if matches:
                rows.append([source, pos, list(matches), [rid for rid, certain in matches.items() if certain]])
    data["prior"] = {"coverage": coverage, "rows": rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", choices=["hal", "pubmed"], required=True)
    parser.add_argument("--start", type=int, default=2020)
    parser.add_argument("--end", type=int, default=2024)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args()
    if args.start > args.end:
        parser.error("Période inversée")
    for year in range(args.end, args.start - 1, -1):
        path = args.cache / f"{args.source}-{year}.json"
        if path.exists():
            continue
        records = hal_year(year) if args.source == "hal" else pubmed.fetch(year, year)
        rows = list(signatures(records, year))
        if not rows:
            raise ValueError(f"Aucune signature retenue pour {year}")
        write(path, rows)
        print(path.name, len(rows), flush=True)


if __name__ == "__main__":
    main()
