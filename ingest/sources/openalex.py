"""OpenAlex : travaux dont une affiliation brute contient « Lille », champs biomédicaux.
Fournit les ORCID quand ils existent. Pagination par curseur."""
from ..netget import get

URL = "https://api.openalex.org/works"
# champs OpenAlex : 27 médecine, 28 neurosciences, 13 biochimie/génétique, 24 immunologie,
# 30 pharmacologie, 11 agro/biologie, 36 professions de santé, 29 infirmerie/odontologie
FIELDS = "27|28|13|24|30|11|36|29"


def abstract_of(inv: dict | None) -> str:
    if not inv:
        return ""
    pos = {}
    for word, idxs in inv.items():
        for i in idxs:
            pos[i] = word
    return " ".join(pos[i] for i in sorted(pos))


def parse(w: dict) -> dict:
    authors = []
    for a in w.get("authorships", []):
        au = a.get("author") or {}
        affs = list(a.get("raw_affiliation_strings") or [])
        affs += [i.get("display_name", "") for i in a.get("institutions", [])]
        authors.append({"name": au.get("display_name", ""), "orcid": (au.get("orcid") or "").replace("https://orcid.org/", "") or None,
                        "affs": affs})
    kw = [k.get("display_name", "") for k in w.get("keywords", [])]
    kw += [t.get("display_name", "") for t in w.get("topics", [])[:3]]
    doi = (w.get("doi") or "").replace("https://doi.org/", "").lower()
    loc = (w.get("primary_location") or {}).get("source") or {}
    return {"id": f"oa:{w['id'].rsplit('/', 1)[-1]}", "src": "openalex", "title": (w.get("title") or "").strip(),
            "abstract": abstract_of(w.get("abstract_inverted_index")), "year": w.get("publication_year"),
            "venue": loc.get("display_name"), "doi": doi, "url": w.get("doi") or w["id"], "kw": kw,
            "authors": authors, "type": w.get("type") or "article"}


def fetch(year_from=2015, year_to=2026, max_works=30000, **_):
    out, cursor = [], "*"
    flt = f"raw_affiliation_strings.search:Lille,publication_year:{year_from}-{year_to},primary_topic.field.id:{FIELDS}"
    sel = "id,title,doi,publication_year,type,abstract_inverted_index,authorships,keywords,topics,primary_location"
    while cursor and len(out) < max_works:
        r = get(URL, {"filter": flt, "per-page": 200, "cursor": cursor, "select": sel})
        out += [parse(w) for w in r["results"] if w.get("title")]
        cursor = r["meta"].get("next_cursor")
        print(f"  openalex: {len(out)} / {r['meta'].get('count')}")
    return out
