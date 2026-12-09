"""PubMed (NCBI E-utilities) : articles dont une affiliation contient « Lille ».
Découpage par année pour passer sous la limite de 10 000 résultats d'esearch."""
import os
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
    doi = ""
    for i in art.findall("PubmedData/ArticleIdList/ArticleId"):
        if i.get("IdType") == "doi":
            doi = _text(i).lower()
    kw = [_text(k) for k in mc.findall("KeywordList/Keyword")]
    kw += [_text(m) for m in mc.findall("MeshHeadingList/MeshHeading/DescriptorName")]
    authors = []
    for au in a.findall("AuthorList/Author"):
        last, first = _text(au.find("LastName")), _text(au.find("ForeName") if au.find("ForeName") is not None else au.find("Initials"))
        if not last:
            continue
        orcid = ""
        for idn in au.findall("Identifier"):
            if idn.get("Source") == "ORCID":
                orcid = _text(idn).split("/")[-1]
        authors.append({
            "name": f"{first} {last}".strip(), "last": last, "first": first, "orcid": orcid or None,
            "affs": [_text(x) for x in au.findall("AffiliationInfo/Affiliation")],
        })
    return {"id": f"pmid:{pmid}", "src": "pubmed", "title": title, "abstract": abstract, "year": year,
            "venue": _text(a.find("Journal/Title")), "doi": doi, "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
            "kw": kw, "authors": authors, "type": "article"}


def fetch(year_from=2015, year_to=2026, max_per_year=10000, **_):
    out = []
    for y in range(year_from, year_to + 1):
        r = get(BASE + "esearch.fcgi", _p({"db": "pubmed", "term": f"Lille[Affiliation] AND {y}[dp]",
                                           "retmax": max_per_year, "retmode": "json"}))
        ids = r["esearchresult"]["idlist"]
        print(f"  pubmed {y}: {len(ids)} PMIDs")
        for i in range(0, len(ids), 200):
            xml = get(BASE + "efetch.fcgi", _p({"db": "pubmed", "id": ",".join(ids[i:i + 200]), "retmode": "xml"}), raw=True)
            for art in ET.fromstring(xml).findall("PubmedArticle"):
                w = parse_article(art)
                if w:
                    out.append(w)
    return out
