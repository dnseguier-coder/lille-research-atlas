"""PubMed (NCBI E-utilities) : articles dont une affiliation contient « Lille ».
Découpage par année pour passer sous la limite de 10 000 résultats d'esearch."""
import datetime as dt
import os
import re
import xml.etree.ElementTree as ET

from ..netget import get

BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
KEY = os.environ.get("NCBI_API_KEY")


def _p(extra=None):
    p = {"tool": "lille-research-atlas", "email": os.environ.get("ATLAS_MAILTO", "")}
    if KEY:
        p["api_key"] = KEY
    p.update(extra or {})
    return p


def _text(el):
    return "".join(el.itertext()).strip() if el is not None else ""


def parse_article(art) -> dict | None:
    mc = art.find("MedlineCitation")
    if mc is None:
        return None
    pmid = _text(mc.find("PMID"))
    a = mc.find("Article")
    title = _text(a.find("ArticleTitle")).rstrip(".")
    abstract = " ".join(_text(x) for x in a.findall("Abstract/AbstractText"))
    year = None
    for path in ("Journal/JournalIssue/PubDate/Year", "ArticleDate/Year"):
        y = _text(a.find(path))
        if y.isdigit():
            year = int(y)
            break
    if year is None:  # « 2025 Jan-Feb » : seule MedlineDate est renseignée
        m = re.search(r"\b(19|20)\d{2}\b", _text(a.find("Journal/JournalIssue/PubDate/MedlineDate")))
        year = int(m.group(0)) if m else None
    doi = ""
    for i in art.findall("PubmedData/ArticleIdList/ArticleId"):
        if i.get("IdType") == "doi":
            doi = _text(i).lower()
    kw = [_text(k) for k in mc.findall("KeywordList/Keyword")]
    kw += [_text(m) for m in mc.findall("MeshHeadingList/MeshHeading/DescriptorName")]
    authors = []
    contributors = a.findall("AuthorList/Author")
    for pos, au in enumerate(contributors, 1):
        last, first = _text(au.find("LastName")), _text(au.find("ForeName") if au.find("ForeName") is not None else au.find("Initials"))
        if not last:
            continue
        orcid = ""
        for idn in au.findall("Identifier"):
            if idn.get("Source") == "ORCID":
                orcid = _text(idn).split("/")[-1]
        authors.append({
            "position": pos, "team_size": len(contributors),
            "name": f"{first} {last}".strip(), "last": last, "first": first, "orcid": orcid or None,
            "affs": [_text(x) for x in au.findall("AffiliationInfo/Affiliation")],
        })
    return {"id": f"pmid:{pmid}", "src": "pubmed", "title": title, "abstract": abstract, "year": year,
            "venue": _text(a.find("Journal/Title")), "doi": doi, "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
            "kw": kw, "authors": authors, "type": "article"}


def _ids(start, end, probe=False):
    term = f"Lille[Affiliation] AND ({start:%Y/%m/%d}[dp] : {end:%Y/%m/%d}[dp])"
    r = get(BASE + "esearch.fcgi", _p({"db": "pubmed", "term": term,
                                      "retmax": 5 if probe else 9999, "retmode": "json"}))["esearchresult"]
    ids, count = r["idlist"], int(r["count"])
    if probe or count == len(set(ids)):
        return ids
    if start == end or count <= 9999:
        raise RuntimeError("résultat PubMed incomplet")
    mid = start + (end - start) // 2
    merged = dict.fromkeys(_ids(start, mid) + _ids(mid + dt.timedelta(days=1), end))
    if len(merged) != count:
        raise RuntimeError("comptage PubMed incohérent après découpage")
    return list(merged)


def fetch(year_from=2015, year_to=2026, max_works=None, probe=False, **_):
    out, seen = [], set()
    for y in range(year_from, year_to + 1):
        ids = [i for i in _ids(dt.date(y, 1, 1), dt.date(y, 12, 31), probe) if i not in seen]
        seen.update(ids)
        if max_works and len(seen) > max_works:
            raise RuntimeError("plafond PubMed dépassé")
        print(f"  pubmed {y}: {len(ids)} PMIDs")
        for i in range(0, len(ids), 200):
            batch = ids[i:i + 200]
            xml = get(BASE + "efetch.fcgi", _p({"db": "pubmed", "id": ",".join(batch), "retmode": "xml"}), raw=True)
            root = ET.fromstring(xml)
            received = {_text(x) for path in ("PubmedArticle/MedlineCitation/PMID", "PubmedBookArticle/BookDocument/PMID")
                        for x in root.findall(path)}
            if received != set(batch):
                raise RuntimeError("lot EFetch incomplet")
            for art in root.findall("PubmedArticle"):
                w = parse_article(art)
                if w and w["title"]:
                    out.append(w)
        if probe:
            break
    return out
