"""HAL : notices dont une structure contient « Lille ».
Les identifiants ORCID non reliés à un auteur sont ignorés."""
from collections import Counter

from ..netget import get

URL = "https://api.archives-ouvertes.fr/search/"
FL = ("halId_s,title_s,abstract_s,producedDateY_i,keyword_s,doiId_s,uri_s,journalTitle_s,docType_s,domain_s,"
      "authFullName_s,authIdHasStructure_fs")


# https://api.archives-ouvertes.fr/ref/domain/?q=*:*&fq=level_i:0
DOMAINS = {
    "chim": "Chimie", "info": "Informatique", "math": "Mathématiques",
    "nlin": "Science non linéaire", "phys": "Physique", "qfin": "Économie et finance quantitative",
    "scco": "Sciences cognitives", "sde": "Sciences de l’environnement", "sdu": "Planète et Univers",
    "sdv": "Sciences du vivant", "shs": "Sciences de l’Homme et Société",
    "spi": "Sciences de l’ingénieur", "stat": "Statistiques",
}


def parse(d: dict) -> dict | None:
    title = (d.get("title_s") or [""])[0]
    if not title:
        return None
    by_name: dict[str, list[str]] = {}
    for item in d.get("authIdHasStructure_fs", []) or []:
        try:
            a, s = item.split("_JoinSep_")
            name = a.split("_FacetSep_")[1]
            sname = s.split("_FacetSep_")[1]
            by_name.setdefault(name, []).append(sname)
        except (ValueError, IndexError):
            raise ValueError("format auteur-structure HAL inconnu") from None
    names = d.get("authFullName_s") or []
    counts = Counter(names)
    authors = [{"name": n, "orcid": None, "affs": sorted(set(by_name.get(n, []))) if counts[n] == 1 else []}
               for n in names]
    codes = {x.split(".")[1] for x in d.get("domain_s", []) if "." in x}
    domains = sorted({DOMAINS.get(code, "HAL " + code) for code in codes})
    return {"disciplines": domains, "id": f"hal:{d['halId_s']}", "src": "hal", "title": title, "abstract": (d.get("abstract_s") or [""])[0],
            "year": d.get("producedDateY_i"), "venue": d.get("journalTitle_s"), "doi": (d.get("doiId_s") or "").lower(),
            "url": "https://hal.science/" + d["halId_s"], "kw": d.get("keyword_s") or [], "authors": authors, "type": d.get("docType_s", "article").lower()}


def fetch(year_from=2015, year_to=2026, max_works=None, probe=False, **_):
    out, cursor, seen, count = [], "*", set(), 0
    while True:
        if cursor in seen:
            raise RuntimeError("cycle de curseurs HAL")
        seen.add(cursor)
        r = get(URL, {"q": "structName_t:Lille", "fq": f"producedDateY_i:[{year_from} TO {year_to}]",
                      "fl": FL, "rows": 5 if probe else 500, "cursorMark": cursor, "wt": "json", "sort": "docid asc"})
        docs = r["response"]["docs"]
        count += len(docs)
        if max_works and count > max_works:
            raise RuntimeError("plafond HAL dépassé")
        out += [w for w in map(parse, docs) if w]
        nxt = r["nextCursorMark"]
        print(f"  hal: {len(out)} / {r['response']['numFound']}")
        if probe:
            break
        if not docs or nxt == cursor:
            if count < r["response"]["numFound"]:
                raise RuntimeError("réponse HAL incomplète")
            break
        cursor = nxt
    return out
