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
    authors = []
    for o in p.get("contactsLocationsModule", {}).get("overallOfficials", []):
        authors.append({"name": o.get("name", ""), "orcid": None, "affs": [o.get("affiliation", "")]})
    start = (p.get("statusModule", {}).get("startDateStruct") or {}).get("date", "")
    kw = p.get("conditionsModule", {}).get("conditions", []) + p.get("conditionsModule", {}).get("keywords", [])
    return {"id": f"nct:{nct}", "src": "ctgov", "title": title, "abstract": desc.get("briefSummary", ""),
            "year": int(start[:4]) if start[:4].isdigit() else None,
            "venue": "ClinicalTrials.gov · " + p.get("statusModule", {}).get("overallStatus", ""),
            "doi": "", "url": f"https://clinicaltrials.gov/study/{nct}", "kw": kw, "authors": authors, "type": "trial"}


def fetch(max_works=5000, **_):
    out, token = [], None
    while len(out) < max_works:
        params = {"query.locn": "Lille", "pageSize": 100, "format": "json"}
        if token:
            params["pageToken"] = token
        r = get(URL, params)
        out += [w for w in map(parse, r.get("studies", [])) if w]
        token = r.get("nextPageToken")
        print(f"  ctgov: {len(out)}")
        if not token:
            break
    return out
