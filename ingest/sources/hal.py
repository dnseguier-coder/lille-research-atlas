"""HAL : notices dont une structure contient « Lille ».
ATTENTION : le champ auteur->structure (authIdHasStructure_fs) est analysé de façon défensive ;
format non validé en réseau, à vérifier au premier run (voir README, section Sources)."""
from ..netget import get

URL = "https://api.archives-ouvertes.fr/search/"
FL = ("halId_s,title_s,abstract_s,producedDateY_i,keyword_s,doiId_s,uri_s,journalTitle_s,docType_s,"
      "authFullName_s,authORCIDIdExt_s,authIdHasStructure_fs,structName_s")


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
            continue
    names = d.get("authFullName_s") or []
    orcids = d.get("authORCIDIdExt_s") or []
    authors = [{"name": n, "orcid": orcids[i].split("/")[-1] if i < len(orcids) and orcids[i] else None,
                "affs": by_name.get(n, [])} for i, n in enumerate(names)]
    return {"id": f"hal:{d['halId_s']}", "src": "hal", "title": title, "abstract": (d.get("abstract_s") or [""])[0],
            "year": d.get("producedDateY_i"), "venue": d.get("journalTitle_s"), "doi": (d.get("doiId_s") or "").lower(),
            "url": d.get("uri_s"), "kw": d.get("keyword_s") or [], "authors": authors, "type": d.get("docType_s", "article").lower()}


def fetch(year_from=2015, year_to=2026, max_works=20000, **_):
    out, start = [], 0
    while len(out) < max_works:
        r = get(URL, {"q": "structName_t:Lille", "fq": f"producedDateY_i:[{year_from} TO {year_to}]",
                      "fl": FL, "rows": 500, "start": start, "wt": "json", "sort": "docid asc"})
        docs = r["response"]["docs"]
        if not docs:
            break
        out += [w for w in map(parse, docs) if w]
        start += 500
        print(f"  hal: {len(out)} / {r['response']['numFound']}")
    return out
