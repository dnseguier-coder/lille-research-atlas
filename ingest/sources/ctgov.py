"""ClinicalTrials.gov v2 : essais avec un site à Lille ; investigateurs = overallOfficials affiliés Lille.
Signal faible amont : essais en cours avant publication."""
from ..netget import get

URL = "https://clinicaltrials.gov/api/v2/studies"


def parse(s: dict) -> dict | None:
    p = s.get("protocolSection", {})
    ident, desc = p.get("identificationModule", {}), p.get("descriptionModule", {})
    nct = ident.get("nctId")
    title = ident.get("briefTitle")
    if not (nct and title):
        return None
    locations = p.get("contactsLocationsModule", {}).get("locations", [])
    if not any((loc.get("city") or "").strip().casefold() == "lille"
               and loc.get("country") == "France" for loc in locations):
        return None
    authors = []
    for o in p.get("contactsLocationsModule", {}).get("overallOfficials", []):
        authors.append({"name": o.get("name", ""), "orcid": None, "affs": [o.get("affiliation", "")]})
    start = (p.get("statusModule", {}).get("startDateStruct") or {}).get("date", "")
    kw = p.get("conditionsModule", {}).get("conditions", []) + p.get("conditionsModule", {}).get("keywords", [])
    return {"id": f"nct:{nct}", "src": "ctgov", "title": title, "abstract": desc.get("briefSummary", ""),
            "year": int(start[:4]) if start[:4].isdigit() else None,
            "venue": "ClinicalTrials.gov · " + p.get("statusModule", {}).get("overallStatus", ""),
            "doi": "", "url": f"https://clinicaltrials.gov/study/{nct}", "kw": kw, "authors": authors, "type": "trial", "disciplines": ["Recherche clinique / Clinical research"]}


def fetch(year_from=2015, year_to=2026, max_works=None, probe=False, **_):
    out, token = [], None
    seen, count = set(), 0
    while True:
        if token in seen:
            raise RuntimeError("jeton ClinicalTrials.gov répété")
        seen.add(token)
        params = {"query.locn": "Lille", "pageSize": 5 if probe else 100, "countTotal": "true", "format": "json"}
        params["filter.advanced"] = f"AREA[StartDate]RANGE[{year_from}-01-01, {year_to}-12-31]"
        if token:
            params["pageToken"] = token
        r = get(URL, params)
        if not token:
            total = r["totalCount"]
        count += len(r["studies"])
        if max_works and count > max_works:
            raise RuntimeError("plafond ClinicalTrials.gov dépassé")
        out += [w for w in map(parse, r["studies"]) if w and w["year"] and year_from <= w["year"] <= year_to]
        token = r.get("nextPageToken")
        print(f"  ctgov: {len(out)}")
        if probe:
            break
        if not token:
            if count < total:
                raise RuntimeError("réponse ClinicalTrials.gov incomplète")
            break
    return out
