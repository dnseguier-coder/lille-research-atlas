"""OpenAlex : travaux dont une affiliation brute contient « Lille », toutes disciplines.
Fournit les ORCID quand ils existent. Pagination par curseur."""
import os

from ..netget import get

URL = "https://api.openalex.org/works"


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
        authors.append({"corresponding": a.get("is_corresponding"), "name": au.get("display_name", ""), "orcid": (au.get("orcid") or "").replace("https://orcid.org/", "") or None,
                        "affs": affs})
    kw = [k.get("display_name", "") for k in w.get("keywords", [])]
    kw += [t.get("display_name", "") for t in w.get("topics", [])[:3]]
    doi = (w.get("doi") or "").replace("https://doi.org/", "").lower()
    loc = (w.get("primary_location") or {}).get("source") or {}
    field = ((w.get("primary_topic") or {}).get("field") or {}).get("display_name")
    return {"disciplines": [field] if field else [], "id": f"oa:{w['id'].rsplit('/', 1)[-1]}", "src": "openalex", "title": (w.get("title") or "").strip(),
            "abstract": abstract_of(w.get("abstract_inverted_index")), "year": w.get("publication_year"),
            "venue": loc.get("display_name"), "doi": doi, "url": w.get("doi") or w["id"], "kw": kw,
            "authors": authors, "type": w.get("type") or "article"}


def fetch(year_from=2015, year_to=2026, max_works=None, probe=False, **_):
    out, cursor = [], "*"
    flt = f"raw_affiliation_strings.search:Lille,publication_year:{year_from}-{year_to}"
    sel = "id,title,doi,publication_year,type,abstract_inverted_index,authorships,keywords,topics,primary_topic,primary_location"
    key = os.environ.get("OPENALEX_API_KEY")
    if not key and not probe:
        raise RuntimeError("OPENALEX_API_KEY requise pour suivre le curseur")
    seen = set()
    count = 0
    while cursor:
        if cursor in seen:
            raise RuntimeError("curseur OpenAlex répété")
        seen.add(cursor)
        params = {"filter": flt, "per_page": 5 if probe else 100, "cursor": cursor, "select": sel}
        if key:
            params["api_key"] = key
        r = get(URL, params)
        count += len(r["results"])
        if max_works and count > max_works:
            raise RuntimeError("plafond OpenAlex dépassé")
        out += [parse(w) for w in r["results"] if w.get("title")]
        cursor = r["meta"].get("next_cursor")
        print(f"  openalex: {len(out)} / {r['meta'].get('count')}")
        if probe:
            break
        if not r["results"] or not cursor:
            if count < r["meta"]["count"]:
                raise RuntimeError("réponse OpenAlex incomplète")
            break
    return out
